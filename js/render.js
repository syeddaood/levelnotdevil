// Draws the themed survey-map look: textured terrain, parallax background,
// hazards, pickups, doors — everything colored from the active world's
// palette. Does not change the sprite or player movement physics.

import { W, H, SCALE, TILE, VANISH_ANIM_FRAMES, VANISH_SLIDE, SPX, PW, PH, mulberry32 } from './config.js';
import { meta, player, world } from './state.js';
import { currentLevel } from './levels.js';
import { getTheme } from './theme.js';
import { drawSprite } from './sprite.js';
import { ctx } from './ui.js';
import { drawProps } from './props.js';
import { drawHints } from './hints.js';
import { activeFragmentColor, activeDoorGlowId } from './cosmetics.js';
import { drawDebugWorld, drawDebugHud } from './debug.js';
import { drawRetro } from './retro/draw.js';

const GATE_R_TOP = 8, GATE_R_BOT = 2, GATE_BACK_LAG = 10;

function theme() {
  return world.theme || getTheme('dusk');
}

// ---------------------------------------------------------------- terrain --

const EDGE_H = Math.max(2, Math.round(6 * SCALE));
const SHADE_H = Math.max(1, Math.round(3 * SCALE));
const SIDE_W = Math.max(1, Math.round(4 * SCALE));
const DEEP_AT = TILE * 3;

function hash01(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function drawSpecks(x, y, w, h, color) {
  ctx.fillStyle = color;
  const cols = Math.max(1, Math.round(w / TILE));
  const rows = Math.max(1, Math.round(h / TILE));
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const tx = x + cx * TILE, ty = y + cy * TILE;
      if (hash01(Math.round(tx), Math.round(ty)) > 0.55) continue;
      const sx = tx + TILE * (0.25 + hash01(tx + 1, ty) * 0.5);
      const sy = ty + TILE * (0.3 + hash01(tx, ty + 1) * 0.4);
      const sz = Math.max(1, TILE * 0.08);
      ctx.fillRect(sx, sy, sz, sz);
    }
  }
}

/** One terrain mass: fill body, top/underside edge treatment, deep-band overlay, side edges. */
export function drawTerrainBlock(s, th) {
  const flip = !!s.ceiling;
  const fillCol = s.collapse ? th['terrain/shade'] : th['terrain/fill'];
  const sq = s.squash || 0;
  const drawY = s.y + (sq > 0 ? Math.min(6, sq * 0.6) : 0);
  const drawH = s.h - (sq > 0 ? Math.min(6, sq * 0.6) : 0);

  ctx.fillStyle = fillCol;
  ctx.fillRect(s.x, drawY, s.w, drawH);

  drawSpecks(s.x, drawY, s.w, drawH, th['terrain/shade']);

  // exposed-surface edge treatment (top normally; bottom for ceilings)
  const edgeY = flip ? drawY + drawH - EDGE_H : drawY;
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillRect(s.x, edgeY, s.w, Math.min(EDGE_H, drawH));
  const shadeY = flip ? edgeY - SHADE_H : edgeY + EDGE_H;
  ctx.fillStyle = th['terrain/shade'];
  ctx.fillRect(s.x, shadeY, s.w, SHADE_H);

  // deep band, starting 3 tiles in from the exposed surface
  if (drawH > DEEP_AT) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = th['ui/panel'];
    if (flip) ctx.fillRect(s.x, drawY, s.w, drawH - DEEP_AT);
    else ctx.fillRect(s.x, drawY + DEEP_AT, s.w, drawH - DEEP_AT);
    ctx.restore();
  }

  // side edges (half-transparent)
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillRect(s.x, drawY, SIDE_W, drawH);
  ctx.fillRect(s.x + s.w - SIDE_W, drawY, SIDE_W, drawH);
  ctx.restore();

  // collapsing tiles: cracked surface + warning pulse as they destabilize
  if (s.collapse) {
    ctx.strokeStyle = th['actor/hazard'];
    ctx.lineWidth = 1;
    const midY = flip ? drawY + drawH * 0.4 : drawY + drawH * 0.35;
    ctx.beginPath();
    ctx.moveTo(s.x + s.w * 0.2, midY - 3);
    ctx.lineTo(s.x + s.w * 0.45, midY + 4);
    ctx.lineTo(s.x + s.w * 0.6, midY - 2);
    ctx.lineTo(s.x + s.w * 0.85, midY + 5);
    ctx.stroke();
    if (s.collapseState === 'warn') {
      const prog = Math.min(1, s.collapseT / (s.collapseDelay || 24));
      ctx.save();
      ctx.globalAlpha = 0.25 + prog * 0.4 * (0.6 + 0.4 * Math.sin(s.collapseT * 0.9));
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(s.x, drawY, s.w, drawH);
      ctx.restore();
    }
  }
}

// --------------------------------------------------------------- doors -----

function gatePath(x, y, w, h, rTop, rBot) {
  const rt = Math.min(rTop, w / 2, h / 2);
  const rb = Math.min(rBot, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rt, y);
  ctx.arcTo(x + w, y, x + w, y + h, rt);
  ctx.arcTo(x + w, y + h, x, y + h, rb);
  ctx.arcTo(x, y + h, x, y, rb);
  ctx.arcTo(x, y, x + w, y, rt);
  ctx.closePath();
}

function easeGate(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function drawGateSlats(x, y, w, h, th) {
  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.fillStyle = th['ui/text'];
  const gap = Math.max(8, Math.floor(h / 5));
  for (let ly = y + gap; ly < y + h - 2; ly += gap) {
    ctx.fillRect(x, ly, w, 1);
  }
  ctx.restore();
}

function drawGatePanels(p, x, y, w, h, th) {
  const t = easeGate(Math.min(1, p.shutter || 0));
  const lag = GATE_BACK_LAG;
  const frontY = y - h + t * h;
  const backY = y - h + t * (h - lag);
  ctx.fillStyle = th['ui/muted'];
  ctx.fillRect(x, backY, w, h);
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillRect(x, frontY, w, h);
  drawGateSlats(x, frontY, w, h, th);
}

/** Brief 2.4 "door glow styles" — a cosmetic flourish drawn only around the
 * REAL exit door (opts.cosmetic, set only at the one call site below), never
 * the fake/decoy portals, so an unlocked style never tips off which door is
 * real. Styles are additive rings/sparkles on top of the normal glow. */
function drawDoorCosmeticGlow(x, y, w, h, th, t, style) {
  if (style === 'default') return;
  const cx = x + w / 2, cy = y + h / 2;
  ctx.save();
  if (style === 'pulse') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.strokeStyle = th['actor/goal'];
    ctx.globalAlpha = 0.25 + pulse * 0.35;
    ctx.lineWidth = 3 + pulse * 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.72 + pulse * 6, h * 0.62 + pulse * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'sparkle') {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const ang = t * 1.6 + (i / n) * Math.PI * 2;
      const sx = cx + Math.cos(ang) * w * 0.62, sy = cy + Math.sin(ang) * h * 0.55;
      const tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.7);
      ctx.globalAlpha = 0.4 + tw * 0.5;
      ctx.fillStyle = th['actor/pickup'];
      const s = 2 + tw * 2;
      ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
    }
  } else if (style === 'rainbow') {
    const hue = (t * 60) % 360;
    ctx.strokeStyle = `hsl(${hue}, 85%, 65%)`;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.72, h * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDoor(p, th, opts = {}) {
  if (p.gone) return;
  const x = p.x, y = p.y, w = p.w, h = p.h;
  const flip = p.side === 'bottom';
  const closing = !!(p.closing && p.shutter > 0);
  const skipPanels = !!opts.skipPanels;

  ctx.save();
  if (flip) {
    ctx.translate(x + w / 2, y);
    ctx.scale(1, -1);
    ctx.translate(-(x + w / 2), -y);
  }

  if (opts.cosmetic) drawDoorCosmeticGlow(x, y, w, h, th, opts.t || 0, activeDoorGlowId());

  ctx.fillStyle = th['actor/goal'];
  gatePath(x - 2, y - 2, w + 4, h + 4, GATE_R_TOP + 1, GATE_R_BOT + 1);
  ctx.fill();

  gatePath(x, y, w, h, GATE_R_TOP, GATE_R_BOT);
  ctx.clip();

  // soft glow behind the open doorway
  const grad = ctx.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, w);
  grad.addColorStop(0, th['actor/goal']);
  grad.addColorStop(1, th['ui/panel']);
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1;

  if (closing && !skipPanels) drawGatePanels(p, x, y, w, h, th);

  ctx.restore();
}

export function drawDoorShutters(p, th) {
  if (!p || p.gone || !p.closing) return;
  const x = p.x, y = p.y, w = p.w, h = p.h;
  const flip = p.side === 'bottom';
  ctx.save();
  if (flip) {
    ctx.translate(x + w / 2, y);
    ctx.scale(1, -1);
    ctx.translate(-(x + w / 2), -y);
  }
  gatePath(x, y, w, h, GATE_R_TOP, GATE_R_BOT);
  ctx.clip();
  drawGatePanels(p, x, y, w, h, th);
  ctx.restore();
}

// -------------------------------------------------------------- hazards ----

function drawSpikes(sp, color) {
  const h = sp.rise != null ? sp.rise : sp.h;
  if (h < 1) return;
  const n = Math.max(1, Math.round(sp.w / TILE));
  const tw = sp.w / n;
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    if (sp.ceil) {
      ctx.moveTo(sp.x + i * tw, sp.y);
      ctx.lineTo(sp.x + i * tw + tw / 2, sp.y + h);
      ctx.lineTo(sp.x + (i + 1) * tw, sp.y);
    } else {
      ctx.moveTo(sp.x + i * tw, sp.y);
      ctx.lineTo(sp.x + i * tw + tw / 2, sp.y - h);
      ctx.lineTo(sp.x + (i + 1) * tw, sp.y);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawPool(p, th, t) {
  ctx.fillStyle = th['actor/hazard'];
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.save();
  ctx.strokeStyle = th['terrain/edge'];
  ctx.lineWidth = 2;
  ctx.beginPath();
  const step = 10;
  for (let x = p.x; x <= p.x + p.w; x += step) {
    const yy = p.y + Math.sin((x * 0.08) + t * 2.2) * 3;
    if (x === p.x) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPad(p, th) {
  const sq = p.squash || 0;
  const topY = p.y + Math.min(5, sq * 0.5);
  ctx.fillStyle = th['ui/panel'];
  ctx.fillRect(p.x, p.y + p.h - 3, p.w, 3);
  ctx.strokeStyle = p.mimic ? th['actor/hazard'] : th['terrain/edge'];
  ctx.lineWidth = 3;
  ctx.beginPath();
  const segs = 4;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const px = p.x + 3 + f * (p.w - 6);
    const py = topY + p.h - 2 - Math.sin(f * Math.PI * 2.5) * (p.h * 0.35);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = p.mimic ? th['actor/hazard'] : th['terrain/edge'];
  ctx.fillRect(p.x, topY, p.w, 3);
}

function drawMoverTrack(m, th) {
  if (!m.osc) return;
  ctx.save();
  ctx.strokeStyle = th['ui/muted'];
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  if (m.osc.axis === 'y') {
    const cx = m.x + m.w / 2;
    ctx.moveTo(cx, m.osc.min + m.h / 2);
    ctx.lineTo(cx, m.osc.max + m.h / 2);
  } else {
    const cy = m.y + m.h / 2;
    ctx.moveTo(m.osc.min + m.w / 2, cy);
    ctx.lineTo(m.osc.max + m.w / 2, cy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCheckpoint(c, th) {
  const flagColor = c.touched ? th['actor/goal'] : th['ui/muted'];
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillRect(c.x + c.w / 2 - 2, c.y, 3, c.h);
  ctx.fillStyle = flagColor;
  ctx.beginPath();
  ctx.moveTo(c.x + c.w / 2 + 1, c.y + 4);
  ctx.lineTo(c.x + c.w / 2 + c.w * 0.5, c.y + c.h * 0.18);
  ctx.lineTo(c.x + c.w / 2 + 1, c.y + c.h * 0.34);
  ctx.closePath();
  ctx.fill();
}

function drawShard(s, th, t) {
  if (s.taken) return;
  const y = s.y + s.size / 2 + Math.sin(t * 2 + s.bob) * 3;
  const x = s.x + s.size / 2;
  const r = s.size / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 1.3 + s.bob) * 0.15);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.62, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.62, 0);
  ctx.closePath();
  ctx.fillStyle = th['actor/pickup'];
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.62, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = th['ui/text'];
  ctx.fill();
  ctx.restore();
}

function drawPendulumSaw(x, y, r, angle, color) {
  const teeth = 10;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle || 0);
  ctx.fillStyle = color;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    ctx.lineTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r);
    ctx.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Short arm from a saw's mount (ceiling/wallLeft/wallRight) to its disc. */
function drawSawMount(sw, th) {
  const r = sw.r, reach = r + TILE * 2;
  ctx.strokeStyle = th['ui/muted'];
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (sw.mount === 'wallLeft') { ctx.moveTo(sw.x - reach, sw.y); ctx.lineTo(sw.x - r, sw.y); }
  else if (sw.mount === 'wallRight') { ctx.moveTo(sw.x + r, sw.y); ctx.lineTo(sw.x + reach, sw.y); }
  else { ctx.moveTo(sw.x, sw.y - reach); ctx.lineTo(sw.x, sw.y - r); }
  ctx.stroke();
}

/** A few short sparks trailing a moving saw runner, opposite its direction. */
function drawSawSparks(sw, th) {
  ctx.save();
  ctx.fillStyle = th['terrain/edge'];
  for (let i = 1; i <= 3; i++) {
    ctx.globalAlpha = 0.5 - i * 0.12;
    ctx.beginPath();
    ctx.arc(sw.x - sw.dir * (sw.r + i * 5), sw.y - sw.r * 0.3 + Math.sin(sw.angle + i) * 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------- background --

/** Follows the player on the scrolling axis, clamped to the level edges. */
function updateCamera() {
  if (world.cameraMode === 'h') {
    world.camera.x = Math.max(0, Math.min(world.bounds.w - W, player.x + PW / 2 - W / 2));
    world.camera.y = 0;
  } else if (world.cameraMode === 'v') {
    world.camera.x = 0;
    world.camera.y = Math.max(0, Math.min(world.bounds.h - H, player.y + PH / 2 - H / 2));
  } else {
    world.camera.x = 0;
    world.camera.y = 0;
  }
}

const bgCache = { key: null, data: null };

function buildBg(levelIndex) {
  const rand = mulberry32(levelIndex * 92821 + 17);
  const stars = [];
  for (let i = 0; i < 46; i++) {
    stars.push({ x: rand() * W, y: rand() * H * 0.6, r: 1 + rand() * 1.6, ph: rand() * 6.28 });
  }
  const moon = { x: W * (0.62 + rand() * 0.28), y: H * (0.1 + rand() * 0.12), r: 22 + rand() * 12 };

  const farW = W + 240, farN = 16;
  const far = [];
  for (let i = 0; i < farN; i++) {
    far.push({ x: (i / farN) * farW, w: farW / farN, h: H * (0.14 + rand() * 0.16) });
  }

  const nearW = W + 420, nearN = 7;
  const near = [];
  for (let i = 0; i <= nearN; i++) {
    near.push({ x: (i / nearN) * nearW, h: H * (0.08 + rand() * 0.14) });
  }

  return { stars, moon, far, farW, near, nearW };
}

function getBg() {
  const key = meta.levelIndex;
  if (bgCache.key !== key) {
    bgCache.key = key;
    bgCache.data = buildBg(meta.levelIndex);
  }
  return bgCache.data;
}

export function drawBackground(th, t) {
  ctx.fillStyle = th['bg/sky'];
  ctx.fillRect(0, 0, W, H);

  const bg = getBg();
  const parX = world.cameraMode === 'h' ? world.camera.x : (player.x - W / 2);

  // moon + stars
  ctx.fillStyle = th['bg/star'];
  ctx.beginPath();
  ctx.arc(bg.moon.x, bg.moon.y, bg.moon.r, 0, Math.PI * 2);
  ctx.fill();
  bg.stars.forEach(s => {
    const a = 0.45 + 0.55 * Math.max(0, Math.sin(t * 1.5 + s.ph));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillRect(s.x, s.y, s.r, s.r);
    ctx.restore();
  });

  // far stepped ridge (parallax ~0.2)
  const farOff = -(parX * 0.2) - (bg.farW - W) / 2;
  ctx.fillStyle = th['bg/far'];
  bg.far.forEach(seg => {
    ctx.fillRect(seg.x + farOff, H - seg.h, seg.w + 1, seg.h);
  });

  // near hills (parallax ~0.4)
  const nearOff = -(parX * 0.4) - (bg.nearW - W) / 2;
  ctx.fillStyle = th['bg/near'];
  ctx.beginPath();
  ctx.moveTo(nearOff, H);
  bg.near.forEach((p, i) => {
    const x = p.x + nearOff, y = H - p.h;
    if (i === 0) ctx.lineTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.lineTo(bg.nearW + nearOff, H);
  ctx.closePath();
  ctx.fill();
}

const vbgCache = { key: null, data: null };

/** Same idea as buildBg, but the "ridge"/"hills" become tall towers jutting
 * from either wall, spread along the climb (vertical scroll) instead of
 * across the screen (horizontal scroll). */
function buildVerticalBg(seed, levelH) {
  const rand = mulberry32(seed * 51329 + 7);
  const stars = [];
  for (let i = 0; i < 46; i++) {
    stars.push({ x: rand() * W, y: rand() * H, r: 1 + rand() * 1.6, ph: rand() * 6.28 });
  }
  const span = levelH + 240, farN = 18;
  const far = []; // juts from the left wall
  for (let i = 0; i < farN; i++) {
    far.push({ y: (i / farN) * span, h: span / farN, w: W * (0.1 + rand() * 0.12) });
  }
  const nearSpan = levelH + 420, nearN = 9;
  const near = []; // juts from the right wall
  for (let i = 0; i <= nearN; i++) {
    near.push({ y: (i / nearN) * nearSpan, w: W * (0.08 + rand() * 0.16) });
  }
  return { stars, far, farSpan: span, near, nearSpan };
}

function getVerticalBg() {
  const key = meta.levelIndex;
  if (vbgCache.key !== key) {
    vbgCache.key = key;
    vbgCache.data = buildVerticalBg(meta.levelIndex, world.bounds.h);
  }
  return vbgCache.data;
}

function drawVerticalBackground(th, t) {
  ctx.fillStyle = th['bg/sky'];
  ctx.fillRect(0, 0, W, H);

  const bg = getVerticalBg();
  const parY = world.camera.y;

  ctx.fillStyle = th['bg/star'];
  bg.stars.forEach(s => {
    const a = 0.45 + 0.55 * Math.max(0, Math.sin(t * 1.5 + s.ph));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillRect(s.x, s.y, s.r, s.r);
    ctx.restore();
  });

  // far towers, left wall (parallax ~0.2)
  const farOff = -(parY * 0.2) - (bg.farSpan - H) / 2;
  ctx.fillStyle = th['bg/far'];
  bg.far.forEach(seg => {
    ctx.fillRect(0, seg.y + farOff, seg.w, seg.h + 1);
  });

  // near towers, right wall (parallax ~0.4)
  const nearOff = -(parY * 0.4) - (bg.nearSpan - H) / 2;
  ctx.fillStyle = th['bg/near'];
  bg.near.forEach(seg => {
    ctx.fillRect(W - seg.w, seg.y + nearOff, seg.w, H / bg.near.length + 2);
  });

  // red lava glow, anchored to the bottom of the level (world space)
  const glowY = world.bounds.h - world.camera.y;
  if (glowY < H + 200) {
    const grad = ctx.createLinearGradient(0, glowY - 220, 0, glowY);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, th['actor/hazard']);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = grad;
    ctx.fillRect(0, Math.max(0, glowY - 220), W, Math.min(H, glowY));
    ctx.restore();
  }
}

// -------------------------------------------------------------- particles --

const fxParticles = [];
let fxCooldown = 0;

function spawnFx(th) {
  const kind = world.fx;
  if (!kind) return;
  if (kind === 'dust') {
    fxParticles.push({ x: Math.random() * W, y: H + 4, vx: (Math.random() - 0.5) * 0.2, vy: -0.25 - Math.random() * 0.2, life: 1, kind, r: 1.5 });
  } else if (kind === 'embers') {
    fxParticles.push({ x: Math.random() * W, y: H + 4, vx: (Math.random() - 0.5) * 0.3, vy: -0.4 - Math.random() * 0.5, life: 1, kind, r: 1.5 + Math.random() });
  } else if (kind === 'spores') {
    fxParticles.push({ x: Math.random() * W, y: H + 4, vx: Math.sin(Math.random() * 6) * 0.3, vy: -0.18 - Math.random() * 0.15, life: 1, kind, r: 1.8 });
  } else if (kind === 'snow') {
    fxParticles.push({ x: Math.random() * W, y: -4, vx: (Math.random() - 0.5) * 0.3, vy: 0.4 + Math.random() * 0.3, life: 1, kind, r: 1.6 });
  } else if (kind === 'void') {
    fxParticles.push({ x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, life: 1, kind, r: 1 });
  }
  void th;
}

function updateAndDrawFx(th) {
  fxCooldown--;
  if (fxCooldown <= 0 && world.fx) { spawnFx(th); fxCooldown = 4; }
  ctx.fillStyle = th['bg/star'];
  for (let i = fxParticles.length - 1; i >= 0; i--) {
    const p = fxParticles[i];
    p.x += p.vx; p.y += p.vy;
    p.life -= p.kind === 'void' ? 0.004 : 0.006;
    if (p.kind === 'void') p.life -= 0.01 + Math.random() * 0.01;
    if (p.life <= 0 || p.y < -10 || p.y > H + 10) { fxParticles.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life)) * 0.8;
    ctx.fillRect(p.x, p.y, p.r, p.r);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ main --

export function draw() {
  // Retro stages (all 45 main stages) have their own renderer; the code below
  // stays for the dev trap demos (gate-demo.html / loadDemoLevel).
  if (world.retro) { drawRetro(); return; }
  const th = theme();
  const t = performance.now() / 1000;
  updateCamera();
  ctx.save();
  if (meta.shake > 0.5) ctx.translate((Math.random() - .5) * meta.shake, (Math.random() - .5) * meta.shake);

  if (world.cameraMode === 'v') drawVerticalBackground(th, t);
  else drawBackground(th, t);
  updateAndDrawFx(th);

  ctx.save();
  ctx.translate(-world.camera.x, -world.camera.y);

  world.solids.forEach(s => {
    if (s.pad) return; // drawn separately below
    if (s.invisible) return; // genuinely hidden (e.g. invisible_block) until revealed
    if (s.collapse && s.collapseState === 'fallen') return;
    if (s.hidden && !s.active) return;
    if (s.vanished) return;

    if (s.vanishing) {
      const pr = Math.min(1, s.vanishT / VANISH_ANIM_FRAMES);
      const ease = pr * pr;
      ctx.save();
      ctx.globalAlpha = 1 - pr;
      ctx.translate(0, ease * VANISH_SLIDE);
      drawTerrainBlock(s, th);
      ctx.restore();
      return;
    }

    if (s.active === false && !s.decoy) return;
    drawTerrainBlock(s, th);
    if (s.osc) drawMoverTrack(s, th);
  });

  drawProps(ctx, th);
  drawHints(ctx, th);

  world.pools.forEach(p => drawPool(p, th, t));
  world.pads.forEach(p => drawPad(p, th));
  world.checkpoints.forEach(c => drawCheckpoint(c, th));
  world.shards.forEach(s => drawShard(s, th, t));

  world.spikes.forEach(sp => {
    if (!sp.visible) return;
    drawSpikes(sp, th['actor/hazard']);
  });

  world.orbs.forEach(o => {
    if (!o.visible) return;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fillStyle = th['actor/hazard'];
    ctx.fill();
  });

  world.pendulums.forEach(p => {
    ctx.strokeStyle = th['ui/muted'];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.ax, p.ay);
    ctx.lineTo(p.bx, p.by);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.ax, p.ay, 4, 0, Math.PI * 2);
    ctx.fillStyle = th['ui/muted'];
    ctx.fill();
    drawPendulumSaw(p.bx, p.by, p.r, p.angle, th['actor/hazard']);
  });

  world.sawSpinners.forEach(sw => {
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = th['actor/hazard'];
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r * 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawSawMount(sw, th);
    drawPendulumSaw(sw.x, sw.y, sw.r, sw.angle, th['actor/hazard']);
  });

  world.sawRunners.forEach(sw => {
    const slotX0 = sw.loX - sw.r, slotX1 = sw.hiX + sw.r;
    ctx.fillStyle = th['ui/panel'];
    ctx.fillRect(slotX0, sw.y - 3, slotX1 - slotX0, 6);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = th['actor/hazard'];
    ctx.lineWidth = 1;
    ctx.strokeRect(slotX0, sw.y - 3, slotX1 - slotX0, 6);
    ctx.restore();
    if (sw.pauseT <= 0) drawSawSparks(sw, th);
    ctx.save();
    ctx.beginPath();
    ctx.rect(sw.x - sw.r - 2, sw.y - sw.r - 2, sw.r * 2 + 4, sw.r + 2);
    ctx.clip();
    drawPendulumSaw(sw.x, sw.y, sw.r, sw.angle, th['actor/hazard']);
    ctx.restore();
  });

  world.drops.forEach(d => {
    if (d.state === 'resetting') return;
    const wobble = d.state === 'warn' ? (Math.random() - 0.5) * 3 : 0;
    const dx = d.x + wobble, dy = d.y;
    if (d.w) {
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(dx - d.w / 2, dy, d.w, d.h);
    } else {
      ctx.fillStyle = th['actor/hazard'];
      ctx.beginPath();
      ctx.moveTo(dx - d.r, dy - d.r);
      ctx.lineTo(dx + d.r, dy - d.r);
      ctx.lineTo(dx, dy + d.r * 1.3);
      ctx.closePath();
      ctx.fill();
    }
  });

  if (world.trapRuntime && world.trapRuntime.draw) world.trapRuntime.draw(ctx, th, t);
  world.trapRuntimes.forEach(tr => { if (tr.draw) tr.draw(ctx, th, t); });

  world.fakePortals.forEach(fp => drawDoor(fp, th));
  const portalClosing = world.portal && world.portal.closing && !world.portal.gone;
  if (world.portal && !world.portal.hidden && !world.portal.gone) {
    drawDoor(world.portal, th, { skipPanels: portalClosing, cosmetic: true, t });
  }

  if (meta.state === 'impact') drawDeathFlash(th);

  if (((meta.state === 'play' || meta.state === 'next' || meta.state === 'door_close') && !player.dead ||
       meta.state === 'impact') && !player.hidden) {
    if (world.grav < 0) {
      ctx.save();
      ctx.translate(0, player.y + PH);
      ctx.scale(1, -1);
      drawSprite(ctx, player.x - 8, 0, player.face);
      ctx.restore();
    } else {
      drawSprite(ctx, player.x - 8, player.y, player.face);
    }
  }

  if (portalClosing) drawDoorShutters(world.portal, th);

  ctx.fillStyle = activeFragmentColor() || th['actor/player'];
  world.chunks.forEach(c => {
    c.cells.forEach(cell => {
      ctx.fillRect(Math.round(c.x + cell[0] * SPX), Math.round(c.y + cell[1] * SPX), Math.ceil(SPX), Math.ceil(SPX));
    });
  });

  player.particles.forEach(p => {
    ctx.globalAlpha = Math.min(p.a, 1);
    ctx.fillStyle = p.color || activeFragmentColor() || th['actor/player'];
    ctx.fillRect(p.x, p.y, p.s, p.s);
  });
  ctx.globalAlpha = 1;

  drawDebugWorld(ctx, th);

  ctx.restore(); // end camera translate

  drawTitleCard(th);
  drawDebugHud(ctx);

  ctx.restore();
}

/** Brief rule A6: on death, freeze briefly and flash whatever killed the
 * player. `meta.deathCause` is an optional {x,y,w,h} or {x,y,r} the trap
 * passed to die(); with none, flash the whole screen instead. */
function drawDeathFlash(th) {
  const prog = Math.min(1, meta.impactT / 18);
  const alpha = (1 - prog) * 0.55;
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = th['actor/hazard'];
  const c = meta.deathCause;
  if (!c) {
    ctx.fillRect(world.camera.x, world.camera.y, W, H);
  } else if (c.r != null) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r * 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const pad = 6;
    ctx.fillRect(c.x - pad, c.y - pad, c.w + pad * 2, c.h + pad * 2);
  }
  ctx.restore();
}

export function drawTitleCard(th) {
  if (meta.titleT <= 0) return;
  const lvl = currentLevel(meta);
  if (!lvl) return;
  const fade = meta.titleT > 150 ? Math.max(0, 1 - (meta.titleT - 150) / 20) : Math.min(1, meta.titleT / 10);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textAlign = lvl.secret ? 'center' : 'left';
  const x = lvl.secret ? W / 2 : 40;
  let y = lvl.secret ? 44 : (world.cameraMode === 'v' ? 148 : 128);

  if (lvl.kicker) {
    ctx.font = 'bold 12px "Pixelify Sans", "Courier New", monospace';
    ctx.fillStyle = lvl.boss ? th['actor/hazard'] : th['ui/muted'];
    ctx.fillText(lvl.kicker, x, y);
    y += 20;
  }
  ctx.fillStyle = th['ui/text'];
  ctx.font = 'bold 20px "Silkscreen", "Courier New", monospace';
  ctx.fillText(lvl.title, x, y);
  if (world.retro && lvl.hint) {
    ctx.font = '13px "Pixelify Sans", "Courier New", monospace';
    ctx.fillStyle = th['ui/muted'];
    ctx.fillText(lvl.hint, x, y + 22);
  }
  ctx.restore();
}
