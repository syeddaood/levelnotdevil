// Checks every retro stage (npm run retro-check):
//  1. the recorded winning run wins and collects the stage's shards
//  2. every recorded careless ("naive") run dies to a trap
//  3. every jump in the winning run has a take-off window of at least MIN_WINDOW tiles
//  4. new stages (not in scripts/layout-exempt.json) also pass the layout and difficulty
//     checks of STAGE_DESIGN.md (scripts/stage-layout-checks.mjs)
//  5. no spike is buried: static spikes and pop-up spikes sit in open air, never inside
//     solid ground (under a trap that looks like ground is fine: they show once it moves),
//     and every static spike has ground (or a trap's ground) behind it
// Dev-only stages (js/retro/devLevels.js) are checked too.
// Exit code 1 on any failure, so it can run in CI.
import fs from 'fs';
import { Engine as E } from '../js/retro/engine.js';
import { RETRO_LEVELS } from '../js/retro/levels.js';
import { RETRO_DEV_LEVELS } from '../js/retro/devLevels.js';
import { SOLUTIONS } from '../js/retro/solutions.js';
import { TRAP_TESTS } from './retro-trap-tests.mjs';
import { layoutProblems } from './stage-layout-checks.mjs';

const MIN_WINDOW = 0.9;

// spikes inside solid ground are drawn on top of it (visible, but they can never hurt anyone)
function buriedSpikes(d) {
  const at = (c, r) => (c < 0 || c >= d.cols || r < 0) ? 1 : (r >= d.rows ? 0 : g[r * d.cols + c]);
  const g = new Uint8Array(d.cols * d.rows), tg = new Uint8Array(d.cols * d.rows);
  for (const [a, b, c, e] of d.solids) for (let r = b; r <= e; r++) for (let x = a; x <= c; x++) g[r * d.cols + x] = 1;
  for (const [a, b, c, e] of (d.holes || [])) for (let r = b; r <= e; r++) for (let x = a; x <= c; x++) g[r * d.cols + x] = 0;
  for (const t of d.traps) if ((t.kind === 'mover' || t.kind === 'collapse') && t.rect) {
    const [c, r, w, h] = t.rect; for (let j = Math.max(0, r); j < Math.min(d.rows, r + h); j++) for (let i = Math.max(0, c); i < Math.min(d.cols, c + w); i++) tg[j * d.cols + i] = 1;
  }
  const under = (c, r) => c >= 0 && c < d.cols && r >= 0 && r < d.rows && tg[r * d.cols + c];
  const out = [], BACK = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] };
  for (const [c, r, dir] of d.spikes) {
    const [dx, dy] = BACK[dir] || [0, 1];
    if (r < 0 || r >= d.rows || c < 0 || c >= d.cols) out.push(`spike at ${c},${r} is outside the stage`);
    else if (at(c, r) && !under(c, r)) out.push(`spike at ${c},${r} is buried in the ground`);
    else if (!at(c + dx, r + dy) && !under(c + dx, r + dy)) out.push(`spike at ${c},${r} has no ground behind it`);
  }
  for (const t of d.traps) if (t.kind === 'popup' && t.style !== 'flame' && t.rect) {
    const [c, r, w, h] = t.rect;
    for (let j = r; j < r + h; j++) for (let i = c; i < c + w; i++) if (j >= d.rows || (at(i, j) && !under(i, j))) { out.push(`pop-up spikes ${t.id} at ${i},${j} are buried in the ground`); j = r + h; break; }
  }
  return out;
}
const EXEMPT = new Set(JSON.parse(fs.readFileSync(new URL('./layout-exempt.json', import.meta.url), 'utf8')).ids);
const TESTS = new Set(Object.values(TRAP_TESTS).map(t => t.def.id));   // trap test rooms are not story stages: no layout checks
const only = process.argv[2];
let fails = 0;

// story stages, dev stages, then the test stages for trap kinds no story stage uses yet
const ALL = [...RETRO_LEVELS, ...RETRO_DEV_LEVELS].map(d => [d, SOLUTIONS[d.id]]).concat(Object.values(TRAP_TESTS).map(t => [t.def, t]));
const SHAPES = [...RETRO_LEVELS, ...RETRO_DEV_LEVELS];
for (const [d, sol] of ALL) {
  if (only && d.id !== only) continue;
  const problems = [];
  if (!sol) { console.log(d.id.padEnd(5), 'NO SOLUTION'); fails++; continue; }
  const maxT = E.twoAxis(d) ? 90 : 25;
  const run = (script, from) => { const def = from ? { ...d, _spawn: from } : d; return E.runScript(def, script, maxT); };
  const r = run(sol.solution);
  const shards = d.traps.filter(t => t.kind === 'shard' && !/bait/i.test(t.pattern || '')).length;
  if (!r.won) problems.push(`solution does not win (${JSON.stringify(r.killer)} at x=${r.x}, y=${r.y})`);
  else if (r.shards < shards) problems.push(`solution collects ${r.shards}/${shards} shards`);
  // a careless run is a script, or { from: [col, row], run: script } to start it at a checkpoint
  sol.naive.forEach((n, i) => { const q = Array.isArray(n) ? run(n) : run(n.run, n.from); if (!q.dead) problems.push(`naive run ${i} survives`); });
  // jump windows
  const windows = [];
  sol.solution.forEach((st, i) => {
    if (typeof st[0] !== 'string' || !/^x[<>]=/.test(st[0]) || !st[1].includes('J')) return;
    const base = parseFloat(st[0].slice(3)); let lo = 0, hi = 0;
    const tryAt = o => run(sol.solution.map((x, k) => k === i ? [st[0].slice(0, 3) + (base + o).toFixed(2), x[1]] : x)).won;
    for (let o = -0.05; o >= -1.5; o -= 0.05) { if (tryAt(o)) lo = o; else break; }
    for (let o = 0.05; o <= 1.5; o += 0.05) { if (tryAt(o)) hi = o; else break; }
    windows.push(+(hi - lo).toFixed(2));
    if (hi - lo < MIN_WINDOW - 1e-6) problems.push(`jump at ${st[0]} has a ${(hi - lo).toFixed(2)}-tile window`);
  });
  problems.push(...buriedSpikes(d));
  let layout = '';
  if (!EXEMPT.has(d.id) && !TESTS.has(d.id)) { const L = layoutProblems(d, sol, SHAPES); problems.push(...L.problems); layout = L.summary ? `\n       layout: ${L.summary}` : ''; }
  if (problems.length) fails++;
  console.log(d.id.padEnd(5), problems.length ? 'FAIL ' + problems.join('\n       ') : `ok  (${r.time}s, ${sol.naive.length} careless runs die, jump windows ${windows.join('/') || '-'})${layout}`);
}
// instant pop-up spikes: out on the very step you walk into them (normal ones wait a spring moment)
if (!only) {
  const popAt = instant => { const d = { id: 'T-IP', cols: 40, rows: 22, vertical: false, solids: [[0, 15, 39, 21], [0, 0, 0, 14], [39, 0, 39, 14]], holes: [], spikes: [], checkpoints: [], player: [2, 14], goal: [36, 14],
    traps: [{ id: 'p', kind: 'popup', rect: [6, 14, 2, 1], dir: 'up', instant, trig: { when: 'enter', zone: [6, 14, 2, 1] } }] };
    const S = E.build(d); for (let k = 0; k < 600 && !S.traps[0].state.match(/active|spring/); k++) E.step(S, { r: true });
    return { state: S.traps[0].state, rise: E.popupRise(S.traps[0]) }; };
  const a = popAt(true), b = popAt(false);
  const ok = a.state === 'active' && a.rise === 1 && b.state === 'spring';
  if (!ok) fails++;
  console.log('instant pop-up', ok ? 'ok  (fully out the step it fires; a normal one springs first)' : `FAIL instant ${JSON.stringify(a)}, normal ${JSON.stringify(b)}`);
}
// newer traps: three rules no test room can show by winning or dying
if (!only) {
  const room = traps => ({ id: 'T-X', cols: 40, rows: 22, vertical: false, solids: [[0, 15, 39, 21], [0, 0, 0, 14], [39, 0, 39, 14]], holes: [], spikes: [], checkpoints: [], player: [2, 14], goal: [20, 14], traps });
  // the lock: the door stays shut until the key is picked up
  const shut = E.runScript(room([{ id: 'k', kind: 'key', at: [30, 14] }]), [[0, 'R'], ['x>=19.8', '']], 5), open = E.runScript(room([{ id: 'k', kind: 'key', at: [10, 14] }]), [[0, 'R']], 5);
  // vanishing tiles are still solid 0.8 s after the first step on them and gone by 1 s (life 0.9)
  const S = E.build(room([{ id: 'cd', kind: 'countdown', rect: [3, 15, 1, 1], life: 0.9 }])); const col = S.traps[0].cols[0]; let at08 = null;
  for (let k = 0; k < 400; k++) { E.step(S, { r: S.p.x < 3 * 16 }); if (col.left != null && at08 == null && col.left <= 0.1) at08 = !col.gone; }
  // a button and a liar flag go down with the floor they stand on
  const F = E.build(room([{ id: 'B', kind: 'button', at: [4, 14] }, { id: 'f', kind: 'mover', rect: [3, 15, 4, 7], look: 'ground', fall: true, trig: { when: 'now', after: 'B' } }]));
  const y0 = F.traps[0].box.y; for (let k = 0; k < 200; k++) E.step(F, { r: true });
  const ok = !shut.won && !shut.dead && open.won && at08 === true && col.gone && F.traps[0].box.y > y0 + 40;
  if (!ok) fails++;
  console.log('newer traps  ', ok ? 'ok  (door locked until the key is taken; tiles last their time; a button rides its falling floor)' : `FAIL lock ${!shut.won && open.won}, tiles ${at08 === true && col.gone}, button ${F.traps[0].box.y > y0 + 40}`);
}
// respawning at a checkpoint after a door has run away: the door must stay where it ran to (8-3 could not be finished)
for (const d of RETRO_LEVELS) {
  if ((only && d.id !== only) || !d.checkpoints?.length || !d.traps.some(t => t.kind === 'doorRun' && t.trig.when !== 'now')) continue;
  const won = E.runScript(d, SOLUTIONS[d.id].solution, 90).S;
  if (!won.checkpointDoors?.length) continue;           // the door runs after the checkpoint: a respawn replays it
  const again = E.build({ ...d, _spawn: won.checkpoint, _doors: won.checkpointDoors });
  const ok = again.door.x === won.door.x && again.door.y === won.door.y;
  if (!ok) fails++;
  console.log(d.id.padEnd(5), ok ? 'ok  (respawn keeps the runaway door where it went)' : 'FAIL the runaway door is back at the start after a checkpoint respawn');
}
// rockets and balls placed out of sight start inside the view when they fire (a wide stage hid them until they hit)
if (!only) {
  const wide = traps => ({ id: 'T-V', cols: 120, rows: 22, vertical: false, solids: [[0, 15, 119, 21], [0, 0, 0, 14], [119, 0, 119, 14]], holes: [], spikes: [], checkpoints: [], player: [2, 14], goal: [110, 14], traps });
  const start = t => { const S = E.build(wide([t])); const tp = S.traps[0]; for (let k = 0; k < 900 && tp.state === 'idle'; k++) E.step(S, { r: S.p.x < 60 * 16 }); return { x: tp.pos.x / E.T, px: S.p.x / E.T }; };
  const far = start({ id: 'r', kind: 'rocket', at: [118, 14], dir: 'left', speed: 6.5, trig: { when: 'enter', zone: [20, 14, 1, 1] } });
  const near = start({ id: 'r', kind: 'rocket', at: [30, 14], dir: 'left', speed: 6.5, trig: { when: 'enter', zone: [20, 14, 1, 1] } });
  const ok = far.x - far.px < 22 && far.x > far.px && near.x === 30.5;   // out of sight: starts in view; already in view: stays put
  if (!ok) fails++;
  console.log('rocket in view', ok ? 'ok  (a rocket placed out of sight starts inside the view; one already in view stays put)' : `FAIL far rocket starts ${far.x - far.px} tiles ahead, near rocket at ${near.x}`);
}
console.log(fails ? `\n${fails} stage(s) failed` : '\nall stages pass');
process.exit(fails ? 1 : 0);
