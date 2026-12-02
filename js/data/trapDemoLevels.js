// One small, self-contained demo level per Part 3 trap type (js/traps.js'
// "new trap types" section) — proves each mechanic actually works without
// touching any of the 45 proven-solvable levels. Not part of LEVELS/
// levelsData.js and not reachable from the title screen or world map;
// loaded directly via world.js's buildLevel() by scripts/trap-demo-check.mjs
// (and, for manual poking, window.loadTrapDemo in the browser console —
// see main.js).
//
// Each entry is a real level-shaped object (same fields buildLevel() reads
// off LEVELS[i]): a full-width floor unless the trap itself needs a gap,
// a spawn, a goal, and exactly one `traps` entry for the type being proven.

export const TRAP_DEMO_LEVELS = [
  {
    key: 'coin_bait',
    num: 'DEMO · COIN BAIT',
    title: 'COIN BAIT',
    hint: 'the last coin arms something.',
    world: 'dusk',
    blocks: [[0, 39, 18, 22]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{
      type: 'coin_bait',
      zone: [14, 17, 4, 1],
      params: { coins: [[15, 17], [16, 17], [17, 17]] },
      ghosts: [['fakeFloor', 'State=Active', 15, 18, 0], ['fakeFloor', 'State=Active', 16, 18, 0], ['fakeFloor', 'State=Active', 17, 18, 0]]
    }]
  },
  {
    key: 'chasing_saw',
    num: 'DEMO · CHASING SAW',
    title: 'CHASING SAW',
    hint: 'outrun it — it is slower than you.',
    world: 'ember',
    blocks: [[0, 39, 18, 22]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{
      type: 'chasing_saw',
      zone: [14, 14, 2, 8],
      params: { minX: 2, maxX: 36, row: 18, speed: 2.0 }
    }]
  },
  {
    key: 'homing_shot',
    num: 'DEMO · HOMING SHOT',
    title: 'HOMING SHOT',
    hint: 'it curves toward you, but it is slower than you.',
    world: 'toxic',
    blocks: [[0, 39, 18, 22]],
    player: [30, 18],
    goal: [2, 18],
    traps: [{
      type: 'homing_shot',
      zone: [36, 14, 1, 1],
      origin: [36, 14],
      params: { interval: 2.2, speed: 2.6, turnRate: 0.05 }
    }]
  },
  {
    key: 'failing_jetpack',
    num: 'DEMO · FAILING JETPACK',
    title: 'FAILING JETPACK',
    hint: 'it cuts out. cross fast.',
    world: 'frost',
    blocks: [[0, 13, 18, 22], [20, 39, 18, 22]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{
      type: 'failing_jetpack',
      zone: [11, 17, 1, 1],
      params: { fuelSeconds: 1.6, thrust: 0.9 }
    }]
  },
  {
    key: 'size_button',
    num: 'DEMO · SIZE BUTTON',
    title: 'SIZE BUTTON',
    hint: 'the bonus platform shrinks after you press it.',
    world: 'dusk',
    blocks: [[0, 39, 18, 22]],
    plats: [[20, 26, 13]],
    pickups: [[22, 12.5]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{
      type: 'size_button',
      zone: [10, 17, 1, 1],
      params: { platform: [20, 26, 13, 13], shrinkTo: [20, 21], delaySeconds: 0.25 }
    }]
  },
  {
    key: 'wrong_button',
    num: 'DEMO · WRONG BUTTON',
    title: 'WRONG BUTTON',
    hint: 'only one of these is safe.',
    world: 'ember',
    blocks: [[0, 39, 18, 22]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{
      type: 'wrong_button',
      zone: [8, 14, 14, 4],
      params: { buttons: [[10, 18], [14, 18], [18, 18]], correctIndex: 1 },
      ghosts: [['fakeFloor', 'State=Active', 8, 18, 0], ['fakeFloor', 'State=Active', 20, 18, 0]]
    }]
  },
  {
    key: 'clone_mirror',
    num: 'DEMO · CLONE MIRROR',
    title: 'CLONE MIRROR',
    hint: 'jump your own reflection.',
    world: 'toxic',
    blocks: [[0, 39, 18, 22]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{
      type: 'clone_mirror',
      zone: [20, 0, 1, 1],
      params: { axisX: 20, groundRow: 18 }
    }]
  },
  {
    key: 'glitch_tiles',
    num: 'DEMO · GLITCH TILES',
    title: 'GLITCH TILES',
    hint: 'time the solid window.',
    world: 'frost',
    blocks: [[0, 14, 18, 22], [25, 39, 18, 22]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{
      type: 'glitch_tiles',
      zone: [15, 18, 10, 1],
      params: { interval: 2.0, warnSeconds: 0.2, goneSeconds: 0.4, stagger: false }
    }]
  },
  {
    key: 'wall_wrap',
    num: 'DEMO · WALL WRAP',
    title: 'WALL WRAP',
    hint: 'walk the safe way — the edge wraps into a spike.',
    world: 'dusk',
    blocks: [[0, 39, 18, 22]],
    spikes: [[0, 3, 18]],
    player: [35, 18],
    goal: [20, 18],
    traps: [{ type: 'wall_wrap', zone: [0, 0, 1, 1] }]
  },
  {
    key: 'gravity_button',
    num: 'DEMO · GRAVITY BUTTON',
    title: 'GRAVITY BUTTON',
    hint: 'press it to flip gravity.',
    world: 'frost',
    blocks: [[0, 39, 18, 22]],
    ceil: [[0, 39, 3, 4]],
    player: [2, 18],
    goal: [36, 18],
    traps: [{ type: 'gravity_button', zone: [10, 17, 1, 1] }]
  }
];

export function findTrapDemo(key) {
  return TRAP_DEMO_LEVELS.find(l => l.key === key);
}
