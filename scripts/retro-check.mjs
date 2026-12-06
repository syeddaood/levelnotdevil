// Checks every retro stage (npm run retro-check):
//  1. the recorded winning run wins and collects the stage's shards
//  2. every recorded careless ("naive") run dies to a trap
//  3. every jump in the winning run has a take-off window of at least MIN_WINDOW tiles
// Exit code 1 on any failure, so it can run in CI.
import { Engine as E } from '../js/retro/engine.js';
import { RETRO_LEVELS } from '../js/retro/levels.js';
import { SOLUTIONS } from '../js/retro/solutions.js';
import { TRAP_TESTS } from './retro-trap-tests.mjs';

const MIN_WINDOW = 0.9;
const only = process.argv[2];
let fails = 0;

// story stages, then the test stages for trap kinds no story stage uses yet
const ALL = [...RETRO_LEVELS.map(d => [d, SOLUTIONS[d.id]]), ...Object.values(TRAP_TESTS).map(t => [t.def, t])];
for (const [d, sol] of ALL) {
  if (only && d.id !== only) continue;
  const problems = [];
  if (!sol) { console.log(d.id.padEnd(5), 'NO SOLUTION'); fails++; continue; }
  const r = E.runScript(d, sol.solution);
  const shards = d.traps.filter(t => t.kind === 'shard' && !/bait/i.test(t.pattern || '')).length;
  if (!r.won) problems.push(`solution does not win (${JSON.stringify(r.killer)} at x=${r.x}, y=${r.y})`);
  else if (r.shards < shards) problems.push(`solution collects ${r.shards}/${shards} shards`);
  sol.naive.forEach((n, i) => { const q = E.runScript(d, n); if (!q.dead) problems.push(`naive run ${i} survives`); });
  // jump windows
  const windows = [];
  sol.solution.forEach((st, i) => {
    if (typeof st[0] !== 'string' || !/^x[<>]=/.test(st[0]) || !st[1].includes('J')) return;
    const base = parseFloat(st[0].slice(3)); let lo = 0, hi = 0;
    const tryAt = o => E.runScript(d, sol.solution.map((x, k) => k === i ? [st[0].slice(0, 3) + (base + o).toFixed(2), x[1]] : x)).won;
    for (let o = -0.05; o >= -1.5; o -= 0.05) { if (tryAt(o)) lo = o; else break; }
    for (let o = 0.05; o <= 1.5; o += 0.05) { if (tryAt(o)) hi = o; else break; }
    windows.push(+(hi - lo).toFixed(2));
    if (hi - lo < MIN_WINDOW - 1e-6) problems.push(`jump at ${st[0]} has a ${(hi - lo).toFixed(2)}-tile window`);
  });
  if (problems.length) fails++;
  console.log(d.id.padEnd(5), problems.length ? 'FAIL ' + problems.join('; ') : `ok  (${r.time}s, ${sol.naive.length} careless runs die, jump windows ${windows.join('/') || '-'})`);
}
console.log(fails ? `\n${fails} stage(s) failed` : '\nall stages pass');
process.exit(fails ? 1 : 0);
