// Global constants: canvas size, physics, palette, tuning knobs.

export const W = 960;
export const H = 540;
export const G = 0.55;          // gravity per frame
export const JUMP = -11.5;      // jump impulse
export const SPEED = 3.4;       // max horizontal speed

export const INK = '#2E2A26';   // platforms, sprite, text
export const BG = '#E7DFC8';    // background sand
export const ACCENT = '#A85B4B';// portal frame, crusher teeth, death messages

export const VARIANTS = 15;     // trap combinations per level

export const SP = 2.6;          // sprite pixel scale
export const SPX = SP * 0.9;    // rendered size of one sprite grid cell
export const PW = 16 * SP * 0.55; // player hitbox width
export const PH = 16 * SP * 0.9;  // player hitbox height

// Small seeded PRNG - same (level, variant) always yields the same trap combo.
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
