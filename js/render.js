// Draws the whole scene each frame: platforms, traps, sprite, debris, portal.

import { W, H, INK, BG, ACCENT, SPX } from './config.js';
import { meta, player, world } from './state.js';
import { LEVELS } from './levels.js';
import { activeSolids } from './physics.js';
import { drawSprite } from './sprite.js';
import { ctx } from './ui.js';

export function draw() {
  ctx.save();
  if (meta.shake > 0.5) ctx.translate((Math.random() - .5) * meta.shake, (Math.random() - .5) * meta.shake);
  ctx.fillStyle = BG; ctx.fillRect(-20, -20, W + 40, H + 40);

  // platforms (gaps stay empty)
  activeSolids().forEach(s => {
    ctx.fillStyle = INK;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    if (s.fake && s.t > 0 && !s.fallen) {
      ctx.fillStyle = BG;
      ctx.fillRect(s.x + 10 + Math.random() * 4, s.y + 4, 3, 3);
    }
  });

  // spikes
  ctx.fillStyle = INK;
  world.spikes.forEach(sp => {
    if (sp.rise <= 0) return;
    const n = 5, w = sp.w / n;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(sp.x + i * w, sp.y);
      ctx.lineTo(sp.x + i * w + w / 2, sp.y - sp.rise);
      ctx.lineTo(sp.x + (i + 1) * w, sp.y);
      ctx.fill();
    }
  });

  // crushers
  world.crushers.forEach(c => {
    ctx.fillStyle = INK; ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.fillStyle = ACCENT;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * (c.w / 3), c.y + c.h);
      ctx.lineTo(c.x + i * (c.w / 3) + c.w / 6, c.y + c.h + 10);
      ctx.lineTo(c.x + (i + 1) * (c.w / 3), c.y + c.h);
      ctx.fill();
    }
  });

  // portal
  world.portal.hue += 2;
  const pulse = 3 + Math.sin(world.portal.hue / 20) * 2.5;
  ctx.strokeStyle = ACCENT; ctx.lineWidth = 4;
  ctx.strokeRect(world.portal.x - pulse / 2, world.portal.y - pulse / 2,
    world.portal.w + pulse, world.portal.h + pulse);
  ctx.fillStyle = INK;
  ctx.fillRect(world.portal.x + 8, world.portal.y + 8, world.portal.w - 16, world.portal.h - 16);

  // living sprite
  if ((meta.state === 'play' || meta.state === 'next') && !player.dead)
    drawSprite(ctx, player.x - 8, player.y, player.face);

  // floating / reassembling debris
  ctx.fillStyle = INK;
  world.chunks.forEach(c => {
    c.cells.forEach(cell => {
      ctx.fillRect(Math.round(c.x + cell[0] * SPX), Math.round(c.y + cell[1] * SPX), Math.ceil(SPX), Math.ceil(SPX));
    });
  });

  // vanish particles
  player.particles.forEach(p => {
    ctx.globalAlpha = Math.min(p.a, 1);
    ctx.fillStyle = INK;
    ctx.fillRect(p.x, p.y, p.s, p.s);
  });
  ctx.globalAlpha = 1;

  // opening hint
  if (meta.deaths === 0 && player.x < 200 && meta.state === 'play' && meta.levelIndex === 0) {
    ctx.fillStyle = INK; ctx.font = 'bold 15px "Courier New"';
    ctx.fillText(LEVELS[0].hint, 40, 120);
  }
  ctx.restore();
}
