// Death shatter, floating debris, reassembly, and the vanish ending.

import { W, H, PH, PW, SP, SPX } from './config.js';
import { meta, player, world, keys, hooks } from './state.js';
import { FRAME_A } from './sprite.js';
import { showMsg } from './ui.js';
import { rectsHit } from './physics.js';

const TAUNTS = ['NOPE.', 'THE FLOOR LIED.', 'TRY AGAIN, HERO.', 'THAT WAS A TRAP.',
  'THE LEVEL WINS.', 'OUCH.', 'DEVILISH, RIGHT?', 'SO CLOSE. NOT.'];

// Called by any trap when it kills the player.
export function die() {
  if (player.dead || meta.state !== 'play') return;
  player.dead = true;
  meta.deaths++;
  document.getElementById('deaths').textContent = meta.deaths;
  meta.shake = 12;
  meta.variant = (meta.variant + 1) % 15; // same map, new trap combination

  // Break the sprite into big 4x4 chunks that will float around the screen.
  world.chunks = [];
  meta.hintShown = false;
  for (let by = 0; by < 4; by++) for (let bx = 0; bx < 4; bx++) {
    const cells = [];
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++)
      if (FRAME_A[by * 4 + cy][bx * 4 + cx] === 'X') cells.push([cx, cy]);
    if (cells.length) world.chunks.push({
      bx, by, cells,
      x: player.x - 8 + bx * 4 * SPX, y: player.y + by * 4 * SPX,
      vx: (Math.random() - .5) * 7, vy: -Math.random() * 5 - 2,
      tx: 40 + Math.random() * (W - 120), ty: 40 + Math.random() * (H - 140),
      phase: Math.random() * 6.28 });
  }
  meta.state = 'dead_float';
  meta.floatT = 0;
  showMsg(TAUNTS[(meta.deaths - 1) % TAUNTS.length], 1100, '#C0392B');
}

function beginReassemble() {
  const st = hooks.startPoint();
  world.chunks.forEach(c => {
    c.hx = st.x - 8 + c.bx * 4 * SPX;
    c.hy = (st.y - PH) + c.by * 4 * SPX;
  });
  meta.state = 'reassemble';
  hooks.hideMsg();
}

// Advances all death-related states. Returns true if it consumed this frame.
export function updateEffects() {
  if (meta.state === 'vanish') {
    meta.vanishT++;
    if (world.portal) world.portal.hue += 4;
    if (meta.vanishT === 1) {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
        if (FRAME_A[y][x] === 'X') player.particles.push({
          x: player.x + x * SPX, y: player.y + y * SPX,
          vx: (Math.random() - .5) * 3, vy: -Math.random() * 4 - 1, s: SP, a: 1.4 });
    }
    if (meta.vanishT === 120) showMsg('YOU... VANISHED', 4000);
    if (meta.vanishT === 280 && hooks.showMap) {
      hooks.hideMsg();
      hooks.showMap(meta.levelIndex);
    }
    return true;
  }

  if (meta.state === 'dead_float') {
    meta.floatT++;
    world.chunks.forEach(c => {
      c.vx = c.vx * 0.93 + (c.tx - c.x) * 0.0006;
      c.vy = c.vy * 0.93 + (c.ty - c.y) * 0.0006;
      const spd = Math.hypot(c.vx, c.vy);
      if (spd > 0.8 && meta.floatT > 40) { c.vx *= 0.8 / spd; c.vy *= 0.8 / spd; }
      c.x += c.vx; c.y += c.vy;
      if (Math.abs(c.tx - c.x) < 24 && Math.abs(c.ty - c.y) < 24) {
        c.tx = 40 + Math.random() * (W - 120);
        c.ty = 40 + Math.random() * (H - 140);
      }
      c.y += Math.sin(meta.floatT / 25 + c.phase) * 0.35;
    });
    if (meta.floatT > 70 && !meta.hintShown && meta.msgTimer <= 0) {
      meta.hintShown = true;
      showMsg('PRESS TO PULL YOURSELF TOGETHER', 999999);
    }
    const anyKey = keys['ArrowLeft'] || keys['ArrowRight'] || keys['ArrowUp'] ||
      keys['a'] || keys['d'] || keys['w'] || keys[' '];
    if (meta.floatT > 30 && anyKey) beginReassemble();
    return true;
  }

  if (meta.state === 'reassemble') {
    let done = true;
    world.chunks.forEach(c => {
      c.x += (c.hx - c.x) * 0.07;
      c.y += (c.hy - c.y) * 0.07;
      if (Math.abs(c.hx - c.x) > 1.2 || Math.abs(c.hy - c.y) > 1.2) done = false;
    });
    if (done) { world.chunks = []; hooks.resetPlayer(); }
    return true;
  }

  return false;
}
