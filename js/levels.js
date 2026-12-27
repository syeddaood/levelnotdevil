// Loads the 199 stages (198 numbered + the secret "?") and exposes them as a
// flat, 0-indexed array: LEVELS[0]..LEVELS[43] are worlds 1-4, LEVELS[44] is
// the secret level, LEVELS[45]..LEVELS[55] are world 5, LEVELS[56]..LEVELS[66]
// are world 6, LEVELS[67]..LEVELS[77] are world 7, LEVELS[78]..LEVELS[88]
// are world 8, LEVELS[89]..LEVELS[99] are world 9, LEVELS[100]..LEVELS[110] are world 10, LEVELS[111]..LEVELS[121] are world 11, LEVELS[122]..LEVELS[132] are world 12, LEVELS[133]..LEVELS[143] are world 13, LEVELS[144]..LEVELS[154] are world 14, LEVELS[155]..LEVELS[165] are world 15, LEVELS[166]..LEVELS[176] are world 16, LEVELS[177]..LEVELS[187] are world 17 and LEVELS[188]..LEVELS[198] are world 18. Levels keep their
// numbers so existing save data (flat index -> unlocked/cleared) keeps working;
// nextStage() / prevStage() give the story order, which skips the secret level.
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
export const HIDDEN_WORLDS = new Set();

const DESIGN_LEVELS = LEVELS_DATA
  .slice()
  .sort((a, b) => (a.index === '?' ? Infinity : a.index) - (b.index === '?' ? Infinity : b.index))
  .map(raw => ({
    ...raw,
    ...retroMeta(raw),
    i: raw.index === '?' ? SECRET_INDEX : raw.index - 1,
    boss: !!raw.hell,       // "Hell Gate" stage — map node + hazard-colored kicker
    secret: raw.index === '?'
  }));

// Worlds made after the redesign exist only as retro stages.
const RETRO_ONLY_LEVELS = RETRO_LEVELS
  .slice(SECRET_INDEX + 1)
  .filter(r => !HIDDEN_WORLDS.has(r.world))
  .map((r, k) => ({
    num: r.id,
    world: r.world,
    door: r.door === 'HELL GATE' ? 'hell_gate' : r.door,
    ...retroMeta({ num: r.id }),
    i: SECRET_INDEX + 1 + k,
    boss: r.door === 'HELL GATE',
    secret: false
  }));

export const LEVELS = [...DESIGN_LEVELS, ...RETRO_ONLY_LEVELS];

/** The stage after i in story order, or null after the last one (and after the secret stage). */
export function nextStage(i) {
  if (i === SECRET_INDEX) return null;
  const n = i + 1 === SECRET_INDEX ? i + 2 : i + 1;
  return n < LEVELS.length ? n : null;
}

/** The stage before i in story order, or null for the first one (and the secret stage). */
export function prevStage(i) {
  if (i === 0 || i === SECRET_INDEX) return null;
  return i - 1 === SECRET_INDEX ? i - 2 : i - 1;
}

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
