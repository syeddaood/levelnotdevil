// First-launch intro cutscene (brief: "Logo, intro and title screen").
// Six scripted beats on the real canvas, reusing the real engine wherever
// the beat is actual gameplay (walking, falling, the shatter/reassemble
// fragments) rather than reinventing it:
//   DARK        0.0-1.5s  black screen, player fragments drift, tagline fades in
//   ASSEMBLE    1.5-3.0s  fragments snap into the player; "PULL YOURSELF TOGETHER" types in
//   FIRST_STEP  3.0-4.2s  world fades in; player auto-walks toward a fake-floor tell
//   BAD_IDEA    4.2-5.0s  the tile drops, player falls through (no death) as the logo slams in
//   LOGO_LANDS  5.0-6.5s  impact shake, door-O glows, dropped E wobbles, player pops into the door
//   SHRINK      6.5-6.9s  logo shrinks up to where the title screen's own header sits
// Any key skips straight to the title screen (see input.js).

import { W, H, PW, PH, SPX } from './config.js';
import { meta, player, world, keys } from './state.js';
import { getTheme } from './theme.js';
import { drawSprite } from './sprite.js';
import { draw as drawGame } from './render.js';
import { updatePlayer } from './physics.js';
import { addSolid } from './worldBuild.js';
import { buildShatterChunks } from './effects.js';
import { drawLogo, LOGO_BIG, LOGO_SMALL } from './logo.js';
import { markIntroSeen } from './progress.js';
import { ctx } from './ui.js';
import { showTitleScreen } from './titleScreen.js';

const DUR = { DARK: 1.5, ASSEMBLE: 1.5, FIRST_STEP: 1.2, BAD_IDEA: 0.8, LOGO_LANDS: 1.5, SHRINK: 0.4 };
const TYPED_TEXT = 'PULL YOURSELF TOGETHER';
const TAGLINE = 'A SURVEY OF BAD IDEAS';

let phase = null;
let t = 0;
let assembleTarget = null;
let assembled = false;
let groundY = 0;
let lid = null;
let playerPopped = false;
let doorRect = null;
let eRotPhase = 0;

export function isIntroActive() {
  return phase !== null;
}

function clearKeys() {
  Object.keys(keys).forEach(k => { keys[k] = false; });
}

function th() {
  return world.theme || getTheme('dusk');
}

export function startIntro() {
  phase = 'DARK';
  t = 0;
  meta.state = 'intro';
  document.getElementById('wrap')?.classList.add('on-intro');
  world.theme = getTheme('dusk');
  world.chunks = [];
  player.particles = [];
  player.hidden = false;
  player.dead = false;
  player.x = W / 2 - PW / 2;
  player.y = H * 0.46 - PH / 2;
  buildShatterChunks();
}

export function skipIntro() {
  if (!isIntroActive()) return;
  finishIntro();
}

function finishIntro() {
  phase = null;
  clearKeys();
  player.hidden = false;
  document.getElementById('wrap')?.classList.remove('on-intro');
  markIntroSeen();
  showTitleScreen();
}

function driftChunks() {
  world.chunks.forEach(c => {
    c.vx = c.vx * 0.93 + (c.tx - c.x) * 0.0006;
    c.vy = c.vy * 0.93 + (c.ty - c.y) * 0.0006;
    c.x += c.vx; c.y += c.vy;
    if (Math.abs(c.tx - c.x) < 24 && Math.abs(c.ty - c.y) < 24) {
      c.tx = 40 + Math.random() * (W - 120);
      c.ty = 40 + Math.random() * (H - 140);
    }
  });
}

function beginAssemble() {
  assembleTarget = { x: W / 2, y: H * 0.68 };
  assembled = false;
  world.chunks.forEach(c => {
    c.hx = assembleTarget.x - 8 + c.bx * 4 * SPX;
    c.hy = (assembleTarget.y - PH) + c.by * 4 * SPX;
  });
}

function assembleChunks() {
  let done = true;
  world.chunks.forEach(c => {
    c.x += (c.hx - c.x) * 0.1;
    c.y += (c.hy - c.y) * 0.1;
    if (Math.abs(c.hx - c.x) > 1 || Math.abs(c.hy - c.y) > 1) done = false;
  });
  return done;
}

function beginFirstStep() {
  world.worldId = 'dusk';
  world.theme = getTheme('dusk');
  world.ice = false;
  world.fx = null;
  world.cameraMode = null;
  world.camera = { x: 0, y: 0 };
  world.bounds = { w: W, h: 4000 }; // tall: BAD_IDEA lets the player free-fall without the real out-of-bounds death
  world.grav = 1;
  world.gravFlips = 0;
  world.solids = []; world.movers = []; world.spikes = []; world.orbs = [];
  world.pools = []; world.pads = []; world.checkpoints = []; world.props = [];
  world.fakePortals = []; world.shards = []; world.crumbleTiles = [];
  world.portal = null; world.trapRuntime = null; world.trapRuntimes = [];
  world.chunks = []; world.windX = 0; world.speedMul = 1; world.ctrlInvert = false;
  world.forcedJumpZone = false; world.freezeStillT = 0; world.insideGravityZone = false;

  groundY = 360;
  // Reachable within FIRST_STEP's walking window (~0.7s after the fade-in,
  // well under the ~3.4px/frame run speed cap) — the collapse triggers on
  // actual arrival (below), not a blind timer, so this only needs to be in
  // range, not pixel-exact.
  const gapX = 150, gapW = 24;
  addSolid(0, groundY, gapX, 160, {});
  lid = addSolid(gapX, groundY, gapW, 160, {});
  addSolid(gapX + gapW, groundY, W - (gapX + gapW), 160, {});
  world.props.push({ component: 'fakeFloor', variant: undefined, x: gapX, y: groundY, w: gapW, h: 24, rotation: 0, hidden: false });

  world.spawn = { x: 40, y: groundY - PH };
  player.x = 40; player.y = groundY - PH;
  player.vx = 0; player.vy = 0; player.onGround = false; player.face = 1;
  player.animT = 0; player.coyote = 0; player.jumpBuf = 0; player.jumpHeld = false;
  player.springArc = false; player.springJumpWas = false;
  player.locked = false; player.hidden = false; player.dead = false;
  player.particles = [];
  meta.state = 'play';
  meta.shake = 0;
  keys['ArrowRight'] = true;
}

function beginBadIdea() {
  lid.active = false;
  lid.vanishing = true;
  lid.vanishT = 0;
  lid.vanished = false;
  meta.shake = 4;
}

function beginLogoLands() {
  clearKeys();
  meta.shake = 14;
  playerPopped = false;
  player.hidden = true;
  doorRect = null;
}

export function updateIntro(dt) {
  if (phase === null) return;
  t += dt;

  if (phase === 'DARK') {
    driftChunks();
    if (t >= DUR.DARK) { phase = 'ASSEMBLE'; t = 0; beginAssemble(); }
    return;
  }

  if (phase === 'ASSEMBLE') {
    if (!assembled && assembleChunks()) assembled = true;
    if (t >= DUR.ASSEMBLE) { phase = 'FIRST_STEP'; t = 0; beginFirstStep(); }
    return;
  }

  if (phase === 'FIRST_STEP') {
    updatePlayer(() => {}, dt);
    // Trigger the drop on actual arrival (same as a real fake-floor trap),
    // not a blind timer — robust to any walk-speed/acceleration slop. The
    // DUR value is only a safety fallback in case something stops the walk.
    const reachedGap = lid && player.x + PW / 2 >= lid.x;
    if (reachedGap || t >= DUR.FIRST_STEP + 1) { phase = 'BAD_IDEA'; t = 0; beginBadIdea(); }
    return;
  }

  if (phase === 'BAD_IDEA') {
    updatePlayer(() => {}, dt);
    if (t >= DUR.BAD_IDEA) { phase = 'LOGO_LANDS'; t = 0; beginLogoLands(); }
    return;
  }

  if (phase === 'LOGO_LANDS') {
    meta.shake = Math.max(0, meta.shake * 0.82);
    eRotPhase += dt;
    if (!playerPopped && t > 0.32) {
      playerPopped = true;
      player.hidden = false;
      if (doorRect) {
        player.x = doorRect.x + doorRect.size * 0.5 - PW / 2;
        player.y = doorRect.y + doorRect.size * 0.56 - PH;
      }
      player.vx = 0; player.vy = 0;
    }
    if (t >= DUR.LOGO_LANDS) { phase = 'SHRINK'; t = 0; }
    return;
  }

  if (phase === 'SHRINK') {
    if (t >= DUR.SHRINK) { finishIntro(); return; }
    return;
  }
}

function lerp(a, b, f) { return a + (b - a) * f; }
function easeOut(x) { return 1 - Math.pow(1 - x, 3); }

function drawDarkChunksAndText(showTagline, typedProgress) {
  ctx.fillStyle = th()['ui/panel'];
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = th()['actor/player'];
  world.chunks.forEach(c => {
    c.cells.forEach(cell => {
      ctx.fillRect(Math.round(c.x + cell[0] * SPX), Math.round(c.y + cell[1] * SPX), Math.ceil(SPX), Math.ceil(SPX));
    });
  });

  if (showTagline) {
    const a = Math.max(0, Math.min(1, (t - (DUR.DARK - 0.6)) / 0.6));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px "Silkscreen", "Bungee", monospace';
    ctx.fillStyle = th()['ui/muted'];
    ctx.fillText(TAGLINE, W / 2, H * 0.84);
    ctx.restore();
  }

  if (typedProgress != null) {
    const n = Math.floor(typedProgress * TYPED_TEXT.length);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "Silkscreen", "Bungee", monospace';
    ctx.fillStyle = th()['ui/text'];
    ctx.fillText(TYPED_TEXT.slice(0, n), W / 2, H * 0.78);
    ctx.restore();
  }
}

function drawSkipHint() {
  if (phase === 'LOGO_LANDS' || phase === 'SHRINK') return;
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.font = '11px "Pixelify Sans", "Courier New", monospace';
  ctx.fillStyle = th()['ui/muted'];
  ctx.textAlign = 'right';
  ctx.fillText('PRESS ANY KEY TO SKIP', W - 14, H - 14);
  ctx.restore();
}

export function drawIntro() {
  if (phase === null) return;

  if (phase === 'DARK') {
    drawDarkChunksAndText(true, null);
  } else if (phase === 'ASSEMBLE') {
    const typeStart = 0.5, typeDur = 0.8;
    const typedProgress = Math.max(0, Math.min(1, (t - typeStart) / typeDur));
    drawDarkChunksAndText(true, typedProgress);
    if (assembled) {
      drawSprite(ctx, assembleTarget.x - PW / 2 - 8, assembleTarget.y - PH, 1);
    }
  } else if (phase === 'FIRST_STEP' || phase === 'BAD_IDEA') {
    drawGame();
    if (phase === 'FIRST_STEP') {
      const fadeT = Math.max(0, 1 - t / 0.5);
      if (fadeT > 0) {
        ctx.save();
        ctx.globalAlpha = fadeT;
        ctx.fillStyle = th()['ui/panel'];
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  } else if (phase === 'LOGO_LANDS' || phase === 'SHRINK') {
    drawGame();

    if (phase === 'LOGO_LANDS') {
      const dropProgress = Math.min(1, t / 0.5);
      const eDrop = lerp(-220, 0, easeOut(dropProgress));
      const wobble = Math.sin(eRotPhase * 10) * 0.1 * Math.max(0, 1 - t / 1.1);
      const glow = 0.5 + 0.5 * Math.sin(eRotPhase * 6);
      doorRect = drawLogo(ctx, th(), {
        x: LOGO_BIG.x, y: LOGO_BIG.y, scale: LOGO_BIG.scale,
        doorGlow: t > 0.1 ? glow : 0, eDrop, eRotation: wobble,
        showGround: true, showTagline: true, playerInDoor: false
      });
    } else {
      const f = easeOut(Math.min(1, t / DUR.SHRINK));
      ctx.save();
      ctx.globalAlpha = f;
      ctx.fillStyle = th()['ui/panel'];
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      const x = lerp(LOGO_BIG.x, LOGO_SMALL.x, f);
      const y = lerp(LOGO_BIG.y, LOGO_SMALL.y, f);
      const scale = lerp(LOGO_BIG.scale, LOGO_SMALL.scale, f);
      drawLogo(ctx, th(), { x, y, scale, doorGlow: 0.6, showGround: f < 0.5, showTagline: f < 0.3 });
    }
  }

  drawSkipHint();
}
