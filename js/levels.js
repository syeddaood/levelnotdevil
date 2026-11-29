// Loads the 45 stages (44 numbered + the secret "?") from the design data
// and exposes them as a flat, 0-indexed array: LEVELS[0]..LEVELS[43] are
// levels 1-44, LEVELS[44] is the secret level. Levels keep their numbers so
// existing save data (flat index -> unlocked/cleared) keeps working.

import { WORLDS, LEVELS_DATA, BONUS_LEVELS_DATA } from './data/levelsData.js';

export const SECRET_INDEX = 44;

export const LEVELS = LEVELS_DATA
  .slice()
  .sort((a, b) => (a.index === '?' ? Infinity : a.index) - (b.index === '?' ? Infinity : b.index))
  .map(raw => ({
    ...raw,
    i: raw.index === '?' ? SECRET_INDEX : raw.index - 1,
    boss: !!raw.boss,
    secret: raw.index === '?'
  }));

// Bonus stages (bigger-than-one-screen, scrolling levels). Kept separate from
// LEVELS so they never touch the 0-44 index math progress.js relies on; they
// have their own unlock rule (Dusk fully cleared) and their own save slice.
export const BONUS_LEVELS = BONUS_LEVELS_DATA.map(raw => ({ ...raw, bonus: true }));

export function getLevel(i) {
  return LEVELS[i];
}

export function getBonusLevel(id) {
  return BONUS_LEVELS.find(b => b.id === id);
}

/** The level currently being played, whichever kind it is. */
export function currentLevel(meta) {
  return meta.bonusId ? getBonusLevel(meta.bonusId) : LEVELS[meta.levelIndex];
}

export function worldMeta(worldId) {
  return WORLDS.find(w => w.id === worldId);
}

/** Levels belonging to a world, in level order. */
export function levelsInWorld(worldId) {
  return LEVELS.filter(l => l.world === worldId);
}

if (typeof window !== 'undefined') {
  window.LEVELS = LEVELS;
}
