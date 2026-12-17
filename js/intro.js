// First-launch intro cutscene (brief: "Logo, intro and title screen").
// Six scripted beats on the real canvas, reusing the real engine wherever
// the beat is actual gameplay (walking, falling, the shatter/reassemble
// fragments) rather than reinventing it:
// About 4 seconds in all, so a first-time visitor reaches PLAY quickly:
//   DARK        0.0-0.5s  black screen, player fragments drift, tagline fades in
//   ASSEMBLE    0.5-1.5s  fragments snap into the player; "PULL YOURSELF TOGETHER" types in
//   FIRST_STEP  1.5-2.1s  a real retro stage fades in; the player walks right (the trap ends it)
//   BAD_IDEA    2.1-2.7s  a hidden falling floor (a real engine trap) drops him into the pit
//   LOGO_LANDS  2.7-3.8s  impact shake, door-O glows, dropped E wobbles, player pops into the door
//   SHRINK      3.8-4.1s  logo shrinks up to where the title screen's own header sits
// Any key, click or tap skips straight to the title screen (see input.js).

import { W, H, PW, PH, SPX } from './config.js';
import { meta, player, world, keys } from './state.js';
import { getTheme } from './theme.js';
import { poseOf, drawRunner } from './character.js';
import { Engine as E } from './retro/engine.js';
import { drawScene, drawCharacter } from './retro/draw.js';
import { K } from './retro/play.js';
import { buildShatterChunks } from './effects.js';
import { drawLogo, LOGO_BIG, LOGO_SMALL } from './logo.js';
import { markIntroSeen } from './progress.js';
import { ctx } from './ui.js';
import { showTitleScreen } from './titleScreen.js';

const DUR = { DARK: 0.5, ASSEMBLE: 1.0, FIRST_STEP: 1.2, BAD_IDEA: 0.6, LOGO_LANDS: 1.1, SHRINK: 0.3 };
const TYPED_TEXT = 'PULL YOURSELF TOGETHER';
const TAGLINE = 'A SURVEY OF BAD IDEAS';

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
let phase = null;
let t = 0;
let assembleTarget = null;
let assembled = false;
let S = null, sp = null, acc = 0;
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

// A one-screen stage on the retro engine: ground, the door, and a hidden falling
// floor in the player's way. Nothing is faked: the trap is the same mover the
// stages use, so the drop looks exactly like the game.
const INTRO_STAGE = {
  id: 'intro', title: '', world: 'dusk', cols: 40, rows: 22,
  solids: [[0, 15, 39, 21]], holes: [], spikes: [], checkpoints: [],
  traps: [{ id: 'floor', kind: 'mover', rect: [13, 15, 2, 7], look: 'ground', fall: true, trig: { when: 'enter', zone: [13, 8, 2, 7] } }],
  player: [8, 14], goal: [35, 14]
};

function beginFirstStep() {
  world.worldId = 'dusk';
  world.theme = getTheme('dusk');
  world.chunks = [];
  S = E.build(JSON.parse(JSON.stringify(INTRO_STAGE)));
  sp = E.scriptPlayer(S, [[0, 'R']]);
  acc = 0;
  meta.shake = 0;
}

function stepStage(dt) {
  acc += dt;
  while (acc >= E.DT) {
    acc -= E.DT;
    if (S.p.y > (S.rows + 2) * E.T) break;      // fallen out of sight: stop
    const input = sp.next(); E.step(S, input); sp.observe();
    if (S.dead) { S.dead = false; S.won = false; }   // the pit doesn't kill in the intro
  }
}

function beginBadIdea() {
  meta.shake = 4;
}

function beginLogoLands() {
  meta.shake = 14;
  playerPopped = false;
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
    stepStage(dt);
    // the trap fires when he walks onto it (the real trigger zone), not on a timer
    const fired = S.traps[0].state !== 'idle';
    if (fired || t >= DUR.FIRST_STEP + 1) { phase = 'BAD_IDEA'; t = 0; beginBadIdea(); }
    return;
  }

  if (phase === 'BAD_IDEA') {
    stepStage(dt);
    meta.shake = Math.max(0, meta.shake * 0.9);
    if (t >= DUR.BAD_IDEA) { phase = 'LOGO_LANDS'; t = 0; beginLogoLands(); }
    return;
  }

  if (phase === 'LOGO_LANDS') {
    meta.shake = Math.max(0, meta.shake * 0.82);
    eRotPhase += dt;
    if (!playerPopped && t > 0.32) playerPopped = true;   // he climbs out of the door in the logo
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
    const a = phase === 'DARK' ? Math.min(1, t / DUR.DARK) : 1;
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
  ctx.fillText(TOUCH ? 'TAP TO SKIP' : 'PRESS ANY KEY TO SKIP', W - 14, H - 14);
  ctx.restore();
}

export function drawIntro() {
  if (phase === null) return;

  if (phase === 'DARK') {
    drawDarkChunksAndText(true, null);
  } else if (phase === 'ASSEMBLE') {
    const typeStart = 0.15, typeDur = 0.6;
    const typedProgress = Math.max(0, Math.min(1, (t - typeStart) / typeDur));
    drawDarkChunksAndText(true, typedProgress);
    if (assembled) {
      { const t = performance.now() / 1000; drawRunner(ctx, assembleTarget.x - PW / 2 - 8 + 8 * SPX, assembleTarget.y - PH + 16 * SPX, 16 * SPX, poseOf(null, t), t * 9, 1); }
    }
  } else if (phase === 'FIRST_STEP' || phase === 'BAD_IDEA') {
    drawScene(S, { shake: meta.shake });
    if (phase === 'FIRST_STEP') {
      const fadeT = Math.max(0, 1 - t / 0.3);
      if (fadeT > 0) {
        ctx.save();
        ctx.globalAlpha = fadeT;
        ctx.fillStyle = th()['ui/panel'];
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  } else if (phase === 'LOGO_LANDS' || phase === 'SHRINK') {
    drawScene(S, { hidePlayer: true, shake: meta.shake });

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
      if (playerPopped && doorRect) {
        // feet on the door's sill, bobbing a little as he pops out
        const k = Math.min(1, (t - 0.32) / 0.18);
        drawCharacter(doorRect.x + doorRect.size / 2, doorRect.y + doorRect.size * (0.98 - 0.08 * Math.sin(k * Math.PI)), 1);
      }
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
