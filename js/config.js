// Global constants: canvas size, physics, tile scale, tuning knobs.
// All *color* values now come from the per-world palette (see theme.js /
// js/data/worldPalettes.js) instead of being hardcoded here — the one
// deliberate exception is SPRITE, the player glyph fill, which the brief
// requires to stay exactly as it was in every world.

export const W = 960;
export const H = 540;
export const G = 0.55;          // gravity (px/frame @60fps; scaled by dt)
export const JUMP = -11.5;      // jump impulse (px/frame velocity units @60fps)
export const SPEED = 3.4;       // max horizontal speed (px/frame @60fps)
export const PHYS_FPS = 60;     // reference rate for player movement scaling
export const PHYS_DT_MAX = 1 / 30; // clamp elapsed so one frame can't explode physics

// Design data is authored at 32px/tile on a 1280x720 board (see levelsData.js).
// We keep the existing 960x540 canvas (so physics/CSS stay untouched) and
// scale tiles down to match: 32 * SCALE = 24.
export const SCALE = W / 1280;  // 0.75
export const TILE = 32 * SCALE; // 24px per tile in-game

export const GATE_R_TOP = 8;        // top corner radius (gentle curve)
export const GATE_R_BOT = 2;        // bottom corner radius (near-square)
export const GATE_BACK_LAG = 10;    // px the back panel lags when fully shut
export const DOOR_SHUTTER_FRAMES = 48; // ~0.8s at 60fps
export const VANISH_ANIM_FRAMES = 18;  // ~300ms slide-out / fade (visual only)
export const VANISH_SLIDE = 28;        // px the tile slides down while vanishing
export const TRAVEL_GAP_SPEED = 2.5;   // default tiles/sec for traveling hole
export const JUMP_FLEE_SPEED = 11;     // px/frame exit tile+door flee on jump
export const SPRITE = '#FFFFFF';     // player silhouette — unthemed, same in every world

export const SP = 2.6;          // sprite pixel scale
export const SPX = SP * 0.9;    // rendered size of one sprite grid cell
export const PW = 16 * SP * 0.55; // player hitbox width
export const PH = 16 * SP * 0.9;  // player hitbox height

export const DOOR_W = 40;
export const DOOR_H = 56;
export const SPIKE_H = TILE * 0.5;   // floor spike height — half a tile, per design doc
export const COIN_R = 9;             // unused legacy bait-coin radius (kept for legacy/ reference)
export const SHARD_R = TILE * 0.22;  // pickup shard radius
export const SAW_R = 30 * SCALE;     // always-visible saw hazards: 60px design-diameter disc
export const PAD_BOOST = -12.3;      // bounce pad launch impulse — tuned for a ~6 tile rise
export const CRATE_SIZE = 40;        // unused legacy crate size (kept for legacy/ reference)

// Proximity AI for invisible / phase traps
export const TRAP_NEAR = 110;   // reveal when player within this distance
export const TRAP_FAR_MUL = 1.6; // re-hide beyond near * this (for phase traps)

// Small seeded PRNG - used to seed per-level background decoration (stars,
// ridge/hill silhouettes) so each level looks different but is stable on
// every visit (see render.js).
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
