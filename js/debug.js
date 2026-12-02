// Dev-only debug overlay (brief Section C): hitboxes, solids, trap zones and
// each trap's current state, plus level-skip/reset keys. This static site
// has no separate dev/prod build, so "dev build" is inferred from the host
// (localhost/127.0.0.1/file://) or an explicit ?debug url flag — never on
// for a normal deployed page.

import { PW, PH, W } from './config.js';
import { meta, player, world } from './state.js';
import { currentLevel } from './levels.js';
import { tileZone } from './tileUtil.js';

export function isDevBuild() {
  if (typeof location === 'undefined') return false;
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '' || /(?:^|[?&])debug(?:=|&|$)/.test(location.search);
}

export const debugState = { on: false };

export function toggleDebugOverlay() {
  if (!isDevBuild()) return false;
  debugState.on = !debugState.on;
  return debugState.on;
}

function solidColor(s) {
  if (s.pad) return '#4ad6ff';
  if (s.ceiling) return '#ff9a3c';
  if (s.collapse) return s.collapseState === 'fallen' ? '#555' : s.collapseState === 'warn' ? '#ffd23c' : '#9a7bff';
  if (s.osc) return '#ff5fd6';
  if (s.decoy) return '#ff3c5f';
  return 'rgba(255,255,255,0.55)';
}

function strokeRect(ctx, x, y, w, h, color, dash) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  if (dash) ctx.setLineDash(dash);
  ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  ctx.restore();
}

function tinyLabel(ctx, x, y, text, color) {
  ctx.save();
  ctx.font = '9px monospace';
  const w = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x, y - 9, w + 4, 10);
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x + 2, y - 1);
  ctx.restore();
}

/** World-space pass: hitboxes/solids/hazards/trap zones. Called from
 * render.js inside the camera transform, same coordinate space as the
 * level geometry it's annotating. */
export function drawDebugWorld(ctx, th) {
  if (!debugState.on) return;
  void th;

  world.solids.forEach(s => {
    if (s.vanished) return;
    strokeRect(ctx, s.x, s.y, s.w, s.h, solidColor(s));
  });

  world.spikes.forEach(sp => {
    const color = sp.popTrigger ? (sp.popping ? '#ff3c5f' : 'rgba(255,60,95,0.35)') : '#ff3c5f';
    strokeRect(ctx, sp.x, sp.y, sp.w, sp.h, color, sp.popTrigger && !sp.popping ? [3, 3] : null);
  });

  world.pools.forEach(p => strokeRect(ctx, p.x, p.y, p.w, p.h, '#ff3c5f'));

  (world.props || []).forEach(p => {
    if (!p.w || !p.h) return;
    strokeRect(ctx, p.x, p.y, p.w, p.h, 'rgba(80,200,255,0.5)', [2, 2]);
  });

  const level = currentLevel(meta);
  const defs = Array.isArray(level.traps) ? level.traps : (level.trap ? [level.trap] : []);
  defs.forEach(def => {
    if (!def.zone) return;
    const z = tileZone(def.zone);
    strokeRect(ctx, z.x, z.y, z.w, z.h, '#ffe03c', [5, 3]);
    tinyLabel(ctx, z.x, z.y, def.type, '#ffe03c');
  });

  strokeRect(ctx, player.x, player.y, PW, PH, '#39ff6a');
}

/** Screen-space pass: a fixed top-left readout of ambient flags + each
 * trap's `_state` (see traps.js) — called after the camera transform is
 * restored, so it doesn't scroll with the level. */
export function drawDebugHud(ctx) {
  if (!debugState.on) return;
  const level = currentLevel(meta);
  const defs = Array.isArray(level.traps) ? level.traps : (level.trap ? [level.trap] : []);

  const lines = [
    `DEBUG  lvl ${meta.levelIndex} (${level.id || level.num || '?'})  grav=${world.grav > 0 ? '+1' : '-1'}  onGround=${player.onGround}`,
    `vx=${player.vx.toFixed(2)} vy=${player.vy.toFixed(2)}  forcedJump=${world.forcedJumpZone}  freezeT=${(world.freezeStillT || 0).toFixed(0)}`,
    `[ prev level   ] next level   R reset level   \` toggle overlay`
  ];
  defs.forEach(def => lines.push(`${def.type}: ${def._state != null ? def._state : '(no runtime)'}`));

  ctx.save();
  ctx.font = '10px monospace';
  const pad = 4;
  const lineH = 12;
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2;
  const h = lines.length * lineH + pad * 2;
  // y0 clears the DOM scroll-progress bar some Hell Gates show up top.
  const x0 = W - w - 6, y0 = 34;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = '#39ff6a';
  lines.forEach((l, i) => ctx.fillText(l, x0 + pad, y0 + pad + lineH * (i + 1) - 3));
  ctx.restore();
}
