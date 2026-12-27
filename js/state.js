// All shared mutable state lives here so modules can read/write it without cycles.

export const meta = {
  deaths: 0,
  state: 'map',           // 'map' | 'play' | 'door_close' | 'next' | 'impact' | 'dead_float' | 'reassemble' | 'vanish'
  impactT: 0,             // frames into the brief freeze-and-flash on death, before the shatter (rule A6)
  deathCause: null,       // {x,y,w,h}|{x,y,r}|null — what to flash during 'impact' (see effects.js die())
  levelIndex: 0,          // 0–198 (44 = secret level, 45–55 = world 5, 56–66 = world 6, 67–77 = world 7, 78–88 = world 8, 89–99 = world 9, 100–110 = world 10, 111–121 = world 11, 122–132 = world 12, 133–143 = world 13, 144–154 = world 14, 155–165 = world 15, 166–176 = world 16, 177–187 = world 17, 188–198 = world 18)
  vanishT: 0,
  floatT: 0,
  playT: 0,               // frames since stage entered play
  shake: 0,
  msgTimer: 0,
  hintShown: false,
  titleT: 0,              // frames the level title card has been showing (0 = hidden)
  checkpoint: null,       // { x, y } — most recent flag touched this attempt
  daily: null             // { dateKey, levelIndex, twistId } while a daily-challenge run is active (js/daily.js)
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
  solids: [], movers: [], spikes: [], orbs: [], saws: [], sawSpinners: [], sawRunners: [], coins: [], crates: [],
  turrets: [], bullets: [], switches: [], crushers: [],
  pendulums: [], drops: [],
  gravTriggers: [],
  ctrlTriggers: [],
  ctrlInvert: false,    // swap left/right input when true
  grav: 1,              // 1 = normal, -1 = inverted
  gravFlips: 0,
  rhythm: null,         // { period, beats } for synced movers
  wrapX: false,         // walk off left/right edge → reappear opposite side
  portal: null, fakePortals: [], trollLeft: 0, trollPos: null,
  forcedJumpZone: false, // inside a Forced-jump rule zone this frame
  freezeStillT: 0,       // frames stood still inside a Freeze rule zone
  insideGravityZone: false, // last frame's containment, for edge-triggered flips (lets gravity_timer self-toggle)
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
  props: [],            // trap-component idle ("tell") decorations — see props.js
  crumbleTiles: [],     // per-tile crumble refs (collapsing_bridge, chain_collapse, ...)
  speedMul: 1,          // sticky-floor-style global speed multiplier
  windX: 0,             // horizontal wind force applied to the player
  dailyHazardShards: false, // daily-challenge "shards bite" twist: touching one kills instead of collecting
  trapRuntime: null,    // this level's unique trap instance ({update,draw,...})
  trapRuntimes: [],     // bonus stages only: one trap instance per section
  rng: null,            // seeded per-level RNG (background art + any trap that wants determinism)
  bounds: { w: 960, h: 540 }, // level pixel size (bigger than the screen for bonus stages)
  cameraMode: null,     // null | 'h' | 'v' — scrolling Hell Gate stages only
  camera: { x: 0, y: 0 } // top-left of the visible window into the level
};

export const keys = {};   // populated by input.js, read by player/effects

export const hooks = {};  // late-bound callbacks (set by world.js) to avoid import cycles
