// Death shatter, floating debris, reassembly, and the vanish ending.

import { W, H, PH, PW, SP, SPX } from './config.js';
import { meta, player, world, keys, hooks } from './state.js';
import { SHATTER_FRAME as FRAME_A } from './character.js';
import { showMsg } from './ui.js';
import { recordDeath } from './progress.js';
import { recordDeath as recordStageDeath, recordSessionDeath } from './stageStats.js';
import { LEVELS } from './levels.js';
import { activeTrailColor } from './cosmetics.js';

const TAUNTS = [
  'NOPE.', 'THE FLOOR LIED.', 'TRY AGAIN, HERO.', 'THAT WAS A TRAP.',
  'THE LEVEL WINS.', 'OUCH.', 'DEVILISH, RIGHT?', 'SO CLOSE. NOT.',
  'THE FLOOR SENDS ITS REGARDS.', 'THAT DOOR HAD LEGS.', 'BAD IDEA #212.',
  'YOU TRUSTED IT. MISTAKE.', 'A SURVEY OF BAD IDEAS, CONTINUED.',
  'THE SPIKES REMEMBER YOU.', 'THIS IS GOING IN THE REPORT.',
  'TECHNICALLY YOUR FAULT.', 'IT WAS ALWAYS GOING TO DO THAT.',
  'THE DESIGNER IS PROUD.', 'WORKING AS INTENDED.', 'ANOTHER ONE FOR THE PILE.',
  'THE LEVEL IS TAKING NOTES.', 'THAT WENT ABOUT RIGHT.', 'CONSIDER IT A LESSON.',
  'THE FLOOR WAS NEVER YOUR FRIEND.', 'STATISTICALLY PREDICTABLE.',
  "IT'S NOT PERSONAL. PROBABLY.", 'BOLD STRATEGY.', 'THE TRAP SAYS HI.',
  'YOU BLINKED. IT NOTICED.', 'SOMEWHERE, A DEVELOPER LAUGHS.',
  'THAT ONE HAD YOUR NAME ON IT.', 'ADD IT TO THE DEATH COUNT.',
  'THE HELL GATE SENDS REGARDS.', 'YOU ALMOST HAD IT. ALMOST.',
  'THAT WAS THE WHOLE POINT, ACTUALLY.', 'THE DOOR MOVED AGAIN.',
  'RUDE, BUT FAIR.', 'THE GROUND DISAGREES WITH YOUR PLAN.',
  'FILE UNDER: PREDICTABLE.', 'THE SHARD WAS BAIT. IT TOLD YOU.',
  'A CLASSIC MISTAKE, WELL EXECUTED.', 'THE LEVEL DEVIL WOULD BE PROUD.',
];

const IMPACT_FRAMES = 18; // ~0.3s @60fps — brief rule A6: freeze + flash the cause before the shatter

// Where the sprite is drawn: retro stages draw a smaller sprite (see js/retro/play.js).
function spriteGeom() {
  return (hooks.spriteGeom && hooks.spriteGeom()) || { x: player.x - 8, y: player.y, cell: SPX };
}
const camX = () => (world.camera ? world.camera.x : 0), camY = () => (world.camera ? world.camera.y : 0);

export function buildShatterChunks() {
  world.chunks = [];
  const geo = spriteGeom();
  for (let by = 0; by < 4; by++) for (let bx = 0; bx < 4; bx++) {
    const cells = [];
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++)
      if (FRAME_A[by * 4 + cy][bx * 4 + cx] === 'X') cells.push([cx, cy]);
    if (cells.length) world.chunks.push({
      bx, by, cells, cell: geo.cell,
      x: geo.x + bx * 4 * geo.cell, y: geo.y + by * 4 * geo.cell,
      vx: (Math.random() - .5) * 7, vy: -Math.random() * 5 - 2,
      tx: camX() + 40 + Math.random() * (W - 120), ty: camY() + 40 + Math.random() * (H - 140),
      phase: Math.random() * 6.28 });
  }
}

// Called by any trap when it kills the player. `cause` is an optional
// {x,y,w,h} or {x,y,r} rect/circle — what actually killed the player, so it
// can be flashed on screen per brief rule A6 ("show the cause of death").
// Traps that can't cheaply name one spot (e.g. a zone-wide hazard) can omit
// it; render.js falls back to a full-screen hazard-colored flash.
const SKIP_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'a', 'd', 'w', ' '];

export function die(cause) {
  if (player.dead || meta.state !== 'play') return;
  player.dead = true;
  meta.deaths++;
  meta.deathsThisAttempt = (meta.deathsThisAttempt || 0) + 1;
  if (!meta.custom) {   // builder stages don't count towards the story stats
    recordDeath();
    const levelNum = LEVELS[meta.levelIndex]?.num;
    recordStageDeath(levelNum);
    meta.sessionDeathsThisStage = recordSessionDeath(levelNum);
  }
  document.getElementById('deaths').textContent = meta.deaths;
  meta.shake = 12;
  meta.hintShown = false;
  meta.deathCause = cause || null;
  meta.state = 'impact';
  meta.impactT = 0;
  // Brief rule: any FRESH key press (not one already held the instant you
  // died — you're usually still holding a direction when a trap gets you)
  // skips straight to respawn, from this first frame on. Keys already down
  // at death time are excluded until released once, so dying mid-run never
  // accidentally skips the cause-flash you're meant to see.
  meta.deathSkipPrevKeys = Object.fromEntries(SKIP_KEYS.map(k => [k, !!keys[k]]));
  showMsg(TAUNTS[(meta.deaths - 1) % TAUNTS.length], 1100, world.theme && world.theme['actor/hazard']);
}

function freshSkipPress() {
  const prev = meta.deathSkipPrevKeys || {};
  let fresh = false;
  SKIP_KEYS.forEach(k => {
    const down = !!keys[k];
    if (down && !prev[k]) fresh = true;
    prev[k] = down;
  });
  meta.deathSkipPrevKeys = prev;
  return fresh;
}

// Brief 2.4 "trail particles" cosmetic: a light dust/spark trail behind the
// player while actually moving. Reuses player.particles (main.js already
// ages/decays that array every frame) so render.js needs no new draw path.
let trailCooldown = 0;
export function emitTrailParticles() {
  const color = activeTrailColor();
  if (!color) { trailCooldown = 0; return; }
  trailCooldown--;
  const moving = Math.abs(player.vx) > 0.6 || !player.onGround;
  if (!moving || trailCooldown > 0) return;
  trailCooldown = player.onGround ? 4 : 2;
  player.particles.push({
    x: player.x + PW / 2 - 2 + (Math.random() - 0.5) * 4,
    y: player.y + PH - 4,
    vx: (Math.random() - 0.5) * 0.6 - player.vx * 0.08,
    vy: -Math.random() * 0.6,
    s: 2 + Math.random() * 2,
    a: 0.8,
    color
  });
}

function beginReassemble() {
  const st = hooks.startPoint();
  const geo = (hooks.spawnSpriteGeom && hooks.spawnSpriteGeom()) || { x: st.x - 8, y: st.y - PH, cell: SPX };
  world.chunks.forEach(c => {
    c.hx = geo.x + c.bx * 4 * geo.cell;
    c.hy = geo.y + c.by * 4 * geo.cell;
  });
  meta.state = 'reassemble';
  hooks.hideMsg();
}

// Advances all death-related states. Returns true if it consumed this frame.
export function updateEffects() {
  if (meta.state === 'impact' || meta.state === 'dead_float' || meta.state === 'reassemble') {
    if (freshSkipPress()) { world.chunks = []; hooks.hideMsg(); hooks.resetPlayer(); return true; }
  }

  if (meta.state === 'impact') {
    meta.impactT++;
    if (meta.impactT >= IMPACT_FRAMES) {
      buildShatterChunks();
      meta.state = 'dead_float';
      meta.floatT = 0;
    }
    return true;
  }

  if (meta.state === 'vanish') {
    meta.vanishT++;
    if (world.portal) world.portal.hue += 4;
    if (meta.vanishT === 1) {
      const geo = spriteGeom();
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
        if (FRAME_A[y][x] === 'X') player.particles.push({
          x: geo.x + x * geo.cell, y: geo.y + y * geo.cell,
          vx: (Math.random() - .5) * 3, vy: -Math.random() * 4 - 1, s: Math.max(1.5, geo.cell), a: 1.4 });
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
        c.tx = camX() + 40 + Math.random() * (W - 120);
        c.ty = camY() + 40 + Math.random() * (H - 140);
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
