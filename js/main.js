// Entry point: wires modules together and runs the game loop.

import { W, H, PW, PH, DOOR_SHUTTER_FRAMES, PHYS_DT_MAX } from './config.js';
import { getStage } from './levels.js';
import { meta, player, world, hooks } from './state.js';
import { resetPlayer, advanceStage } from './world.js';
import { updatePlayer } from './physics.js';
import { updateEffects } from './effects.js';
import { draw } from './render.js';
import { initInput } from './input.js';
import { el, showMsg, hideMsg } from './ui.js';
import { rectsHit } from './physics.js';
import { showAdPlaceholders } from './ads.js';
import { initMap, isMapOpen, showMap } from './map.js';

// hooks used by effects.js (avoids circular imports)
hooks.startPoint = () => getStage(meta.levelIndex, meta.stageIndex).start;
hooks.hideMsg = hideMsg;
hooks.showMsg = showMsg;
hooks.resetPlayer = resetPlayer;
hooks.showMap = showMap;

function onMoverActivate() { showMsg('IT MOVES?!', 800); }

function finishPortalTransit() {
  const result = advanceStage();
  if (result === 'win') {
    meta.state = 'vanish'; meta.vanishT = 0;
    return;
  }
  meta.state = 'next'; meta.vanishT = 0;
  if (result === 'stage') {
    showMsg('STAGE ' + (meta.stageIndex + 1), 1200);
  } else {
    showMsg('LEVEL ' + (meta.levelIndex + 1), 1200);
  }
}

function startDoorClose() {
  player.locked = true;
  player.vx = 0;
  player.vy = 0;
  if (world.portal) {
    world.portal.closing = true;
    world.portal.shutter = 0;
  }
  meta.state = 'door_close';
}

function updateDoorClose() {
  const p = world.portal;
  if (!p || p.gone) return;
  p.shutter = Math.min(1, p.shutter + 1 / DOOR_SHUTTER_FRAMES);
  if (p.shutter >= 1) {
    // Same moment: hide player and remove door
    player.hidden = true;
    p.gone = true;
    p.closing = false;
    finishPortalTransit();
  }
}

function atDoorCenter(portal) {
  // Trigger only when the sprite center is in the doorway middle, not on the edge
  const pcx = player.x + PW / 2;
  const pcy = player.y + PH / 2;
  const dcx = portal.x + portal.w / 2;
  const dcy = portal.y + portal.h / 2;
  const maxDx = Math.max(6, portal.w * 0.18);
  const maxDy = portal.h * 0.4;
  return Math.abs(pcx - dcx) <= maxDx && Math.abs(pcy - dcy) <= maxDy;
}

function checkPortal() {
  if (world.fakePortal) {
    const hitFake = rectsHit(
      { x: player.x, y: player.y, w: PW, h: PH }, world.fakePortal);
    if (hitFake && !world.fakePortal.inside) {
      showMsg('FAKE DOOR!', 800);
    }
    world.fakePortal.inside = hitFake;
  }

  if (!world.portal || world.portal.hidden || world.portal.active === false) return;
  if (world.portal.closing || world.portal.gone) return;
  if (!atDoorCenter(world.portal)) return;
  if (world.trollLeft > 0 && world.trollPos) {
    world.trollLeft--;
    world.portal.x = world.trollPos.x;
    world.portal.y = world.trollPos.y;
    if (world.trollPos.side) world.portal.side = world.trollPos.side;
    showMsg('HA! ALMOST.', 900);
    return;
  }

  startDoorClose();
}

function update(dt) {
  // World map is the gateway — pause gameplay while it's open
  if (isMapOpen() || meta.state === 'map') return;

  if (meta.msgTimer > 0) { meta.msgTimer -= 16; if (meta.msgTimer <= 0) hideMsg(); }
  if (meta.shake > 0) meta.shake *= 0.85;

  player.particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.a -= 0.02; });
  player.particles = player.particles.filter(p => p.a > 0);

  if (updateEffects()) return;

  if (meta.state === 'door_close') {
    updateDoorClose();
    return;
  }

  if (meta.state === 'next') {
    meta.vanishT++;
    if (meta.vanishT > 60) resetPlayer();
    return;
  }

  if (meta.state !== 'play' || player.dead) return;

  meta.playT++;
  updatePlayer(onMoverActivate, dt);
  if (meta.state === 'play' && !player.dead) checkPortal();
}

function fit() {
  const wrap = document.getElementById('wrap');
  const aw = wrap ? wrap.clientWidth : Math.min(800, innerWidth);
  const ah = wrap ? wrap.clientHeight : Math.min(450, innerHeight);
  // Cap to portal embed size so the frame never fills the monitor
  const maxW = Math.min(aw, 800);
  const maxH = Math.min(ah, 450);
  const s = Math.min(maxW / W, maxH / H);
  const w = Math.max(1, Math.floor(W * s));
  const h = Math.max(1, Math.floor(H * s));
  el.cv.style.width = w + 'px';
  el.cv.style.height = h + 'px';
  const map = document.getElementById('map-screen');
  if (map) {
    map.style.width = w + 'px';
    map.style.height = h + 'px';
  }
}

function boot() {
  initInput();
  initMap();
  // Always show top / left / right rails with labels until real ads replace them
  showAdPlaceholders();
  addEventListener('resize', fit);
  fit();
  // Do not resetPlayer here — map is the gateway; enterSelected() starts play.
  let lastT = 0;
  requestAnimationFrame(function loop(now) {
    if (!lastT) lastT = now;
    let dt = (now - lastT) / 1000; // seconds
    lastT = now;
    if (dt < 0) dt = 0;
    if (dt > PHYS_DT_MAX) dt = PHYS_DT_MAX;
    update(dt);
    if (!isMapOpen() && meta.state !== 'map') draw();
    requestAnimationFrame(loop);
  });
}
boot();
