// All shared mutable state lives here so modules can read/write it without cycles.

export const meta = {
  deaths: 0,
  state: 'map',           // 'map' | 'play' | 'door_close' | 'next' | 'dead_float' | 'reassemble' | 'vanish'
  levelIndex: 0,          // 0–44 (44 = secret level)
  bonusId: null,          // non-null while playing a bonus stage ('long-1' | 'vertical-1'); overrides levelIndex
  vanishT: 0,
  floatT: 0,
  playT: 0,               // frames since stage entered play
  shake: 0,
  msgTimer: 0,
  hintShown: false,
  titleT: 0,              // frames the level title card has been showing (0 = hidden)
  checkpoint: null        // { x, y } — most recent flag touched this attempt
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
  chunks: [],           // floating debris pieces after death
  theme: null,          // active world's full role->hex palette
  worldId: 'dusk',      // active world id (for fx/particles/ice)
  ice: false,           // Frost world: low friction, longer slides
  fx: null,             // ambient particle kind: dust|embers|spores|snow|void
  pools: [],            // liquid hazard rects (lava/acid/water) — instant death
  pads: [],             // bounce pads (generic launch; traps may override)
  checkpoints: [],      // respawn flags
  shards: [],           // 3 per level, optional pickups
  crumbleTiles: [],     // per-tile crumble refs (collapsing_bridge, chain_collapse, ...)
  speedMul: 1,          // sticky-floor-style global speed multiplier
  windX: 0,             // horizontal wind force applied to the player
  trapRuntime: null,    // this level's unique trap instance ({update,draw,...})
  trapRuntimes: [],     // bonus stages only: one trap instance per section
  rng: null,            // seeded per-level RNG (background art + any trap that wants determinism)
  bounds: { w: 960, h: 540 }, // level pixel size (bigger than the screen for bonus stages)
  cameraMode: null,     // null | 'h' | 'v' — bonus stages only
  camera: { x: 0, y: 0 } // top-left of the visible window into the level
};

export const keys = {};   // populated by input.js, read by player/effects

export const hooks = {};  // late-bound callbacks (set by world.js) to avoid import cycles
