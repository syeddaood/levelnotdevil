// Layout and difficulty checks for new stages (see STAGE_DESIGN.md). Used by scripts/retro-check.mjs.
// Stages listed in scripts/layout-exempt.json (every stage made before these rules) skip them.
//
// layoutProblems(def, sol, others) returns { problems: [messages], summary: 'one line' }.
// Every message says what is wrong and what to change.
import { Engine as E } from '../js/retro/engine.js';
import { camTarget2, camStart2, camFollow2, VIEW_W, VIEW_H } from '../js/retro/camera.js';

const T = E.T;
export const RULES = {
  minCols: 100, minRows: 44, minDrop: 20,          // size: 100+ wide, or 44+ tall with the door 20+ rows below the start
  maxFlat: 8,                                       // longest walkable floor at one height
  minSteps: 2,                                      // floor-height changes in every 40-column window
  maxCeiling: 16,                                   // longest ceiling at one height
  maxClimb: 3,                                      // the door may be at most this many rows above the start
  maxSimilar: 0.8,                                  // silhouette overlap with any other stage
  minTraps: 8, minKinds: 4, perSection: 2, section: 40,
  triggerNear: 1, triggerShot: 6,                   // a trap's trigger zone sits within this many tiles of it (rockets and rolling/dropping balls: along their path)
  checkpointAfter: 80, checkpointAt: [0.35, 0.75],  // route length (tiles) that needs a checkpoint, and where on the route
  naiveMax: 0.5, naivePlaces: 3, naiveApart: 6,     // careless runs: die within half the route, in 3+ places 6+ tiles apart
  maxT: 90
};

const cp = o => JSON.parse(JSON.stringify(o));

/** Solid grid as the player sees it: ground plus ground-looking traps (moving / collapsing ground, swap blocks). */
function shapeGrid(def) {
  const S = E.build(cp(def)), g = Uint8Array.from(S.grid);
  for (const t of def.traps) {
    if (!t.rect || !['mover', 'collapse', 'swap'].includes(t.kind)) continue;
    const [c, r, w, h] = t.rect;
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (x >= 0 && y >= 0 && x < def.cols && y < def.rows) g[y * def.cols + x] = 1;
  }
  return g;
}

/** Downsampled solid/empty picture of a stage, for the "is it unique" check. */
export function silhouette(def, W = 32, H = 16) {
  const g = shapeGrid(def), out = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const c0 = Math.floor(i * def.cols / W), c1 = Math.max(c0 + 1, Math.floor((i + 1) * def.cols / W));
    const r0 = Math.floor(j * def.rows / H), r1 = Math.max(r0 + 1, Math.floor((j + 1) * def.rows / H));
    let n = 0; for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) n += g[r * def.cols + c];
    out[j * W + i] = n * 2 >= (r1 - r0) * (c1 - c0) ? 1 : 0;
  }
  return out;
}
const overlap = (a, b) => { let both = 0, any = 0; for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; any += a[i] | b[i]; } return any ? both / any : 1; };

/** Run a script step by step, with the two-axis camera following as in the game. */
function playThrough(def, script, from) {
  const d = cp(def); if (from) d._spawn = from;
  const S = E.build(d), sp = E.scriptPlayer(S, script);
  const cam = camStart2(S), trail = [], airs = [], checkpoints = [];
  let air = null;
  while (S.time < RULES.maxT && !S.dead && !S.won) {
    const wasGrounded = S.p.grounded;
    E.step(S, sp.next()); sp.observe(); camFollow2(cam, S, E.DT);
    const p = S.p, feet = [(p.x + p.w / 2) / T, (p.y + p.h) / T];
    trail.push(feet);
    for (const e of S.events) if (e.type === 'checkpoint') checkpoints.push(trail.length - 1);
    if (wasGrounded && !p.grounded) air = { from: feet, view: { x: cam.x / T, y: cam.y / T, w: VIEW_W / T, h: VIEW_H / T } };
    if (!wasGrounded && p.grounded && air) { airs.push({ ...air, to: feet }); air = null; }
  }
  return { S, trail, airs, checkpoints, won: S.won, dead: S.dead };
}

/** Route progress: cumulative path length (tiles) along the winning run, and nearest-point lookup. */
function route(trail) {
  const cum = [0];
  for (let i = 1; i < trail.length; i++) cum.push(cum[i - 1] + Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]));
  const nearest = ([x, y]) => { let best = 0, bd = Infinity; for (let i = 0; i < trail.length; i += 2) { const d = Math.hypot(trail[i][0] - x, trail[i][1] - y); if (d < bd) { bd = d; best = i; } } return { i: best, at: cum[best], d: bd }; };
  return { cum, length: cum.at(-1), nearest };
}

/** Where a trap is, as tile points (its rect, spot, path and trigger zone). */
function footprint(t) {
  const pts = [];
  const rect = ([c, r, w, h]) => { for (let y = r; y < r + h; y += Math.max(1, Math.floor(h / 3))) for (let x = c; x < c + w; x += Math.max(1, Math.floor(w / 3))) pts.push([x + 0.5, y + 0.5]); pts.push([c + w / 2, r + h / 2]); };
  if (t.rect) rect(t.rect);
  if (t.at) pts.push([t.at[0] + 0.5, t.at[1] + 0.5]);
  if (t.path) for (const p of t.path) pts.push([p[0] + 0.5, p[1] + 0.5]);
  if (t.trig && t.trig.zone) rect(t.trig.zone);
  return pts;
}

export function layoutProblems(def, sol, others) {
  const P = [], R = RULES, info = [];
  const cols = def.cols, rows = def.rows, [pc, pr] = def.player, [gc, gr] = def.goal;

  // --- size and direction
  if (!(cols >= R.minCols || (rows >= R.minRows && gr - pr >= R.minDrop)))
    P.push(`too small (${cols}x${rows}): make it at least ${R.minCols} columns wide, or ${R.minRows}+ rows tall with the door ${R.minDrop}+ rows below the start`);
  if (pr - gr > R.maxClimb) P.push(`the door is ${pr - gr} rows above the start (max ${R.maxClimb}): stages go right, down or back left, never up overall. Move the door lower`);
  if (!E.twoAxis(def) && !def.vertical && rows > 22) P.push('a stage taller than 22 rows must also be wider than 40 columns, so the camera follows both ways');

  // --- door hidden at the start (the camera exactly as play.js places it on load)
  const S0 = E.build(cp(def)), cam0 = E.twoAxis(def) ? camTarget2(S0) : { x: Math.max(0, Math.min(cols * T - VIEW_W, Math.round(S0.p.x - VIEW_W * 0.42))), y: Math.max(0, Math.min(rows * T - VIEW_H, Math.round(S0.p.y - VIEW_H * 0.55))) };
  const door = { x: S0.door.x - 10, y: S0.door.y - 24, w: 20, h: 24 };
  if (door.x < cam0.x + VIEW_W && door.x + door.w > cam0.x && door.y < cam0.y + VIEW_H && door.y + door.h > cam0.y)
    P.push(`the door is on screen at the start (view x ${cam0.x / T | 0}-${(cam0.x + VIEW_W) / T | 0}, y ${cam0.y / T | 0}-${(cam0.y + VIEW_H) / T | 0}): move it out of the first screen`);

  // --- shape: floors, steps, ceilings
  const g = shapeGrid(def), solid = (c, r) => (c < 0 || c >= cols || r < 0) ? 1 : r >= rows ? 0 : g[r * cols + c];
  const spiked = new Set(def.spikes.filter(s => s[2] === 'up').map(s => s[0] + ',' + (s[1] + 1)));
  const walk = (c, r) => r > 0 && solid(c, r) && !solid(c, r - 1) && !spiked.has(c + ',' + r);
  const runs = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (walk(c, r)) { let e = c; while (e + 1 < cols && walk(e + 1, r)) e++; runs.push({ r, a: c, b: e }); c = e; }
  const flat = runs.filter(x => x.b - x.a + 1 > R.maxFlat);
  for (const x of flat.slice(0, 4)) P.push(`flat floor at row ${x.r}, columns ${x.a}-${x.b} (${x.b - x.a + 1} tiles, max ${R.maxFlat}): break it with a step, a pit or a ledge`);
  if (flat.length > 4) P.push(`...and ${flat.length - 4} more flat floors`);
  const steps = new Set();
  for (const x of runs) for (const y of runs) {
    if (x === y || x.r === y.r || Math.abs(x.r - y.r) > 8) continue;
    if (y.a <= x.b + 4 && y.b >= x.b - 1) steps.add(x.b);          // x ends, y carries on at another height nearby
  }
  for (let w = 0; w + 40 <= cols; w += 4) {
    const n = [...steps].filter(c => c >= w && c < w + 40).length;
    if (n < R.minSteps) { P.push(`columns ${w}-${w + 39} have ${n} floor-height change${n === 1 ? '' : 's'} (need ${R.minSteps}): add steps, drops or ledges there`); break; }
  }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) {
    const ceil = (x) => solid(x, r) && !solid(x, r + 1) && x >= 0 && x < cols;
    if (!ceil(c)) continue; let e = c; while (e + 1 < cols && ceil(e + 1)) e++;
    if (e - c + 1 > R.maxCeiling) P.push(`straight ceiling at row ${r}, columns ${c}-${e} (${e - c + 1} tiles, max ${R.maxCeiling}): drop part of it, add an overhang or open it to the sky`);
    c = e;
  }

  // --- unique silhouette
  const mine = silhouette(def); let match = null;
  for (const o of others) { if (o.id === def.id) continue; const s = overlap(mine, silhouette(o)); if (!match || s > match.s) match = { id: `${o.id} (${o.title})`, s }; }
  if (match && match.s > R.maxSimilar) P.push(`the shape is ${Math.round(match.s * 100)}% like stage ${match.id} (max ${Math.round(R.maxSimilar * 100)}%): pick a different route shape`);
  if (match) info.push(`closest shape ${match.id} ${Math.round(match.s * 100)}%`);

  // --- difficulty: traps, sections, checkpoint, blind drops, careless runs
  const traps = def.traps.filter(t => t.kind !== 'shard'), kinds = new Set(traps.map(t => t.kind));
  if (traps.length < R.minTraps) P.push(`${traps.length} traps (need ${R.minTraps}+): add more`);
  if (kinds.size < R.minKinds) P.push(`${kinds.size} trap kinds (${[...kinds].join(', ')}; need ${R.minKinds}+): mix in other kinds`);
  sol.solution.forEach((st, i) => { if (st[1].includes('J') && !/^x[<>]=/.test(String(st[0])) && !(i > 0 && sol.solution[i - 1][1].includes('J')))
    P.push(`the jump at step ${i} waits for "${st[0]}": key every jump on x>= or x<= so its take-off window can be measured`); });

  // the trap fires where it is: its trigger zone sits on, or right next to, the trap
  for (const t of traps) {
    const z = t.trig && t.trig.zone; if (!z || t.kind === 'lava' || t.kind === 'wall') continue;   // lava and spike walls fill the stage
    let b = t.rect || (t.at && [t.at[0], t.at[1], 1, 1]); if (!b) continue;
    if (t.move) { const [mx, my] = t.move; b = [Math.min(b[0], b[0] + mx), Math.min(b[1], b[1] + my), b[2] + Math.abs(mx), b[3] + Math.abs(my)]; }   // a moving block is a trap along its whole path
    const gx = Math.max(0, b[0] - (z[0] + z[2]), z[0] - (b[0] + b[2])), gy = Math.max(0, b[1] - (z[1] + z[3]), z[1] - (b[1] + b[3]));
    const shot = t.kind === 'rocket' || t.kind === 'saw', vertical = t.kind === 'rocket' && (t.dir === 'up' || t.dir === 'down');
    const gap = shot ? (vertical ? gy : gx) : Math.max(gx, gy), max = shot ? R.triggerShot : R.triggerNear;
    if (gap > max) P.push(`${t.id} (${t.kind}) fires from a trigger ${gap} tiles away (max ${max}): move its zone onto the trap, so it fires when the player reaches it, not before`);
  }
  // pop-up spikes come out the instant they fire (no spring moment)
  for (const t of traps) if (t.kind === 'popup' && !t.instant && !t.period && !t.reverse && !t.burst && t.style !== 'flame')
    P.push(`${t.id} (pop-up spikes) has a spring moment: turn on Instant so the spikes are out the moment they fire`);

  const win = playThrough(def, sol.solution);
  if (!win.won) { P.push('the winning run does not win within ' + R.maxT + ' s'); return { problems: P, summary: '' }; }
  const rt = route(win.trail), L = rt.length;
  info.push(`route ${Math.round(L)} tiles`);
  const nSec = Math.max(1, Math.round(L / R.section)), per = new Array(nSec).fill(0);
  for (const t of traps) {
    const pts = footprint(t); if (!pts.length) continue;
    let best = null; for (const p of pts) { const n = rt.nearest(p); if (!best || n.d < best.d) best = n; }
    per[Math.min(nSec - 1, Math.floor(best.at / L * nSec))]++;
  }
  per.forEach((n, i) => { if (n < R.perSection) { const k = rt.cum.findIndex(c => c >= (i + 0.5) * L / nSec); const [x, y] = win.trail[Math.max(0, k)];
    P.push(`route section ${i + 1} of ${nSec} (around column ${x | 0}, row ${y | 0}) has ${n} trap${n === 1 ? '' : 's'} (need ${R.perSection}): no rest longer than a screen`); } });
  info.push(`traps ${traps.length} (${kinds.size} kinds), per section ${per.join('/')}`);

  if (L > R.checkpointAfter) {
    if (!def.checkpoints.length) P.push(`the route is ${Math.round(L)} tiles long: add a checkpoint after the hardest middle section`);
    else if (!win.checkpoints.length) P.push('the winning run never reaches the checkpoint: put it on the route (stand on its tile)');
    else { const at = rt.cum[win.checkpoints[0]] / L; info.push(`checkpoint at ${Math.round(at * 100)}%`);
      if (at < R.checkpointAt[0] || at > R.checkpointAt[1]) P.push(`the checkpoint is ${Math.round(at * 100)}% along the route: put it between ${R.checkpointAt[0] * 100}% and ${R.checkpointAt[1] * 100}%, after a hard section`); }
  }

  for (const a of win.airs) {
    const [x, y] = a.to, v = a.view;
    if (x < v.x || x > v.x + v.w || y < v.y + 0.5 || y > v.y + v.h - 0.5)
      P.push(`blind drop: leaving the ground at column ${a.from[0].toFixed(1)}, row ${a.from[1].toFixed(1)}, the landing at column ${x.toFixed(1)}, row ${y.toFixed(1)} is off screen. Make the drop shorter or add a ledge on the way down`);
  }

  const deaths = [];
  (sol.naive || []).forEach((n, i) => {
    const run = Array.isArray(n) ? n : n.run, from = Array.isArray(n) ? null : n.from;
    const q = playThrough(def, run, from); if (!q.dead) return;          // "survives" is reported by retro-check itself
    const start = rt.nearest(q.trail[0] || def.player).at, end = rt.nearest(q.trail.at(-1)).at;
    deaths.push({ i, at: end / L, pos: q.trail.at(-1) });
    if ((end - start) / L > R.naiveMax) P.push(`careless run ${i} gets ${Math.round((end - start) / L * 100)}% along the route before dying (max ${R.naiveMax * 100}%): a trap earlier on should catch it`);
  });
  const places = [];
  for (const d of deaths) if (!places.some(p => Math.hypot(p[0] - d.pos[0], p[1] - d.pos[1]) < R.naiveApart)) places.push(d.pos);
  if (places.length < R.naivePlaces) P.push(`careless runs die in ${places.length} place${places.length === 1 ? '' : 's'} (need ${R.naivePlaces}+, ${R.naiveApart}+ tiles apart): add careless runs that die at other traps (a run can start at a checkpoint: { from: [col, row], run: [...] })`);
  info.push('careless deaths at ' + deaths.map(d => Math.round(d.at * 100) + '%').join('/'));

  return { problems: P, summary: info.join('; ') };
}
