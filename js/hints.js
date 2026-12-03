// Brief 2.2: "help that appears only when needed" — a death-count ladder
// per stage, counted for the CURRENT SESSION (js/stageStats.js's
// sessionDeathsFor, not the lifetime counter). Turned off entirely by
// Settings' "pure mode" (progress.js's hintsEnabled).

import { TILE, SPIKE_H, SP, SPX } from './config.js';
import { meta, world, player } from './state.js';
import { LEVELS } from './levels.js';
import { tileRect, tileXY, tileOrb } from './tileUtil.js';
import { sessionDeathsFor } from './stageStats.js';
import { areHintsEnabled, noteHintUsed } from './progress.js';
import { FRAME_A } from './sprite.js';

const TELL_GLOW_AT = 3;
const GHOST_HINT_AT = 6;
export const SKIP_STAGE_AT = 10;
export const SHOW_ME_AT = 15;

const TELL_GLOW_FRAMES = 60;  // ~1s
const GHOST_HINT_FRAMES = 60; // ~1s

function currentTraps() {
  const lvl = LEVELS[meta.levelIndex];
  if (!lvl) return [];
  return Array.isArray(lvl.traps) ? lvl.traps : lvl.trap ? [lvl.trap] : [];
}

/** Call once per level (re)start — brief: "briefly glows once when the
 * stage restarts" / "shows for 1s at restart". Session death count is read
 * at the moment of restart, so dying again this same session only ever
 * raises the tier, never lowers it mid-attempt. */
export function onStageRestart() {
  const lvl = LEVELS[meta.levelIndex];
  world.tellGlowT = 0;
  world.ghostHintT = 0;
  if (!lvl || !areHintsEnabled()) return;
  // Retro stages never reveal where traps are: the whole point is that they're hidden.
  // Their help is only Skip (10 deaths) and Show me (15 deaths).
  if (world.retro) return;
  const deaths = sessionDeathsFor(lvl.num);
  if (deaths >= TELL_GLOW_AT) { world.tellGlowT = TELL_GLOW_FRAMES; noteHintUsed(); }
  if (deaths >= GHOST_HINT_AT) { world.ghostHintT = GHOST_HINT_FRAMES; noteHintUsed(); }
}

export function sessionDeathsThisStage() {
  const lvl = LEVELS[meta.levelIndex];
  return lvl ? sessionDeathsFor(lvl.num) : 0;
}

export function canSkipStage() {
  if (meta.custom) return false;
  return areHintsEnabled() && sessionDeathsThisStage() >= SKIP_STAGE_AT;
}

export function canShowMe() {
  if (meta.custom) return false;
  return areHintsEnabled() && sessionDeathsThisStage() >= SHOW_ME_AT;
}

export function tickHints(f) {
  if (world.tellGlowT > 0) world.tellGlowT = Math.max(0, world.tellGlowT - f);
  if (world.ghostHintT > 0) world.ghostHintT = Math.max(0, world.ghostHintT - f);
}

/** A generic (not per-trap-type) translucent preview of a trap's `ghosts*`
 * fields — the same data traps.js already reads to build the real active
 * state, just drawn instead of built. Good enough to show WHERE something
 * is about to happen without reimplementing each trap's unique art. */
function drawTrapGhosts(ctx, th, def, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;

  (def.ghosts || []).forEach(g => {
    const p = tileXY([g[2], g[3]]);
    ctx.fillStyle = th['terrain/edge'] || th['ui/muted'];
    ctx.fillRect(p.x, p.y, TILE, TILE);
  });
  (def.ghostBlocks || []).forEach(b => {
    const r = tileRect(...b);
    ctx.fillStyle = th['actor/hazard'];
    ctx.fillRect(r.x, r.y, r.w, r.h);
  });
  (def.ghostSpikes || []).forEach(([c0, c1, row]) => {
    const r = tileRect(c0, c1, row, row);
    ctx.fillStyle = th['actor/hazard'];
    ctx.fillRect(r.x, r.y - SPIKE_H, r.w, SPIKE_H);
  });
  if (def.ghostGoal) {
    const g = tileXY(def.ghostGoal);
    ctx.fillStyle = th['actor/goal'];
    ctx.fillRect(g.x, g.y - TILE, TILE, TILE);
  }
  (def.ghostOrbs || []).forEach(o => {
    const circ = tileOrb(o);
    ctx.beginPath();
    ctx.arc(circ.x, circ.y, circ.r, 0, Math.PI * 2);
    ctx.fillStyle = th['actor/hazard'];
    ctx.fill();
  });

  ctx.restore();
}

// --- "Show Me" (15 deaths): plays a recorded solution back as a ghost ---

let ghostTrail = null, ghostIdx = 0;

export function isGhostReplayActive() {
  return !!ghostTrail;
}

/** `trail` is recorder.js's computeTrajectory() output — the level is
 * already reset to spawn by that point. Freezes/hides the real player at
 * the trail's position each frame (so the camera still follows normally)
 * while the ghost animates the solution; hands control back when it ends. */
export function startGhostReplay(trail) {
  ghostTrail = trail;
  ghostIdx = 0;
  player.hidden = true;
  player.locked = true;
}

/** Advances the ghost one frame; returns false once the replay is over
 * (caller should restore the real player and hand control back). */
export function tickGhostReplay() {
  if (!ghostTrail) return false;
  const p = ghostTrail[ghostIdx];
  if (!p) { stopGhostReplay(); return false; }
  player.x = p.x; player.y = p.y;
  ghostIdx++;
  if (ghostIdx >= ghostTrail.length) { stopGhostReplay(); return false; }
  return true;
}

export function stopGhostReplay() {
  ghostTrail = null;
  ghostIdx = 0;
  player.hidden = false;
  player.locked = false;
}

function drawGhostReplay(ctx) {
  if (!ghostTrail) return;
  const p = ghostTrail[Math.min(ghostIdx, ghostTrail.length - 1)];
  if (!p) return;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(p.x + (16 * SPX) / 2, 0);
  ctx.scale(p.face || 1, 1);
  ctx.translate(-(16 * SPX) / 2, 0);
  ctx.fillStyle = '#FFFFFF';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
    if (FRAME_A[y][x] === 'X') ctx.fillRect(Math.round(x * SPX), Math.round(p.y + y * SPX), Math.ceil(SP), Math.ceil(SP));
  ctx.restore();
}

/** Called from render.js's draw(), already translated into camera space. */
export function drawHints(ctx, th) {
  drawGhostReplay(ctx);
  if (world.tellGlowT > 0) {
    const pulse = 0.25 + 0.25 * Math.sin((world.tellGlowT / TELL_GLOW_FRAMES) * Math.PI);
    (world.props || []).forEach(p => {
      if (p.hidden) return;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = th['ui/muted'];
      ctx.beginPath();
      ctx.arc(p.x + (p.w || TILE) / 2, p.y + (p.h || TILE) / 2, TILE * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  if (world.ghostHintT > 0) {
    const alpha = 0.35 * Math.min(1, world.ghostHintT / 15);
    currentTraps().forEach(def => drawTrapGhosts(ctx, th, def, alpha));
  }
}
