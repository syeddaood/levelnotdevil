// Draws Level Devil–style rooms: orange terrain, brown fakes, spikes, orbs, saws, grey door.
// Does not change sprite or player movement physics.

import { W, H, BG, FLOOR, FAKE, SPIKE, DOOR_EDGE, GATE_FRONT, GATE_BACK, GATE_OPEN, GATE_R_TOP, GATE_R_BOT, GATE_BACK_LAG, VANISH_ANIM_FRAMES, VANISH_SLIDE, INK, SPX, PH, COIN, COIN_EDGE, SPRING, SPRING_PAD, CRATE, CRATE_EDGE, CRATE_FACE, CRATE_BOLT, TURRET, TURRET_DARK, BULLET, SWITCH_OFF, SWITCH_ON } from './config.js';
import { meta, player, world } from './state.js';
import { LEVELS, getStage } from './levels.js';
import { drawSprite } from './sprite.js';
import { ctx } from './ui.js';

function theme() {
  return world.theme || { bg: BG, floor: FLOOR, fake: FAKE, spike: SPIKE };
}

function drawTerrain(s, th) {
  const floorCol = th.floor || FLOOR;
  const fakeCol = th.fake || FAKE;
  const spikeCol = th.spike || SPIKE;
  // 'sink' looks solid until it starts collapsing; 'bait' looks hazardous but is safe
  const isBrownFake = (s.fake || s.floor === 'fake') && s.floor !== 'sink';
  const sq = s.squash || 0;
  const drawY = s.y + (sq > 0 ? Math.min(6, sq * 0.6) : 0);
  const drawH = s.h - (sq > 0 ? Math.min(6, sq * 0.6) : 0);
  ctx.fillStyle = isBrownFake ? fakeCol : floorCol;
  ctx.fillRect(s.x, drawY, s.w, drawH);

  // Spring pad: coil + top plate on the orange block
  if (s.floor === 'spring') {
    const coilH = 14 - (sq > 0 ? Math.min(5, sq * 0.5) : 0);
    const top = drawY;
    ctx.strokeStyle = SPRING;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const segs = 5;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const px = s.x + 8 + t * (s.w - 16);
      const py = top - 2 - Math.sin(t * Math.PI * 3) * (coilH * 0.45) - (1 - t) * 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = SPRING_PAD;
    ctx.fillRect(s.x + 4, top - coilH - 4, s.w - 8, 5);
    ctx.fillStyle = '#82E0AA';
    ctx.fillRect(s.x + 6, top - coilH - 3, s.w - 12, 2);
  }

  // Bait platform: cosmetic spike teeth so it looks deadly (still solid)
  if (s.floor === 'bait') {
    const n = Math.max(2, Math.floor(s.w / 16));
    const tw = s.w / n;
    ctx.fillStyle = spikeCol;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * tw + 2, s.y);
      ctx.lineTo(s.x + i * tw + tw / 2, s.y - 12);
      ctx.lineTo(s.x + (i + 1) * tw - 2, s.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Progressive warning dots when collapsing floor is about to vanish
  if (s.fake && s.t > 0 && !s.fallen) {
    const prog = Math.min(1, s.t / Math.max(1, s.delay));
    const maxDots = Math.max(3, Math.floor(s.w / 14));
    const n = Math.max(1, Math.ceil(maxDots * prog));
    const gap = s.w / (n + 1);
    ctx.fillStyle = th.bg || BG;
    for (let i = 1; i <= n; i++) {
      const dx = s.x + gap * i + (Math.random() - 0.5) * 2;
      const dy = s.y + 4 + (i % 2) * 3;
      const sz = 3 + prog * 2;
      ctx.fillRect(dx - sz / 2, dy, sz, sz);
    }
    if (prog > 0.55) {
      ctx.fillRect(s.x + 4, s.y + 2, 3, 3);
      ctx.fillRect(s.x + s.w - 8, s.y + 2, 3, 3);
    }
  }
}

/** Asymmetric rounded rect: soft top corners, near-square bottom. */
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

/** Smoothstep ease — close to cubic-bezier(0.4, 0, 0.2, 1) for shutter travel. */
function easeGate(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function drawGateSlats(x, y, w, h) {
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  const gap = Math.max(8, Math.floor(h / 5));
  for (let ly = y + gap; ly < y + h - 2; ly += gap) {
    ctx.fillRect(x, ly, w, 1);
  }
}

/**
 * Exit gate: clipped rounded frame + dual sliding panels (front + lagged back).
 * @param {{ skipPanels?: boolean }} opts — when closing, draw frame first; panels after sprite
 */
function drawDoor(p, opts = {}) {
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

  // Outer rim (outside the clip)
  ctx.fillStyle = DOOR_EDGE;
  gatePath(x - 2, y - 2, w + 4, h + 4, GATE_R_TOP + 1, GATE_R_BOT + 1);
  ctx.fill();

  // Clip opening to asymmetric rounded shape
  gatePath(x, y, w, h, GATE_R_TOP, GATE_R_BOT);
  ctx.clip();

  // Empty doorway
  ctx.fillStyle = GATE_OPEN;
  ctx.fillRect(x, y, w, h);

  if (closing && !skipPanels) {
    drawGatePanels(p, x, y, w, h);
  }

  ctx.restore();
}

function drawGatePanels(p, x, y, w, h) {
  const t = easeGate(Math.min(1, p.shutter || 0));
  const lag = GATE_BACK_LAG;
  // Front travels full height; back ends `lag` px short
  const frontY = y - h + t * h;
  const backY = y - h + t * (h - lag);

  ctx.fillStyle = GATE_BACK;
  ctx.fillRect(x, backY, w, h);

  ctx.fillStyle = GATE_FRONT;
  ctx.fillRect(x, frontY, w, h);
  drawGateSlats(x, frontY, w, h);
}

/** Draw only the sliding panels (call after the sprite so they cover the player). */
function drawDoorShutters(p) {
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
  drawGatePanels(p, x, y, w, h);
  ctx.restore();
}

function drawSpikes(sp, color) {
  const h = sp.rise != null ? sp.rise : sp.h;
  if (h < 1) return;
  const n = 3;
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

function drawCoin(c) {
  const y = c.y + Math.sin(c.bob) * 3.5;
  ctx.beginPath();
  ctx.arc(c.x, y, c.r, 0, Math.PI * 2);
  ctx.fillStyle = COIN;
  ctx.fill();
  ctx.strokeStyle = COIN_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x - c.r * 0.25, y - c.r * 0.25, c.r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
}

function drawCrate(c) {
  ctx.fillStyle = CRATE_EDGE;
  ctx.fillRect(c.x - 1, c.y - 1, c.w + 2, c.h + 2);
  ctx.fillStyle = CRATE;
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.fillStyle = CRATE_FACE;
  ctx.fillRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8);
  ctx.strokeStyle = CRATE_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(c.x + 4, c.y + 4);
  ctx.lineTo(c.x + c.w - 4, c.y + c.h - 4);
  ctx.moveTo(c.x + c.w - 4, c.y + 4);
  ctx.lineTo(c.x + 4, c.y + c.h - 4);
  ctx.stroke();
  if (c.bolted) {
    ctx.fillStyle = CRATE_BOLT;
    [[6, 6], [c.w - 10, 6], [6, c.h - 10], [c.w - 10, c.h - 10]].forEach(([ox, oy]) => {
      ctx.fillRect(c.x + ox, c.y + oy, 3, 3);
    });
  }
}

function drawTurret(t) {
  ctx.fillStyle = t.flash > 0 ? '#E74C3C' : TURRET_DARK;
  ctx.fillRect(t.x, t.y, t.w, t.h);
  ctx.fillStyle = TURRET;
  const bx = t.w * 0.35, by = t.h * 0.35;
  if (t.aim === 'left') ctx.fillRect(t.x - 10, t.y + by, 14, t.h - by * 2);
  else if (t.aim === 'right') ctx.fillRect(t.x + t.w - 4, t.y + by, 14, t.h - by * 2);
  else if (t.aim === 'up') ctx.fillRect(t.x + bx, t.y - 10, t.w - bx * 2, 14);
  else ctx.fillRect(t.x + bx, t.y + t.h - 4, t.w - bx * 2, 14);
}

function drawSwitch(sw) {
  const on = sw.used;
  ctx.fillStyle = on ? SWITCH_ON : SWITCH_OFF;
  ctx.fillRect(sw.x, sw.y, sw.w, sw.h);
  ctx.fillStyle = on ? '#82E0AA' : '#BDC3C7';
  ctx.fillRect(sw.x + 4, sw.y + 2, sw.w - 8, Math.max(3, sw.h - 5));
}

function drawBullet(b) {
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fillStyle = BULLET;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x - 1, b.y - 1, b.r * 0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fill();
}

function drawSaw(sw, color) {
  const teeth = 10;
  const ang = sw.angle || 0;
  ctx.save();
  ctx.translate(sw.x, sw.y);
  ctx.rotate(ang);
  // teeth
  ctx.fillStyle = color;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * sw.r * 0.55, Math.sin(a) * sw.r * 0.55);
    ctx.lineTo(Math.cos(a - 0.12) * sw.r, Math.sin(a - 0.12) * sw.r);
    ctx.lineTo(Math.cos(a + 0.12) * sw.r, Math.sin(a + 0.12) * sw.r);
    ctx.closePath();
    ctx.fill();
  }
  // hub
  ctx.beginPath();
  ctx.arc(0, 0, sw.r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, sw.r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();
  ctx.restore();
}

/** Sliding hole cutout — playfield bg only, no debug outline. */
function drawTravelGapHole(th) {
  const tg = world.travelGap;
  if (!tg || !tg.armed) return;
  ctx.fillStyle = th.bg || BG;
  ctx.fillRect(tg.x, tg.y, tg.w, tg.h);
}

export function draw() {
  const th = theme();
  ctx.save();
  if (meta.shake > 0.5) ctx.translate((Math.random() - .5) * meta.shake, (Math.random() - .5) * meta.shake);
  ctx.fillStyle = th.bg || BG;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  world.solids.forEach(s => {
    if (s.fake && s.fallen) return;
    if (s.hidden && !s.active) return;
    if (s.vanished) return;
    if (s.stepDoor || s.floor === 'doorPad') return; // drawn as doors below

    // Vanish slide/fade is visual-only; tile already non-solid
    if (s.vanishing) {
      const t = Math.min(1, s.vanishT / VANISH_ANIM_FRAMES);
      const ease = t * t; // ease-in fall
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.translate(0, ease * VANISH_SLIDE);
      drawTerrain(s, th);
      ctx.restore();
      return;
    }

    // Travel-gap tiles always draw; the hole cutout slides over them
    if (s.active === false && !s.decoy && !s.travelGapTile) return;
    drawTerrain(s, th);
    // Marked decoy pads: look solid but read as a painted "safe zone"
    if (s.decoy) {
      ctx.strokeStyle = 'rgba(44, 24, 16, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 3, s.y + 3, s.w - 6, Math.min(10, s.h - 6));
      ctx.fillStyle = 'rgba(44, 24, 16, 0.12)';
      ctx.fillRect(s.x + 6, s.y + 6, s.w - 12, 4);
    }
  });

  // Continuous sliding hole (after tiles so it reads as empty floor)
  drawTravelGapHole(th);

  // Stepping-stone doors (collision pads drawn as full doors)
  if (world.doorChain) {
    world.doorChain.steps.forEach(st => {
      if (!st.revealed || (st.solid && st.solid.active === false)) return;
      drawDoor({ x: st.x, y: st.y, w: st.w, h: st.h, side: 'top' });
    });
  }

  // Ghost outline for hidden platforms while inactive
  world.solids.forEach(s => {
    if (!s.hidden || s.active) return;
    ctx.strokeStyle = 'rgba(230, 126, 34, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
  });

  world.switches.forEach(drawSwitch);
  world.turrets.forEach(drawTurret);
  world.bullets.forEach(drawBullet);

  world.coins.forEach(c => {
    if (c.taken) return;
    drawCoin(c);
  });

  world.crates.forEach(c => {
    if (c.fallen) return;
    drawCrate(c);
  });

  world.spikes.forEach(sp => {
    if (!sp.visible) return;
    drawSpikes(sp, th.spike || SPIKE);
    // Pulse-spike telegraph: a few blinking dots right before it arms.
    if (sp.pulse && sp.warn) {
      const blink = Math.sin(sp.pulseT * 0.9) > 0;
      if (blink) {
        ctx.fillStyle = INK;
        const midY = sp.ceil ? sp.y + 6 : sp.y - 6;
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(sp.x + sp.w * (i + 0.5) / 3 - 2, midY, 4, 4);
        }
      }
    }
  });

  world.orbs.forEach(o => {
    if (!o.visible) return;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fillStyle = th.spike || SPIKE;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(o.x - o.r * 0.25, o.y - o.r * 0.25, o.r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
  });

  world.saws.forEach(sw => {
    if (!sw.visible) return;
    drawSaw(sw, th.spike || SPIKE);
  });

  // Pendulum blades: chain + anchor peg + blade (tilts with the swing, not spinning).
  world.pendulums.forEach(p => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.ax, p.ay);
    ctx.lineTo(p.bx, p.by);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.ax, p.ay, 4, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    drawSaw({ x: p.bx, y: p.by, r: p.r, angle: p.angle }, th.spike || SPIKE);
  });

  // Falling ceiling drops: icicle shape; wobbles in place while warning.
  world.drops.forEach(d => {
    if (d.state === 'resetting') return;
    const wobble = d.state === 'warn' ? (Math.random() - 0.5) * 3 : 0;
    const dx = d.x + wobble, dy = d.y;
    ctx.fillStyle = th.spike || SPIKE;
    ctx.beginPath();
    ctx.moveTo(dx - d.r, dy - d.r);
    ctx.lineTo(dx + d.r, dy - d.r);
    ctx.lineTo(dx, dy + d.r * 1.3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dx - d.r * 0.3, dy - d.r * 0.5, d.r * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
  });

  if (world.fakePortal) drawDoor(world.fakePortal);
  const portalClosing = world.portal && world.portal.closing && !world.portal.gone;
  if (world.portal && !world.portal.hidden && !world.portal.gone) {
    drawDoor(world.portal, { skipPanels: portalClosing });
  }

  // Subtle 1-2-3 beat ticks for rhythm stages
  if (world.rhythm) {
    const { period, beats } = world.rhythm;
    const beat = Math.floor(meta.playT / period) % beats;
    const pulse = 1 - ((meta.playT % period) / period);
    const bx0 = W / 2 - (beats * 14) / 2;
    for (let i = 0; i < beats; i++) {
      const on = i === beat;
      ctx.fillStyle = on
        ? `rgba(44, 24, 16, ${0.35 + pulse * 0.45})`
        : 'rgba(44, 24, 16, 0.15)';
      ctx.fillRect(bx0 + i * 14, 18, 10, 10);
    }
  }

  if ((meta.state === 'play' || meta.state === 'next' || meta.state === 'door_close') &&
      !player.dead && !player.hidden) {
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

  // Gate shutters slide over the sprite (same dual-panel motion as the demo)
  if (portalClosing) drawDoorShutters(world.portal);

  ctx.fillStyle = INK;
  world.chunks.forEach(c => {
    c.cells.forEach(cell => {
      ctx.fillRect(Math.round(c.x + cell[0] * SPX), Math.round(c.y + cell[1] * SPX), Math.ceil(SPX), Math.ceil(SPX));
    });
  });

  player.particles.forEach(p => {
    ctx.globalAlpha = Math.min(p.a, 1);
    ctx.fillStyle = INK;
    ctx.fillRect(p.x, p.y, p.s, p.s);
  });
  ctx.globalAlpha = 1;

  if (meta.deaths === 0 && meta.state === 'play' &&
      meta.levelIndex === 0 && meta.stageIndex === 0 && player.x < 220) {
    const stage = getStage(0, 0);
    ctx.fillStyle = INK; ctx.font = 'bold 15px "Courier New"';
    ctx.fillText(stage.hint || LEVELS[0].name, 40, 80);
  }
  ctx.restore();
}
