// Per-stage play analytics (brief 1.5: "find the stages that are
// effectively impossible"). Local-only, like the rest of this game's save
// data — there's no backend, so "sent to analytics if the game has any"
// doesn't apply here. Persisted to localStorage; exportStageStats() (also
// on window, for the console) hands back the JSON a developer can drop into
// dev-data/stage-stats.json for `npm run stage-report` to read.
//
// "Cause" is attributed at the level, not the exact hazard instance: nearly
// every level has exactly one trap type, so recording the level's own
// trap list against each death gives a useful "which trap" breakdown
// without threading a cause string through every die() call site in
// physics.js/traps.js.

const KEY = 'impossible-levels-stage-stats-v1';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function save(stats) {
  try { localStorage.setItem(KEY, JSON.stringify(stats)); } catch { /* ignore */ }
}

let stats = load();
let active = null; // { num, traps, startedAt }

// Brief 2.2's hint ladder counts deaths "in the current session" — reset on
// a fresh page load, NOT persisted, and NOT reset between retries of the
// same stage (unlike the per-attempt counter in state.js's meta). Separate
// from the lifetime `stats[num].deaths` above on purpose.
const sessionDeaths = {};

export function recordSessionDeath(num) {
  sessionDeaths[num] = (sessionDeaths[num] || 0) + 1;
  return sessionDeaths[num];
}

export function sessionDeathsFor(num) {
  return sessionDeaths[num] || 0;
}

function entry(num) {
  if (!stats[num]) {
    stats[num] = { attempts: 0, deaths: 0, deathsByTrap: {}, clears: 0, quits: 0, clearTimeMs: [] };
  }
  return stats[num];
}

/** Call when the player enters a level from the map/title (not on every
 * death-respawn within the same attempt — recordDeath covers those). */
export function recordAttempt(num, traps) {
  noteLeavingLevel(); // leaving whatever level was active without clearing it counts as a quit there
  entry(num).attempts++;
  active = { num, traps: traps || [], startedAt: Date.now() };
  save(stats);
}

export function recordDeath(num) {
  const e = entry(num);
  e.deaths++;
  const traps = active && active.num === num ? active.traps : [];
  const key = traps.length ? traps.join('+') : 'unknown';
  e.deathsByTrap[key] = (e.deathsByTrap[key] || 0) + 1;
  save(stats);
}

export function recordClear(num, timeMs) {
  const e = entry(num);
  e.clears++;
  e.clearTimeMs.push(timeMs);
  if (active && active.num === num) active = null;
  save(stats);
}

/** Leaving a level (map/title/tab close) while it was the active attempt
 * and never cleared counts as a quit on that stage. */
export function noteLeavingLevel() {
  if (active) {
    entry(active.num).quits++;
    save(stats);
  }
  active = null;
}

export function exportStageStats() {
  return JSON.parse(JSON.stringify(stats));
}

export function resetStageStats() {
  stats = {};
  active = null;
  save(stats);
}

if (typeof window !== 'undefined') {
  window.exportStageStats = exportStageStats;
  window.addEventListener('beforeunload', noteLeavingLevel);
}
