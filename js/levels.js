// Level data: FIXED platform geometry + a POOL of possible traps.
// Each variant arms a different combination from the pool; the map never changes.
//
// pool.fakePrimary  - exactly one of these platform indices becomes a collapsing floor
// pool.fakeExtra    - each has an independent chance to also collapse
// pool.spikes       - 4 spots; 2 armed per variant (never on a collapsing platform,
//                     never within reach of the spawn point)
// pool.crushers     - 2 positions; exactly 1 armed per variant (kept away from portals)
// pool.mover        - platform that may become a runaway (bolts when stood on)
// pool.osc          - platforms that may patrol back and forth continuously

export const LEVELS = [
  { start: { x: 60, y: 480 },
    platforms: [
      { x: 0, y: 480, w: 220, h: 60 }, { x: 300, y: 480, w: 180, h: 60 },
      { x: 540, y: 480, w: 120, h: 60 },
      { x: 720, y: 430, w: 90, h: 16 }, { x: 640, y: 340, w: 80, h: 16 },
      { x: 760, y: 250, w: 200, h: 16 }, { x: 760, y: 120, w: 200, h: 16 },
      { x: 420, y: 250, w: 150, h: 16 }, { x: 60, y: 250, w: 150, h: 16 }],
    pool: {
      fakePrimary: [1, 2],
      fakeExtra: [{ plat: 3, chance: 0.5 }],
      spikes: [
        { x: 340, y: 480, w: 60, plat: 1 }, { x: 420, y: 480, w: 50, plat: 1 },
        { x: 590, y: 480, w: 50, plat: 2 }, { x: 900, y: 250, w: 50, plat: 5 }],
      crushers: [
        { x: 800, y: 136, w: 70, h: 60, floorY: 250 },
        { x: 870, y: 136, w: 60, h: 60, floorY: 250 }],
      mover: { plat: 7, to: 230, dir: -1, chance: 0.6 },
      osc: [{ plat: 3, min: 680, max: 770, speed: 1.1, chance: 0.5 },
            { plat: 4, min: 600, max: 690, speed: 1.0, chance: 0.5 }] },
    portal: { x: 100, y: 186 }, trollTo: { x: 230, y: 186 },
    hint: 'REACH THE PORTAL. EASY, RIGHT?' },

  { start: { x: 40, y: 480 },
    platforms: [
      { x: 0, y: 480, w: 320, h: 60 },
      { x: 380, y: 420, w: 110, h: 16 }, { x: 530, y: 350, w: 100, h: 16 },
      { x: 680, y: 290, w: 110, h: 16 },
      { x: 820, y: 200, w: 140, h: 16 }, { x: 560, y: 120, w: 120, h: 16 },
      { x: 300, y: 120, w: 150, h: 16 }],
    pool: {
      fakePrimary: [1, 2],
      fakeExtra: [{ plat: 3, chance: 0.4, notIfMover: true }],
      spikes: [
        { x: 240, y: 480, w: 60, plat: 0 }, { x: 190, y: 480, w: 50, plat: 0 },
        { x: 880, y: 200, w: 50, plat: 4 }, { x: 600, y: 120, w: 40, plat: 5 }],
      crushers: [
        { x: 590, y: 0, w: 70, h: 50, floorY: 120 },
        { x: 850, y: 0, w: 60, h: 50, floorY: 200 }],
      mover: { plat: 3, to: 830, dir: 1, chance: 0.6 },
      osc: [{ plat: 1, min: 350, max: 450, speed: 1.1, chance: 0.5 },
            { plat: 4, min: 790, max: 820, speed: 0.9, chance: 0.4 }] },
    portal: { x: 330, y: 58 }, trollTo: { x: 400, y: 58 },
    hint: 'CLIMB. TRUST NOTHING.' },

  { start: { x: 30, y: 480 },
    platforms: [
      { x: 0, y: 480, w: 140, h: 60 }, { x: 200, y: 480, w: 90, h: 60 },
      { x: 340, y: 480, w: 90, h: 60 }, { x: 480, y: 480, w: 90, h: 60 },
      { x: 620, y: 480, w: 90, h: 60 },
      { x: 760, y: 410, w: 80, h: 16 }, { x: 860, y: 330, w: 100, h: 16 },
      { x: 600, y: 240, w: 200, h: 16 }, { x: 380, y: 240, w: 120, h: 16 },
      { x: 40, y: 240, w: 130, h: 16 }],
    pool: {
      fakePrimary: [1, 2, 3, 4],
      fakeExtra: [{ plat: 1, chance: 0.45 }, { plat: 3, chance: 0.45 }],
      spikes: [
        { x: 215, y: 480, w: 50, plat: 1 }, { x: 360, y: 480, w: 50, plat: 2 },
        { x: 500, y: 480, w: 50, plat: 3 }, { x: 640, y: 480, w: 50, plat: 4 }],
      crushers: [
        { x: 660, y: 100, w: 70, h: 50, floorY: 240 },
        { x: 730, y: 100, w: 60, h: 50, floorY: 240 }],
      mover: { plat: 8, to: 160, dir: -1, chance: 0.7 },
      osc: [{ plat: 5, min: 730, max: 800, speed: 1.2, chance: 0.5 },
            { plat: 6, min: 820, max: 860, speed: 1.0, chance: 0.5 }] },
    portal: { x: 70, y: 176 }, trollTo: { x: 130, y: 176 },
    hint: 'LAST ONE. IT KNOWS.' }
];
