// Checks every retro stage (npm run retro-check):
//  1. the recorded winning run wins and collects the stage's shards
//  2. every recorded careless ("naive") run dies to a trap
//  3. every jump in the winning run has a take-off window of at least MIN_WINDOW tiles
//  4. new stages (not in scripts/layout-exempt.json) also pass the layout and difficulty
//     checks of STAGE_DESIGN.md (scripts/stage-layout-checks.mjs)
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
const EXEMPT = new Set(JSON.parse(fs.readFileSync(new URL('./layout-exempt.json', import.meta.url), 'utf8')).ids);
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
  let layout = '';
  if (!EXEMPT.has(d.id)) { const L = layoutProblems(d, sol, SHAPES); problems.push(...L.problems); layout = L.summary ? `\n       layout: ${L.summary}` : ''; }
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
console.log(fails ? `\n${fails} stage(s) failed` : '\nall stages pass');
process.exit(fails ? 1 : 0);
