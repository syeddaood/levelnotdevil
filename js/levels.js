// 42 levels × 3 stages — Level Devil chunky-floor silhouettes.
// Terrain is thick orange blocks. Spikes can be static, movable, or proximity-stealth.
// Orbs / saws patrol gaps. Invisible traps reveal when near, re-hide when far (phase).
// exitPlat / trollPlat = platform index; door auto-aligns flush on top.
// portalSide:'bottom' hangs door under a ceiling. portalNeedFlips:N hides real door until N flips.
// fakeDoorPlat / fakeDoorOx / fakeDoorSide = cosmetic non-exit door.
// wrap:true = walk off left/right screen edge and reappear on the opposite side.
// crates: { x,y,w?,h?, bolted?, unstable?, slide?, slideDir? } — pushable boxes.
// turrets: { x,y,aim,mode:'auto'|'manual',period,delay,speed,burstCount? }
// switches: { x,y,w?,h?, turrets:[ids], revealPlat?, revealFrames?, once? }
// platforms with hidden:true start inactive until a switch reveals them briefly.
// platforms with decoy:true draw as a marked pad but have no collision.
// platforms with vanishNear:true — feet on the tile edge triggers vanish:
//   collision drops immediately; tile slides/fades out ~300ms (visual only);
//   stays gone until death / stage reset. Safe pads omit vanishNear.
// travelGap: { tiles:[indices L→R], safe:[immune indices], startAt, speed? }
//   Leaving startPad arms a one-tile hole that slides from exit end toward start.
// jumpFlee: { plat, to, dir?, speed?, armX? }
//   Near-exit gap + exit tile. Jumping (past armX) slides exit tile + door until
//   they reach `to`, or until the gate shutter starts (portal.closing).
// Platforms with floor:'fake' are brown collapse segments.
// floor:'sink' = looks solid (orange) then collapses; optional delay:N (collapse timer).
// floor:'bait' = looks spiked but is safe.
// floor:'spring' = bounce pad (boost, kick). Tap jump during spring arc to shorten it.
// Coins: optional bait { x, y, r?, group }. Spikes with coinTrigger:'group' pop up when
// the last coin in that group is collected. Spikes with ceil:true hang from ceilings.
// gravTriggers: { x,y,w,h, mode:'flip'|'set', airOnly?, invertVy?, once? }
// ctrlTriggers: { x,y,w?,h?, once? } — crossing toggles left/right control swap.
// rhythm: { period, beats } + osc entries with rhythm:true, align, away, safeBeat
// doorChain: { steps:[{x,y}], sink:{x,y,speed,killY}, dropBehind? } — land on each door
//   to spawn the next over spikes; last door reveals a sinking real exit on the start side.
//
// Spike / orb / saw stealth:
//   invisible: true           — hidden until player within radius (default 110)
//   radius: N                 — proximity reveal distance
//   phase: true (default)     — re-hide when player leaves far zone
//   revealAfter: N            — timed fallback if never approached
// Spike move: { axis, min, max, speed }
// Saw / orb:  { x, y, r, axis, min, max, speed, invisible?, wrapX? }
// Spike pulse: { period, armFor?, warnFor? } — timed cycle, ignores stealth/coinTrigger:
//   safe -> warn (blinks, not lethal) -> armed -> safe, looping every `period` frames.
// pendulums: { ax, ay, len, maxAngle?, speed?, r? } — swings from a fixed anchor on a
//   visible chain; always visible (the swing itself is the telegraph).
// drops: { x, y, fallTo, triggerRadius?, r?, warnFor?, cooldown? } — hangs near the
//   ceiling, wobble-warns when the player passes underneath, falls to fallTo, resets.

export function getStage(levelIndex, stageIndex) {
  return LEVELS[levelIndex].stages[stageIndex];
}

// Dark survey-map tints (deep teal bg, slate floors, coral spikes).
const themes = [
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#122E36', floor: '#0A1C24', fake: '#03080A', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#1A4048', floor: '#0E2430', fake: '#050D10', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#143038', floor: '#0A1C24', fake: '#03080A', spike: '#FF6B4A', ink: '#F3EFE2' },
  { bg: '#163A42', floor: '#122E36', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#0E2430', floor: '#07151C', fake: '#020608', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#FF7A5C', ink: '#D7F2E3' },
  { bg: '#122E36', floor: '#0A1C24', fake: '#03080A', spike: '#FF6B4A', ink: '#F3EFE2' },
  { bg: '#1A4048', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#143038', floor: '#07151C', fake: '#020608', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#122E36', floor: '#0A1C24', fake: '#03080A', spike: '#FF7A5C', ink: '#D7F2E3' },
  { bg: '#0E2430', floor: '#07151C', fake: '#020608', spike: '#FF6B4A', ink: '#F3EFE2' },
  { bg: '#1A4048', floor: '#122E36', fake: '#050D10', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#143038', floor: '#0A1C24', fake: '#03080A', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#122E36', floor: '#07151C', fake: '#020608', spike: '#FF7A5C', ink: '#F3EFE2' },
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#0E2430', floor: '#0A1C24', fake: '#03080A', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#1A4048', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#07151C', fake: '#020608', spike: '#FF7A5C', ink: '#F3EFE2' },
  { bg: '#122E36', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#143038', floor: '#0A1C24', fake: '#03080A', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#0E2430', floor: '#07151C', fake: '#020608', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#1A4048', floor: '#122E36', fake: '#050D10', spike: '#FF7A5C', ink: '#F3EFE2' },
  { bg: '#163A42', floor: '#0A1C24', fake: '#03080A', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#122E36', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#143038', floor: '#07151C', fake: '#020608', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#FF7A5C', ink: '#F3EFE2' },
  { bg: '#0E2430', floor: '#0A1C24', fake: '#03080A', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#1A4048', floor: '#0E2430', fake: '#050D10', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#07151C', fake: '#020608', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#122E36', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#143038', floor: '#0A1C24', fake: '#03080A', spike: '#FF7A5C', ink: '#F3EFE2' },
  { bg: '#163A42', floor: '#0E2430', fake: '#050D10', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#0E2430', floor: '#07151C', fake: '#020608', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#1A4048', floor: '#122E36', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#0A1C24', fake: '#03080A', spike: '#FF7A5C', ink: '#F3EFE2' },
  { bg: '#122E36', floor: '#0E2430', fake: '#050D10', spike: '#FF6B4A', ink: '#D7F2E3' },
  { bg: '#143038', floor: '#07151C', fake: '#020608', spike: '#E85A3A', ink: '#D7F2E3' },
  { bg: '#163A42', floor: '#0A1C24', fake: '#03080A', spike: '#FF6B4A', ink: '#F3EFE2' }
];



export const LEVELS = [
  // ═══════════════════════════════════════════════
  // LEVEL 1 — vanish floors, traveling gap, fleeing exit
  // ═══════════════════════════════════════════════
  {
    name: 'WALK',
    theme: themes[0],
    stages: [
      // Vanish tiles (edge-trigger + slide-out); safe pads keep a hop path
      { start: { x: 80, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 150, h: 160 },
          { x: 190, y: 300, w: 80, h: 160, vanishNear: true },
          { x: 270, y: 300, w: 64, h: 160 },
          { x: 334, y: 300, w: 80, h: 160, vanishNear: true },
          { x: 414, y: 300, w: 64, h: 160 },
          { x: 478, y: 300, w: 80, h: 160, vanishNear: true },
          { x: 558, y: 300, w: 64, h: 160 },
          { x: 622, y: 300, w: 80, h: 160, vanishNear: true },
          { x: 702, y: 300, w: 220, h: 160 }],
        exitPlat: 8, portalOx: 150,
        pool: { spikes: [] },
        hint: 'THE FLOOR LIES. JUMP.' },

      // Traveling gap: leave start → hole slides from exit toward you
      { start: { x: 80, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 140, h: 160, startPad: true },
          { x: 180, y: 300, w: 80, h: 160 },
          { x: 260, y: 300, w: 64, h: 160 },
          { x: 324, y: 300, w: 80, h: 160 },
          { x: 404, y: 300, w: 80, h: 160 },
          { x: 484, y: 300, w: 64, h: 160 },
          { x: 548, y: 300, w: 80, h: 160 },
          { x: 628, y: 300, w: 80, h: 160 },
          { x: 708, y: 300, w: 220, h: 160 }],
        exitPlat: 8, portalOx: 150,
        pool: {
          spikes: [],
          travelGap: {
            tiles: [1, 2, 3, 4, 5, 6, 7],
            safe: [2, 5],
            startAt: 6,
            speed: 2.5
          }
        },
        hint: 'THE HOLE COMES FOR YOU.' },

      // Gap before exit — jump and the exit tile + door flee until gate starts / arrives
      { start: { x: 80, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 480, h: 160 },
          // gap ~80px (tile removed near exit)
          { x: 600, y: 300, w: 200, h: 160 }],
        exitPlat: 1, portalOx: 120,
        pool: {
          spikes: [],
          jumpFlee: { plat: 1, to: 760, dir: 1, speed: 11, armX: 470 }
        },
        hint: 'JUMP AND IT RUNS.' }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 2 — drop / gap / pillar
  // ═══════════════════════════════════════════════
  {
    name: 'DROP',
    theme: themes[1],
    stages: [
      // Drop-down hook: start high-right, exit low-left (reference)
      { start: { x: 780, y: 140 },
        platforms: [
          { x: 640, y: 140, w: 280, h: 400 },
          { x: 40, y: 360, w: 620, h: 180 }],
        exitPlat: 1, portalOx: 30,
        pool: {
          spikes: [
            { x: 260, y: 360, w: 40, plat: 1, move: { axis: 'x', min: 180, max: 360, speed: 1.35 } },
            { x: 420, y: 360, w: 40, plat: 1, invisible: true, radius: 100 }],
          saws: [
            { x: 500, y: 300, r: 16, axis: 'x', min: 300, max: 560, speed: 1.6 }] } },

      // Gap jump — one timed orb (was orb+stealth+saw in a tight gap = softlock)
      { start: { x: 120, y: 280 },
        platforms: [
          { x: 40, y: 280, w: 380, h: 200 },
          { x: 500, y: 280, w: 420, h: 200 }],
        exitPlat: 1, portalOx: 320,
        pool: {
          spikes: [
            { x: 620, y: 280, w: 40, plat: 1, invisible: true, radius: 95 }],
          orbs: [
            { x: 440, y: 230, r: 13, axis: 'y', min: 165, max: 275, speed: 1.15 }] } },

      // Single mid-screen pillar — stealth spikes near door
      { start: { x: 380, y: 220 },
        platforms: [
          { x: 340, y: 220, w: 280, h: 320 }],
        exitPlat: 0, portalOx: 200,
        pool: {
          spikes: [
            { x: 420, y: 220, w: 36, plat: 0, invisible: true, radius: 90 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 3 — brown fake floor + pits
  // ═══════════════════════════════════════════════
  {
    name: 'TRUST?',
    theme: themes[2],
    stages: [
      // Flat with brown collapse segment in the middle (reference)
      { start: { x: 80, y: 300 },
        platforms: [
          { x: 100, y: 300, w: 280, h: 180 },
          { x: 320, y: 300, w: 160, h: 180, floor: 'fake' },
          { x: 480, y: 300, w: 440, h: 180 }],
        exitPlat: 2, portalOx: 360,
        pool: {
          fakePrimary: [1],
          spikes: [{ x: 620, y: 300, w: 40, plat: 2 }] } },

      // U-pit between two ledges (reference) — jumpable gap
      { start: { x: 100, y: 200 },
        platforms: [
          { x: 0, y: 200, w: 400, h: 340 },
          { x: 520, y: 200, w: 440, h: 340 },
          { x: 0, y: 500, w: 960, h: 40 }],
        exitPlat: 1, portalOx: 320,
        pool: {
          spikes: [],
          orbs: [
            { x: 460, y: 280, r: 13, axis: 'x', min: 410, max: 510, speed: 1.45 }],
          saws: [
            { x: 460, y: 240, r: 16, axis: 'y', min: 180, max: 300, speed: 1.5 }] } },

      // Floor + pit jump to exit ledge (reference, no ceiling spikes)
      { start: { x: 60, y: 320 },
        platforms: [
          { x: 0, y: 0, w: 960, h: 60 },
          { x: 0, y: 320, w: 680, h: 220 },
          { x: 800, y: 320, w: 160, h: 220 }],
        exitPlat: 2, portalOx: 90,
        pool: {
          spikes: [
            { x: 260, y: 320, w: 40, plat: 1 },
            { x: 420, y: 320, w: 40, plat: 1, invisible: true, radius: 100 }],
          saws: [
            { x: 720, y: 280, r: 15, axis: 'x', min: 680, max: 780, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 4 — taller rooms / shafts
  // ═══════════════════════════════════════════════
  {
    name: 'SHAFT',
    theme: themes[3],
    stages: [
      // Tall block with door on top — climb from side ledge
      { start: { x: 60, y: 400 },
        platforms: [
          { x: 0, y: 400, w: 200, h: 140 },
          { x: 280, y: 320, w: 160, h: 220 },
          { x: 520, y: 240, w: 400, h: 300 }],
        exitPlat: 2, portalOx: 320,
        pool: {
          spikes: [
            { x: 320, y: 320, w: 40, plat: 1 },
            { x: 600, y: 240, w: 40, plat: 2, invisible: true, radius: 100 }],
          saws: [
            { x: 450, y: 280, r: 16, axis: 'y', min: 200, max: 360, speed: 1.45 }] } },

      // Two-tier drop — every trap sits on the forced path (old saw floated in empty air)
      { start: { x: 80, y: 120 },
        platforms: [
          { x: 40, y: 120, w: 280, h: 80 },
          { x: 40, y: 280, w: 500, h: 80 },
          { x: 40, y: 420, w: 880, h: 120 }],
        exitPlat: 2, portalOx: 780,
        pool: {
          spikes: [
            // Mid ledge: lands under the top drop
            { x: 300, y: 280, w: 40, plat: 1 },
            // Bottom: patrol covers drop zone → door walk
            { x: 360, y: 420, w: 40, plat: 2, move: { axis: 'x', min: 200, max: 520, speed: 1.35 } },
            // Stealth on the door approach
            { x: 700, y: 420, w: 42, plat: 2, invisible: true, radius: 105 }],
          saws: [
            // Sweeps just above the bottom floor so standing/walking actually hits it
            { x: 480, y: 392, r: 15, axis: 'x', min: 240, max: 740, speed: 1.4 }] } },

      // Wide floor staggered spikes + fake patch
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 200, h: 180 },
          { x: 240, y: 300, w: 120, h: 180, floor: 'fake' },
          { x: 360, y: 300, w: 200, h: 180 },
          { x: 560, y: 300, w: 120, h: 180, floor: 'fake' },
          { x: 680, y: 300, w: 240, h: 180 }],
        exitPlat: 4, portalOx: 160,
        pool: {
          fakePrimary: [1, 3],
          spikes: [
            { x: 400, y: 300, w: 40, plat: 2, move: { axis: 'x', min: 370, max: 500, speed: 1.3 } },
            { x: 760, y: 300, w: 40, plat: 4, invisible: true, radius: 100 }],
          saws: [
            { x: 500, y: 250, r: 15, axis: 'x', min: 380, max: 620, speed: 1.5 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 5 — mirrored hooks + moving shelves
  // ═══════════════════════════════════════════════
  {
    name: 'HOOK',
    theme: themes[4],
    stages: [
      // Mirrored hook: start high-left, exit low-right
      { start: { x: 80, y: 140 },
        platforms: [
          { x: 40, y: 140, w: 280, h: 400 },
          { x: 300, y: 360, w: 620, h: 180 }],
        exitPlat: 1, portalOx: 540,
        pool: {
          spikes: [
            { x: 420, y: 360, w: 40, plat: 1, move: { axis: 'x', min: 350, max: 500, speed: 1.4 } },
            { x: 580, y: 360, w: 40, plat: 1, invisible: true, radius: 100 },
            { x: 740, y: 360, w: 40, plat: 1 }],
          saws: [
            { x: 520, y: 300, r: 16, axis: 'x', min: 360, max: 680, speed: 1.55 }] } },

      // Gap + runaway mid platform
      { start: { x: 80, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 240, h: 180 },
          { x: 360, y: 300, w: 160, h: 40 },
          { x: 600, y: 300, w: 320, h: 180 }],
        exitPlat: 2, portalOx: 240,
        pool: {
          spikes: [{ x: 700, y: 300, w: 40, plat: 2, invisible: true, radius: 95 }],
          mover: { plat: 1, to: 520, dir: 1, chance: 0.7 },
          orbs: [
            { x: 480, y: 240, r: 12, axis: 'y', min: 180, max: 300, speed: 1.3 }],
          saws: [
            { x: 480, y: 250, r: 15, axis: 'y', min: 190, max: 310, speed: 1.5 }] } },

      // Stepped orange stairs (chunky)
      { start: { x: 60, y: 420 },
        platforms: [
          { x: 40, y: 420, w: 200, h: 120 },
          { x: 280, y: 350, w: 180, h: 190 },
          { x: 500, y: 280, w: 180, h: 260 },
          { x: 720, y: 200, w: 200, h: 340 }],
        exitPlat: 3, portalOx: 120,
        pool: {
          spikes: [
            { x: 320, y: 350, w: 40, plat: 1 },
            { x: 540, y: 280, w: 40, plat: 2, invisible: true, radius: 100 }],
          saws: [
            { x: 620, y: 220, r: 15, axis: 'x', min: 520, max: 720, speed: 1.5 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 6 — islands + patrol floors
  // ═══════════════════════════════════════════════
  {
    name: 'ISLAND',
    theme: themes[5],
    stages: [
      // Three chunky islands
      { start: { x: 80, y: 340 },
        platforms: [
          { x: 40, y: 340, w: 220, h: 140 },
          { x: 360, y: 300, w: 200, h: 180 },
          { x: 680, y: 260, w: 240, h: 220 }],
        exitPlat: 2, portalOx: 160,
        pool: {
          spikes: [{ x: 420, y: 300, w: 40, plat: 1, invisible: true, radius: 100 }],
          orbs: [
            { x: 300, y: 280, r: 13, axis: 'y', min: 200, max: 340, speed: 1.4 },
            { x: 580, y: 250, r: 13, axis: 'y', min: 180, max: 320, speed: 1.3 }],
          saws: [
            { x: 520, y: 260, r: 16, axis: 'x', min: 300, max: 640, speed: 1.55 }] } },

      // Patrol bridge across gap
      { start: { x: 80, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 260, h: 180 },
          { x: 380, y: 300, w: 140, h: 40 },
          { x: 620, y: 300, w: 300, h: 180 }],
        exitPlat: 2, portalOx: 220,
        pool: {
          spikes: [{ x: 720, y: 300, w: 40, plat: 2 }],
          osc: [{ plat: 1, min: 320, max: 560, speed: 1.3, chance: 0.85 }],
          saws: [
            { x: 480, y: 240, r: 15, axis: 'y', min: 180, max: 300, speed: 1.5 }] } },

      // Brown trap island — hop on, leave before it drops (was orb+wide saw softlock)
      { start: { x: 60, y: 280 },
        platforms: [
          { x: 40, y: 280, w: 260, h: 200 },
          { x: 360, y: 280, w: 200, h: 200, floor: 'fake', delay: 210 },
          { x: 620, y: 280, w: 300, h: 200 }],
        exitPlat: 2, portalOx: 220,
        pool: {
          fakePrimary: [1],
          spikes: [
            { x: 760, y: 280, w: 40, plat: 2, invisible: true, radius: 95 }],
          saws: [
            // Only gates the second hop; first gap stays clear
            { x: 540, y: 210, r: 14, axis: 'y', min: 155, max: 255, speed: 1.15 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 7 — rooms with walls
  // ═══════════════════════════════════════════════
  {
    name: 'ROOM',
    theme: themes[6],
    stages: [
      // Boxed room: floor + side walls, spikes to door
      { start: { x: 100, y: 340 },
        platforms: [
          { x: 0, y: 340, w: 960, h: 200 },
          { x: 0, y: 0, w: 60, h: 340 },
          { x: 900, y: 0, w: 60, h: 340 }],
        exitPlat: 0, portalOx: 820,
        pool: {
          spikes: [
            { x: 260, y: 340, w: 42, plat: 0, move: { axis: 'x', min: 180, max: 340, speed: 1.5 } },
            { x: 420, y: 340, w: 42, plat: 0 },
            { x: 580, y: 340, w: 42, plat: 0, invisible: true, radius: 100 },
            { x: 740, y: 340, w: 42, plat: 0, move: { axis: 'x', min: 680, max: 820, speed: 1.4 } }],
          saws: [
            { x: 500, y: 280, r: 16, axis: 'x', min: 200, max: 780, speed: 1.7 }] } },

      // Drop into room then climb out right
      { start: { x: 100, y: 100 },
        platforms: [
          { x: 40, y: 100, w: 220, h: 60 },
          { x: 40, y: 380, w: 580, h: 160 },
          { x: 700, y: 280, w: 220, h: 260 }],
        exitPlat: 2, portalOx: 140,
        pool: {
          spikes: [
            { x: 200, y: 380, w: 40, plat: 1 },
            { x: 360, y: 380, w: 40, plat: 1, invisible: true, radius: 100 },
            { x: 500, y: 380, w: 40, plat: 1 }],
          orbs: [
            { x: 640, y: 240, r: 13, axis: 'y', min: 160, max: 320, speed: 1.45 }],
          saws: [
            { x: 640, y: 300, r: 15, axis: 'y', min: 200, max: 360, speed: 1.5 }] } },

      // Fake floor near door (troll)
      { start: { x: 80, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 520, h: 180 },
          { x: 560, y: 300, w: 140, h: 180, floor: 'fake' },
          { x: 700, y: 300, w: 220, h: 180 }],
        exitPlat: 2, portalOx: 140, trollPlat: 0, trollOx: 40,
        pool: {
          fakePrimary: [1],
          spikes: [
            { x: 240, y: 300, w: 40, plat: 0 },
            { x: 400, y: 300, w: 40, plat: 0, invisible: true, radius: 100 }],
          saws: [
            { x: 620, y: 250, r: 14, axis: 'x', min: 520, max: 720, speed: 1.45 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 8 — harder gaps + multi orbs
  // ═══════════════════════════════════════════════
  {
    name: 'GAP',
    theme: themes[7],
    stages: [
      // Double gap with orbs
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 220, h: 180 },
          { x: 360, y: 300, w: 200, h: 180 },
          { x: 680, y: 300, w: 240, h: 180 }],
        exitPlat: 2, portalOx: 160,
        pool: {
          spikes: [{ x: 420, y: 300, w: 40, plat: 1, invisible: true, radius: 100 }],
          orbs: [
            { x: 300, y: 250, r: 13, axis: 'y', min: 180, max: 320, speed: 1.5 },
            { x: 580, y: 250, r: 13, axis: 'y', min: 180, max: 320, speed: 1.4 }],
          saws: [
            { x: 480, y: 240, r: 17, axis: 'x', min: 280, max: 640, speed: 1.6 }] } },

      // High ledge drop across pit with orb
      { start: { x: 80, y: 160 },
        platforms: [
          { x: 40, y: 160, w: 360, h: 380 },
          { x: 520, y: 280, w: 400, h: 260 }],
        exitPlat: 1, portalOx: 300,
        pool: {
          spikes: [{ x: 620, y: 280, w: 40, plat: 1 }],
          orbs: [
            { x: 440, y: 240, r: 14, axis: 'y', min: 160, max: 300, speed: 1.5 },
            { x: 470, y: 200, r: 12, axis: 'x', min: 410, max: 510, speed: 1.3,
              invisible: true, radius: 110 }],
          saws: [
            { x: 450, y: 220, r: 16, axis: 'y', min: 150, max: 300, speed: 1.55 }] } },

      // Oscillating exit shelf (always patrols)
      { start: { x: 80, y: 340 },
        platforms: [
          { x: 40, y: 340, w: 400, h: 160 },
          { x: 480, y: 300, w: 160, h: 40 },
          { x: 780, y: 340, w: 140, h: 160 }],
        exitPlat: 2, portalOx: 50,
        pool: {
          spikes: [
            { x: 180, y: 340, w: 40, plat: 0 },
            { x: 300, y: 340, w: 40, plat: 0, invisible: true, radius: 95 }],
          osc: [{ plat: 1, min: 420, max: 700, speed: 1.35, chance: 1 }],
          saws: [
            { x: 560, y: 260, r: 15, axis: 'x', min: 440, max: 720, speed: 1.5 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 9 — denser spike runs + fakes
  // ═══════════════════════════════════════════════
  {
    name: 'NEEDLE',
    theme: themes[8],
    stages: [
      // Long spike run
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 880, h: 180 }],
        exitPlat: 0, portalOx: 800,
        pool: {
          spikes: [
            { x: 180, y: 300, w: 38, plat: 0, move: { axis: 'x', min: 140, max: 260, speed: 1.5 } },
            { x: 300, y: 300, w: 38, plat: 0 },
            { x: 420, y: 300, w: 38, plat: 0, invisible: true, radius: 100 },
            { x: 540, y: 300, w: 38, plat: 0, move: { axis: 'x', min: 500, max: 620, speed: 1.45 } },
            { x: 700, y: 300, w: 38, plat: 0, invisible: true, radius: 105 }],
          saws: [
            { x: 480, y: 250, r: 16, axis: 'x', min: 200, max: 760, speed: 1.65 }] } },

      // Alternating fake slabs
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 140, h: 180 },
          { x: 180, y: 300, w: 100, h: 180, floor: 'fake' },
          { x: 280, y: 300, w: 140, h: 180 },
          { x: 420, y: 300, w: 100, h: 180, floor: 'fake' },
          { x: 520, y: 300, w: 140, h: 180 },
          { x: 660, y: 300, w: 100, h: 180, floor: 'fake' },
          { x: 760, y: 300, w: 160, h: 180 }],
        exitPlat: 6, portalOx: 90,
        pool: {
          fakePrimary: [1, 3, 5],
          spikes: [
            { x: 310, y: 300, w: 36, plat: 2 },
            { x: 550, y: 300, w: 36, plat: 4, invisible: true, radius: 95 }],
          saws: [
            { x: 450, y: 250, r: 15, axis: 'x', min: 280, max: 700, speed: 1.55 }] } },

      // Hook + spikes + orb in drop
      { start: { x: 800, y: 120 },
        platforms: [
          { x: 680, y: 120, w: 240, h: 420 },
          { x: 40, y: 360, w: 660, h: 180 }],
        exitPlat: 1, portalOx: 30,
        pool: {
          spikes: [
            { x: 180, y: 360, w: 40, plat: 1 },
            { x: 340, y: 360, w: 40, plat: 1, invisible: true, radius: 100 },
            { x: 500, y: 360, w: 40, plat: 1, move: { axis: 'x', min: 440, max: 580, speed: 1.4 } }],
          orbs: [
            { x: 620, y: 280, r: 13, axis: 'y', min: 200, max: 360, speed: 1.5 }],
          saws: [
            { x: 400, y: 300, r: 16, axis: 'x', min: 160, max: 600, speed: 1.6 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 10 — finale
  // ═══════════════════════════════════════════════
  {
    name: 'LAST LIE',
    theme: themes[9],
    stages: [
      // Combo: spikes, fake, gap, orb
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 220, h: 180 },
          { x: 260, y: 300, w: 120, h: 180, floor: 'fake' },
          { x: 380, y: 300, w: 180, h: 180 },
          { x: 680, y: 300, w: 240, h: 180 }],
        exitPlat: 3, portalOx: 160,
        pool: {
          fakePrimary: [1],
          spikes: [
            { x: 420, y: 300, w: 40, plat: 2 },
            { x: 760, y: 300, w: 40, plat: 3, invisible: true, radius: 100 }],
          orbs: [
            { x: 580, y: 250, r: 14, axis: 'y', min: 180, max: 320, speed: 1.55 }],
          saws: [
            { x: 560, y: 240, r: 17, axis: 'x', min: 420, max: 660, speed: 1.6 }] } },

      // Twin pillars with orb between
      { start: { x: 120, y: 240 },
        platforms: [
          { x: 80, y: 240, w: 320, h: 300 },
          { x: 520, y: 240, w: 360, h: 300 }],
        exitPlat: 1, portalOx: 260,
        pool: {
          spikes: [],
          orbs: [
            { x: 430, y: 220, r: 14, axis: 'y', min: 140, max: 320, speed: 1.55 },
            { x: 460, y: 260, r: 12, axis: 'x', min: 410, max: 510, speed: 1.4,
              invisible: true, radius: 110 }],
          saws: [
            { x: 450, y: 200, r: 18, axis: 'y', min: 140, max: 300, speed: 1.65 }] } },

      // Final arena: thick floor, many spikes, fake near door, troll door
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 40, y: 300, w: 280, h: 180 },
          { x: 320, y: 300, w: 100, h: 180, floor: 'fake' },
          { x: 420, y: 300, w: 240, h: 180 },
          { x: 660, y: 300, w: 100, h: 180, floor: 'fake' },
          { x: 760, y: 300, w: 160, h: 180 }],
        exitPlat: 4, portalOx: 90, trollPlat: 2, trollOx: 100,
        pool: {
          fakePrimary: [1, 3],
          spikes: [
            { x: 140, y: 300, w: 38, plat: 0 },
            { x: 480, y: 300, w: 38, plat: 2, move: { axis: 'x', min: 440, max: 580, speed: 1.4 } },
            { x: 560, y: 300, w: 38, plat: 2, invisible: true, radius: 100 }],
          orbs: [
            { x: 380, y: 240, r: 12, axis: 'y', min: 180, max: 300, speed: 1.4 }],
          saws: [
            { x: 500, y: 240, r: 16, axis: 'x', min: 200, max: 720, speed: 1.7 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 11 — mid-pit drop: float, then climb out
  // ═══════════════════════════════════════════════
  {
    name: 'MID DROP',
    theme: themes[10],
    stages: [
      // Drop to center floater, climb right to door
      { start: { x: 80, y: 160 },
        platforms: [
          { x: 40, y: 160, w: 220, h: 60 },
          { x: 380, y: 300, w: 150, h: 40 },
          { x: 620, y: 220, w: 140, h: 40 },
          { x: 780, y: 160, w: 160, h: 320 }],
        exitPlat: 3, portalOx: 90,
        pool: {
          spikes: [],
          orbs: [
            { x: 320, y: 260, r: 12, axis: 'y', min: 190, max: 340, speed: 1.3 }],
          saws: [
            { x: 540, y: 260, r: 14, axis: 'y', min: 200, max: 320, speed: 1.4 }] } },

      // Narrower mid pads + stealth spike on climb
      { start: { x: 80, y: 140 },
        platforms: [
          { x: 40, y: 140, w: 200, h: 60 },
          { x: 360, y: 320, w: 110, h: 36 },
          { x: 540, y: 260, w: 120, h: 36 },
          { x: 720, y: 190, w: 140, h: 36 },
          { x: 860, y: 140, w: 90, h: 340 }],
        exitPlat: 4, portalOx: 20,
        pool: {
          spikes: [
            { x: 580, y: 260, w: 36, plat: 2, invisible: true, radius: 95 }],
          saws: [
            { x: 300, y: 240, r: 15, axis: 'x', min: 240, max: 360, speed: 1.45 }] } },

      // Mid pad + fake brown on the climb ledge (must jump past)
      { start: { x: 860, y: 150 },
        platforms: [
          { x: 720, y: 150, w: 200, h: 60 },
          { x: 440, y: 320, w: 120, h: 36 },
          { x: 260, y: 250, w: 130, h: 40, floor: 'fake' },
          { x: 40, y: 180, w: 180, h: 300 }],
        exitPlat: 3, portalOx: 50,
        pool: {
          fakePrimary: [2],
          spikes: [],
          orbs: [
            { x: 360, y: 280, r: 12, axis: 'y', min: 200, max: 360, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 12 — sink floor into spike pit
  // ═══════════════════════════════════════════════
  {
    name: 'SINK PIT',
    theme: themes[11],
    stages: [
      // Bridge looks solid, sinks onto spikes below; side ledges are safe path
      { start: { x: 60, y: 220 },
        platforms: [
          { x: 40, y: 220, w: 160, h: 60 },
          { x: 200, y: 220, w: 560, h: 50, floor: 'sink' },
          { x: 760, y: 220, w: 160, h: 260 },
          { x: 200, y: 420, w: 560, h: 80 }],
        exitPlat: 2, portalOx: 90,
        pool: {
          spikes: [
            { x: 260, y: 420, w: 50, plat: 3 },
            { x: 380, y: 420, w: 50, plat: 3 },
            { x: 500, y: 420, w: 50, plat: 3 },
            { x: 620, y: 420, w: 50, plat: 3 }] } },

      // Must jump gaps; middle sink segment over spikes
      { start: { x: 60, y: 240 },
        platforms: [
          { x: 40, y: 240, w: 180, h: 60 },
          { x: 280, y: 240, w: 200, h: 50, floor: 'sink' },
          { x: 540, y: 240, w: 160, h: 50 },
          { x: 760, y: 200, w: 160, h: 280 },
          { x: 280, y: 430, w: 200, h: 70 }],
        exitPlat: 3, portalOx: 90,
        pool: {
          spikes: [
            { x: 300, y: 430, w: 45, plat: 4 },
            { x: 380, y: 430, w: 45, plat: 4 },
            { x: 460, y: 430, w: 45, plat: 4 }],
          saws: [
            { x: 480, y: 200, r: 14, axis: 'y', min: 160, max: 280, speed: 1.4 }] } },

      // Almost full-width sink — only thin side pads are safe
      { start: { x: 50, y: 200 },
        platforms: [
          { x: 40, y: 200, w: 100, h: 50 },
          { x: 140, y: 200, w: 680, h: 50, floor: 'sink' },
          { x: 820, y: 200, w: 100, h: 280 },
          { x: 140, y: 400, w: 680, h: 100 }],
        exitPlat: 2, portalOx: 30,
        pool: {
          spikes: [
            { x: 200, y: 400, w: 48, plat: 3 },
            { x: 320, y: 400, w: 48, plat: 3 },
            { x: 440, y: 400, w: 48, plat: 3 },
            { x: 560, y: 400, w: 48, plat: 3 },
            { x: 680, y: 400, w: 48, plat: 3 }],
          orbs: [
            { x: 480, y: 160, r: 12, axis: 'x', min: 200, max: 760, speed: 1.5,
              invisible: true, radius: 120 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 13 — staggered double-drop floaters
  // ═══════════════════════════════════════════════
  {
    name: 'DOUBLE DROP',
    theme: themes[12],
    stages: [
      // Two floaters at different heights
      { start: { x: 70, y: 140 },
        platforms: [
          { x: 40, y: 140, w: 180, h: 50 },
          { x: 320, y: 280, w: 120, h: 36 },
          { x: 520, y: 360, w: 120, h: 36 },
          { x: 700, y: 280, w: 120, h: 36 },
          { x: 840, y: 200, w: 110, h: 280 }],
        exitPlat: 4, portalOx: 40,
        pool: {
          spikes: [],
          saws: [
            { x: 260, y: 220, r: 14, axis: 'y', min: 160, max: 320, speed: 1.4 },
            { x: 440, y: 320, r: 13, axis: 'y', min: 240, max: 400, speed: 1.35 }] } },

      // Tighter pads + proximity spike on last climb
      { start: { x: 70, y: 120 },
        platforms: [
          { x: 40, y: 120, w: 160, h: 50 },
          { x: 280, y: 250, w: 100, h: 32 },
          { x: 440, y: 340, w: 100, h: 32 },
          { x: 600, y: 270, w: 100, h: 32 },
          { x: 760, y: 190, w: 120, h: 32 },
          { x: 880, y: 140, w: 70, h: 340 }],
        exitPlat: 5, portalOx: 10,
        pool: {
          spikes: [
            { x: 620, y: 270, w: 34, plat: 3, invisible: true, radius: 90 }],
          orbs: [
            { x: 380, y: 290, r: 12, axis: 'x', min: 320, max: 440, speed: 1.3 }] } },

      // Mirrored: start right, drop leftward
      { start: { x: 860, y: 130 },
        platforms: [
          { x: 760, y: 130, w: 160, h: 50 },
          { x: 540, y: 260, w: 110, h: 34 },
          { x: 340, y: 350, w: 110, h: 34 },
          { x: 180, y: 270, w: 110, h: 34 },
          { x: 40, y: 180, w: 140, h: 300 }],
        exitPlat: 4, portalOx: 40,
        pool: {
          spikes: [],
          saws: [
            { x: 680, y: 220, r: 14, axis: 'y', min: 160, max: 320, speed: 1.45 },
            { x: 460, y: 300, r: 14, axis: 'y', min: 240, max: 400, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 14 — far ledge crumbles; catch hidden shelf
  // ═══════════════════════════════════════════════
  {
    name: 'FALSE LEDGE',
    theme: themes[13],
    stages: [
      // Gap looks jumpable; far pad sinks — catch shelf below then climb
      { start: { x: 70, y: 220 },
        platforms: [
          { x: 40, y: 220, w: 328, h: 60 },
          { x: 560, y: 220, w: 200, h: 50, floor: 'sink' },
          { x: 520, y: 350, w: 160, h: 36 },
          { x: 720, y: 280, w: 120, h: 36 },
          { x: 860, y: 200, w: 90, h: 280 }],
        exitPlat: 4, portalOx: 20,
        pool: {
          spikes: [],
          orbs: [
            { x: 420, y: 240, r: 12, axis: 'y', min: 180, max: 320, speed: 1.35 }] } },

      // Two crumbling ledges + one hidden catch
      { start: { x: 60, y: 200 },
        platforms: [
          { x: 40, y: 200, w: 200, h: 50 },
          { x: 360, y: 200, w: 140, h: 45, floor: 'sink' },
          { x: 620, y: 200, w: 140, h: 45, floor: 'sink' },
          { x: 500, y: 350, w: 150, h: 36 },
          { x: 700, y: 280, w: 120, h: 36 },
          { x: 840, y: 200, w: 110, h: 280 }],
        exitPlat: 5, portalOx: 40,
        pool: {
          spikes: [
            { x: 540, y: 350, w: 36, plat: 3, invisible: true, radius: 100 }],
          saws: [
            { x: 300, y: 250, r: 14, axis: 'y', min: 180, max: 340, speed: 1.4 }] } },

      // Crumble + stealth catch platform (narrow)
      { start: { x: 80, y: 210 },
        platforms: [
          { x: 40, y: 210, w: 280, h: 55 },
          { x: 520, y: 210, w: 220, h: 50, floor: 'sink' },
          { x: 480, y: 360, w: 100, h: 32 },
          { x: 640, y: 300, w: 120, h: 36 },
          { x: 800, y: 220, w: 140, h: 260 }],
        exitPlat: 4, portalOx: 70,
        pool: {
          spikes: [],
          orbs: [
            { x: 400, y: 260, r: 12, axis: 'y', min: 190, max: 360, speed: 1.4,
              invisible: true, radius: 115 }],
          saws: [
            { x: 580, y: 300, r: 13, axis: 'x', min: 500, max: 700, speed: 1.45 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 15 — bait pad looks deadly; real death is the pit
  // ═══════════════════════════════════════════════
  {
    name: 'BAIT',
    theme: themes[14],
    stages: [
      // Spiked-looking mid pad is the ONLY safe landing
      { start: { x: 70, y: 160 },
        platforms: [
          { x: 40, y: 160, w: 200, h: 50 },
          { x: 400, y: 300, w: 185, h: 40, floor: 'bait' },
          { x: 680, y: 220, w: 140, h: 40 },
          { x: 840, y: 160, w: 100, h: 320 }],
        exitPlat: 3, portalOx: 30,
        pool: {
          spikes: [],
          saws: [
            { x: 300, y: 250, r: 14, axis: 'y', min: 180, max: 340, speed: 1.35 },
            { x: 600, y: 250, r: 14, axis: 'y', min: 180, max: 340, speed: 1.4 }] } },

      // Bait pad + fake brown next to it (brown is death path)
      { start: { x: 70, y: 150 },
        platforms: [
          { x: 40, y: 150, w: 180, h: 50 },
          { x: 320, y: 320, w: 140, h: 40, floor: 'bait' },
          { x: 500, y: 320, w: 140, h: 40, floor: 'fake' },
          { x: 700, y: 240, w: 120, h: 40 },
          { x: 840, y: 170, w: 100, h: 300 },
          { x: 300, y: 460, w: 360, h: 60 }],
        exitPlat: 4, portalOx: 30,
        pool: {
          fakePrimary: [2],
          spikes: [
            { x: 340, y: 460, w: 45, plat: 5 },
            { x: 440, y: 460, w: 45, plat: 5 },
            { x: 540, y: 460, w: 45, plat: 5 }],
          orbs: [
            { x: 640, y: 280, r: 12, axis: 'y', min: 200, max: 360, speed: 1.4 }] } },

      // Two bait pads (safe); obvious orange floaters are sinks
      { start: { x: 70, y: 140 },
        platforms: [
          { x: 40, y: 140, w: 180, h: 50 },
          { x: 300, y: 280, w: 120, h: 36, floor: 'sink' },
          { x: 460, y: 340, w: 140, h: 40, floor: 'bait' },
          { x: 640, y: 280, w: 120, h: 36, floor: 'sink' },
          { x: 800, y: 200, w: 140, h: 280 },
          { x: 280, y: 460, w: 500, h: 60 }],
        exitPlat: 4, portalOx: 70,
        pool: {
          spikes: [
            { x: 320, y: 460, w: 48, plat: 5 },
            { x: 420, y: 460, w: 48, plat: 5 },
            { x: 520, y: 460, w: 48, plat: 5 },
            { x: 620, y: 460, w: 48, plat: 5 }],
          saws: [
            { x: 560, y: 240, r: 15, axis: 'x', min: 280, max: 760, speed: 1.55 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 16 — coin trail into collapsing floor; safe path has no coins
  // ═══════════════════════════════════════════════
  {
    name: 'COIN TRAIL',
    theme: themes[15],
    stages: [
      // Upper coin trail ends on fake; lower floor is the real route
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 300, w: 200, h: 50 },
          { x: 240, y: 300, w: 420, h: 50 },
          { x: 700, y: 240, w: 110, h: 40 },
          { x: 840, y: 180, w: 100, h: 300 },
          { x: 220, y: 160, w: 220, h: 40 },
          { x: 440, y: 160, w: 160, h: 40, floor: 'fake' }],
        exitPlat: 3, portalOx: 30,
        pool: {
          fakePrimary: [5],
          spikes: [],
          coins: [
            { x: 260, y: 130, group: 'trail' },
            { x: 320, y: 130, group: 'trail' },
            { x: 380, y: 130, group: 'trail' },
            { x: 450, y: 130, group: 'trail' },
            { x: 510, y: 130, group: 'trail' },
            { x: 560, y: 130, group: 'trail' }] } },

      // Longer trail + sink mid-shelf; ground route under with a pit spike
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 180, h: 50 },
          { x: 260, y: 320, w: 380, h: 50 },
          { x: 680, y: 260, w: 120, h: 40 },
          { x: 840, y: 190, w: 100, h: 290 },
          { x: 200, y: 150, w: 180, h: 36 },
          { x: 380, y: 150, w: 140, h: 36 },
          { x: 520, y: 150, w: 140, h: 36, floor: 'sink' },
          { x: 300, y: 460, w: 400, h: 50 }],
        exitPlat: 3, portalOx: 30,
        pool: {
          spikes: [
            { x: 360, y: 460, w: 48, plat: 7 },
            { x: 460, y: 460, w: 48, plat: 7 },
            { x: 560, y: 460, w: 48, plat: 7 }],
          coins: [
            { x: 240, y: 120, group: 'trail' },
            { x: 300, y: 120, group: 'trail' },
            { x: 360, y: 120, group: 'trail' },
            { x: 420, y: 120, group: 'trail' },
            { x: 480, y: 120, group: 'trail' },
            { x: 540, y: 120, group: 'trail' },
            { x: 600, y: 120, group: 'trail' }],
          orbs: [
            { x: 200, y: 250, r: 12, axis: 'y', min: 180, max: 300, speed: 1.25 }] } },

      // Split: coins lead right into fake bridge; drop left onto coin-free floor
      { start: { x: 70, y: 200 },
        platforms: [
          { x: 40, y: 220, w: 160, h: 50 },
          { x: 280, y: 220, w: 160, h: 45 },
          { x: 440, y: 220, w: 180, h: 45, floor: 'fake' },
          { x: 40, y: 380, w: 260, h: 50 },
          { x: 340, y: 380, w: 280, h: 50 },
          { x: 660, y: 300, w: 120, h: 40 },
          { x: 820, y: 220, w: 120, h: 260 }],
        exitPlat: 6, portalOx: 40,
        pool: {
          fakePrimary: [2],
          spikes: [
            { x: 380, y: 380, w: 40, plat: 4, invisible: true, radius: 95 }],
          coins: [
            { x: 300, y: 185, group: 'trail' },
            { x: 360, y: 185, group: 'trail' },
            { x: 420, y: 185, group: 'trail' },
            { x: 480, y: 185, group: 'trail' },
            { x: 540, y: 185, group: 'trail' }],
          saws: [
            { x: 600, y: 300, r: 14, axis: 'y', min: 240, max: 360, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 17 — last coin in cluster pops hidden floor spikes
  // ═══════════════════════════════════════════════
  {
    name: 'LAST COIN',
    theme: themes[16],
    stages: [
      // Cluster on mid pad; last coin shoots spikes under your feet
      { start: { x: 70, y: 240 },
        platforms: [
          { x: 40, y: 260, w: 220, h: 55 },
          { x: 360, y: 260, w: 240, h: 55 },
          { x: 700, y: 220, w: 120, h: 45 },
          { x: 860, y: 170, w: 90, h: 310 }],
        exitPlat: 3, portalOx: 25,
        pool: {
          spikes: [
            { x: 380, y: 260, w: 40, plat: 1, coinTrigger: 'cluster' },
            { x: 440, y: 260, w: 40, plat: 1, coinTrigger: 'cluster' },
            { x: 500, y: 260, w: 40, plat: 1, coinTrigger: 'cluster' }],
          coins: [
            { x: 400, y: 220, group: 'cluster' },
            { x: 450, y: 215, group: 'cluster' },
            { x: 500, y: 220, group: 'cluster' },
            { x: 550, y: 215, group: 'cluster' }],
          orbs: [
            { x: 300, y: 220, r: 12, axis: 'y', min: 160, max: 280, speed: 1.3 }] } },

      // Two clusters; only finishing either group pops that pad's spikes
      { start: { x: 60, y: 200 },
        platforms: [
          { x: 40, y: 220, w: 180, h: 50 },
          { x: 280, y: 280, w: 180, h: 45 },
          { x: 520, y: 280, w: 180, h: 45 },
          { x: 760, y: 200, w: 160, h: 280 }],
        exitPlat: 3, portalOx: 70,
        pool: {
          spikes: [
            { x: 300, y: 280, w: 36, plat: 1, coinTrigger: 'a' },
            { x: 360, y: 280, w: 36, plat: 1, coinTrigger: 'a' },
            { x: 540, y: 280, w: 36, plat: 2, coinTrigger: 'b' },
            { x: 600, y: 280, w: 36, plat: 2, coinTrigger: 'b' }],
          coins: [
            { x: 310, y: 245, group: 'a' },
            { x: 360, y: 240, group: 'a' },
            { x: 410, y: 245, group: 'a' },
            { x: 550, y: 245, group: 'b' },
            { x: 600, y: 240, group: 'b' },
            { x: 650, y: 245, group: 'b' }],
          saws: [
            { x: 460, y: 220, r: 14, axis: 'y', min: 160, max: 320, speed: 1.4 }] } },

      // Dense cluster; spikes cover almost the whole pad — skip or dash off
      { start: { x: 70, y: 180 },
        platforms: [
          { x: 40, y: 200, w: 200, h: 50 },
          { x: 320, y: 260, w: 300, h: 50 },
          { x: 700, y: 200, w: 120, h: 40 },
          { x: 860, y: 150, w: 90, h: 330 },
          { x: 300, y: 460, w: 360, h: 50 }],
        exitPlat: 3, portalOx: 25,
        pool: {
          spikes: [
            { x: 340, y: 260, w: 42, plat: 1, coinTrigger: 'hoard' },
            { x: 400, y: 260, w: 42, plat: 1, coinTrigger: 'hoard' },
            { x: 460, y: 260, w: 42, plat: 1, coinTrigger: 'hoard' },
            { x: 520, y: 260, w: 42, plat: 1, coinTrigger: 'hoard' },
            { x: 340, y: 460, w: 48, plat: 4 },
            { x: 440, y: 460, w: 48, plat: 4 },
            { x: 540, y: 460, w: 48, plat: 4 }],
          coins: [
            { x: 360, y: 220, group: 'hoard' },
            { x: 410, y: 215, group: 'hoard' },
            { x: 460, y: 220, group: 'hoard' },
            { x: 510, y: 215, group: 'hoard' },
            { x: 560, y: 220, group: 'hoard' }],
          orbs: [
            { x: 260, y: 220, r: 12, axis: 'x', min: 220, max: 320, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 18 — coins float over a gap; ground route is safer
  // ═══════════════════════════════════════════════
  {
    name: 'GAP BAIT',
    theme: themes[17],
    stages: [
      // Mid-air coin arc over the gap; low hop route is the real path
      { start: { x: 70, y: 200 },
        platforms: [
          { x: 40, y: 220, w: 200, h: 55 },
          { x: 280, y: 340, w: 110, h: 36 },
          { x: 430, y: 340, w: 110, h: 36 },
          { x: 580, y: 300, w: 110, h: 36 },
          { x: 740, y: 200, w: 180, h: 55 },
          { x: 260, y: 460, w: 480, h: 50 }],
        exitPlat: 4, portalOx: 90,
        pool: {
          spikes: [
            { x: 300, y: 460, w: 48, plat: 5 },
            { x: 400, y: 460, w: 48, plat: 5 },
            { x: 500, y: 460, w: 48, plat: 5 },
            { x: 600, y: 460, w: 48, plat: 5 }],
          coins: [
            { x: 300, y: 150, group: 'arc' },
            { x: 390, y: 115, group: 'arc' },
            { x: 480, y: 95, group: 'arc' },
            { x: 570, y: 115, group: 'arc' },
            { x: 660, y: 150, group: 'arc' }],
          orbs: [
            { x: 480, y: 200, r: 13, axis: 'y', min: 140, max: 280, speed: 1.35 }] } },

      // High coins tempt a long jump; low ledge path is the safe hop
      { start: { x: 60, y: 260 },
        platforms: [
          { x: 40, y: 280, w: 180, h: 50 },
          { x: 280, y: 380, w: 120, h: 36 },
          { x: 440, y: 380, w: 120, h: 36 },
          { x: 600, y: 380, w: 120, h: 36 },
          { x: 780, y: 290, w: 150, h: 190 }],
        exitPlat: 4, portalOx: 60,
        pool: {
          spikes: [],
          coins: [
            { x: 300, y: 160, group: 'sky' },
            { x: 400, y: 130, group: 'sky' },
            { x: 500, y: 120, group: 'sky' },
            { x: 600, y: 130, group: 'sky' },
            { x: 700, y: 160, group: 'sky' }],
          saws: [
            { x: 360, y: 240, r: 14, axis: 'x', min: 240, max: 520, speed: 1.5 },
            { x: 560, y: 220, r: 13, axis: 'x', min: 440, max: 720, speed: 1.45 }] } },

      // Coins over void; taking them means missing the narrow safe shelf
      { start: { x: 70, y: 180 },
        platforms: [
          { x: 40, y: 200, w: 200, h: 50 },
          { x: 360, y: 340, w: 100, h: 32 },
          { x: 520, y: 340, w: 100, h: 32 },
          { x: 700, y: 260, w: 120, h: 40 },
          { x: 860, y: 180, w: 90, h: 300 },
          { x: 280, y: 460, w: 420, h: 50 }],
        exitPlat: 4, portalOx: 25,
        pool: {
          spikes: [
            { x: 320, y: 460, w: 48, plat: 5 },
            { x: 420, y: 460, w: 48, plat: 5 },
            { x: 520, y: 460, w: 48, plat: 5 }],
          coins: [
            { x: 300, y: 140, group: 'void' },
            { x: 400, y: 110, group: 'void' },
            { x: 500, y: 100, group: 'void' },
            { x: 600, y: 120, group: 'void' }],
          orbs: [
            { x: 450, y: 220, r: 12, axis: 'y', min: 150, max: 320, speed: 1.4,
              invisible: true, radius: 110 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 19 — spring into spike ceiling; tap jump to cut the arc
  // ═══════════════════════════════════════════════
  {
    name: 'SPRING CEIL',
    theme: themes[18],
    stages: [
      // Full bounce = ceiling spikes; tap jump early → mid ledge → exit
      { start: { x: 70, y: 380 },
        platforms: [
          { x: 40, y: 400, w: 160, h: 50 },
          { x: 240, y: 400, w: 100, h: 40, floor: 'spring', boost: -18.5 },
          { x: 390, y: 320, w: 150, h: 36 },
          { x: 580, y: 240, w: 130, h: 36 },
          { x: 760, y: 170, w: 160, h: 300 },
          { x: 200, y: 0, w: 280, h: 48 }],
        exitPlat: 4, portalOx: 70,
        pool: {
          spikes: [
            { x: 220, y: 48, w: 50, h: 26, ceil: true },
            { x: 290, y: 48, w: 50, h: 26, ceil: true },
            { x: 360, y: 48, w: 50, h: 26, ceil: true }],
          orbs: [
            { x: 520, y: 200, r: 12, axis: 'y', min: 140, max: 280, speed: 1.3 }] } },

      // Wider spike ceiling; cut to catch side shelf, then climb
      { start: { x: 60, y: 360 },
        platforms: [
          { x: 40, y: 380, w: 140, h: 50 },
          { x: 220, y: 380, w: 110, h: 40, floor: 'spring', boost: -19 },
          { x: 400, y: 300, w: 130, h: 36 },
          { x: 570, y: 230, w: 120, h: 36 },
          { x: 740, y: 170, w: 180, h: 290 },
          { x: 180, y: 0, w: 320, h: 50 },
          { x: 200, y: 500, w: 400, h: 40 }],
        exitPlat: 4, portalOx: 80,
        pool: {
          spikes: [
            { x: 200, y: 50, w: 48, h: 28, ceil: true },
            { x: 270, y: 50, w: 48, h: 28, ceil: true },
            { x: 340, y: 50, w: 48, h: 28, ceil: true },
            { x: 410, y: 50, w: 48, h: 28, ceil: true },
            { x: 280, y: 500, w: 48, plat: 6 },
            { x: 380, y: 500, w: 48, plat: 6 }],
          saws: [
            { x: 500, y: 190, r: 14, axis: 'x', min: 400, max: 640, speed: 1.45 }] } },

      // Cut first spring to land on second; full first bounce still hits ceiling
      { start: { x: 70, y: 400 },
        platforms: [
          { x: 40, y: 420, w: 140, h: 50 },
          { x: 220, y: 420, w: 90, h: 36, floor: 'spring', boost: -18 },
          { x: 380, y: 330, w: 100, h: 36, floor: 'spring', boost: -14.5 },
          { x: 560, y: 240, w: 130, h: 36 },
          { x: 760, y: 170, w: 160, h: 300 },
          { x: 200, y: 0, w: 360, h: 46 }],
        exitPlat: 4, portalOx: 70,
        pool: {
          spikes: [
            { x: 220, y: 46, w: 46, h: 26, ceil: true },
            { x: 290, y: 46, w: 46, h: 26, ceil: true },
            { x: 360, y: 46, w: 46, h: 26, ceil: true },
            { x: 430, y: 46, w: 46, h: 26, ceil: true },
            { x: 500, y: 46, w: 46, h: 26, ceil: true }],
          orbs: [
            { x: 500, y: 190, r: 12, axis: 'y', min: 120, max: 260, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 20 — twin springs: one safe, one into a wall
  // ═══════════════════════════════════════════════
  {
    name: 'TWIN SPRING',
    theme: themes[19],
    stages: [
      // Left spring → high ledge + exit; right spring → wall + pit
      { start: { x: 70, y: 360 },
        platforms: [
          { x: 40, y: 380, w: 180, h: 50 },
          { x: 280, y: 380, w: 90, h: 40, floor: 'spring', boost: -16.5, kick: 1 },
          { x: 390, y: 380, w: 90, h: 40, floor: 'spring', boost: -15, kick: 8 },
          { x: 500, y: 150, w: 170, h: 40 },
          { x: 720, y: 150, w: 200, h: 310 },
          { x: 580, y: 0, w: 90, h: 220 },
          { x: 300, y: 500, w: 400, h: 40 }],
        exitPlat: 4, portalOx: 90,
        pool: {
          spikes: [
            { x: 580, y: 100, w: 40, h: 36 },
            { x: 580, y: 150, w: 40, h: 36 },
            { x: 360, y: 500, w: 48, plat: 6 },
            { x: 460, y: 500, w: 48, plat: 6 },
            { x: 560, y: 500, w: 48, plat: 6 }],
          orbs: [
            { x: 240, y: 280, r: 12, axis: 'y', min: 200, max: 360, speed: 1.25 }] } },

      // Mirrored: right spring is safe, left dumps into the wall
      { start: { x: 860, y: 360 },
        platforms: [
          { x: 740, y: 380, w: 180, h: 50 },
          { x: 590, y: 380, w: 90, h: 40, floor: 'spring', boost: -15, kick: -8 },
          { x: 480, y: 380, w: 90, h: 40, floor: 'spring', boost: -16.5, kick: -1 },
          { x: 280, y: 150, w: 170, h: 40 },
          { x: 40, y: 150, w: 200, h: 310 },
          { x: 280, y: 0, w: 90, h: 220 },
          { x: 260, y: 500, w: 400, h: 40 }],
        exitPlat: 4, portalOx: 70,
        pool: {
          spikes: [
            { x: 330, y: 100, w: 40, h: 36 },
            { x: 330, y: 150, w: 40, h: 36 },
            { x: 300, y: 500, w: 48, plat: 6 },
            { x: 400, y: 500, w: 48, plat: 6 },
            { x: 500, y: 500, w: 48, plat: 6 }],
          saws: [
            { x: 700, y: 260, r: 13, axis: 'y', min: 180, max: 340, speed: 1.35 }] } },

      // Three identical-looking springs; only the middle reaches the exit shelf
      { start: { x: 70, y: 380 },
        platforms: [
          { x: 40, y: 400, w: 160, h: 50 },
          { x: 240, y: 400, w: 80, h: 36, floor: 'spring', boost: -15, kick: 8.5 },
          { x: 340, y: 400, w: 80, h: 36, floor: 'spring', boost: -17, kick: 1.2 },
          { x: 440, y: 400, w: 80, h: 36, floor: 'spring', boost: -15, kick: 8.5 },
          { x: 540, y: 140, w: 150, h: 40 },
          { x: 760, y: 140, w: 160, h: 320 },
          { x: 620, y: 0, w: 70, h: 200 },
          { x: 220, y: 500, w: 420, h: 40 }],
        exitPlat: 5, portalOx: 70,
        pool: {
          spikes: [
            { x: 620, y: 100, w: 36, h: 40 },
            { x: 620, y: 140, w: 36, h: 40 },
            { x: 280, y: 500, w: 48, plat: 7 },
            { x: 380, y: 500, w: 48, plat: 7 },
            { x: 480, y: 500, w: 48, plat: 7 }],
          orbs: [
            { x: 200, y: 300, r: 12, axis: 'x', min: 140, max: 280, speed: 1.3 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 21 — bounce then reverse mid-air onto a ledge behind you
  // ═══════════════════════════════════════════════
  {
    name: 'REVERSE',
    theme: themes[20],
    stages: [
      // Spring kicks right toward a fake ledge; real shelf is behind start
      { start: { x: 200, y: 360 },
        platforms: [
          { x: 160, y: 380, w: 140, h: 50 },
          { x: 340, y: 380, w: 100, h: 40, floor: 'spring', boost: -15.5, kick: 3.2 },
          { x: 40, y: 250, w: 160, h: 36 },
          { x: 40, y: 150, w: 140, h: 40 },
          { x: 40, y: 190, w: 55, h: 270 },
          { x: 560, y: 220, w: 150, h: 36, floor: 'fake' },
          { x: 500, y: 500, w: 300, h: 40 }],
        exitPlat: 3, portalOx: 40,
        pool: {
          fakePrimary: [5],
          spikes: [
            { x: 540, y: 500, w: 48, plat: 6 },
            { x: 640, y: 500, w: 48, plat: 6 }],
          orbs: [
            { x: 480, y: 280, r: 12, axis: 'y', min: 180, max: 340, speed: 1.3 }] } },

      // Stronger right kick; hidden ledge under a ceiling lip behind you
      { start: { x: 240, y: 340 },
        platforms: [
          { x: 200, y: 360, w: 130, h: 50 },
          { x: 380, y: 360, w: 100, h: 40, floor: 'spring', boost: -16, kick: 3.8 },
          { x: 40, y: 260, w: 150, h: 32 },
          { x: 40, y: 0, w: 220, h: 70 },
          { x: 40, y: 160, w: 140, h: 40 },
          { x: 40, y: 200, w: 55, h: 260 },
          { x: 620, y: 200, w: 150, h: 40, floor: 'sink' },
          { x: 580, y: 500, w: 300, h: 40 }],
        exitPlat: 4, portalOx: 40,
        pool: {
          spikes: [
            { x: 60, y: 70, w: 44, h: 22, ceil: true },
            { x: 130, y: 70, w: 44, h: 22, ceil: true },
            { x: 620, y: 500, w: 48, plat: 7 },
            { x: 720, y: 500, w: 48, plat: 7 }],
          saws: [
            { x: 520, y: 240, r: 14, axis: 'x', min: 420, max: 700, speed: 1.5 }] } },

      // Bounce and reverse onto a mid shelf, then left to the exit tower
      { start: { x: 400, y: 380 },
        platforms: [
          { x: 360, y: 400, w: 120, h: 45 },
          { x: 520, y: 400, w: 100, h: 40, floor: 'spring', boost: -15.5, kick: 3.5 },
          { x: 180, y: 290, w: 140, h: 32 },
          { x: 40, y: 200, w: 130, h: 36 },
          { x: 40, y: 120, w: 130, h: 40 },
          { x: 40, y: 160, w: 55, h: 280 },
          { x: 700, y: 240, w: 140, h: 40, floor: 'fake' },
          { x: 660, y: 500, w: 260, h: 40 }],
        exitPlat: 4, portalOx: 35,
        pool: {
          fakePrimary: [6],
          spikes: [
            { x: 700, y: 500, w: 48, plat: 7 },
            { x: 800, y: 500, w: 48, plat: 7 }],
          orbs: [
            { x: 320, y: 240, r: 12, axis: 'y', min: 160, max: 320, speed: 1.35 }],
          saws: [
            { x: 600, y: 280, r: 13, axis: 'y', min: 180, max: 380, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 22 — invisible line flips gravity (floor ↔ ceiling)
  // ═══════════════════════════════════════════════
  {
    name: 'GRAV LINE',
    theme: themes[21],
    stages: [
      // Walk through invisible strip → fall "up" onto ceiling → door
      { start: { x: 70, y: 380 },
        platforms: [
          { x: 40, y: 400, w: 880, h: 60 },
          { x: 40, y: 40, w: 880, h: 60 },
          { x: 0, y: 40, w: 40, h: 420 },
          { x: 920, y: 40, w: 40, h: 420 }],
        exitPlat: 1, portalOx: 780, portalSide: 'bottom',
        pool: {
          spikes: [
            { x: 500, y: 400, w: 40, plat: 0, invisible: true, radius: 90 }],
          gravTriggers: [
            { x: 400, y: 100, w: 12, h: 300, invertVy: false }] } },

      // Two flip lines; end on floor again with door on the right
      { start: { x: 60, y: 380 },
        platforms: [
          { x: 40, y: 400, w: 880, h: 55 },
          { x: 40, y: 50, w: 880, h: 55 },
          { x: 0, y: 50, w: 40, h: 405 },
          { x: 920, y: 50, w: 40, h: 405 }],
        exitPlat: 0, portalOx: 800,
        pool: {
          spikes: [
            { x: 300, y: 50, w: 44, h: 22, ceil: true },
            { x: 600, y: 400, w: 40, plat: 0 }],
          gravTriggers: [
            { x: 320, y: 100, w: 12, h: 300, invertVy: false },
            { x: 640, y: 100, w: 12, h: 300, invertVy: false }],
          orbs: [
            { x: 480, y: 250, r: 12, axis: 'y', min: 140, max: 360, speed: 1.3 }] } },

      // Flip mid-room; ceiling path has a sink pad, floor path has spikes
      { start: { x: 70, y: 360 },
        platforms: [
          { x: 40, y: 380, w: 400, h: 55 },
          { x: 520, y: 380, w: 400, h: 55 },
          { x: 40, y: 40, w: 400, h: 55 },
          { x: 520, y: 40, w: 200, h: 55, floor: 'sink' },
          { x: 760, y: 40, w: 160, h: 55 },
          { x: 0, y: 40, w: 40, h: 395 },
          { x: 920, y: 40, w: 40, h: 395 }],
        exitPlat: 4, portalOx: 60, portalSide: 'bottom',
        pool: {
          spikes: [
            { x: 560, y: 380, w: 48, plat: 1 },
            { x: 660, y: 380, w: 48, plat: 1 }],
          gravTriggers: [
            { x: 450, y: 90, w: 14, h: 290, invertVy: false }],
          saws: [
            { x: 480, y: 240, r: 14, axis: 'y', min: 120, max: 340, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 23 — visible up-door is fake; real door after 2 flips
  // ═══════════════════════════════════════════════
  {
    name: 'FAKE UP',
    theme: themes[22],
    stages: [
      // High door is fake; flip twice (back to floor) and the real door appears
      { start: { x: 70, y: 380 },
        platforms: [
          { x: 40, y: 400, w: 880, h: 55 },
          { x: 40, y: 50, w: 880, h: 55 },
          { x: 700, y: 220, w: 160, h: 40 },
          { x: 0, y: 50, w: 40, h: 405 },
          { x: 920, y: 50, w: 40, h: 405 }],
        exitPlat: 0, portalOx: 800, portalNeedFlips: 2,
        fakeDoorPlat: 2, fakeDoorOx: 60,
        pool: {
          spikes: [],
          gravTriggers: [
            { x: 360, y: 100, w: 12, h: 300, invertVy: false },
            { x: 620, y: 100, w: 12, h: 300, invertVy: false }],
          orbs: [
            { x: 500, y: 260, r: 12, axis: 'x', min: 400, max: 640, speed: 1.35 }] } },

      // Fake mid door; after 2 flips real door is on the far floor
      { start: { x: 70, y: 360 },
        platforms: [
          { x: 40, y: 380, w: 880, h: 55 },
          { x: 40, y: 40, w: 880, h: 55 },
          { x: 780, y: 280, w: 120, h: 40 },
          { x: 0, y: 40, w: 40, h: 395 },
          { x: 920, y: 40, w: 40, h: 395 }],
        exitPlat: 0, portalOx: 40, portalNeedFlips: 2,
        fakeDoorPlat: 2, fakeDoorOx: 40,
        pool: {
          spikes: [
            { x: 500, y: 380, w: 40, plat: 0, invisible: true, radius: 100 }],
          gravTriggers: [
            { x: 280, y: 90, w: 12, h: 290, invertVy: false },
            { x: 560, y: 90, w: 12, h: 290, invertVy: false }],
          saws: [
            { x: 420, y: 220, r: 13, axis: 'y', min: 120, max: 340, speed: 1.35 }] } },

      // Three lines; door reveals after the second flip on the floor
      { start: { x: 60, y: 380 },
        platforms: [
          { x: 40, y: 400, w: 880, h: 55 },
          { x: 40, y: 45, w: 880, h: 55 },
          { x: 420, y: 200, w: 140, h: 40 },
          { x: 0, y: 45, w: 40, h: 410 },
          { x: 920, y: 45, w: 40, h: 410 }],
        exitPlat: 0, portalOx: 800, portalNeedFlips: 2,
        fakeDoorPlat: 2, fakeDoorOx: 50,
        pool: {
          spikes: [
            { x: 200, y: 45, w: 44, h: 24, ceil: true },
            { x: 700, y: 400, w: 40, plat: 0 }],
          gravTriggers: [
            { x: 240, y: 100, w: 12, h: 300, invertVy: false },
            { x: 480, y: 100, w: 12, h: 300, invertVy: false },
            { x: 720, y: 100, w: 12, h: 300, invertVy: false }],
          orbs: [
            { x: 600, y: 250, r: 12, axis: 'y', min: 130, max: 360, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 24 — looks like a full commitment jump; small hop is safe, overjump = ceiling
  // ═══════════════════════════════════════════════
  {
    name: 'SMALL HOP',
    theme: themes[23],
    stages: [
      // Short near pad; full arc clears it into ceiling spikes / void
      { start: { x: 70, y: 340 },
        platforms: [
          { x: 40, y: 360, w: 200, h: 50 },
          { x: 300, y: 350, w: 70, h: 36 },
          { x: 520, y: 300, w: 160, h: 40 },
          { x: 740, y: 240, w: 180, h: 300 },
          { x: 240, y: 0, w: 420, h: 48 }],
        exitPlat: 3, portalOx: 80,
        pool: {
          spikes: [
            { x: 280, y: 48, w: 48, h: 28, ceil: true },
            { x: 350, y: 48, w: 48, h: 28, ceil: true },
            { x: 420, y: 48, w: 48, h: 28, ceil: true },
            { x: 490, y: 48, w: 48, h: 28, ceil: true }],
          orbs: [
            { x: 460, y: 240, r: 12, axis: 'y', min: 160, max: 320, speed: 1.25 }] } },

      // Coins bait the high arc; low hop chain under the spikes
      { start: { x: 60, y: 360 },
        platforms: [
          { x: 40, y: 380, w: 180, h: 50 },
          { x: 280, y: 370, w: 64, h: 34 },
          { x: 400, y: 360, w: 64, h: 34 },
          { x: 520, y: 350, w: 64, h: 34 },
          { x: 680, y: 280, w: 220, h: 50 },
          { x: 220, y: 0, w: 480, h: 48 }],
        exitPlat: 4, portalOx: 100,
        pool: {
          spikes: [
            { x: 260, y: 48, w: 46, h: 26, ceil: true },
            { x: 330, y: 48, w: 46, h: 26, ceil: true },
            { x: 400, y: 48, w: 46, h: 26, ceil: true },
            { x: 470, y: 48, w: 46, h: 26, ceil: true },
            { x: 540, y: 48, w: 46, h: 26, ceil: true }],
          coins: [
            { x: 320, y: 200, group: 'bait' },
            { x: 400, y: 170, group: 'bait' },
            { x: 480, y: 170, group: 'bait' },
            { x: 560, y: 200, group: 'bait' }],
          saws: [
            { x: 600, y: 260, r: 13, axis: 'x', min: 500, max: 700, speed: 1.4 }] } },

      // Two near pads under a low ceiling; overshoot either hop into spikes
      { start: { x: 70, y: 320 },
        platforms: [
          { x: 40, y: 340, w: 190, h: 50 },
          { x: 290, y: 330, w: 56, h: 32 },
          { x: 420, y: 320, w: 56, h: 32 },
          { x: 560, y: 280, w: 100, h: 36 },
          { x: 720, y: 220, w: 200, h: 320 },
          { x: 240, y: 0, w: 420, h: 50 },
          { x: 280, y: 500, w: 360, h: 40 }],
        exitPlat: 4, portalOx: 90,
        pool: {
          spikes: [
            { x: 270, y: 50, w: 46, h: 28, ceil: true },
            { x: 340, y: 50, w: 46, h: 28, ceil: true },
            { x: 410, y: 50, w: 46, h: 28, ceil: true },
            { x: 480, y: 50, w: 46, h: 28, ceil: true },
            { x: 550, y: 50, w: 46, h: 28, ceil: true },
            { x: 340, y: 500, w: 48, plat: 6 },
            { x: 440, y: 500, w: 48, plat: 6 }],
          orbs: [
            { x: 500, y: 220, r: 12, axis: 'y', min: 140, max: 300, speed: 1.35,
              invisible: true, radius: 105 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 25 — narrowing pads; the last one retracts on landing
  // ═══════════════════════════════════════════════
  {
    name: 'NARROW',
    theme: themes[24],
    stages: [
      // Wide → mid → thin → instant sink; leap to exit as it drops
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 180, h: 50 },
          { x: 280, y: 300, w: 130, h: 36 },
          { x: 460, y: 280, w: 90, h: 34 },
          { x: 600, y: 260, w: 56, h: 32, floor: 'sink', delay: 28 },
          { x: 720, y: 220, w: 200, h: 320 }],
        exitPlat: 4, portalOx: 80,
        pool: {
          spikes: [],
          orbs: [
            { x: 400, y: 200, r: 12, axis: 'y', min: 140, max: 280, speed: 1.3 }] } },

      // Tighter chain; final pad vanishes almost on touch
      { start: { x: 50, y: 320 },
        platforms: [
          { x: 30, y: 340, w: 160, h: 50 },
          { x: 240, y: 320, w: 110, h: 34 },
          { x: 400, y: 300, w: 78, h: 32 },
          { x: 530, y: 280, w: 58, h: 30 },
          { x: 640, y: 260, w: 44, h: 28, floor: 'sink', delay: 22 },
          { x: 740, y: 200, w: 180, h: 340 }],
        exitPlat: 5, portalOx: 70,
        pool: {
          spikes: [
            { x: 360, y: 500, w: 48, h: 18 },
            { x: 480, y: 500, w: 48, h: 18 }],
          saws: [
            { x: 480, y: 200, r: 13, axis: 'x', min: 380, max: 580, speed: 1.35 }] } },

      // Four steps down; last retracts — must bounce to a short exit shelf
      { start: { x: 50, y: 280 },
        platforms: [
          { x: 30, y: 300, w: 150, h: 48 },
          { x: 230, y: 290, w: 100, h: 34 },
          { x: 380, y: 280, w: 72, h: 32 },
          { x: 500, y: 270, w: 50, h: 30 },
          { x: 600, y: 260, w: 40, h: 28, floor: 'sink', delay: 18 },
          { x: 700, y: 300, w: 90, h: 36 },
          { x: 820, y: 220, w: 120, h: 320 }],
        exitPlat: 6, portalOx: 40,
        pool: {
          spikes: [
            { x: 720, y: 300, w: 36, plat: 5, invisible: true, radius: 90 }],
          orbs: [
            { x: 560, y: 180, r: 12, axis: 'y', min: 120, max: 260, speed: 1.4 }],
          saws: [
            { x: 340, y: 200, r: 12, axis: 'x', min: 260, max: 420, speed: 1.3 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 26 — marked "safe" landing is one tile right of the real pad
  // ═══════════════════════════════════════════════
  {
    name: 'OFFSET',
    theme: themes[25],
    stages: [
      // Marked decoy at the gap end; solid pad sits one tile (40px) left
      { start: { x: 70, y: 320 },
        platforms: [
          { x: 40, y: 340, w: 270, h: 50 },
          { x: 420, y: 300, w: 80, h: 36 },
          { x: 460, y: 300, w: 100, h: 36, decoy: true },
          { x: 600, y: 240, w: 220, h: 300 }],
        exitPlat: 3, portalOx: 90,
        pool: {
          spikes: [],
          orbs: [
            { x: 360, y: 220, r: 12, axis: 'y', min: 150, max: 300, speed: 1.25 }] } },

      // Two offset landings in a row — always land left of the paint mark
      { start: { x: 60, y: 340 },
        platforms: [
          { x: 40, y: 360, w: 180, h: 50 },
          { x: 320, y: 330, w: 70, h: 34 },
          { x: 360, y: 330, w: 90, h: 34, decoy: true },
          { x: 520, y: 290, w: 70, h: 34 },
          { x: 560, y: 290, w: 90, h: 34, decoy: true },
          { x: 720, y: 230, w: 200, h: 310 }],
        exitPlat: 5, portalOx: 80,
        pool: {
          spikes: [
            { x: 400, y: 500, w: 48, h: 18 },
            { x: 560, y: 500, w: 48, h: 18 }],
          saws: [
            { x: 460, y: 220, r: 13, axis: 'x', min: 380, max: 560, speed: 1.4 }] } },

      // Marked high ledge is a lie; real shelf is one tile left + lower
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 200, h: 50 },
          { x: 360, y: 280, w: 64, h: 32 },
          { x: 400, y: 240, w: 110, h: 36, decoy: true },
          { x: 560, y: 260, w: 110, h: 34 },
          { x: 600, y: 220, w: 100, h: 36, decoy: true },
          { x: 760, y: 180, w: 160, h: 360 }],
        exitPlat: 5, portalOx: 60,
        pool: {
          spikes: [
            { x: 420, y: 500, w: 48, h: 18 },
            { x: 520, y: 500, w: 48, h: 18 },
            { x: 620, y: 500, w: 48, h: 18 }],
          coins: [
            { x: 450, y: 180, group: 'bait' },
            { x: 640, y: 160, group: 'bait' }],
          orbs: [
            { x: 500, y: 200, r: 12, axis: 'y', min: 130, max: 280, speed: 1.35,
              invisible: true, radius: 100 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 27 — hidden line swaps left/right; panic-correct into the pit
  // ═══════════════════════════════════════════════
  {
    name: 'SWAP',
    theme: themes[26],
    stages: [
      // Hold right across the line → input flips; press "left" to correct = into pit
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 320, h: 50 },
          { x: 400, y: 320, w: 80, h: 50 },
          { x: 560, y: 320, w: 360, h: 50 },
          { x: 480, y: 480, w: 100, h: 50 }],
        exitPlat: 2, portalOx: 200,
        pool: {
          ctrlTriggers: [
            { x: 350, y: 100, w: 12, h: 300 }],
          spikes: [
            { x: 500, y: 480, w: 48, plat: 3 },
            { x: 540, y: 480, w: 40, plat: 3 }],
          orbs: [
            { x: 700, y: 250, r: 12, axis: 'y', min: 170, max: 310, speed: 1.25 }] } },

      // Line mid-run before a jump; swapped jump commitment dumps into the gap
      { start: { x: 60, y: 280 },
        platforms: [
          { x: 40, y: 300, w: 280, h: 50 },
          { x: 360, y: 300, w: 70, h: 50 },
          { x: 520, y: 280, w: 100, h: 40 },
          { x: 700, y: 240, w: 220, h: 300 },
          { x: 430, y: 480, w: 120, h: 50 }],
        exitPlat: 3, portalOx: 90,
        pool: {
          ctrlTriggers: [
            { x: 300, y: 80, w: 12, h: 320 }],
          spikes: [
            { x: 450, y: 480, w: 48, plat: 4 },
            { x: 500, y: 480, w: 48, plat: 4 }],
          saws: [
            { x: 600, y: 200, r: 13, axis: 'x', min: 520, max: 700, speed: 1.4 }] } },

      // Two lines: first swap near a pit lip, second keeps you scrambled
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 240, h: 50 },
          { x: 320, y: 320, w: 70, h: 50 },
          { x: 470, y: 320, w: 70, h: 50 },
          { x: 620, y: 300, w: 100, h: 40 },
          { x: 780, y: 240, w: 140, h: 300 },
          { x: 390, y: 480, w: 100, h: 50 },
          { x: 540, y: 480, w: 100, h: 50 }],
        exitPlat: 4, portalOx: 50,
        pool: {
          ctrlTriggers: [
            { x: 270, y: 90, w: 12, h: 310 },
            { x: 560, y: 90, w: 12, h: 310 }],
          spikes: [
            { x: 410, y: 480, w: 48, plat: 5 },
            { x: 560, y: 480, w: 48, plat: 6 }],
          orbs: [
            { x: 700, y: 220, r: 12, axis: 'y', min: 140, max: 300, speed: 1.35,
              invisible: true, radius: 100 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 28 — invert, restore, invert again right before the door
  // ═══════════════════════════════════════════════
  {
    name: 'REFLIP',
    theme: themes[27],
    stages: [
      // Swap → navigate inverted → restore → swap again on the door approach
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 200, h: 50 },
          { x: 280, y: 320, w: 160, h: 50 },
          { x: 520, y: 320, w: 180, h: 50 },
          { x: 760, y: 280, w: 160, h: 50 },
          { x: 440, y: 480, w: 90, h: 50 }],
        exitPlat: 3, portalOx: 70,
        pool: {
          ctrlTriggers: [
            { x: 230, y: 100, w: 12, h: 300 },
            { x: 470, y: 100, w: 12, h: 300 },
            { x: 700, y: 80, w: 12, h: 320 }],
          spikes: [
            { x: 460, y: 480, w: 48, plat: 4 }],
          orbs: [
            { x: 600, y: 240, r: 12, axis: 'y', min: 160, max: 310, speed: 1.3 }] } },

      // Same gag with tighter lips and a mid pit under the "safe" restored stretch
      { start: { x: 50, y: 280 },
        platforms: [
          { x: 30, y: 300, w: 180, h: 50 },
          { x: 250, y: 300, w: 140, h: 50 },
          { x: 460, y: 300, w: 150, h: 50 },
          { x: 680, y: 260, w: 90, h: 40 },
          { x: 820, y: 220, w: 120, h: 320 },
          { x: 400, y: 480, w: 80, h: 50 },
          { x: 620, y: 480, w: 80, h: 50 }],
        exitPlat: 4, portalOx: 40,
        pool: {
          ctrlTriggers: [
            { x: 200, y: 90, w: 12, h: 300 },
            { x: 420, y: 90, w: 12, h: 300 },
            { x: 640, y: 70, w: 12, h: 320 }],
          spikes: [
            { x: 420, y: 480, w: 40, plat: 5 },
            { x: 640, y: 480, w: 40, plat: 6 }],
          saws: [
            { x: 560, y: 220, r: 13, axis: 'x', min: 480, max: 660, speed: 1.4 }] } },

      // Extra restore/swap cadence; last flip sits one step before the door pad
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 30, y: 320, w: 160, h: 48 },
          { x: 230, y: 320, w: 120, h: 48 },
          { x: 400, y: 320, w: 120, h: 48 },
          { x: 570, y: 300, w: 100, h: 40 },
          { x: 720, y: 280, w: 80, h: 36 },
          { x: 840, y: 220, w: 100, h: 320 },
          { x: 340, y: 480, w: 80, h: 50 },
          { x: 510, y: 480, w: 80, h: 50 },
          { x: 660, y: 480, w: 80, h: 50 }],
        exitPlat: 5, portalOx: 30,
        pool: {
          ctrlTriggers: [
            { x: 180, y: 90, w: 12, h: 300 },
            { x: 360, y: 90, w: 12, h: 300 },
            { x: 530, y: 80, w: 12, h: 310 },
            { x: 690, y: 70, w: 12, h: 320 }],
          spikes: [
            { x: 360, y: 480, w: 40, plat: 6 },
            { x: 530, y: 480, w: 40, plat: 7 },
            { x: 680, y: 480, w: 40, plat: 8 }],
          orbs: [
            { x: 640, y: 200, r: 12, axis: 'y', min: 130, max: 280, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 29 — moving pads only align on every third beat
  // ═══════════════════════════════════════════════
  {
    name: 'COUNT',
    theme: themes[28],
    stages: [
      // One bridge pad: parks away on beats 1–2, slides into the gap on beat 3
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 220, h: 50 },
          { x: 200, y: 320, w: 100, h: 40 },
          { x: 640, y: 320, w: 280, h: 50 },
          { x: 320, y: 480, w: 320, h: 50 }],
        exitPlat: 2, portalOx: 140,
        pool: {
          rhythm: { period: 34, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 200, align: 400, min: 200, max: 500,
              safeBeat: 2, speed: 6.2, chance: 1 }],
          spikes: [
            { x: 360, y: 480, w: 48, plat: 3 },
            { x: 440, y: 480, w: 48, plat: 3 },
            { x: 520, y: 480, w: 48, plat: 3 }],
          orbs: [
            { x: 480, y: 220, r: 12, axis: 'y', min: 150, max: 300, speed: 1.2 }] } },

      // Twin pads must both be in on beat 3; instinctive early hops miss
      { start: { x: 50, y: 280 },
        platforms: [
          { x: 30, y: 300, w: 180, h: 50 },
          { x: 160, y: 300, w: 90, h: 36 },
          { x: 520, y: 300, w: 90, h: 36 },
          { x: 720, y: 280, w: 200, h: 50 },
          { x: 280, y: 480, w: 400, h: 50 }],
        exitPlat: 3, portalOx: 90,
        pool: {
          rhythm: { period: 32, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 160, align: 300, min: 160, max: 360,
              safeBeat: 2, speed: 6.5, chance: 1 },
            { plat: 2, rhythm: true, away: 560, align: 440, min: 400, max: 560,
              safeBeat: 2, speed: 6.5, chance: 1 }],
          spikes: [
            { x: 320, y: 480, w: 48, plat: 4 },
            { x: 400, y: 480, w: 48, plat: 4 },
            { x: 480, y: 480, w: 48, plat: 4 },
            { x: 560, y: 480, w: 48, plat: 4 }],
          saws: [
            { x: 480, y: 200, r: 12, axis: 'y', min: 140, max: 280, speed: 1.35 }] } },

      // Faster clock; short align window — leave on the beat or sink
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 30, y: 320, w: 160, h: 48 },
          { x: 140, y: 320, w: 80, h: 34 },
          { x: 400, y: 300, w: 80, h: 34 },
          { x: 640, y: 280, w: 80, h: 34 },
          { x: 800, y: 240, w: 140, h: 300 },
          { x: 240, y: 480, w: 520, h: 50 }],
        exitPlat: 4, portalOx: 50,
        pool: {
          rhythm: { period: 28, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 140, align: 260, min: 140, max: 320,
              safeBeat: 2, speed: 7.0, chance: 1 },
            { plat: 2, rhythm: true, away: 480, align: 400, min: 360, max: 500,
              safeBeat: 2, speed: 7.0, chance: 1 },
            { plat: 3, rhythm: true, away: 700, align: 560, min: 520, max: 720,
              safeBeat: 2, speed: 7.0, chance: 1 }],
          spikes: [
            { x: 280, y: 480, w: 48, plat: 5 },
            { x: 380, y: 480, w: 48, plat: 5 },
            { x: 480, y: 480, w: 48, plat: 5 },
            { x: 580, y: 480, w: 48, plat: 5 },
            { x: 680, y: 480, w: 48, plat: 5 }],
          orbs: [
            { x: 500, y: 180, r: 12, axis: 'x', min: 360, max: 640, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 30 — crate looks pushable but is bolted; miss the safe window
  // ═══════════════════════════════════════════════
  {
    name: 'BOLTED',
    theme: themes[29],
    stages: [
      // Bolted crate teases a bridge; the gap is jumpable between saw passes
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 320, w: 360, h: 50 },
          { x: 520, y: 320, w: 400, h: 50 },
          { x: 380, y: 480, w: 160, h: 50 }],
        exitPlat: 1, portalOx: 300,
        pool: {
          spikes: [
            { x: 420, y: 480, w: 48, plat: 2 },
            { x: 480, y: 480, w: 40, plat: 2 }],
          crates: [
            { x: 320, y: 280, bolted: true }],
          saws: [
            { x: 440, y: 280, r: 16, axis: 'y', min: 180, max: 360, speed: 1.7 }] } },

      // Two bolted crates; collapsing floor behind forces a timed jump
      { start: { x: 60, y: 260 },
        platforms: [
          { x: 40, y: 300, w: 280, h: 50, floor: 'sink' },
          { x: 200, y: 300, w: 160, h: 50 },
          { x: 480, y: 300, w: 440, h: 50 },
          { x: 360, y: 470, w: 140, h: 50 }],
        exitPlat: 2, portalOx: 320,
        pool: {
          spikes: [
            { x: 400, y: 470, w: 48, plat: 3 }],
          crates: [
            { x: 280, y: 260, bolted: true },
            { x: 340, y: 260, bolted: true }],
          saws: [
            { x: 420, y: 250, r: 15, axis: 'x', min: 340, max: 520, speed: 1.85 }],
          orbs: [
            { x: 600, y: 220, r: 12, axis: 'y', min: 150, max: 280, speed: 1.3 }] } },

      // Bolted mid-crate; real path is a low hop under a high saw
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 340, w: 340, h: 50 },
          { x: 500, y: 340, w: 420, h: 50 },
          { x: 360, y: 480, w: 160, h: 50 }],
        exitPlat: 1, portalOx: 300,
        pool: {
          spikes: [
            { x: 400, y: 480, w: 48, plat: 2 },
            { x: 460, y: 480, w: 40, plat: 2 }],
          crates: [
            { x: 300, y: 300, bolted: true }],
          saws: [
            { x: 430, y: 200, r: 17, axis: 'x', min: 360, max: 520, speed: 2.0 }],
          orbs: [
            { x: 430, y: 300, r: 12, axis: 'y', min: 240, max: 360, speed: 1.5 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 31 — fixed-rhythm turret; move only between shots
  // ═══════════════════════════════════════════════
  {
    name: 'RHYTHM',
    theme: themes[30],
    stages: [
      // Right-wall turret sweeps left; duck behind pillars between shots
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 340, w: 880, h: 50 },
          { x: 220, y: 260, w: 36, h: 80 },
          { x: 420, y: 260, w: 36, h: 80 },
          { x: 620, y: 260, w: 36, h: 80 },
          { x: 860, y: 200, w: 80, h: 190 }],
        exitPlat: 4, portalOx: 20,
        pool: {
          spikes: [],
          turrets: [
            { x: 900, y: 300, aim: 'left', period: 75, speed: 5.2, delay: 20 }] } },

      // Two lanes; turret on ceiling fires down the open lane
      { start: { x: 60, y: 360 },
        platforms: [
          { x: 40, y: 400, w: 880, h: 50 },
          { x: 200, y: 280, w: 40, h: 120 },
          { x: 400, y: 280, w: 40, h: 120 },
          { x: 600, y: 280, w: 40, h: 120 },
          { x: 800, y: 220, w: 120, h: 230 }],
        exitPlat: 4, portalOx: 40,
        pool: {
          spikes: [],
          turrets: [
            { x: 300, y: 60, w: 22, h: 26, aim: 'down', period: 65, speed: 4.8, delay: 10 },
            { x: 500, y: 60, w: 22, h: 26, aim: 'down', period: 65, speed: 4.8, delay: 42 }],
          orbs: [
            { x: 700, y: 300, r: 12, axis: 'y', min: 220, max: 360, speed: 1.3 }] } },

      // Long corridor; faster rhythm, fewer covers
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 320, w: 880, h: 50 },
          { x: 280, y: 240, w: 32, h: 80 },
          { x: 520, y: 240, w: 32, h: 80 },
          { x: 840, y: 180, w: 100, h: 190 }],
        exitPlat: 3, portalOx: 30,
        pool: {
          spikes: [
            { x: 400, y: 320, w: 36, plat: 0, invisible: true, radius: 90 }],
          turrets: [
            { x: 900, y: 275, aim: 'left', period: 55, speed: 5.8, delay: 5 }],
          saws: [
            { x: 700, y: 250, r: 13, axis: 'y', min: 180, max: 300, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 32 — switch burst reveals a hidden ledge briefly
  // ═══════════════════════════════════════════════
  {
    name: 'BURST',
    theme: themes[31],
    stages: [
      // Step switch → bullet storm + ghost ledge flashes in; leap during the chaos
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 320, w: 280, h: 50 },
          { x: 400, y: 300, w: 120, h: 32, hidden: true },
          { x: 620, y: 280, w: 300, h: 50 },
          { x: 300, y: 480, w: 320, h: 50 }],
        exitPlat: 2, portalOx: 200,
        pool: {
          spikes: [
            { x: 360, y: 480, w: 48, plat: 3 },
            { x: 440, y: 480, w: 48, plat: 3 }],
          turrets: [
            { x: 40, y: 250, aim: 'right', mode: 'manual', speed: 5.5, burstCount: 7, burstGap: 5 },
            { x: 880, y: 230, aim: 'left', mode: 'manual', speed: 5.5, burstCount: 7, burstGap: 5 }],
          switches: [
            { x: 200, y: 308, w: 40, h: 12, turrets: [0, 1], revealPlat: 1, revealFrames: 55 }] } },

      // Switch mid-run; shorter reveal — must commit immediately
      { start: { x: 60, y: 260 },
        platforms: [
          { x: 40, y: 300, w: 260, h: 50 },
          { x: 380, y: 280, w: 100, h: 30, hidden: true },
          { x: 560, y: 260, w: 140, h: 36 },
          { x: 760, y: 200, w: 160, h: 280 },
          { x: 300, y: 470, w: 280, h: 50 }],
        exitPlat: 3, portalOx: 60,
        pool: {
          spikes: [
            { x: 360, y: 470, w: 48, plat: 4 },
            { x: 440, y: 470, w: 48, plat: 4 }],
          turrets: [
            { x: 500, y: 80, w: 22, h: 26, aim: 'down', mode: 'manual', speed: 5.2, burstCount: 8, burstGap: 4 }],
          switches: [
            { x: 180, y: 288, w: 40, h: 12, turrets: [0], revealPlat: 1, revealFrames: 40 }],
          orbs: [
            { x: 680, y: 220, r: 12, axis: 'y', min: 150, max: 300, speed: 1.35 }] } },

      // Double gap; one switch reveals the only mid ledge
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 340, w: 220, h: 50 },
          { x: 340, y: 320, w: 110, h: 32, hidden: true },
          { x: 540, y: 300, w: 120, h: 36 },
          { x: 740, y: 240, w: 180, h: 240 },
          { x: 260, y: 480, w: 400, h: 50 }],
        exitPlat: 3, portalOx: 80,
        pool: {
          spikes: [
            { x: 320, y: 480, w: 48, plat: 4 },
            { x: 420, y: 480, w: 48, plat: 4 },
            { x: 520, y: 480, w: 48, plat: 4 }],
          turrets: [
            { x: 40, y: 270, aim: 'right', mode: 'manual', speed: 5.6, burstCount: 6, burstGap: 5 },
            { x: 900, y: 250, aim: 'left', mode: 'manual', speed: 5.6, burstCount: 6, burstGap: 5 }],
          switches: [
            { x: 140, y: 328, w: 40, h: 12, turrets: [0, 1], revealPlat: 1, revealFrames: 48 }],
          saws: [
            { x: 480, y: 220, r: 13, axis: 'x', min: 400, max: 600, speed: 1.5 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 33 — two turrets out of sync; weave overlapping fire
  // ═══════════════════════════════════════════════
  {
    name: 'DESYNC',
    theme: themes[32],
    stages: [
      // Left and right turrets offset; pause in the middle dead zone
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 340, w: 880, h: 50 },
          { x: 300, y: 250, w: 40, h: 90 },
          { x: 620, y: 250, w: 40, h: 90 },
          { x: 840, y: 200, w: 100, h: 190 }],
        exitPlat: 3, portalOx: 30,
        pool: {
          spikes: [],
          turrets: [
            { x: 40, y: 295, aim: 'right', period: 70, speed: 5.0, delay: 0 },
            { x: 900, y: 295, aim: 'left', period: 70, speed: 5.0, delay: 35 }] } },

      // Three fire lines with staggered delays
      { start: { x: 60, y: 360 },
        platforms: [
          { x: 40, y: 400, w: 880, h: 50 },
          { x: 240, y: 300, w: 36, h: 100 },
          { x: 460, y: 300, w: 36, h: 100 },
          { x: 680, y: 300, w: 36, h: 100 },
          { x: 820, y: 220, w: 120, h: 230 }],
        exitPlat: 4, portalOx: 40,
        pool: {
          spikes: [],
          turrets: [
            { x: 160, y: 70, w: 22, h: 26, aim: 'down', period: 60, speed: 4.6, delay: 0 },
            { x: 380, y: 70, w: 22, h: 26, aim: 'down', period: 60, speed: 4.6, delay: 20 },
            { x: 600, y: 70, w: 22, h: 26, aim: 'down', period: 60, speed: 4.6, delay: 40 }],
          orbs: [
            { x: 750, y: 300, r: 12, axis: 'y', min: 220, max: 360, speed: 1.3 }] } },

      // Crossing horizontal + vertical fire; tight weave to the door
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 320, w: 880, h: 50 },
          { x: 260, y: 220, w: 32, h: 100 },
          { x: 480, y: 220, w: 32, h: 100 },
          { x: 700, y: 220, w: 32, h: 100 },
          { x: 840, y: 180, w: 100, h: 190 }],
        exitPlat: 4, portalOx: 30,
        pool: {
          spikes: [
            { x: 560, y: 320, w: 36, plat: 0, invisible: true, radius: 95 }],
          turrets: [
            { x: 40, y: 270, aim: 'right', period: 55, speed: 5.4, delay: 0 },
            { x: 900, y: 270, aim: 'left', period: 55, speed: 5.4, delay: 28 },
            { x: 380, y: 60, w: 22, h: 26, aim: 'down', period: 70, speed: 4.5, delay: 14 }],
          saws: [
            { x: 600, y: 200, r: 13, axis: 'x', min: 520, max: 720, speed: 1.45 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 34 — rhythm inverse: pads leave on beat 3 (COUNT-trained players die)
  // ═══════════════════════════════════════════════
  {
    name: 'OFFBEAT',
    theme: themes[33],
    stages: [
      // Bridge is in on beats 1–2, retreats on beat 3
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 220, h: 50 },
          { x: 200, y: 320, w: 100, h: 40 },
          { x: 640, y: 320, w: 280, h: 50 },
          { x: 320, y: 480, w: 320, h: 50 }],
        exitPlat: 2, portalOx: 140,
        pool: {
          rhythm: { period: 34, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 200, align: 400, min: 200, max: 500,
              safeBeat: 0, speed: 6.2, chance: 1 }],
          spikes: [
            { x: 360, y: 480, w: 48, plat: 3 },
            { x: 440, y: 480, w: 48, plat: 3 },
            { x: 520, y: 480, w: 48, plat: 3 }] } },

      // Twin pads safe early; empty on the "obvious" third beat
      { start: { x: 50, y: 280 },
        platforms: [
          { x: 30, y: 300, w: 180, h: 50 },
          { x: 160, y: 300, w: 90, h: 36 },
          { x: 520, y: 300, w: 90, h: 36 },
          { x: 720, y: 280, w: 200, h: 50 },
          { x: 280, y: 480, w: 400, h: 50 }],
        exitPlat: 3, portalOx: 90,
        pool: {
          rhythm: { period: 32, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 160, align: 300, min: 160, max: 360,
              safeBeat: 1, speed: 6.5, chance: 1 },
            { plat: 2, rhythm: true, away: 560, align: 440, min: 400, max: 560,
              safeBeat: 1, speed: 6.5, chance: 1 }],
          spikes: [
            { x: 320, y: 480, w: 48, plat: 4 },
            { x: 420, y: 480, w: 48, plat: 4 },
            { x: 520, y: 480, w: 48, plat: 4 }],
          saws: [
            { x: 480, y: 200, r: 12, axis: 'y', min: 140, max: 280, speed: 1.35 }] } },

      // Faster offbeat chain
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 30, y: 320, w: 160, h: 48 },
          { x: 140, y: 320, w: 80, h: 34 },
          { x: 400, y: 300, w: 80, h: 34 },
          { x: 640, y: 280, w: 80, h: 34 },
          { x: 800, y: 240, w: 140, h: 300 },
          { x: 240, y: 480, w: 520, h: 50 }],
        exitPlat: 4, portalOx: 50,
        pool: {
          rhythm: { period: 28, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 140, align: 260, min: 140, max: 320,
              safeBeat: 0, speed: 7.0, chance: 1 },
            { plat: 2, rhythm: true, away: 480, align: 400, min: 360, max: 500,
              safeBeat: 0, speed: 7.0, chance: 1 },
            { plat: 3, rhythm: true, away: 700, align: 560, min: 520, max: 720,
              safeBeat: 0, speed: 7.0, chance: 1 }],
          spikes: [
            { x: 300, y: 480, w: 48, plat: 5 },
            { x: 420, y: 480, w: 48, plat: 5 },
            { x: 540, y: 480, w: 48, plat: 5 },
            { x: 660, y: 480, w: 48, plat: 5 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 35 — long inverted stretch after one hidden swap line
  // ═══════════════════════════════════════════════
  {
    name: 'HELD',
    theme: themes[34],
    stages: [
      // One swap; whole right half is mirrored — pits punish "normal" steering
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 260, h: 50 },
          { x: 340, y: 320, w: 100, h: 50 },
          { x: 520, y: 320, w: 100, h: 50 },
          { x: 700, y: 280, w: 220, h: 50 },
          { x: 440, y: 480, w: 90, h: 50 },
          { x: 620, y: 480, w: 90, h: 50 }],
        exitPlat: 3, portalOx: 100,
        pool: {
          ctrlTriggers: [{ x: 290, y: 90, w: 12, h: 310 }],
          spikes: [
            { x: 460, y: 480, w: 48, plat: 4 },
            { x: 640, y: 480, w: 48, plat: 5 }],
          orbs: [
            { x: 600, y: 230, r: 12, axis: 'y', min: 150, max: 300, speed: 1.3 }] } },

      // Inverted jump chain over pits
      { start: { x: 50, y: 280 },
        platforms: [
          { x: 30, y: 300, w: 220, h: 50 },
          { x: 300, y: 300, w: 80, h: 40 },
          { x: 450, y: 280, w: 80, h: 40 },
          { x: 600, y: 260, w: 80, h: 40 },
          { x: 760, y: 220, w: 160, h: 320 },
          { x: 380, y: 480, w: 80, h: 50 },
          { x: 530, y: 480, w: 80, h: 50 }],
        exitPlat: 4, portalOx: 70,
        pool: {
          ctrlTriggers: [{ x: 240, y: 80, w: 12, h: 320 }],
          spikes: [
            { x: 400, y: 480, w: 40, plat: 5 },
            { x: 550, y: 480, w: 40, plat: 6 }],
          saws: [
            { x: 520, y: 200, r: 13, axis: 'x', min: 420, max: 640, speed: 1.4 }] } },

      // Swap early; fake door on the "natural" side, real door after inverted climb
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 30, y: 320, w: 200, h: 50 },
          { x: 280, y: 320, w: 120, h: 50 },
          { x: 460, y: 280, w: 100, h: 40 },
          { x: 620, y: 220, w: 120, h: 40 },
          { x: 800, y: 180, w: 120, h: 360 },
          { x: 400, y: 480, w: 100, h: 50 }],
        exitPlat: 4, portalOx: 40,
        fakeDoorPlat: 2, fakeDoorOx: 30,
        pool: {
          ctrlTriggers: [{ x: 220, y: 90, w: 12, h: 310 }],
          spikes: [
            { x: 420, y: 480, w: 48, plat: 5 }],
          orbs: [
            { x: 540, y: 200, r: 12, axis: 'y', min: 130, max: 280, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 36 — control swap mid-gap while airborne
  // ═══════════════════════════════════════════════
  {
    name: 'AIR SWAP',
    theme: themes[35],
    stages: [
      // Line hangs over the pit; mid-jump swap dumps commitment into the void
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 280, h: 50 },
          { x: 437, y: 300, w: 263, h: 40 },
          { x: 760, y: 240, w: 160, h: 300 },
          { x: 360, y: 480, w: 160, h: 50 }],
        exitPlat: 2, portalOx: 70,
        pool: {
          ctrlTriggers: [{ x: 400, y: 120, w: 14, h: 220 }],
          spikes: [
            { x: 380, y: 480, w: 48, plat: 3 },
            { x: 450, y: 480, w: 48, plat: 3 }],
          orbs: [
            { x: 500, y: 220, r: 12, axis: 'y', min: 150, max: 280, speed: 1.25 }] } },

      // Two air-swap gaps in a row
      { start: { x: 60, y: 280 },
        platforms: [
          { x: 40, y: 300, w: 200, h: 50 },
          { x: 360, y: 300, w: 145, h: 40 },
          { x: 620, y: 280, w: 100, h: 40 },
          { x: 800, y: 220, w: 140, h: 320 },
          { x: 260, y: 480, w: 100, h: 50 },
          { x: 500, y: 480, w: 100, h: 50 }],
        exitPlat: 3, portalOx: 50,
        pool: {
          ctrlTriggers: [
            { x: 280, y: 100, w: 12, h: 240 },
            { x: 520, y: 100, w: 12, h: 240 }],
          spikes: [
            { x: 280, y: 480, w: 48, plat: 4 },
            { x: 520, y: 480, w: 48, plat: 5 }],
          saws: [
            { x: 700, y: 200, r: 13, axis: 'x', min: 620, max: 780, speed: 1.4 }] } },

      // Swap over gap, then another swap restores — unless you overshoot
      { start: { x: 60, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 180, h: 50 },
          { x: 340, y: 300, w: 90, h: 40 },
          { x: 560, y: 280, w: 90, h: 40 },
          { x: 740, y: 220, w: 180, h: 320 },
          { x: 240, y: 480, w: 100, h: 50 },
          { x: 460, y: 480, w: 100, h: 50 }],
        exitPlat: 3, portalOx: 80,
        pool: {
          ctrlTriggers: [
            { x: 250, y: 110, w: 12, h: 230 },
            { x: 470, y: 100, w: 12, h: 230 }],
          spikes: [
            { x: 260, y: 480, w: 48, plat: 4 },
            { x: 480, y: 480, w: 48, plat: 5 }],
          orbs: [
            { x: 640, y: 190, r: 12, axis: 'y', min: 120, max: 270, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 37 — door only reachable by wrapping beside it
  // ═══════════════════════════════════════════════
  {
    name: 'WRAP DOOR',
    theme: themes[36],
    stages: [
      { start: { x: 400, y: 300 },
        wrap: true,
        platforms: [
          { x: 0, y: 320, w: 150, h: 55 },
          { x: 150, y: 140, w: 50, h: 235 },
          { x: 240, y: 320, w: 720, h: 55 }],
        exitPlat: 0, portalOx: 40,
        pool: {
          spikes: [{ x: 150, y: 320, w: 40, plat: 1 }],
          orbs: [
            { x: 600, y: 250, r: 12, axis: 'y', min: 160, max: 300, speed: 1.3 }] } },

      { start: { x: 500, y: 280 },
        wrap: true,
        platforms: [
          { x: 0, y: 300, w: 140, h: 50 },
          { x: 140, y: 100, w: 55, h: 250 },
          { x: 260, y: 300, w: 700, h: 50 },
          { x: 700, y: 200, w: 140, h: 40 }],
        exitPlat: 0, portalOx: 40,
        fakeDoorPlat: 3, fakeDoorOx: 50,
        pool: {
          spikes: [
            { x: 150, y: 300, w: 36 },
            { x: 400, y: 300, w: 36, plat: 2, invisible: true, radius: 100 }],
          saws: [
            { x: 500, y: 240, r: 14, axis: 'x', min: 300, max: 700, speed: 1.55 }] } },

      { start: { x: 700, y: 340 },
        wrap: true,
        platforms: [
          { x: 0, y: 280, w: 130, h: 50 },
          { x: 130, y: 80, w: 50, h: 250 },
          { x: 250, y: 360, w: 500, h: 50 },
          { x: 800, y: 360, w: 160, h: 50 },
          { x: 400, y: 240, w: 120, h: 36, floor: 'fake' }],
        exitPlat: 0, portalOx: 35,
        pool: {
          fakePrimary: [4],
          spikes: [{ x: 140, y: 280, w: 36 }],
          orbs: [
            { x: 520, y: 280, r: 12, axis: 'y', min: 180, max: 340, speed: 1.35 }],
          saws: [
            { x: 900, y: 320, r: 15, axis: 'x', speed: 2.4, wrapX: true, dir: -1 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 38 — push crate carefully; too far and it falls
  // ═══════════════════════════════════════════════
  {
    name: 'CRATE PIT',
    theme: themes[37],
    stages: [
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 320, w: 360, h: 50 },
          { x: 420, y: 360, w: 140, h: 40 },
          { x: 600, y: 320, w: 320, h: 50 },
          { x: 400, y: 480, w: 220, h: 50 }],
        exitPlat: 2, portalOx: 220,
        pool: {
          spikes: [
            { x: 440, y: 480, w: 48, plat: 3 },
            { x: 520, y: 480, w: 48, plat: 3 }],
          crates: [{ x: 280, y: 280 }],
          orbs: [
            { x: 520, y: 250, r: 12, axis: 'y', min: 180, max: 300, speed: 1.25 }] } },

      { start: { x: 60, y: 260 },
        platforms: [
          { x: 40, y: 300, w: 320, h: 50 },
          { x: 400, y: 340, w: 100, h: 40 },
          { x: 580, y: 300, w: 340, h: 50 },
          { x: 360, y: 470, w: 240, h: 50 }],
        exitPlat: 2, portalOx: 240,
        pool: {
          spikes: [
            { x: 400, y: 470, w: 48, plat: 3 },
            { x: 480, y: 470, w: 48, plat: 3 },
            { x: 540, y: 470, w: 48, plat: 3 }],
          crates: [{ x: 220, y: 260 }],
          saws: [
            { x: 500, y: 220, r: 14, axis: 'x', min: 360, max: 640, speed: 1.5 }] } },

      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 320, w: 300, h: 50 },
          { x: 390, y: 360, w: 120, h: 40 },
          { x: 580, y: 320, w: 340, h: 50 },
          { x: 340, y: 480, w: 260, h: 50 }],
        exitPlat: 2, portalOx: 240,
        pool: {
          spikes: [
            { x: 380, y: 480, w: 48, plat: 3 },
            { x: 460, y: 480, w: 48, plat: 3 },
            { x: 520, y: 480, w: 48, plat: 3 }],
          crates: [
            { x: 160, y: 280 },
            { x: 220, y: 280 }],
          orbs: [
            { x: 480, y: 240, r: 12, axis: 'y', min: 160, max: 300, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 39 — stack reaches the ledge; top crate slides off
  // ═══════════════════════════════════════════════
  {
    name: 'UNSTABLE',
    theme: themes[38],
    stages: [
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 340, w: 560, h: 50 },
          { x: 640, y: 200, w: 140, h: 40 },
          { x: 820, y: 200, w: 120, h: 280 },
          { x: 580, y: 480, w: 200, h: 50 }],
        exitPlat: 2, portalOx: 40,
        pool: {
          spikes: [
            { x: 620, y: 480, w: 48, plat: 3 },
            { x: 700, y: 480, w: 48, plat: 3 }],
          crates: [
            { x: 500, y: 300 },
            { x: 500, y: 260, unstable: true, slideDir: 1, slide: 2.4 }],
          orbs: [
            { x: 600, y: 280, r: 12, axis: 'y', min: 180, max: 360, speed: 1.3 }] } },

      { start: { x: 80, y: 320 },
        platforms: [
          { x: 200, y: 360, w: 560, h: 50 },
          { x: 40, y: 220, w: 140, h: 40 },
          { x: 40, y: 140, w: 120, h: 280 },
          { x: 720, y: 480, w: 200, h: 50 }],
        exitPlat: 2, portalOx: 40,
        pool: {
          spikes: [
            { x: 760, y: 480, w: 48, plat: 3 },
            { x: 840, y: 480, w: 48, plat: 3 }],
          crates: [
            { x: 420, y: 320 },
            { x: 420, y: 280, unstable: true, slideDir: 1, slide: 2.6 }],
          saws: [
            { x: 560, y: 300, r: 15, axis: 'y', min: 200, max: 400, speed: 1.45 }] } },

      { start: { x: 70, y: 340 },
        platforms: [
          { x: 40, y: 380, w: 600, h: 50 },
          { x: 700, y: 180, w: 130, h: 40 },
          { x: 860, y: 180, w: 90, h: 300 },
          { x: 640, y: 480, w: 200, h: 50 }],
        exitPlat: 2, portalOx: 25,
        pool: {
          spikes: [
            { x: 680, y: 480, w: 48, plat: 3 },
            { x: 760, y: 480, w: 48, plat: 3 }],
          crates: [
            { x: 540, y: 340 },
            { x: 540, y: 300 },
            { x: 540, y: 260, unstable: true, slideDir: 1, slide: 2.5 }],
          orbs: [
            { x: 660, y: 260, r: 12, axis: 'x', min: 600, max: 760, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 40 — gravity flip + control swap gauntlet
  // ═══════════════════════════════════════════════
  {
    name: 'TWIST',
    theme: themes[39],
    stages: [
      // Grav line then swap line; door on ceiling after one flip
      { start: { x: 60, y: 360 },
        platforms: [
          { x: 40, y: 380, w: 880, h: 50 },
          { x: 40, y: 40, w: 880, h: 50 },
          { x: 700, y: 200, w: 160, h: 40 }],
        exitPlat: 1, portalOx: 700, portalSide: 'bottom', portalNeedFlips: 1,
        pool: {
          gravTriggers: [{ x: 360, y: 100, w: 12, h: 300, invertVy: false }],
          ctrlTriggers: [{ x: 560, y: 100, w: 12, h: 300 }],
          spikes: [],
          orbs: [
            { x: 480, y: 240, r: 12, axis: 'y', min: 160, max: 340, speed: 1.3 }] } },

      // Flip up, swap while inverted, flip down to door
      { start: { x: 60, y: 340 },
        platforms: [
          { x: 40, y: 360, w: 900, h: 50 },
          { x: 40, y: 40, w: 900, h: 50 },
          { x: 780, y: 360, w: 140, h: 50 }],
        exitPlat: 2, portalOx: 50, portalNeedFlips: 2,
        pool: {
          gravTriggers: [
            { x: 280, y: 90, w: 12, h: 300, invertVy: false },
            { x: 620, y: 90, w: 12, h: 300, invertVy: false }],
          ctrlTriggers: [{ x: 450, y: 90, w: 12, h: 300 }],
          spikes: [
            { x: 400, y: 40, w: 40, h: 26, ceil: true },
            { x: 500, y: 40, w: 40, h: 26, ceil: true }],
          saws: [
            { x: 540, y: 220, r: 13, axis: 'x', min: 400, max: 680, speed: 1.4 }] } },

      // Dense: hop under air-swap, grav flip, land at door
      { start: { x: 50, y: 320 },
        platforms: [
          { x: 30, y: 340, w: 200, h: 50 },
          { x: 280, y: 340, w: 100, h: 40 },
          { x: 480, y: 40, w: 200, h: 40 },
          { x: 40, y: 40, w: 400, h: 40 },
          { x: 720, y: 300, w: 200, h: 50 },
          { x: 360, y: 480, w: 120, h: 50 }],
        exitPlat: 4, portalOx: 80, portalNeedFlips: 2,
        pool: {
          gravTriggers: [
            { x: 400, y: 80, w: 12, h: 300, invertVy: false },
            { x: 640, y: 80, w: 12, h: 300, invertVy: false }],
          ctrlTriggers: [{ x: 320, y: 100, w: 12, h: 260 }],
          spikes: [
            { x: 380, y: 480, w: 48, plat: 5 },
            { x: 500, y: 40, w: 40, h: 26, ceil: true }],
          orbs: [
            { x: 560, y: 200, r: 12, axis: 'y', min: 120, max: 300, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 41 — finale gauntlet: sink, decoy, swap, rhythm pad
  // ═══════════════════════════════════════════════
  {
    name: 'GAUNTLET',
    theme: themes[40],
    stages: [
      // Narrow → sink → decoy offset → door
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 30, y: 320, w: 160, h: 50 },
          { x: 240, y: 300, w: 90, h: 36 },
          { x: 380, y: 280, w: 56, h: 32, floor: 'sink', delay: 24 },
          { x: 500, y: 260, w: 70, h: 34 },
          { x: 540, y: 260, w: 90, h: 34, decoy: true },
          { x: 680, y: 220, w: 200, h: 320 }],
        exitPlat: 5, portalOx: 80,
        pool: {
          spikes: [],
          ctrlTriggers: [{ x: 200, y: 100, w: 12, h: 280 }],
          orbs: [
            { x: 640, y: 180, r: 12, axis: 'y', min: 120, max: 260, speed: 1.3 }] } },

      // Rhythm bridge then air-swap gap
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 30, y: 320, w: 180, h: 50 },
          { x: 160, y: 320, w: 90, h: 36 },
          { x: 520, y: 300, w: 100, h: 40 },
          { x: 760, y: 240, w: 160, h: 300 },
          { x: 300, y: 480, w: 200, h: 50 }],
        exitPlat: 3, portalOx: 70,
        pool: {
          rhythm: { period: 32, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 160, align: 340, min: 160, max: 400,
              safeBeat: 2, speed: 6.5, chance: 1 }],
          ctrlTriggers: [{ x: 480, y: 100, w: 12, h: 260 }],
          spikes: [
            { x: 340, y: 480, w: 48, plat: 4 },
            { x: 420, y: 480, w: 48, plat: 4 }],
          saws: [
            { x: 620, y: 200, r: 13, axis: 'x', min: 540, max: 720, speed: 1.4 }] } },

      // Everything: swap, offbeat pad, decoy, door
      { start: { x: 40, y: 300 },
        platforms: [
          { x: 20, y: 320, w: 150, h: 50 },
          { x: 140, y: 320, w: 80, h: 34 },
          { x: 420, y: 300, w: 70, h: 34 },
          { x: 460, y: 300, w: 90, h: 34, decoy: true },
          { x: 620, y: 260, w: 80, h: 34, floor: 'sink', delay: 20 },
          { x: 780, y: 200, w: 150, h: 340 },
          { x: 280, y: 480, w: 360, h: 50 }],
        exitPlat: 5, portalOx: 50,
        pool: {
          rhythm: { period: 30, beats: 3 },
          osc: [
            { plat: 1, rhythm: true, away: 140, align: 280, min: 140, max: 340,
              safeBeat: 0, speed: 6.8, chance: 1 }],
          ctrlTriggers: [
            { x: 360, y: 90, w: 12, h: 280 },
            { x: 560, y: 80, w: 12, h: 280 }],
          spikes: [
            { x: 320, y: 480, w: 48, plat: 6 },
            { x: 420, y: 480, w: 48, plat: 6 },
            { x: 520, y: 480, w: 48, plat: 6 }],
          orbs: [
            { x: 700, y: 180, r: 12, axis: 'y', min: 110, max: 250, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 42 — door chain over spike row + sinking exit
  // ═══════════════════════════════════════════════
  {
    name: 'DOORWALK',
    theme: themes[41],
    stages: [
      // Start right → hop door→door over spikes → sink exit appears back on the right
      { start: { x: 860, y: 280 },
        platforms: [
          { x: 800, y: 280, w: 160, h: 260 },
          { x: 0, y: 60, w: 100, h: 480 },
          { x: 100, y: 400, w: 700, h: 140 }],
        exitPlat: 0, portalOx: 50,
        fakeDoorPlat: 1, fakeDoorOx: 30,
        pool: {
          doorChain: {
            steps: [
              { x: 720, y: 300 },
              { x: 600, y: 300 },
              { x: 480, y: 300 },
              { x: 360, y: 300 },
              { x: 240, y: 300 },
              { x: 120, y: 300 }],
            sink: { x: 850, y: 150, speed: 0.38, killY: 370 }
          },
          spikes: [
            { x: 120, y: 400, w: 56, plat: 2 },
            { x: 190, y: 400, w: 56, plat: 2 },
            { x: 260, y: 400, w: 56, plat: 2 },
            { x: 330, y: 400, w: 56, plat: 2 },
            { x: 400, y: 400, w: 56, plat: 2 },
            { x: 470, y: 400, w: 56, plat: 2 },
            { x: 540, y: 400, w: 56, plat: 2 },
            { x: 610, y: 400, w: 56, plat: 2 },
            { x: 680, y: 400, w: 56, plat: 2 },
            { x: 740, y: 400, w: 50, plat: 2 }] } },

      // Wider gaps + faster sink
      { start: { x: 870, y: 260 },
        platforms: [
          { x: 820, y: 260, w: 140, h: 280 },
          { x: 0, y: 40, w: 90, h: 500 },
          { x: 90, y: 410, w: 730, h: 130 }],
        exitPlat: 0, portalOx: 40,
        fakeDoorPlat: 1, fakeDoorOx: 25,
        pool: {
          doorChain: {
            steps: [
              { x: 700, y: 290 },
              { x: 550, y: 290 },
              { x: 400, y: 290 },
              { x: 250, y: 290 },
              { x: 110, y: 290 }],
            sink: { x: 860, y: 130, speed: 0.55, killY: 380 }
          },
          spikes: [
            { x: 110, y: 410, w: 60, plat: 2 },
            { x: 190, y: 410, w: 60, plat: 2 },
            { x: 270, y: 410, w: 60, plat: 2 },
            { x: 350, y: 410, w: 60, plat: 2 },
            { x: 430, y: 410, w: 60, plat: 2 },
            { x: 510, y: 410, w: 60, plat: 2 },
            { x: 590, y: 410, w: 60, plat: 2 },
            { x: 670, y: 410, w: 60, plat: 2 },
            { x: 740, y: 410, w: 60, plat: 2 }],
          orbs: [
            { x: 480, y: 240, r: 12, axis: 'y', min: 180, max: 300, speed: 1.25 }] } },

      // Prior doors vanish; wrap left off-screen to catch the sinking exit on the right
      { start: { x: 870, y: 270 },
        wrap: true,
        platforms: [
          { x: 810, y: 270, w: 150, h: 270 },
          { x: 0, y: 40, w: 80, h: 180 },
          { x: 95, y: 405, w: 715, h: 135 }],
        exitPlat: 0, portalOx: 45,
        fakeDoorPlat: 1, fakeDoorOx: 20,
        pool: {
          doorChain: {
            dropBehind: true,
            steps: [
              { x: 710, y: 295 },
              { x: 580, y: 295 },
              { x: 450, y: 295 },
              { x: 320, y: 295 },
              { x: 190, y: 295 },
              { x: 100, y: 295 }],
            sink: { x: 855, y: 140, speed: 0.48, killY: 375 }
          },
          spikes: [
            { x: 110, y: 405, w: 54, plat: 2 },
            { x: 180, y: 405, w: 54, plat: 2 },
            { x: 250, y: 405, w: 54, plat: 2 },
            { x: 320, y: 405, w: 54, plat: 2 },
            { x: 390, y: 405, w: 54, plat: 2 },
            { x: 460, y: 405, w: 54, plat: 2 },
            { x: 530, y: 405, w: 54, plat: 2 },
            { x: 600, y: 405, w: 54, plat: 2 },
            { x: 670, y: 405, w: 54, plat: 2 },
            { x: 740, y: 405, w: 50, plat: 2 }],
          saws: [
            { x: 400, y: 250, r: 14, axis: 'x', min: 200, max: 650, speed: 1.35 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 43 — pendulum blades: swing from a fixed anchor, always visible
  // ═══════════════════════════════════════════════
  {
    name: 'SWING',
    theme: themes[20],
    stages: [
      // One blade over a flat gap — read the swing, cross on the away-beat
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 220, h: 50 },
          { x: 380, y: 320, w: 260, h: 50 }],
        exitPlat: 1, portalOx: 150,
        pool: {
          spikes: [],
          pendulums: [{ ax: 320, ay: 130, len: 170, maxAngle: 0.8, speed: 0.045, r: 15 }] } },

      // Two blades swinging out of phase over the same gap — thread the weave
      { start: { x: 70, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 200, h: 50 },
          { x: 375, y: 320, w: 260, h: 50 }],
        exitPlat: 1, portalOx: 150,
        pool: {
          spikes: [],
          pendulums: [
            { ax: 280, ay: 110, len: 180, maxAngle: 0.75, speed: 0.045, r: 14, startAt: 0 },
            { ax: 335, ay: 110, len: 180, maxAngle: 0.75, speed: 0.045, r: 14, startAt: 3.14159 }] } },

      // Blade over the first gap, static spike waiting on the landing
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 300, w: 200, h: 50 },
          { x: 370, y: 300, w: 140, h: 40 },
          { x: 640, y: 300, w: 260, h: 50 }],
        exitPlat: 2, portalOx: 160,
        pool: {
          spikes: [{ x: 680, y: 300, w: 40, plat: 2 }],
          pendulums: [{ ax: 305, ay: 100, len: 190, maxAngle: 0.8, speed: 0.05, r: 15 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 44 — pulse spikes: timed arm/disarm cycle, blinks before it rises
  // ═══════════════════════════════════════════════
  {
    name: 'FLICKER',
    theme: themes[25],
    stages: [
      // One pulse spike blocking a flat corridor — wait for the safe window
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 900, h: 50 }],
        exitPlat: 0, portalOx: 820,
        pool: {
          spikes: [
            { x: 440, y: 320, w: 60, pulse: { period: 110, armFor: 45, warnFor: 20 } }] } },

      // Two independently-timed pulses — read each one on its own clock
      { start: { x: 50, y: 300 },
        platforms: [
          { x: 40, y: 320, w: 900, h: 50 }],
        exitPlat: 0, portalOx: 820,
        pool: {
          spikes: [
            { x: 300, y: 320, w: 60, pulse: { period: 100, armFor: 40, warnFor: 18 } },
            { x: 600, y: 320, w: 60, pulse: { period: 130, armFor: 45, warnFor: 20, startAt: 60 } }] } },

      // Pulse spike mid-platform, saw gating the next gap
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 300, w: 260, h: 55 },
          { x: 420, y: 300, w: 260, h: 55 },
          { x: 800, y: 300, w: 160, h: 55 }],
        exitPlat: 2, portalOx: 50,
        pool: {
          spikes: [
            { x: 500, y: 300, w: 60, plat: 1, pulse: { period: 110, armFor: 45, warnFor: 20 } }],
          saws: [
            { x: 720, y: 260, r: 14, axis: 'y', min: 200, max: 320, speed: 1.4 }] } }
    ]
  },

  // ═══════════════════════════════════════════════
  // LEVEL 45 — falling ceiling drops; finale combines all three new traps
  // ═══════════════════════════════════════════════
  {
    name: 'ICEFALL',
    theme: themes[30],
    stages: [
      // One drop — wobble is the warning, cross before or wait it out
      { start: { x: 50, y: 260 },
        platforms: [
          { x: 40, y: 280, w: 900, h: 50 }],
        exitPlat: 0, portalOx: 820,
        pool: {
          spikes: [],
          drops: [{ x: 460, y: 60, fallTo: 280, triggerRadius: 80, r: 15, warnFor: 25, cooldown: 90 }] } },

      // Two staggered drops along the corridor
      { start: { x: 50, y: 260 },
        platforms: [
          { x: 40, y: 280, w: 900, h: 50 }],
        exitPlat: 0, portalOx: 820,
        pool: {
          spikes: [],
          drops: [
            { x: 300, y: 60, fallTo: 280, triggerRadius: 70, r: 14, warnFor: 22, cooldown: 80 },
            { x: 620, y: 60, fallTo: 280, triggerRadius: 70, r: 14, warnFor: 28, cooldown: 90 }] } },

      // Finale: pendulum over the first gap, pulse spike on the landing, drop over the second gap
      { start: { x: 70, y: 280 },
        platforms: [
          { x: 40, y: 300, w: 220, h: 50 },
          { x: 380, y: 300, w: 200, h: 40 },
          { x: 700, y: 300, w: 180, h: 50 }],
        exitPlat: 2, portalOx: 80,
        pool: {
          spikes: [
            { x: 460, y: 300, w: 50, plat: 1, pulse: { period: 100, armFor: 40, warnFor: 18 } }],
          pendulums: [{ ax: 320, ay: 110, len: 180, maxAngle: 0.8, speed: 0.045, r: 15 }],
          drops: [{ x: 640, y: 60, fallTo: 300, triggerRadius: 70, r: 14, warnFor: 24, cooldown: 90 }] } }
    ]
  }

];
