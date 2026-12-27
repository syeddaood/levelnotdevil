// Persistent unlock / clear / shard state for the world map.
// Same localStorage key as before the redesign — old saves (unlocked +
// cleared, no shardsByLevel) load fine; shardsByLevel just defaults empty.

import { LEVELS, SECRET_INDEX, nextStage } from './levels.js';

const KEY = 'til-map-v1';
const LAST_INDEX = LEVELS.length - 1;
export const SHARDS_TO_UNLOCK_VOID = 594;
const SHARDS_BEFORE_WORLD_5 = 132;    // the secret stage opened at this total until World 5 launched
const SHARDS_BEFORE_WORLD_6 = 165;    // ...and at this total until World 6 launched
const LAST_BEFORE_NEW_WORLD = [43, 55, 66, 77, 88, 99, 110, 121, 132, 143, 154, 165, 176, 187]; // 4-11 to 17-11, where saves from before Worlds 5 to 18 stop

function defaultCosmetics() {
  return { fragment: 'default', doorGlow: 'default', trail: 'none' };
}

function defaultDaily() {
  return { lastDate: null, streak: 0 };
}

function defaults() {
  return {
    unlocked: 0, cleared: [], shardsByLevel: {}, introSeen: false, totalDeaths: 0,
    bestByLevel: {}, skipped: [], hintsEnabled: true, hintsUsed: false,
    cosmetics: defaultCosmetics(), daily: defaultDaily(), voidOpen: false, voidAt: SHARDS_TO_UNLOCK_VOID
  };
}

const indexList = v => (Array.isArray(v) ? v.map(Number).filter(n => n >= 0) : []);
const sumShards = byLevel => Object.values(byLevel || {}).reduce((a, b) => a + (b | 0), 0);

/** A save from before a world launched stops at the last Hell Gate; if that stage is done, the new world's first stage is open. */
function loadUnlocked(data) {
  let u = Math.max(0, Math.min(LAST_INDEX, data.unlocked | 0));
  const done = [...indexList(data.cleared), ...indexList(data.skipped)];
  for (const last of LAST_BEFORE_NEW_WORLD) if (done.includes(last)) u = Math.max(u, nextStage(last) ?? u);
  return u;
}

/** Whoever had opened the secret stage keeps it when a new world raises the total.
 * Saves from before World 5 have no voidOpen; saves from before World 6 have no voidAt. */
function loadVoidOpen(data) {
  if (data.voidOpen === true || indexList(data.cleared).includes(SECRET_INDEX)) return true;
  const openedAt = typeof data.voidOpen !== 'boolean' ? SHARDS_BEFORE_WORLD_5
    : Number.isFinite(data.voidAt) ? data.voidAt : SHARDS_BEFORE_WORLD_6;
  return sumShards(data.shardsByLevel) >= openedAt;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const data = JSON.parse(raw);
    return {
      unlocked: loadUnlocked(data),
      cleared: indexList(data.cleared),
      shardsByLevel: (data.shardsByLevel && typeof data.shardsByLevel === 'object') ? data.shardsByLevel : {},
      introSeen: !!data.introSeen,
      totalDeaths: Math.max(0, data.totalDeaths | 0),
      bestByLevel: (data.bestByLevel && typeof data.bestByLevel === 'object') ? data.bestByLevel : {},
      skipped: indexList(data.skipped),
      hintsEnabled: data.hintsEnabled !== false, // default true (on) unless explicitly turned off
      hintsUsed: !!data.hintsUsed,
      cosmetics: (data.cosmetics && typeof data.cosmetics === 'object')
        ? { ...defaultCosmetics(), ...data.cosmetics }
        : defaultCosmetics(),
      daily: (data.daily && typeof data.daily === 'object')
        ? { lastDate: typeof data.daily.lastDate === 'string' ? data.daily.lastDate : null, streak: Math.max(0, data.daily.streak | 0) }
        : defaultDaily(),
      voidOpen: loadVoidOpen(data),
      voidAt: SHARDS_TO_UNLOCK_VOID
    };
  } catch {
    return defaults();
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* ignore quota */ }
}

export const progress = load();

export function totalShards() {
  return sumShards(progress.shardsByLevel);
}

export function shardsFor(i) {
  return progress.shardsByLevel[i] | 0;
}

export function isVoidUnlocked() {
  return progress.voidOpen || totalShards() >= SHARDS_TO_UNLOCK_VOID;
}

export function isUnlocked(i) {
  if (i === SECRET_INDEX) return isVoidUnlocked();
  return i <= progress.unlocked;
}

export function isCleared(i) {
  return progress.cleared.includes(i);
}

/** Total levels cleared so far (may include the secret level) — used as a
 * prestige milestone for cosmetic unlocks (js/cosmetics.js). */
export function clearedCount() {
  return progress.cleared.length;
}

export function isSkipped(i) {
  return progress.skipped.includes(i) && !isCleared(i);
}

/** Brief 2.2's "Skip stage" (10 deaths this session): unlocks the next
 * level without marking this one cleared, so the map shows a hollow node
 * and it's still replayable later for its shards. */
export function markSkipped(i) {
  if (!progress.skipped.includes(i)) {
    progress.skipped.push(i);
    save(progress);
  }
  unlockAfter(i);
}

export function areHintsEnabled() {
  return progress.hintsEnabled;
}

export function setHintsEnabled(on) {
  progress.hintsEnabled = !!on;
  save(progress);
}

/** Brief 2.2: "Achievements note 'no hints used'." No separate achievements
 * panel exists, so this is surfaced as a small badge wherever deaths/shards
 * already are (title screen footer) — true only once the player has
 * actually cleared something while hints were never shown. */
export function noteHintUsed() {
  if (!progress.hintsUsed) {
    progress.hintsUsed = true;
    save(progress);
  }
}

export function noHintsAchievement() {
  return !progress.hintsUsed && progress.cleared.length > 0;
}

/** Raw storage for the brief 2.4 cosmetic picks (fragment color, door glow
 * style, trail). Unlock rules and the option catalog live in cosmetics.js —
 * this is just the save-file slot, same split as hintsEnabled above. */
export function getCosmeticChoice(category) {
  return progress.cosmetics[category];
}

export function setCosmeticChoice(category, id) {
  progress.cosmetics[category] = id;
  save(progress);
}

/** 'YYYY-MM-DD' the player last completed the daily challenge on, or null —
 * js/daily.js uses this to show "already done today" vs. a fresh run. */
export function getLastDailyDate() {
  return progress.daily.lastDate;
}

export function getDailyStreak() {
  return progress.daily.streak;
}

function isNextCalendarDay(prevKey, curKey) {
  const prev = new Date(prevKey + 'T00:00:00');
  const cur = new Date(curKey + 'T00:00:00');
  return Math.round((cur - prev) / 86400000) === 1;
}

/** Banks a daily-challenge clear against the streak. Finishing the SAME
 * day's challenge twice in a row doesn't double-count; any gap of more
 * than one calendar day since the last clear resets the streak to 1
 * instead of continuing it. */
export function recordDailyResult(dateKey) {
  if (progress.daily.lastDate === dateKey) {
    return { streak: progress.daily.streak, alreadyDoneToday: true };
  }
  const continued = progress.daily.lastDate && isNextCalendarDay(progress.daily.lastDate, dateKey);
  progress.daily.streak = continued ? progress.daily.streak + 1 : 1;
  progress.daily.lastDate = dateKey;
  save(progress);
  return { streak: progress.daily.streak, alreadyDoneToday: false };
}

/** Opens the stage after i in story order. */
function unlockAfter(i) {
  const next = nextStage(i);
  if (next !== null && next > progress.unlocked) {
    progress.unlocked = next;
    save(progress);
  }
}

/** Unlock every level on the world map, for playtesting. */
export function unlockAll() {
  progress.unlocked = LAST_INDEX;
  progress.shardsByLevel = {};
  progress.cleared = [];
  for (const { i, secret } of LEVELS) if (!secret) { progress.shardsByLevel[i] = 3; progress.cleared.push(i); }
  save(progress);
}

export function markCleared(i) {
  if (!progress.cleared.includes(i)) {
    progress.cleared.push(i);
    save(progress);
  }
  unlockAfter(i);
}

/** Records the best shard count collected+banked for a level (0-3, never excludes the secret level's own total). */
export function addShards(i, count) {
  if (i === SECRET_INDEX) return;
  const n = Math.max(0, Math.min(3, count | 0));
  if (n > (progress.shardsByLevel[i] | 0)) {
    progress.shardsByLevel[i] = n;
    save(progress);
  }
}

/** {timeMs, deaths} for a level's best clear so far, or null if never cleared. */
export function getBest(i) {
  const b = progress.bestByLevel[i];
  return b ? { timeMs: b.timeMs, deaths: b.deaths } : null;
}

export function formatBest(i) {
  const b = getBest(i);
  if (!b) return '--:--';
  const s = Math.max(0, Math.round(b.timeMs / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Records a clear's time (ms) and death count (deaths since this attempt
 * started, not lifetime) against a level's personal bests, improving each
 * independently. Returns which ones just improved, for the "NEW BEST" flash. */
export function recordClearResult(i, timeMs, deaths) {
  const prev = progress.bestByLevel[i];
  const newBestTime = !prev || timeMs < prev.timeMs;
  const newBestDeaths = !prev || deaths < prev.deaths;
  progress.bestByLevel[i] = {
    timeMs: prev ? Math.min(prev.timeMs, timeMs) : timeMs,
    deaths: prev ? Math.min(prev.deaths, deaths) : deaths
  };
  save(progress);
  return { newBestTime, newBestDeaths };
}

/** First launch only: the intro cutscene plays once, then title screen
 * takes over as the "returning players skip straight here" gateway. */
export function hasSeenIntro() {
  return progress.introSeen;
}

export function markIntroSeen() {
  if (!progress.introSeen) {
    progress.introSeen = true;
    save(progress);
  }
}

/** All-time death count across every level, for the title screen footer. */
export function totalDeaths() {
  return progress.totalDeaths;
}

export function recordDeath() {
  progress.totalDeaths++;
  save(progress);
}

/** Where the title screen's PLAY button resumes: the furthest unlocked
 * level, same position the map would land on by default. */
export function continueIndex() {
  return progress.unlocked;
}

/** Title screen's Settings panel: a full wipe back to a brand-new save,
 * including the intro (it plays again next load, same as a first visit). */
export function resetProgress() {
  progress.unlocked = 0;
  progress.cleared = [];
  progress.shardsByLevel = {};
  progress.introSeen = false;
  progress.totalDeaths = 0;
  progress.bestByLevel = {};
  progress.skipped = [];
  progress.hintsEnabled = true;
  progress.hintsUsed = false;
  progress.cosmetics = defaultCosmetics();
  progress.daily = defaultDaily();
  progress.voidOpen = false;
  progress.voidAt = SHARDS_TO_UNLOCK_VOID;
  save(progress);
}

if (typeof window !== 'undefined') {
  // Dev console helper — see window.gotoLevel / window.unlockAll for the
  // same pattern. Replays the intro on the next load without touching any
  // other saved progress.
  window.replayIntro = function replayIntro() {
    progress.introSeen = false;
    save(progress);
    location.reload();
  };
}

if (typeof window !== 'undefined') {
  window.unlockAll = unlockAll;
}
