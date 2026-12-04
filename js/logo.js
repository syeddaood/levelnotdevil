// "THE IMPOSSIBLE LEVELS" logotype (brief: Logo, intro and title screen).
// The O in IMPOSSIBLE is the exit door with the player inside; the second E
// in LEVELS drops through a fake-floor gap — same gag as the rest of the
// game. Drawn on canvas (not an image asset) so it reuses the real door
// (drawDoor), terrain (drawTerrainBlock) and font already used everywhere
// else, and recolors for free from each world's palette.

import { TILE } from './config.js';
import { drawDoor } from './render.js';
import { drawGroundStrip } from './retro/draw.js';

const BIG_FONT = (px) => `bold ${px}px "Silkscreen", "Bungee", monospace`;
const SMALL_FONT = (px) => `bold ${px}px "Silkscreen", "Bungee", monospace`;

function layoutWord(ctx, word, font) {
  ctx.font = font;
  let x = 0;
  const chars = [];
  for (const ch of word) {
    const w = ctx.measureText(ch).width;
    chars.push({ ch, x, w });
    x += w;
  }
  return { chars, total: x };
}

function roundedTopRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

/** The plain hollow-outline player glyph (brief: "kept unchanged on
 * purpose") — used only as a tiny static inline mark inside the logo's O,
 * not the real animated sprite. */
function drawPlayerGlyph(ctx, x, y, w, h) {
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1, w * 0.07);
  roundedTopRect(ctx, x, y, w, h, w * 0.18);
  ctx.stroke();
  ctx.restore();
}

/** Draws the arch-shaped exit-door glyph at (x,y,size,size) in the current
 * (already scaled/translated) canvas space, reusing the real in-game door
 * renderer so it's pixel-identical to every other exit in the game. */
export function drawDoorGlyph(ctx, x, y, size, th, { glow = 0, playerGlyph = false } = {}) {
  // same proportions as the stages' door (30x36, js/retro/play.js DOOR_PX)
  const w = size * 30 / 36;
  const doorObj = { x: x + (size - w) / 2, y, w, h: size, side: 'top', gone: false, closing: false, shutter: 0 };
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = th['actor/goal'];
    ctx.shadowBlur = 14 + glow * 22;
  }
  drawDoor(doorObj, th, { skipPanels: true });
  ctx.restore();
  if (playerGlyph) {
    const pw = size * 0.3, ph = size * 0.42;
    drawPlayerGlyph(ctx, x + (size - pw) / 2, y + size * 0.52, pw, ph);
  }
}

/** Full "THE IMPOSSIBLE LEVELS" lockup, drawn inside a local ~760x260 design
 * box, then positioned/scaled by the caller via opts.x/y/scale. Returns the
 * door glyph's on-screen rect (in the CALLER's coordinate space) so a scene
 * can line up the real player sprite with it for the "pops into the door"
 * beat, without duplicating this file's text-layout math. */
export function drawLogo(ctx, th, opts = {}) {
  const {
    x = 0, y = 0, scale = 1, alpha = 1,
    doorGlow = 0, eDrop = 0, eRotation = 0,
    showGround = true, showTagline = true, playerInDoor = false
  } = opts;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  const bigPx = 72, smallPx = 24, tagPx = 16;

  // THE
  ctx.font = SMALL_FONT(smallPx);
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillText('THE', 4, 22);

  // IMPOSSIBLE — the O becomes the exit door
  const impossible = layoutWord(ctx, 'IMPOSSIBLE', BIG_FONT(bigPx));
  const baseY1 = 104;
  ctx.font = BIG_FONT(bigPx);
  ctx.fillStyle = th['ui/text'];
  let doorRect = null;
  impossible.chars.forEach(c => {
    if (c.ch === 'O' && !doorRect) { doorRect = c; return; }
    ctx.fillText(c.ch, c.x, baseY1);
  });
  if (doorRect) {
    const size = doorRect.w * 1.1;
    const dx = doorRect.x + (doorRect.w - size) / 2;
    const dy = baseY1 - size * 0.84;
    drawDoorGlyph(ctx, dx, dy, size, th, { glow: doorGlow, playerGlyph: playerInDoor });
  }

  // LEVELS — the second E drops through the floor
  const levels = layoutWord(ctx, 'LEVELS', BIG_FONT(bigPx));
  const baseY2 = 190;
  ctx.font = BIG_FONT(bigPx);
  ctx.fillStyle = th['ui/text'];
  let seenE = 0, eChar = null;
  levels.chars.forEach(c => {
    if (c.ch === 'E') { seenE++; if (seenE === 2) { eChar = c; return; } }
    ctx.fillText(c.ch, c.x, baseY2);
  });
  if (eChar) {
    ctx.save();
    const pivotX = eChar.x + eChar.w / 2, pivotY = baseY2 - eChar.w * 0.35;
    ctx.translate(pivotX, pivotY + eDrop);
    ctx.rotate(eRotation);
    ctx.fillText('E', -eChar.w / 2, eChar.w * 0.35);
    ctx.restore();
  }

  // Ground strip under LEVELS, with a gap under the dropped E (the floor
  // it fell through) — same terrain look as any in-game tile row.
  if (showGround) {
    const groundY = baseY2 + 18, groundH = TILE, groundW = Math.max(impossible.total, levels.total) + 40;
    const gapX0 = eChar ? eChar.x - 6 : groundW, gapX1 = eChar ? eChar.x + eChar.w + 6 : groundW;
    drawGroundStrip(ctx, -4, groundY, gapX0 + 4, groundH, th);
    if (gapX1 < groundW) drawGroundStrip(ctx, gapX1, groundY, groundW - gapX1, groundH, th);
  }

  if (showTagline) {
    ctx.font = SMALL_FONT(tagPx);
    ctx.fillStyle = th['ui/muted'];
    ctx.textAlign = 'right';
    ctx.fillText('A SURVEY OF BAD IDEAS', Math.max(impossible.total, levels.total), baseY2 + 68);
    ctx.textAlign = 'left';
  }

  ctx.restore();

  if (!doorRect) return null;
  const size = doorRect.w * 1.1;
  return {
    x: x + (doorRect.x + (doorRect.w - size) / 2) * scale,
    y: y + (baseY1 - size * 0.84) * scale,
    size: size * scale
  };
}

/** Logo footprint at scale=1, for callers that need to fit/center it. */
export const LOGO_DESIGN_SIZE = { w: 820, h: 280 };

// Shared layout the intro's "logo lands" beat and the title screen's shrunk
// header both anchor to, on a 960x540 canvas — so the intro's shrink
// animation lands exactly where the title screen's own logo canvas starts,
// with no visible pop between the two.
export const LOGO_BIG = { x: 90, y: 60, scale: 0.9 };
export const LOGO_SMALL = { x: 349, y: 10, scale: 0.32 };
