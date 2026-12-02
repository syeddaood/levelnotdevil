// Brief 1.5: "Write a dev report ... that ranks stages by quit rate and
// average deaths. Any stage averaging more than 25 deaths, or where more
// than 30% of players quit, gets redesigned."
//
// The stats this reads only exist in a real player's browser (js/stageStats.js
// persists to localStorage — there's no backend to pull them from). To run
// this report: open the game, play a while, then in the console run
// copy(JSON.stringify(exportStageStats())) and save that as
// dev-data/stage-stats.json (gitignored — it's real play data, not code).
//
// Run: npm run stage-report [path-to-stats.json]

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PATH = join(__dirname, '..', 'dev-data', 'stage-stats.json');
const path = process.argv[2] || DEFAULT_PATH;

const DEATH_LIMIT = 25;
const QUIT_RATE_LIMIT = 0.3;

if (!existsSync(path)) {
  console.log(`No stats file at ${path}.`);
  console.log('This report reads real play data exported from a browser session —');
  console.log('see the comment at the top of scripts/stage-report.mjs for how to get one.');
  process.exit(0);
}

const stats = JSON.parse(readFileSync(path, 'utf8'));

const rows = Object.entries(stats).map(([num, s]) => {
  const attempts = s.attempts || 0;
  const avgDeaths = attempts ? s.deaths / attempts : 0;
  const quitRate = attempts ? s.quits / attempts : 0;
  const clearRate = attempts ? s.clears / attempts : 0;
  const avgClearTime = s.clearTimeMs?.length
    ? s.clearTimeMs.reduce((a, b) => a + b, 0) / s.clearTimeMs.length / 1000
    : null;
  const redesign = avgDeaths > DEATH_LIMIT || quitRate > QUIT_RATE_LIMIT;
  return { num, attempts, deaths: s.deaths, avgDeaths, quitRate, clearRate, avgClearTime, deathsByTrap: s.deathsByTrap, redesign };
});

rows.sort((a, b) => (b.redesign - a.redesign) || (b.quitRate - a.quitRate) || (b.avgDeaths - a.avgDeaths));

if (!rows.length) {
  console.log('Stats file is empty — no attempts recorded yet.');
  process.exit(0);
}

console.log('stage  attempts  deaths  avgDeaths  quitRate  clearRate  avgClearTime  flag');
rows.forEach(r => {
  console.log(
    `${r.num.padEnd(6)} ${String(r.attempts).padStart(8)}  ${String(r.deaths).padStart(6)}  ` +
    `${r.avgDeaths.toFixed(1).padStart(9)}  ${(r.quitRate * 100).toFixed(0).padStart(7)}%  ` +
    `${(r.clearRate * 100).toFixed(0).padStart(8)}%  ${(r.avgClearTime != null ? r.avgClearTime.toFixed(1) + 's' : '—').padStart(12)}  ` +
    `${r.redesign ? 'REDESIGN' : ''}`
  );
});

const flagged = rows.filter(r => r.redesign);
console.log(`\n${flagged.length} of ${rows.length} stage(s) flagged for redesign ` +
  `(avg deaths > ${DEATH_LIMIT}, or quit rate > ${QUIT_RATE_LIMIT * 100}%).`);
flagged.forEach(r => {
  const topCause = Object.entries(r.deathsByTrap || {}).sort((a, b) => b[1] - a[1])[0];
  console.log(`  ${r.num}: ${r.avgDeaths.toFixed(1)} avg deaths, ${(r.quitRate * 100).toFixed(0)}% quit rate` +
    (topCause ? ` — most deaths to "${topCause[0]}" (${topCause[1]})` : ''));
});
