// Brief 2.4 "daily challenge + streak counter": one existing stage, picked
// deterministically from today's date (everyone gets the same stage/twist
// on a given day — the seed is the date string, stable all day), with a
// twist layered on top. Reuses two mechanics the engine already has a knob
// for (world.ctrlInvert, world.speedMul — both already used by in-level
// traps) plus one small new flag (world.dailyHazardShards, see physics.js)
// for "shards bite". None of these touch the level's proven-solvable
// geometry, only how the player moves/scores through it, and only for the
// duration of this one run.

import { LEVELS, SECRET_INDEX } from './levels.js';
import { mulberry32 } from './config.js';
import { meta, world } from './state.js';
import { gotoLevel } from './world.js';
import { recordDailyResult, getDailyStreak, getLastDailyDate } from './progress.js';
import { retroTwistOk } from './retro/play.js';

export const TWISTS = [
  { id: 'mirrored', label: 'MIRRORED CONTROLS', apply: () => { world.ctrlInvert = !world.ctrlInvert; } },
  { id: 'faster', label: 'EVERYTHING MOVES FASTER', apply: () => { world.speedMul = (world.speedMul || 1) * 1.25; } },
  { id: 'onehit-shards', label: 'SHARDS BITE', apply: () => { world.dailyHazardShards = true; } },
];

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function candidateIndices() {
  return LEVELS.map((_, i) => i).filter(i => i !== SECRET_INDEX);
}

/** Same stage + twist for everyone on a given calendar day. */
export function dailyPick(dateKey = todayKey()) {
  const rng = mulberry32(hashStr(dateKey));
  const candidates = candidateIndices();
  let pick = Math.floor(rng() * candidates.length);
  const twist = TWISTS[Math.floor(rng() * TWISTS.length)];
  // retro stages: skip ahead (deterministically) to one that is proven winnable with this twist
  for (let k = 0; k < candidates.length && !retroTwistOk(candidates[pick], twist.id); k++) pick = (pick + 1) % candidates.length;
  const levelIndex = candidates[pick];
  return { dateKey, levelIndex, twist };
}

export function isDailyActive() {
  return !!meta.daily;
}

export function currentDailyTwistLabel() {
  if (!meta.daily) return null;
  const twist = TWISTS.find(t => t.id === meta.daily.twistId);
  return twist ? twist.label : null;
}

export function hasPlayedToday() {
  return getLastDailyDate() === todayKey();
}

export function dailyStreak() {
  return getDailyStreak();
}

/** Called by world.js's buildLevel() after every rebuild, including every
 * mid-run respawn — buildLevel resets ctrlInvert/speedMul/dailyHazardShards
 * to their normal defaults first, then this reapplies the twist on top, so
 * dying doesn't quietly turn a daily run back into a normal one. */
export function applyDailyTwist() {
  if (!meta.daily) return;
  const twist = TWISTS.find(t => t.id === meta.daily.twistId);
  if (twist) twist.apply();
}

export function startDailyChallenge() {
  const { dateKey, levelIndex, twist } = dailyPick();
  meta.daily = { dateKey, levelIndex, twistId: twist.id };
  gotoLevel(levelIndex);
}

/** Called once the daily stage's real door is reached (main.js). Banks the
 * streak and clears daily mode; the caller is responsible for getting the
 * player back to the title screen afterward. */
export function finishDailyChallenge() {
  if (!meta.daily) return null;
  const { dateKey } = meta.daily;
  const outcome = recordDailyResult(dateKey);
  meta.daily = null;
  world.ctrlInvert = false;
  world.speedMul = 1;
  world.dailyHazardShards = false;
  return outcome;
}
