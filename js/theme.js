// Theme system (brief step 1): every color on screen comes from here.
// Loads the per-world role palettes and hands out the active one. Nothing
// else in the codebase should contain a hex color for game-world content.

import { WORLD_PALETTES, FONTS } from './data/worldPalettes.js';

export { FONTS };

export const DEFAULT_WORLD = 'dusk';

/** Full role->hex map for a world id ('dusk'|'ember'|'toxic'|'frost'|'dawn'|'mirage'|'echo'|'storm'|'foundry'|'clockwork'|'marsh'|'cavern'|'labyrinth'|'carnival'|'orchard'|'harbor'|'museum'|'library'|'void'). */
export function getTheme(worldId) {
  return WORLD_PALETTES[worldId] || WORLD_PALETTES[DEFAULT_WORLD];
}

export function worldIds() {
  return Object.keys(WORLD_PALETTES);
}
