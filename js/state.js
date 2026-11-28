// All shared mutable state lives here so modules can read/write it without cycles.

import { VARIANTS } from './config.js';

export const meta = {
  deaths: 0,
  state: 'map',           // 'map' | 'play' | 'door_close' | 'next' | 'dead_float' | 'reassemble' | 'vanish'
  levelIndex: 0,          // 0–41
  stageIndex: 0,          // 0–2
  variant: Math.floor(Math.random() * VARIANTS),
  vanishT: 0,
  floatT: 0,
  playT: 0,               // frames since stage entered play
  shake: 0,
  msgTimer: 0,
  hintShown: false
};

export const player = {
  x: 0, y: 0, vx: 0, vy: 0,
  onGround: false, face: 1, dead: false,
  particles: [],
  animT: 0, coyote: 0, jumpBuf: 0, jumpHeld: false,
  springArc: false,   // full spring launch until jump tap cuts it
  springJumpWas: false,
  locked: false,      // input/movement disabled (door close)
  hidden: false       // sprite not drawn (door close)
};

export const world = {
  solids: [], movers: [], spikes: [], orbs: [], saws: [], coins: [], crates: [],
  turrets: [], bullets: [], switches: [], crushers: [],
  pendulums: [], drops: [],
  gravTriggers: [],
  ctrlTriggers: [],
  ctrlInvert: false,    // swap left/right input when true
  grav: 1,              // 1 = normal, -1 = inverted
  gravFlips: 0,
  rhythm: null,         // { period, beats } for synced movers
  wrapX: false,         // walk off left/right edge → reappear opposite side
  portal: null, fakePortal: null, trollLeft: 0, trollPos: null,
  doorChain: null,      // stepping-stone doors over spikes + sinking exit
  travelGap: null,      // single-tile hole sliding along a floor row
  jumpFlee: null,       // exit tile+door slide away when player jumps
  chunks: [],             // floating debris pieces after death
  theme: null             // current level theme (visual only)
};

export const keys = {};   // populated by input.js, read by player/effects

export const hooks = {};  // late-bound callbacks (set by world.js) to avoid import cycles
