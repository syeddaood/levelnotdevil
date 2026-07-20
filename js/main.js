// Entry point: wires modules together and runs the game loop.

import { W, H } from './config.js';
import { LEVELS } from './levels.js';
import { meta, player, world, hooks } from './state.js';
import { resetPlayer, gotoLevel } from './world.js';
import { updatePlayer } from './physics.js';
import { updateEffects } from './effects.js';
import { draw } from './render.js';
import { initInput } from './input.js';
import { el, ctx, showMsg, hideMsg } from './ui.js';
import { rectsHit } from './physics.js';
import { PW, PH } from './config.js';

// hooks used by effects.js (avoids circular imports)
hooks.startPoint = () => LEVELS[meta.levelIndex].start;
hooks.hideMsg = hideMsg;
hooks.resetPlayer = resetPlayer;

function onMoverActivate() { showMsg('IT MOVES?!', 800); }

function checkPortal() {
  if (!rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, world.portal)) return;
  if (world.trollLeft > 0) {
    world.trollLeft--;
    const t = LEVELS[meta.levelIndex].trollTo;
    world.portal.x = t.x; world.portal.y = t.y;
    showMsg('HA! ALMOST.', 900);
  } else if (meta.levelIndex < LEVELS.length - 1) {
    meta.state = 'next'; meta.vanishT = 0;
    showMsg('LEVEL ' + (meta.levelIndex + 2), 1200);
  } else {
    meta.state = 'vanish'; meta.vanishT = 0;
  }
}

function update() {
  if (meta.msgTimer > 0) { meta.msgTimer -= 16; if (meta.msgTimer <= 0) hideMsg(); }
  if (meta.shake > 0) meta.shake *= 0.85;

  // particles run in every state
  player.particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.a -= 0.02; });
  player.particles = player.particles.filter(p => p.a > 0);

  // death / vanish / reassembly states short-circuit normal play
  if (updateEffects()) return;

  // 'next' = brief pause before advancing to the following level
  if (meta.state === 'next') {
    meta.vanishT++;
    if (meta.vanishT > 60) {
      meta.levelIndex++;
      meta.variant = Math.floor(Math.random() * 15);
      resetPlayer();
    }
    return;
  }

  if (meta.state !== 'play' || player.dead) return;

  updatePlayer(onMoverActivate);
  if (meta.state === 'play' && !player.dead) checkPortal();
}

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  el.cv.style.width = (W * s) + 'px';
  el.cv.style.height = (H * s) + 'px';
}

function boot() {
  initInput();
  addEventListener('resize', fit);
  fit();
  resetPlayer();
  (function loop() { update(); draw(); requestAnimationFrame(loop); })();
}
boot();
