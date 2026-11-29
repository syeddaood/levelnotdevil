// Persistent unlock / clear state for the world map.

import { LEVELS } from './levels.js';

const KEY = 'til-map-v1';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { unlocked: 0, cleared: [] };
    const data = JSON.parse(raw);
    return {
      unlocked: Math.max(0, Math.min(LEVELS.length - 1, data.unlocked | 0)),
      cleared: Array.isArray(data.cleared) ? data.cleared.map(Number).filter(n => n >= 0) : []
    };
  } catch {
    return { unlocked: 0, cleared: [] };
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* ignore quota */ }
}

export const progress = load();

export function isUnlocked(i) {
  return i <= progress.unlocked;
}

export function isCleared(i) {
  return progress.cleared.includes(i);
}

export function unlockThrough(i) {
  if (i > progress.unlocked) {
    progress.unlocked = Math.min(LEVELS.length - 1, i);
    save(progress);
  }
}

/** Unlock every level on the world map (for playtesting). */
export function unlockAll() {
  progress.unlocked = LEVELS.length - 1;
  save(progress);
}

export function markCleared(i) {
  if (!progress.cleared.includes(i)) {
    progress.cleared.push(i);
    save(progress);
  }
  unlockThrough(i + 1);
}

export function formatBest() {
  // Placeholder slot matching map chrome; deaths are tracked in meta.
  return '--:--';
}

if (typeof window !== 'undefined') {
  window.unlockAll = unlockAll;
}
