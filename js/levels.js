// Loads the 45 stages (44 numbered + the secret "?") from the design data
// and exposes them as a flat, 0-indexed array: LEVELS[0]..LEVELS[43] are
// levels 1-44, LEVELS[44] is the secret level. Levels keep their numbers so
// existing save data (flat index -> unlocked/cleared) keeps working.
//
// Each world is 4 doors' worth of stages — Door A (5), Door B (5), then one
// big "Hell Gate" stage combining the world's ideas (level 11 of that world).
// Hell Gates are regular levels in this sequence, not a separate unlockable
// tier — they just happen to be bigger (`cols`/`rows`/`camera` set) and use
// several traps at once (`traps` is an array there instead of one `trap`).

import { WORLDS, LEVELS_DATA } from './data/levelsData.js';
import { RETRO_LEVELS } from './retro/levels.js';

// The retro redesign (js/retro/) replaces every stage's layout and traps; the
// map, title card and stats read the stage name, door and hint from it.
function retroMeta(raw) {
  const r = RETRO_LEVELS.find(s => s.id === String(raw.num === '?' || raw.index === '?' ? '?' : raw.num));
  if (!r) return {};
  const k = r.id === '?' ? 0 : +r.id.split('-')[1];
  const kicker = r.id === '?' ? 'SECRET' : k === 11 ? 'HELL GATE' : `${r.door} · ${k <= 5 ? k : k - 5}/5`;
  return { title: r.title, kicker, hint: r.hint };
}

export const SECRET_INDEX = 44;

// Worlds still being built: their stages never reach the map, the daily or the shard total.
// New stages go after "?" in the LDtk project, because saves and RETRO_LEVELS go by position.
export const HIDDEN_WORLDS = new Set(['dawn']);

export const LEVELS = LEVELS_DATA
  .filter(raw => !HIDDEN_WORLDS.has(raw.world))
  .sort((a, b) => (a.index === '?' ? Infinity : a.index) - (b.index === '?' ? Infinity : b.index))
  .map(raw => ({
    ...raw,
    ...retroMeta(raw),
    i: raw.index === '?' ? SECRET_INDEX : raw.index - 1,
    boss: !!raw.hell,       // "Hell Gate" stage — map node + hazard-colored kicker
    secret: raw.index === '?'
  }));

export function getLevel(i) {
  return LEVELS[i];
}

export function currentLevel(meta) {
  if (meta.custom) return meta.custom.lvl;   // a stage from the stage builder
  return LEVELS[meta.levelIndex];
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
