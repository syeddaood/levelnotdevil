// Card art, drawn in canvas and cached per size. Faces: a big corner index that stays
// readable when cards overlap, pips in the middle on larger cards, and simple framed
// court cards with a small crown, cap or tiara. The back is an original lattice pattern.
import { RANKS, isRed } from './rules.js';

export const RED = '#B81D37', BLACK = '#1B1B2F', PAPER = '#FBF8F1';
const GOLD = '#C99A2E';
export const PAD = 3; // room for the shadow around each cached card

// ---- suit shapes, centred on (x, y), about `z` tall ----
export function suitPath(ctx, s, x, y, z) {
  ctx.beginPath();
  if (s === 1) heart(ctx, x, y, z, 1);
  else if (s === 2) {
    const w = z * 0.4, h = z * 0.52;
    ctx.moveTo(x, y - h);
    ctx.quadraticCurveTo(x + w * 0.35, y - h * 0.35, x + w, y);
    ctx.quadraticCurveTo(x + w * 0.35, y + h * 0.35, x, y + h);
    ctx.quadraticCurveTo(x - w * 0.35, y + h * 0.35, x - w, y);
    ctx.quadraticCurveTo(x - w * 0.35, y - h * 0.35, x, y - h);
  } else if (s === 0) {
    heart(ctx, x, y - z * 0.06, z * 0.9, -1);
    stem(ctx, x, y, z);
  } else {
    const rr = z * 0.2;
    ctx.moveTo(x + rr, y - z * 0.24); ctx.arc(x, y - z * 0.24, rr, 0, Math.PI * 2);
    ctx.moveTo(x - z * 0.2 + rr, y + z * 0.04); ctx.arc(x - z * 0.2, y + z * 0.04, rr, 0, Math.PI * 2);
    ctx.moveTo(x + z * 0.2 + rr, y + z * 0.04); ctx.arc(x + z * 0.2, y + z * 0.04, rr, 0, Math.PI * 2);
    ctx.moveTo(x, y);
    ctx.rect(x - z * 0.07, y - z * 0.1, z * 0.14, z * 0.2);
    stem(ctx, x, y, z);
  }
}
function heart(ctx, x, y, z, dir) {
  const s = z, d = dir;
  ctx.moveTo(x, y + 0.44 * s * d);
  ctx.bezierCurveTo(x - 0.14 * s, y + 0.3 * s * d, x - 0.5 * s, y + 0.08 * s * d, x - 0.5 * s, y - 0.16 * s * d);
  ctx.bezierCurveTo(x - 0.5 * s, y - 0.42 * s * d, x - 0.18 * s, y - 0.52 * s * d, x, y - 0.27 * s * d);
  ctx.bezierCurveTo(x + 0.18 * s, y - 0.52 * s * d, x + 0.5 * s, y - 0.42 * s * d, x + 0.5 * s, y - 0.16 * s * d);
  ctx.bezierCurveTo(x + 0.5 * s, y + 0.08 * s * d, x + 0.14 * s, y + 0.3 * s * d, x, y + 0.44 * s * d);
}
function stem(ctx, x, y, z) {
  ctx.moveTo(x, y + z * 0.1);
  ctx.quadraticCurveTo(x + z * 0.04, y + z * 0.38, x + z * 0.2, y + z * 0.5);
  ctx.lineTo(x - z * 0.2, y + z * 0.5);
  ctx.quadraticCurveTo(x - z * 0.04, y + z * 0.38, x, y + z * 0.1);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// pip positions as [x, y] fractions of the pip box; y > 0.5 are drawn upside down
const L = 0, C = 0.5, R = 1;
const PIPS = {
  2: [[C, 0], [C, 1]],
  3: [[C, 0], [C, 0.5], [C, 1]],
  4: [[L, 0], [R, 0], [L, 1], [R, 1]],
  5: [[L, 0], [R, 0], [C, 0.5], [L, 1], [R, 1]],
  6: [[L, 0], [R, 0], [L, 0.5], [R, 0.5], [L, 1], [R, 1]],
  7: [[L, 0], [R, 0], [C, 0.25], [L, 0.5], [R, 0.5], [L, 1], [R, 1]],
  8: [[L, 0], [R, 0], [C, 0.25], [L, 0.5], [R, 0.5], [C, 0.75], [L, 1], [R, 1]],
  9: [[L, 0], [R, 0], [L, 1 / 3], [R, 1 / 3], [C, 0.5], [L, 2 / 3], [R, 2 / 3], [L, 1], [R, 1]],
  10: [[L, 0], [R, 0], [C, 1 / 6], [L, 1 / 3], [R, 1 / 3], [L, 2 / 3], [R, 2 / 3], [C, 5 / 6], [L, 1], [R, 1]]
};

function indexText(ctx, rank, x, y, size, color) {
  const t = RANKS[rank];
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px "IBM Plex Mono", "Courier New", monospace`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  if (t === '10') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.72, 1);
    ctx.fillText(t, -size * 0.05, 0);
    ctx.restore();
  } else ctx.fillText(t, x, y);
}

function crown(ctx, rank, x, y, z, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (rank === 13) { // three-point crown
    ctx.moveTo(x - z * 0.5, y + z * 0.3);
    ctx.lineTo(x - z * 0.5, y - z * 0.2);
    ctx.lineTo(x - z * 0.25, y + z * 0.05);
    ctx.lineTo(x, y - z * 0.35);
    ctx.lineTo(x + z * 0.25, y + z * 0.05);
    ctx.lineTo(x + z * 0.5, y - z * 0.2);
    ctx.lineTo(x + z * 0.5, y + z * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (rank === 12) { // tiara: a band with small pearls
    ctx.ellipse(x, y + z * 0.18, z * 0.5, z * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.arc(x + k * z * 0.2, y - Math.cos(k * 0.5) * z * 0.12, z * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  } else { // jack: a soft cap with a brim
    ctx.arc(x, y + z * 0.2, z * 0.36, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x - z * 0.5, y + z * 0.16, z, z * 0.12);
  }
}

/** Draws a card face at (x, y) with size w × h. */
export function drawFace(ctx, x, y, w, h, s, rank) {
  const col = isRed(s) ? RED : BLACK;
  const rad = Math.max(3, w * 0.08);
  roundRect(ctx, x, y, w, h, rad);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(20,10,40,0.35)';
  ctx.stroke();

  // corner index: rank on the left, suit on the right, both inside the top strip
  const fs = Math.round(Math.max(10, Math.min(w * 0.34, h * 0.22)));
  indexText(ctx, rank, x + w * 0.07, y + h * 0.035, fs, col);
  const ss = Math.max(8, Math.min(w * 0.26, h * 0.17));
  ctx.fillStyle = col;
  suitPath(ctx, s, x + w - w * 0.07 - ss * 0.45, y + h * 0.035 + fs * 0.5, ss);
  ctx.fill();

  const big = w >= 62;
  // centre art
  const bx = x + w * 0.3, by = y + h * 0.36, bw = w * 0.4, bh = h * 0.52;
  if (rank === 1) {
    const z = w * (big ? 0.5 : 0.48);
    suitPath(ctx, s, x + w / 2, y + h * 0.62, z);
    ctx.fill();
    if (big) {
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = Math.max(1, w * 0.015);
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h * 0.62, z * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (rank >= 11) {
    const fx = x + w * 0.16, fy = y + h * 0.3, fw = w * 0.68, fh = h * 0.62;
    roundRect(ctx, fx, fy, fw, fh, Math.max(2, w * 0.05));
    ctx.fillStyle = isRed(s) ? 'rgba(184,29,55,0.10)' : 'rgba(27,27,47,0.08)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, w * 0.02);
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    crown(ctx, rank, x + w / 2, fy + fh * 0.2, Math.min(fw * 0.62, fh * 0.34), GOLD);
    const z = Math.min(fw * 0.6, fh * 0.42);
    ctx.fillStyle = col;
    suitPath(ctx, s, x + w / 2, fy + fh * 0.66, z);
    ctx.fill();
  } else if (big) {
    const z = w * 0.2;
    for (const [px, py] of PIPS[rank]) {
      const cx = bx + px * bw, cy = by + py * bh;
      ctx.save();
      ctx.translate(cx, cy);
      if (py > 0.5) ctx.rotate(Math.PI);
      suitPath(ctx, s, 0, 0, z);
      ctx.fill();
      ctx.restore();
    }
  } else {
    suitPath(ctx, s, x + w / 2, y + h * 0.64, w * 0.5);
    ctx.fill();
  }
}

/** The card back: deep violet with a soft lattice and a gold star medallion. */
export function drawBack(ctx, x, y, w, h) {
  const rad = Math.max(3, w * 0.08);
  roundRect(ctx, x, y, w, h, rad);
  const gr = ctx.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#3A2390');
  gr.addColorStop(1, '#1E1054');
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(10,4,30,0.6)';
  ctx.stroke();
  const m = Math.max(2.5, w * 0.07);
  ctx.save();
  roundRect(ctx, x + m, y + m, w - 2 * m, h - 2 * m, rad * 0.6);
  ctx.clip();
  ctx.strokeStyle = 'rgba(99,222,247,0.28)';
  ctx.lineWidth = Math.max(0.8, w * 0.014);
  const step = Math.max(5, w * 0.16);
  ctx.beginPath();
  for (let k = -h; k < w + h; k += step) {
    ctx.moveTo(x + k, y); ctx.lineTo(x + k + h, y + h);
    ctx.moveTo(x + k + h, y); ctx.lineTo(x + k, y + h);
  }
  ctx.stroke();
  ctx.restore();
  roundRect(ctx, x + m, y + m, w - 2 * m, h - 2 * m, rad * 0.6);
  ctx.strokeStyle = 'rgba(227,240,242,0.55)';
  ctx.lineWidth = Math.max(1, w * 0.02);
  ctx.stroke();
  // medallion
  const cx = x + w / 2, cy = y + h / 2, R0 = w * 0.2;
  ctx.fillStyle = '#1E1054';
  ctx.beginPath(); ctx.arc(cx, cy, R0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFD84D'; ctx.lineWidth = Math.max(1, w * 0.02); ctx.stroke();
  ctx.fillStyle = '#FFD84D';
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = -Math.PI / 2 + k * Math.PI / 4, rr = k % 2 ? R0 * 0.3 : R0 * 0.75;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** Cached card images for one card size. */
export class CardArt {
  constructor() { this.key = ''; this.faces = new Map(); this.backImg = null; }
  setSize(w, h, dpr) {
    const key = `${w.toFixed(2)}x${h.toFixed(2)}@${dpr}`;
    if (key === this.key) return;
    this.key = key; this.w = w; this.h = h; this.dpr = dpr;
    this.faces.clear();
    this.backImg = null;
  }
  reset() { this.key = ''; }
  make(drawer) {
    const c = document.createElement('canvas');
    c.width = Math.ceil((this.w + PAD * 2) * this.dpr);
    c.height = Math.ceil((this.h + PAD * 2) * this.dpr);
    const x = c.getContext('2d');
    x.scale(this.dpr, this.dpr);
    // soft shadow
    roundRect(x, PAD, PAD + 1.2, this.w, this.h, Math.max(3, this.w * 0.08));
    x.fillStyle = 'rgba(5,2,15,0.35)';
    x.fill();
    drawer(x, PAD, PAD, this.w, this.h);
    return c;
  }
  face(s, r) {
    const k = s * 16 + r;
    let c = this.faces.get(k);
    if (!c) { c = this.make((x, a, b, w, h) => drawFace(x, a, b, w, h, s, r)); this.faces.set(k, c); }
    return c;
  }
  back() {
    if (!this.backImg) this.backImg = this.make(drawBack);
    return this.backImg;
  }
}
