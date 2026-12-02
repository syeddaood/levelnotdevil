// Brief 2.2: "help that appears only when needed" — a death-count ladder
// per stage, counted for the CURRENT SESSION (js/stageStats.js's
// sessionDeathsFor, not the lifetime counter). Turned off entirely by
// Settings' "pure mode" (progress.js's hintsEnabled).

import { TILE, SPIKE_H } from './config.js';
import { meta, world } from './state.js';
import { LEVELS } from './levels.js';
import { tileRect, tileZone, tileXY, tileOrb } from './tileUtil.js';
import { sessionDeathsFor } from './stageStats.js';
import { areHintsEnabled, noteHintUsed } from './progress.js';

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
  const deaths = sessionDeathsFor(lvl.num);
  if (deaths >= TELL_GLOW_AT) { world.tellGlowT = TELL_GLOW_FRAMES; noteHintUsed(); }
  if (deaths >= GHOST_HINT_AT) { world.ghostHintT = GHOST_HINT_FRAMES; noteHintUsed(); }
}

export function sessionDeathsThisStage() {
  const lvl = LEVELS[meta.levelIndex];
  return lvl ? sessionDeathsFor(lvl.num) : 0;
}

export function canSkipStage() {
  return areHintsEnabled() && sessionDeathsThisStage() >= SKIP_STAGE_AT;
}

export function canShowMe() {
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

/** Called from render.js's draw(), already translated into camera space. */
export function drawHints(ctx, th) {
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
