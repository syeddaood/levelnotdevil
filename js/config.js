// Global constants: canvas size, physics, survey-map palette, tuning knobs.

export const W = 960;
export const H = 540;
export const G = 0.55;          // gravity (px/frame @60fps; scaled by dt)
export const JUMP = -11.5;      // jump impulse (px/frame velocity units @60fps)
export const SPEED = 3.4;       // max horizontal speed (px/frame @60fps)
export const PHYS_FPS = 60;     // reference rate for player movement scaling
export const PHYS_DT_MAX = 1 / 30; // clamp elapsed so one frame can't explode physics

// Matches world-map intro (teal / acid / coral) — dark floors
export const BG = '#163A42';         // deep teal playfield
export const FLOOR = '#0E2430';      // dark slate terrain
export const FAKE = '#050D10';       // near-black collapse
export const SPIKE = '#FF6B4A';      // coral spike / orb
export const DOOR = '#D7F2E3';       // foam door fill (legacy / rim)
export const DOOR_EDGE = '#F3EFE2';  // door rim
export const GATE_FRONT = '#3B6EA5'; // shutter front panel
export const GATE_BACK = '#C8CDD3';  // shutter back panel (lags behind)
export const GATE_OPEN = '#0A1C24';  // empty doorway interior
export const GATE_R_TOP = 8;        // top corner radius (gentle curve)
export const GATE_R_BOT = 2;        // bottom corner radius (near-square)
export const GATE_BACK_LAG = 10;    // px the back panel lags when fully shut
export const DOOR_SHUTTER_FRAMES = 48; // ~0.8s at 60fps
export const VANISH_ANIM_FRAMES = 18;  // ~300ms slide-out / fade (visual only)
export const VANISH_SLIDE = 28;        // px the tile slides down while vanishing
export const TRAVEL_GAP_SPEED = 2.5;   // default tiles/sec for traveling hole
export const JUMP_FLEE_SPEED = 11;     // px/frame exit tile+door flee on jump
export const INK = '#D7F2E3';        // HUD / debris
export const SPRITE = '#050505';     // player silhouette
export const ACCENT = '#FF6B4A';     // death messages

export const VARIANTS = 15;     // trap combinations per level

export const SP = 2.6;          // sprite pixel scale
export const SPX = SP * 0.9;    // rendered size of one sprite grid cell
export const PW = 16 * SP * 0.55; // player hitbox width
export const PH = 16 * SP * 0.9;  // player hitbox height

export const DOOR_W = 40;
export const DOOR_H = 56;
export const SPIKE_H = 18;      // floor spike height
export const COIN_R = 9;        // collectible coin radius
export const COIN = '#E7F06A';  // coin fill
export const COIN_EDGE = '#C5D44A';
export const SPRING_BOOST = -18; // default spring launch (stronger than JUMP)
export const SPRING = '#7DCFB6';     // spring coil
export const SPRING_PAD = '#D7F2E3'; // spring top plate
export const CRATE_SIZE = 40;
export const CRATE = '#2A6B66';
export const CRATE_EDGE = '#0E2430';
export const CRATE_FACE = '#3D8B84';
export const CRATE_BOLT = '#07151C';
export const TURRET = '#143038';
export const TURRET_DARK = '#07151C';
export const BULLET = '#FF6B4A';
export const SWITCH_OFF = '#4A6A70';
export const SWITCH_ON = '#E7F06A';

// Proximity AI for invisible / phase traps
export const TRAP_NEAR = 110;   // reveal when player within this distance
export const TRAP_FAR_MUL = 1.6; // re-hide beyond near * this (for phase traps)

// Small seeded PRNG - same (level, variant) always yields the same trap combo.
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
