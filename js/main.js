// Entry point: wires modules together and runs the game loop.

import { W, H, PW, PH, DOOR_SHUTTER_FRAMES, PHYS_DT_MAX, PHYS_FPS } from './config.js';
import { LEVELS } from './levels.js';
import { meta, player, world, hooks } from './state.js';
import { resetPlayer, advanceStage } from './world.js';
import { updatePlayer } from './physics.js';
import { updateEffects, die, emitTrailParticles } from './effects.js';
import { draw } from './render.js';
import { initInput } from './input.js';
import { el, showMsg, hideMsg, updateScrollHud } from './ui.js';
import { rectsHit } from './physics.js';
import { initMap, isMapOpen, showMap } from './map.js';
import { isIntroActive, startIntro, updateIntro, drawIntro } from './intro.js';
import { initTitleScreen, showTitleScreen, updateTitleScreen } from './titleScreen.js';
import { hasSeenIntro } from './progress.js';
import { initRotateHint } from './rotateHint.js';
import { tickHints, tickGhostReplay } from './hints.js';
import { initDeathScreen, updateDeathScreenUI } from './deathScreen.js';
import { isDailyActive, finishDailyChallenge, applyDailyTwist } from './daily.js';
import { syncHud } from './ui.js';
import { isBuilderOpen, tickBuilder, customCleared, customDoneNext, openSharedLink, hasSharedLink, playCustom } from './retro/builder.js';
import { isDevBuild } from './debug.js';
import { initMusic, musicFor, sfxDoorClose, sfxDoorClosing } from './sfx.js';
import { retroUpdate, retroTickShowMe, spriteGeom as retroSpriteGeom, spawnSpriteGeom as retroSpawnGeom, R as retroState } from './retro/play.js';

// hooks used by effects.js/world.js (avoids circular imports)
hooks.startPoint = () => meta.checkpoint || world.spawn;
hooks.hideMsg = hideMsg;
hooks.showMsg = showMsg;
hooks.resetPlayer = resetPlayer;
hooks.showMap = showMap;
hooks.applyDailyTwist = applyDailyTwist;
// retro stages draw a smaller sprite; the shatter / reassemble use its real geometry
hooks.spriteGeom = () => (world.retro && retroState.S ? retroSpriteGeom() : null);
hooks.spawnSpriteGeom = () => (world.retro && retroState.S ? retroSpawnGeom() : null);
const retroCallbacks = {
  die: cause => die(cause),
  win: () => startDoorClose(),
  msg: (text, ms) => showMsg(text, ms),
  shard: () => syncHud()
};

function onMoverActivate() { showMsg('IT MOVES?!', 800); }

function finishPortalTransit() {
  if (meta.custom) { customCleared(); return; }   // a stage from the stage builder
  if (isDailyActive()) {
    const { streak, alreadyDoneToday } = finishDailyChallenge();
    meta.state = 'daily_done'; meta.vanishT = 0;
    showMsg(alreadyDoneToday ? 'DAILY CLEARED AGAIN!' : `DAILY CLEARED! STREAK: ${streak}`, 999999);
    return;
  }
  const { result, best } = advanceStage();
  const newBestSuffix = best.newBestTime && best.newBestDeaths ? ' · NEW BEST (TIME + DEATHS)!'
    : best.newBestTime ? ' · NEW BEST TIME!'
    : best.newBestDeaths ? ' · NEW BEST (FEWEST DEATHS)!'
    : '';
  if (result === 'win') {
    meta.state = 'vanish'; meta.vanishT = 0;
    if (newBestSuffix) showMsg('CLEARED!' + newBestSuffix, 1800);
    return;
  }
  meta.state = 'next'; meta.vanishT = 0;
  const lvl = LEVELS[meta.levelIndex];
  showMsg((lvl.boss ? 'HELL GATE · ' : '') + 'LEVEL ' + lvl.num + newBestSuffix, newBestSuffix ? 1800 : 1200);
}

function startDoorClose() {
  player.locked = true;
  player.vx = 0;
  player.vy = 0;
  if (world.portal) {
    world.portal.closing = true;
    world.portal.shutter = 0;
    world.portal.enterT = 0;   // retro stages: the player first steps into the middle of the gate
  }
  meta.state = 'door_close';
}

const GATE_ENTER_FRAMES = 12;  // ~0.2s at 60fps: slide to the centre of the doorway, then the shutters close

function updateDoorClose() {
  const p = world.portal;
  if (!p || p.gone) return;
  if (world.retro && (p.enterT ?? GATE_ENTER_FRAMES) < GATE_ENTER_FRAMES) { p.enterT++; return; }
  if (p.shutter === 0 && !retroState.autoplay) sfxDoorClosing(DOOR_SHUTTER_FRAMES / 60);   // the shutters start to move: the slide
  p.shutter = Math.min(1, p.shutter + 1 / DOOR_SHUTTER_FRAMES);
  if (p.shutter >= 1) {
    if (!retroState.autoplay) sfxDoorClose();     // the door shuts: the jingle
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
  const pr = { x: player.x, y: player.y, w: PW, h: PH };
  (world.fakePortals || []).forEach(fp => {
    const hit = rectsHit(pr, fp);
    if (hit && !fp.inside) die({ x: fp.x, y: fp.y, w: fp.w, h: fp.h });
    fp.inside = hit;
  });
  if (player.dead) return;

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
  // A door that isn't the real exit yet (door_warp): consumes this touch
  // instead of completing the level, once.
  if (world.portal.onEnter && world.portal.onEnter()) return;

  startDoorClose();
}

function update(dt) {
  // World map is the gateway — pause gameplay while it's open
  if (isMapOpen() || meta.state === 'map' || meta.state === 'title' || meta.state === 'intro') return;
  if (meta.paused) return;   // pause menu (js/pause.js): the frame stays on screen, nothing moves

  if (meta.msgTimer > 0) { meta.msgTimer -= 16; if (meta.msgTimer <= 0) hideMsg(); }
  if (meta.shake > 0) meta.shake *= 0.85;
  if (meta.titleT > 0) { meta.titleT++; if (meta.titleT > 170) meta.titleT = 0; }
  tickHints(Math.max(0, dt) * PHYS_FPS);
  updateDeathScreenUI();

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

  if (meta.state === 'custom_done') {
    meta.vanishT++;
    if (meta.vanishT > 110) customDoneNext();
    return;
  }

  if (meta.state === 'daily_done') {
    meta.vanishT++;
    if (meta.vanishT > 150) { hideMsg(); showTitleScreen(); }
    return;
  }

  if (meta.state === 'showme') {
    if (world.retro) { if (!retroTickShowMe(dt)) resetPlayer(); return; }
    if (!tickGhostReplay()) meta.state = 'play';
    updateScrollHud();
    return;
  }

  if (meta.state !== 'play' || player.dead) return;

  meta.playT++;
  if (world.retro) {
    retroUpdate(dt, retroCallbacks);
    if (meta.state === 'play' && !player.dead) emitTrailParticles();
    updateScrollHud();
    return;
  }
  updatePlayer(onMoverActivate, dt);
  emitTrailParticles();
  if (meta.state === 'play' && !player.dead) checkPortal();
  updateScrollHud();
}

function fit() {
  // #wrap is always locked to a 16:9 box in CSS (see style.css), sized to
  // fill the viewport — so the canvas just needs to fill #wrap exactly,
  // at any screen size, and the layout looks identical just rescaled.
  //
  // In the fullscreen shell (post-PLAY/LEVELS), the goal is edge-to-edge
  // coverage on every screen, not a letterboxed preview — so this scales to
  // COVER (the larger of the two ratios) instead of CONTAIN, and #wrap/
  // #map-screen/#title-screen all clip + center the overflow (see their own
  // `overflow: hidden; margin: auto;` in style.css).
  //
  const wrap = document.getElementById('wrap');
  const aw = wrap ? wrap.clientWidth : innerWidth;
  const ah = wrap ? wrap.clientHeight : innerHeight;
  const isFullscreen = document.getElementById('shell')?.classList.contains('fullscreen-game');
  // Cover crops the picture to fill the screen, so only do it when that is a sliver: from 16:10 to a bit wider than 16:9
  // (about 10% lost at most). A tablet or a foldable (4:3 down to square) lost the start of the stage at the sides, and a
  // long phone (20:9) lost a fifth off the top and bottom, the stage title and the ground below you. Those screens get the
  // whole picture with bars instead, and the HUD and touch buttons sit in the bars.
  const aspect = aw / ah;
  // (The stage builder has toolbars at its edges, so it is never cropped.)
  const canCover = isFullscreen && aspect >= 1.6 && aspect <= 1.95 && !wrap?.classList.contains('on-build');
  const s = canCover ? Math.max(aw / W, ah / H) : Math.min(aw / W, ah / H);
  const w = Math.max(1, Math.floor(W * s));
  const h = Math.max(1, Math.floor(H * s));
  el.cv.style.width = w + 'px';
  el.cv.style.height = h + 'px';
  // Tall screens (a phone held upright, a folded-out foldable) leave room above and below the picture. The HUD and the
  // touch buttons sit in that room, next to the picture, instead of at the far edges of the screen (css #wrap.tall).
  if (wrap) { const gap = Math.max(0, Math.floor((ah - h) / 2)); wrap.style.setProperty('--gap', gap + 'px'); wrap.classList.toggle('tall', isFullscreen && gap >= 90); }
  for (const id of ['map-screen', 'builder-screen']) {
    const o = document.getElementById(id);
    if (o) { o.style.width = w + 'px'; o.style.height = h + 'px'; }
  }
  // The level map has its own stacked layout for portrait screens and fills the
  // whole viewport there instead of the letterboxed 16:9 strip (css #map-screen.is-portrait).
  document.getElementById('map-screen')?.classList.toggle('is-portrait', innerWidth < innerHeight);
}

function boot() {
  initInput();
  initMap();
  initTitleScreen();
  initDeathScreen();
  initMusic();
  initRotateHint();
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
    musicFor(['title', 'map', 'intro', 'build'].includes(meta.state) || isMapOpen() || isIntroActive() ? 'menu' : 'play');

    if (isIntroActive()) {
      updateIntro(dt);
      drawIntro();
      requestAnimationFrame(loop);
      return;
    }
    if (meta.state === 'build') {
      if (isBuilderOpen()) tickBuilder(dt);
      requestAnimationFrame(loop);
      return;
    }
    if (meta.state === 'title') {
      updateTitleScreen(dt);
      requestAnimationFrame(loop);
      return;
    }

    update(dt);
    if (!isMapOpen() && meta.state !== 'map') draw();
    requestAnimationFrame(loop);
  });

  // First launch only: the intro plays once, then every later visit (and
  // the end of the intro itself) lands on the title screen.
  // A shared stage link (#play=<code>) goes straight into that stage.
  if (hasSharedLink()) { showTitleScreen(); openSharedLink(); }
  else if (devStageId()) { showTitleScreen(); openDevStage(devStageId()); }
  else if (hasSeenIntro()) showTitleScreen();
  else startIntro();
}
/** Dev only (localhost or ?debug): ?stage=<id> opens one stage directly, e.g. ?stage=DEV-1 or ?stage=8-11. */
function devStageId() {
  if (!isDevBuild()) return null;
  return new URLSearchParams(location.search).get('stage');
}
async function openDevStage(id) {
  const [{ RETRO_DEV_LEVELS }, { RETRO_LEVELS }] = await Promise.all([import('./retro/devLevels.js'), import('./retro/levels.js')]);
  const def = [...RETRO_DEV_LEVELS, ...RETRO_LEVELS].find(s => s.id === id);
  if (def) playCustom(JSON.parse(JSON.stringify(def)), 'dev');
  else console.warn('no stage with id', id);
}
boot();
