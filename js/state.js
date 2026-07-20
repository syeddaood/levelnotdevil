// All shared mutable state lives here so modules can read/write it without cycles.

import { VARIANTS } from './config.js';

export const meta = {
  deaths: 0,
  state: 'play',          // 'play' | 'next' | 'dead_float' | 'reassemble' | 'vanish'
  levelIndex: 0,
  variant: Math.floor(Math.random() * VARIANTS),
  vanishT: 0,
  floatT: 0,
  shake: 0,
  msgTimer: 0,
  hintShown: false
};

export const player = {
  x: 0, y: 0, vx: 0, vy: 0,
  onGround: false, face: 1, dead: false,
  particles: [],
  animT: 0, coyote: 0, jumpBuf: 0, jumpHeld: false
};

export const world = {
  solids: [], movers: [], spikes: [], crushers: [],
  portal: null, trollLeft: 1,
  chunks: []              // floating debris pieces after death
};

export const keys = {};   // populated by input.js, read by player/effects

export const hooks = {};  // late-bound callbacks (set by world.js) to avoid import cycles
