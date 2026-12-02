// Brief 2.4 cosmetic unlocks: death-fragment colors, door glow styles, trail
// particles — reasons to come back once a level's already been cleared.
// Deliberately does NOT touch the player sprite itself (brief: "must not
// change the player sprite"). Unlock conditions are derived live from
// existing shard/clear totals, not a separately-tracked flag — same pattern
// as progress.js's noHintsAchievement, so there's nothing to desync.

import { totalShards, isVoidUnlocked, clearedCount, getCosmeticChoice, setCosmeticChoice } from './progress.js';

export const FRAGMENT_COLORS = [
  { id: 'default', label: 'DEFAULT', color: null, unlocked: () => true },
  { id: 'ember', label: 'EMBER', color: '#FF6A3D', unlocked: () => totalShards() >= 15 },
  { id: 'toxic', label: 'TOXIN', color: '#E04BFF', unlocked: () => totalShards() >= 45 },
  { id: 'frost', label: 'FROST', color: '#7CF0FF', unlocked: () => totalShards() >= 90 },
  { id: 'void', label: 'VOID', color: '#FFD84D', unlocked: () => isVoidUnlocked() },
];

export const DOOR_GLOWS = [
  { id: 'default', label: 'DEFAULT', unlocked: () => true },
  { id: 'pulse', label: 'PULSE', unlocked: () => clearedCount() >= 5 },
  { id: 'sparkle', label: 'SPARKLE', unlocked: () => clearedCount() >= 20 },
  { id: 'rainbow', label: 'RAINBOW', unlocked: () => clearedCount() >= 44 },
];

export const TRAILS = [
  { id: 'none', label: 'NONE', color: null, unlocked: () => true },
  { id: 'dust', label: 'DUST', color: '#C9B896', unlocked: () => clearedCount() >= 3 },
  { id: 'ember', label: 'EMBER', color: '#FF6A3D', unlocked: () => totalShards() >= 30 },
  { id: 'frost', label: 'FROST', color: '#7CF0FF', unlocked: () => totalShards() >= 75 },
  { id: 'void', label: 'VOID', color: '#C9A8FF', unlocked: () => isVoidUnlocked() },
];

const CATEGORIES = { fragment: FRAGMENT_COLORS, doorGlow: DOOR_GLOWS, trail: TRAILS };

function unlockedOf(category) {
  return CATEGORIES[category].filter(o => o.unlocked());
}

function activeOption(category) {
  const unlockedList = unlockedOf(category);
  const choice = getCosmeticChoice(category);
  return unlockedList.find(o => o.id === choice) || unlockedList[0];
}

/** The chunk/particle fill color to use for death fragments, or null to fall
 * back to the active world theme's actor/player role (the default). */
export function activeFragmentColor() {
  return activeOption('fragment').color;
}

/** 'default'|'pulse'|'sparkle'|'rainbow' — which extra flourish to draw
 * around the real exit door (never the fake/decoy ones — see render.js). */
export function activeDoorGlowId() {
  return activeOption('doorGlow').id;
}

/** The trail-particle color to emit behind the player while moving, or null
 * for no trail at all (the default). */
export function activeTrailColor() {
  return activeOption('trail').color;
}

/** For the settings panel: the current pick's label plus how many further
 * options in this category are still locked. */
export function cosmeticRowState(category) {
  const list = CATEGORIES[category];
  const unlockedList = unlockedOf(category);
  return { label: activeOption(category).label, lockedCount: list.length - unlockedList.length };
}

/** Steps the current pick to the next/previous UNLOCKED option in a
 * category (locked ones aren't selectable, so they're skipped over). */
export function cycleCosmetic(category, dir) {
  const unlockedList = unlockedOf(category);
  if (!unlockedList.length) return;
  let idx = unlockedList.findIndex(o => o.id === getCosmeticChoice(category));
  if (idx < 0) idx = 0;
  idx = (idx + dir + unlockedList.length) % unlockedList.length;
  setCosmeticChoice(category, unlockedList[idx].id);
}
