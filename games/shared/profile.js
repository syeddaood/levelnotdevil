// One player profile for every game: XP earned anywhere counts toward one site-wide level.
import { read, update, onChange } from './storage.js';

const NS = 'profile';
const EMPTY = { xp: 0, byGame: {}, badges: {} };

/** Total XP needed to reach `level` (level 1 = 0 XP, 2 = 100, 3 = 300, 4 = 600 ...). */
export const xpForLevel = level => 50 * level * (level - 1);
export const levelForXp = xp => Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * Math.max(0, xp)) / 100)) / 2));

function describe(p) {
  const level = levelForXp(p.xp);
  const from = xpForLevel(level), to = xpForLevel(level + 1);
  return {
    xp: p.xp,
    level,
    levelXp: p.xp - from,
    levelSize: to - from,
    progress: (p.xp - from) / (to - from),
    byGame: { ...p.byGame },
    badges: { ...p.badges }
  };
}

export function getProfile() {
  return describe(read(NS, EMPTY));
}

/** Give XP for something the player did in `slug`. Returns the new profile plus what changed. */
export function addXP(amount, slug) {
  const gained = Math.max(0, Math.min(2000, Math.round(Number(amount) || 0)));
  const before = levelForXp(read(NS, EMPTY).xp);
  const p = update(NS, EMPTY, cur => {
    cur.xp += gained;
    if (slug) cur.byGame[slug] = (cur.byGame[slug] || 0) + gained;
  });
  const after = describe(p);
  return { ...after, gained, leveledUp: after.level > before };
}

/** Award a badge once. Returns true the first time. */
export function award(id, { name = id, slug = null } = {}) {
  let isNew = false;
  update(NS, EMPTY, cur => {
    if (!cur.badges[id]) { cur.badges[id] = { name, slug, at: Date.now() }; isNew = true; }
  });
  return isNew;
}

export const hasBadge = id => !!read(NS, EMPTY).badges[id];
export const onProfileChange = cb => onChange(NS, () => cb(getProfile()));
