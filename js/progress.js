// Persistent unlock / clear / shard state for the world map.
// Same localStorage key as before the redesign — old saves (unlocked +
// cleared, no shardsByLevel) load fine; shardsByLevel just defaults empty.

import { LEVELS, SECRET_INDEX } from './levels.js';

const KEY = 'til-map-v1';
const NUM_LEVELS = LEVELS.length - 1; // 44 numbered levels (excludes secret)
export const SHARDS_TO_UNLOCK_VOID = 132;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { unlocked: 0, cleared: [], shardsByLevel: {}, bonusCleared: [], bonusShards: {} };
    const data = JSON.parse(raw);
    return {
      unlocked: Math.max(0, Math.min(NUM_LEVELS - 1, data.unlocked | 0)),
      cleared: Array.isArray(data.cleared) ? data.cleared.map(Number).filter(n => n >= 0) : [],
      shardsByLevel: (data.shardsByLevel && typeof data.shardsByLevel === 'object') ? data.shardsByLevel : {},
      bonusCleared: Array.isArray(data.bonusCleared) ? data.bonusCleared : [],
      bonusShards: (data.bonusShards && typeof data.bonusShards === 'object') ? data.bonusShards : {}
    };
  } catch {
    return { unlocked: 0, cleared: [], shardsByLevel: {}, bonusCleared: [], bonusShards: {} };
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* ignore quota */ }
}

export const progress = load();

export function totalShards() {
  return Object.values(progress.shardsByLevel).reduce((a, b) => a + (b | 0), 0);
}

export function shardsFor(i) {
  return progress.shardsByLevel[i] | 0;
}

export function isVoidUnlocked() {
  return totalShards() >= SHARDS_TO_UNLOCK_VOID;
}

export function isUnlocked(i) {
  if (i === SECRET_INDEX) return isVoidUnlocked();
  return i <= progress.unlocked;
}

export function isCleared(i) {
  return progress.cleared.includes(i);
}

export function unlockThrough(i) {
  const capped = Math.min(NUM_LEVELS - 1, i);
  if (capped > progress.unlocked) {
    progress.unlocked = capped;
    save(progress);
  }
}

/** Unlock every level (and the bonus tab) on the world map, for playtesting. */
export function unlockAll() {
  progress.unlocked = NUM_LEVELS - 1;
  progress.shardsByLevel = {};
  progress.cleared = [];
  for (let i = 0; i < NUM_LEVELS; i++) { progress.shardsByLevel[i] = 3; progress.cleared.push(i); }
  save(progress);
}

export function markCleared(i) {
  if (!progress.cleared.includes(i)) {
    progress.cleared.push(i);
    save(progress);
  }
  if (i !== SECRET_INDEX) unlockThrough(i + 1);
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

export function isWorldCleared(worldId) {
  return LEVELS.filter(l => l.world === worldId).every(l => isCleared(l.i));
}

export function isBonusCleared(id) {
  return progress.bonusCleared.includes(id);
}

export function bonusShardsFor(id) {
  return progress.bonusShards[id] | 0;
}

export function markBonusCleared(id, shardCount) {
  if (!progress.bonusCleared.includes(id)) progress.bonusCleared.push(id);
  const n = Math.max(0, Math.min(3, shardCount | 0));
  if (n > bonusShardsFor(id)) progress.bonusShards[id] = n;
  save(progress);
}

export function formatBest() {
  // Placeholder slot matching map chrome; deaths are tracked in meta.
  return '--:--';
}

if (typeof window !== 'undefined') {
  window.unlockAll = unlockAll;
}
