// Tiny Space Colony: everything drawn on the canvas. The world is a small round body
// that turns slowly, with the colony's buildings standing around its edge.
import { ZONES, BUILDINGS } from './data.js';

const TAU = Math.PI * 2;

// A tiny seeded random, so craters and stars stay put between frames
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Features per zone, made once
const FEATURES = ZONES.map((z, i) => {
  const r = seeded(97 + i * 131);
  const craters = [];
  const n = z.kind === 'moon' ? 14 : z.kind === 'rock' ? 9 : z.kind === 'ice' ? 7 : 0;
  for (let k = 0; k < n; k++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 0.82;
    craters.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.05 + r() * (z.kind === 'moon' ? 0.13 : 0.1) });
  }
  const bands = [];
  for (let k = 0; k < 9; k++) bands.push({ y: -1 + (k + 0.5) * (2 / 9), w: 0.1 + r() * 0.14, c: k % 3, wob: r() * TAU });
  return { craters, bands };
});

// Slot order around the rim, spread out so new buildings land far from the last one
const SLOTS = 28;
const SLOT_ORDER = (() => { const o = []; for (let i = 0; i < SLOTS; i++) o.push((i * 11) % SLOTS); return o; })();

/** Draw one building upright: its base at (0,0), growing toward -y, about `s` tall. */
export function drawBuilding(ctx, shape, s, t, pal) {
  const metal = '#d9e2ec', dark = '#2a2440', glass = 'rgba(143, 233, 255, 0.75)', lamp = '#ffd84d';
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = dark;
  const box = (x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke(); };
  const circ = (x, y, r, fill, stroke = true) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); if (stroke) ctx.stroke(); };
  switch (shape) {
    case 'drill': {
      ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(-s * 0.3, 0); ctx.lineTo(0, -s); ctx.lineTo(s * 0.3, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.18, -s * 0.35); ctx.lineTo(s * 0.18, -s * 0.35); ctx.moveTo(-s * 0.1, -s * 0.65); ctx.lineTo(s * 0.1, -s * 0.65); ctx.stroke();
      circ(0, -s, s * 0.09, lamp, false);
      break;
    }
    case 'mine': {
      box(-s * 0.4, -s * 0.35, s * 0.8, s * 0.35, pal.base);
      ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.35); ctx.lineTo(0, -s * 0.95); ctx.lineTo(s * 0.3, -s * 0.35); ctx.stroke();
      ctx.save(); ctx.translate(0, -s * 0.82); ctx.rotate(t * 2);
      circ(0, 0, s * 0.17, metal);
      ctx.beginPath(); ctx.moveTo(-s * 0.17, 0); ctx.lineTo(s * 0.17, 0); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'dome': {
      ctx.fillStyle = glass; ctx.beginPath(); ctx.arc(0, 0, s * 0.55, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.55); ctx.moveTo(-s * 0.48, -s * 0.25); ctx.lineTo(s * 0.48, -s * 0.25); ctx.stroke();
      circ(-s * 0.2, -s * 0.12, s * 0.07, lamp, false);
      break;
    }
    case 'refinery': {
      box(-s * 0.45, -s * 0.45, s * 0.6, s * 0.45, metal);
      box(s * 0.12, -s * 0.95, s * 0.2, s * 0.95, pal.dark);
      const puff = (t * 0.8) % 1;
      circ(s * 0.22 + puff * s * 0.2, -s * (1.05 + puff * 0.5), s * (0.1 + puff * 0.15), `rgba(230,230,240,${0.8 * (1 - puff)})`, false);
      circ(-s * 0.15, -s * 0.22, s * 0.08, lamp, false);
      break;
    }
    case 'rover': {
      box(-s * 0.45, -s * 0.45, s * 0.9, s * 0.3, metal);
      circ(-s * 0.3, -s * 0.12, s * 0.13, dark);
      circ(s * 0.3, -s * 0.12, s * 0.13, dark);
      ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.45); ctx.lineTo(s * 0.5, -s * 0.85); ctx.lineTo(s * 0.7, -s * 0.7); ctx.stroke();
      break;
    }
    case 'tanks': {
      for (const x of [-0.27, 0.27]) {
        ctx.fillStyle = x < 0 ? metal : pal.base;
        ctx.beginPath(); ctx.roundRect(s * (x - 0.22), -s * 0.85, s * 0.44, s * 0.85, s * 0.2); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.5); ctx.lineTo(s * 0.1, -s * 0.5); ctx.stroke();
      break;
    }
    case 'lab': {
      box(-s * 0.4, -s * 0.45, s * 0.8, s * 0.45, metal);
      ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(0, -s * 0.7); ctx.stroke();
      ctx.save(); ctx.translate(0, -s * 0.75); ctx.rotate(Math.sin(t) * 0.5);
      ctx.fillStyle = pal.light; ctx.beginPath(); ctx.arc(0, 0, s * 0.3, Math.PI * 1.1, Math.PI * 1.9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      circ(-s * 0.18, -s * 0.22, s * 0.07, lamp, false);
      break;
    }
    case 'crane': {
      box(-s * 0.12, -s * 0.9, s * 0.24, s * 0.9, metal);
      ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.85); ctx.lineTo(s * 0.6, -s * 0.85); ctx.stroke();
      const swing = Math.sin(t * 1.5) * s * 0.08;
      ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 0.85); ctx.lineTo(s * 0.5 + swing, -s * 0.45); ctx.stroke();
      box(s * 0.38 + swing, -s * 0.45, s * 0.24, s * 0.2, '#bff4ff');
      break;
    }
    case 'capsule': {
      ctx.fillStyle = metal; ctx.beginPath(); ctx.roundRect(-s * 0.25, -s * 1.0, s * 0.5, s, s * 0.25); ctx.fill(); ctx.stroke();
      circ(0, -s * 0.65, s * 0.12, glass);
      circ(0, -s * 0.3, s * 0.06, lamp, false);
      break;
    }
    case 'balloon': {
      const bob = Math.sin(t * 1.3) * s * 0.06;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.45 + bob); ctx.stroke();
      ctx.fillStyle = pal.light; ctx.beginPath(); ctx.ellipse(0, -s * 0.7 + bob, s * 0.28, s * 0.32, 0, 0, TAU); ctx.fill(); ctx.stroke();
      box(-s * 0.12, -s * 0.2, s * 0.24, s * 0.16, metal);
      break;
    }
    case 'city': {
      const bob = Math.sin(t * 0.9) * s * 0.05;
      ctx.fillStyle = metal; ctx.beginPath(); ctx.ellipse(0, -s * 0.35 + bob, s * 0.55, s * 0.13, 0, 0, TAU); ctx.fill(); ctx.stroke();
      box(-s * 0.3, -s * 0.75 + bob, s * 0.18, s * 0.35, pal.light);
      box(-s * 0.05, -s * 0.95 + bob, s * 0.18, s * 0.55, pal.base);
      box(s * 0.18, -s * 0.65 + bob, s * 0.14, s * 0.25, pal.light);
      circ(0.04 * s, -s * 0.85 + bob, s * 0.05, lamp, false);
      break;
    }
    case 'ring': {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.3); ctx.stroke();
      ctx.save(); ctx.translate(0, -s * 0.62);
      ctx.lineWidth = s * 0.14; ctx.strokeStyle = dark; ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.stroke();
      ctx.lineWidth = s * 0.08; ctx.strokeStyle = metal; ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.stroke();
      circ(0, 0, s * (0.1 + 0.03 * Math.sin(t * 4)), lamp, false);
      ctx.restore();
      break;
    }
    case 'sail': {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 216, 77, 0.85)';
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * (0.55 + Math.sin(t * 2) * 0.08), -s * 0.6, 0, -s * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'forge': {
      ctx.fillStyle = metal; ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + Math.PI / 6; ctx.lineTo(Math.cos(a) * s * 0.45, -s * 0.5 + Math.sin(a) * s * 0.45); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      circ(0, -s * 0.5, s * (0.16 + 0.04 * Math.sin(t * 5)), '#ff7a2b', false);
      break;
    }
    case 'gate': {
      ctx.save(); ctx.translate(0, -s * 0.55);
      ctx.lineWidth = s * 0.16; ctx.strokeStyle = dark; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3, s * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = s * 0.08; ctx.strokeStyle = '#c9a6ff'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3, s * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(143, 233, 255, ${0.35 + 0.25 * Math.sin(t * 3)})`; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.24, s * 0.38, 0, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
    case 'pick': {
      ctx.save(); ctx.rotate(-0.6);
      box(-s * 0.06, -s * 0.95, s * 0.12, s * 0.95, '#b07a4a');
      ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.75); ctx.quadraticCurveTo(0, -s * 1.05, s * 0.45, -s * 0.75); ctx.lineTo(0, -s * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'bolt': {
      ctx.fillStyle = lamp; ctx.beginPath();
      ctx.moveTo(s * 0.1, -s); ctx.lineTo(-s * 0.3, -s * 0.4); ctx.lineTo(0, -s * 0.4); ctx.lineTo(-s * 0.1, 0); ctx.lineTo(s * 0.3, -s * 0.6); ctx.lineTo(0, -s * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'star': {
      ctx.fillStyle = lamp; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? s * 0.22 : s * 0.5; ctx.lineTo(Math.cos(a) * r, -s * 0.5 + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    default: box(-s * 0.3, -s * 0.6, s * 0.6, s * 0.6, metal);
  }
}

/** Draw a small icon into its own canvas (for the shop buttons). */
export function drawIcon(canvas, shape, zone) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = 34;
  canvas.width = px * dpr; canvas.height = px * dpr;
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, px, px);
  c.translate(px / 2, px - 5);
  drawBuilding(c, shape, 24, 0.6, ZONES[zone].pal);
}

function drawBody(ctx, zi, R, rot, t) {
  const z = ZONES[zi], p = z.pal, f = FEATURES[zi];
  if (z.kind === 'star') { drawStar(ctx, R, t); return; }
  // body with a light from the upper left
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
  g.addColorStop(0, p.light); g.addColorStop(0.45, p.base); g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
  if (z.kind === 'gas' || z.kind === 'star') {
    const cols = z.kind === 'gas' ? [p.light, p.crater, '#e9a98a'] : ['#fff1a8', '#ff8a2b', '#ffc44d'];
    for (const b of f.bands) {
      ctx.globalAlpha = z.kind === 'gas' ? 0.55 : 0.35;
      ctx.fillStyle = cols[b.c];
      ctx.beginPath();
      const y0 = b.y * R, h = b.w * R;
      ctx.moveTo(-R, y0);
      for (let x = -R; x <= R; x += R / 8) ctx.lineTo(x, y0 + Math.sin(x / R * 4 + b.wob + t * 0.4) * R * 0.03);
      for (let x = R; x >= -R; x -= R / 8) ctx.lineTo(x, y0 + h + Math.sin(x / R * 4 + b.wob + 1 + t * 0.4) * R * 0.03);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (z.kind === 'gas') {
      // the big storm drifts across
      const sx = ((t * 0.03) % 2.4 - 1.2) * R;
      ctx.fillStyle = '#e26d5a';
      ctx.beginPath(); ctx.ellipse(sx, R * 0.28, R * 0.2, R * 0.1, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f39a7e';
      ctx.beginPath(); ctx.ellipse(sx, R * 0.28, R * 0.1, R * 0.05, 0, 0, TAU); ctx.fill();
    }
  } else {
    ctx.rotate(rot);
    for (const c of f.craters) {
      ctx.fillStyle = p.crater;
      ctx.beginPath(); ctx.arc(c.x * R, c.y * R, c.r * R, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(c.x * R + c.r * R * 0.25, c.y * R + c.r * R * 0.25, c.r * R * 0.75, 0, TAU); ctx.fill();
    }
    if (z.kind === 'ice') {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(1, R * 0.02);
      for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-R + k * R * 0.4, -R); ctx.lineTo(-R * 0.2 + k * R * 0.35, R); ctx.stroke(); }
    }
    ctx.rotate(-rot);
  }
  // night side
  const sh = ctx.createRadialGradient(-R * 0.5, -R * 0.55, R * 0.6, -R * 0.2, -R * 0.2, R * 1.6);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, z.kind === 'star' ? 'rgba(120,20,0,0.35)' : 'rgba(8,3,24,0.6)');
  ctx.fillStyle = sh; ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.restore();
}

function drawRing(ctx, R, t, front, n = 90) {
  const rx = R * 1.7, ry = R * 0.32, tilt = -0.18;
  ctx.save();
  ctx.rotate(tilt);
  // the ring's bands: the back half is drawn before the world, the front half after
  const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : TAU;
  const bands = [[1.0, 0.16, 'rgba(191, 244, 255, 0.28)'], [0.9, 0.05, 'rgba(191, 244, 255, 0.35)'], [1.12, 0.05, 'rgba(143, 233, 255, 0.3)']];
  for (const [k, w, c] of bands) {
    ctx.strokeStyle = c; ctx.lineWidth = R * w;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * k, ry * k, 0, a0, a1); ctx.stroke();
  }
  // ice chunks riding the ring
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU + t * 0.05 + (k % 3) * 0.02;
    const s = Math.sin(a);
    if ((s > 0) !== front) continue;
    const rr = 0.9 + ((k * 13) % 9) * 0.028;
    const x = Math.cos(a) * rx * rr, y = s * ry * rr;
    const w = R * (0.012 + ((k * 7) % 5) * 0.006);
    ctx.fillStyle = k % 4 ? '#e6fbff' : '#8fe9ff';
    ctx.beginPath(); ctx.arc(x, y, w, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawStar(ctx, R, t) {
  // corona spikes
  ctx.save();
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * TAU + t * 0.05;
    const len = R * (1.18 + 0.08 * Math.sin(t * 2 + k * 1.7));
    ctx.fillStyle = 'rgba(255, 196, 77, 0.35)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.12) * R, Math.sin(a - 0.12) * R);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.12) * R, Math.sin(a + 0.12) * R);
    ctx.fill();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(-R * 0.15, -R * 0.15, R * 0.05, 0, 0, R);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(0.35, '#ffe27a'); g.addColorStop(0.75, '#ffa53a'); g.addColorStop(1, '#f2652b');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  // slow bright cells on the surface
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
  const f = FEATURES[0].craters;
  for (let k = 0; k < f.length; k++) {
    const c = f[k], pulse = 0.5 + 0.5 * Math.sin(t * 0.8 + k);
    ctx.fillStyle = `rgba(255, 250, 220, ${0.12 + 0.12 * pulse})`;
    ctx.beginPath(); ctx.arc(c.x * R * 0.9, c.y * R * 0.9, c.r * R * 1.4, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export function makeScene(canvas, { reducedMotion }) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  let stars = [];
  const fx = { texts: [], parts: [], pulse: 0 };
  let t = 0;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
    const r = seeded(7);
    stars = [];
    const n = Math.round(Math.min(220, W * H / 2600));
    for (let i = 0; i < n; i++) stars.push({ x: r() * W, y: r() * H, s: r() < 0.1 ? 1.6 : 0.9, ph: r() * TAU });
  }

  // Where the world sits: leave room for the counters at the top and the zone buttons at the bottom
  function geom() {
    const top = H < 260 ? 50 : 66, bottom = 26;
    const cx = W / 2, cy = top + (H - top - bottom) / 2;
    const R = Math.max(30, Math.min(W * 0.27, (H - top - bottom) * 0.36));
    return { cx, cy, R };
  }

  function hit(x, y) {
    const { cx, cy, R } = geom();
    return Math.hypot(x - cx, y - cy) <= R * 1.3;
  }

  function randomPoint() {
    const { cx, cy, R } = geom();
    const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R * 0.8;
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d };
  }

  function tap(x, y, text) {
    fx.pulse = 1;
    fx.texts.push({ x, y, text, age: 0, big: true });
    if (fx.texts.length > 30) fx.texts.shift();
    const { cx, cy } = geom();
    const n = reducedMotion() ? 2 : 6;
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(y - cy, x - cx) + (Math.random() - 0.5) * 1.8;
      const sp = 60 + Math.random() * 120;
      fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: 0.5 + Math.random() * 0.4, s: 2 + Math.random() * 3 });
    }
    if (fx.parts.length > 120) fx.parts.splice(0, fx.parts.length - 120);
  }

  function puff(text) {
    const { cx, cy, R } = geom();
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
    fx.texts.push({ x: cx + Math.cos(a) * R * 1.05, y: cy + Math.sin(a) * R * 1.05, text, age: 0, big: false });
  }

  function update(dt) {
    t += dt;
    fx.pulse = Math.max(0, fx.pulse - dt * 6);
    for (const p of fx.texts) p.age += dt;
    fx.texts = fx.texts.filter(p => p.age < 1);
    for (const p of fx.parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; }
    fx.parts = fx.parts.filter(p => p.age < p.life);
  }

  function drawShip(x, y, ang, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255, 170, 60, 0.8)';
    ctx.beginPath(); ctx.moveTo(-s * 0.9, 0); ctx.lineTo(-s * 0.4, -s * 0.2); ctx.lineTo(-s * 0.4, s * 0.2); ctx.fill();
    ctx.fillStyle = col; ctx.strokeStyle = '#2a2440'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(s * 0.6, 0); ctx.lineTo(-s * 0.4, -s * 0.35); ctx.lineTo(-s * 0.4, s * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /**
   * view: { zone, owned: {id: n}, ships, hint, bg, ink, gold, text }
   */
  function draw(view) {
    if (!W || !H) return;
    const rm = reducedMotion();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const zi = view.zone, z = ZONES[zi];
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, view.ink); sky.addColorStop(1, view.bg);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      ctx.globalAlpha = rm ? 0.7 : 0.45 + 0.4 * Math.sin(t * 1.3 + s.ph);
      ctx.fillStyle = '#e3f0f2';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    const { cx, cy, R } = geom();
    // the zone before this one, far away
    if (zi > 0) {
      ctx.save(); ctx.translate(W * 0.86, Math.max(40, H * 0.2)); ctx.globalAlpha = 0.85;
      drawBody(ctx, zi - 1, Math.max(8, R * 0.16), t * 0.05, t);
      ctx.restore();
    }
    // glow
    const glow = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * (z.kind === 'star' ? 1.9 : 1.45));
    glow.addColorStop(0, z.pal.glow + (z.kind === 'star' ? 'aa' : '55')); glow.addColorStop(1, z.pal.glow + '00');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 2, 0, TAU); ctx.fill();

    const rot = rm ? t * 0.02 : t * 0.07;
    const sc = 1 + (rm ? 0 : -0.04 * fx.pulse);

    // ships behind
    const nShips = view.ships;
    const shipAt = i => {
      const a = t * (0.35 + (i % 3) * 0.08) + i * TAU / Math.max(1, nShips);
      const rx = R * (1.5 + (i % 2) * 0.18), ry = R * (0.42 + (i % 3) * 0.06);
      return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry - R * 0.05 * (i % 2), a, back: Math.sin(a) < 0, ang: Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) };
    };
    const ships = []; for (let i = 0; i < nShips; i++) ships.push(shipAt(i));
    const shipS = Math.max(6, R * 0.09);
    for (const s of ships) if (s.back) drawShip(s.x, s.y, s.ang, shipS * 0.85, '#aeb8cf');

    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    if (z.kind === 'ice') drawRing(ctx, R, rm ? 0 : t, false);
    // buildings around the rim (drawn before the body when they stand off it, like at the star)
    const list = [];
    for (const b of BUILDINGS) {
      if (b.z !== zi) continue;
      const n = Math.min(view.owned[b.id] || 0, 7);
      for (let k = 0; k < n; k++) list.push(b);
    }
    const bs = Math.max(9, Math.min(30, R * 0.2));
    const off = z.kind === 'star' ? R * 0.18 : z.kind === 'gas' ? R * 0.04 : -bs * 0.08;
    const placed = [];
    // round-robin by type, so the rim looks mixed
    const types = [...new Set(list.map(b => b.id))];
    let added = true, round = 0;
    while (added && placed.length < SLOTS) {
      added = false;
      for (const id of types) {
        const have = list.filter(b => b.id === id).length;
        if (round < have && placed.length < SLOTS) { placed.push(list.find(b => b.id === id)); added = true; }
      }
      round++;
    }
    placed.forEach((b, i) => {
      const ang = SLOT_ORDER[i] / SLOTS * TAU + rot;
      ctx.save();
      ctx.rotate(ang);
      ctx.translate(0, -(R + off));
      if (off > 0) { ctx.strokeStyle = 'rgba(255,220,150,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, off); ctx.stroke(); }
      drawBuilding(ctx, b.shape, bs, t + i, z.pal);
      ctx.restore();
    });
    drawBody(ctx, zi, R, rot, rm ? 0 : t);
    if (z.kind === 'ice') drawRing(ctx, R, rm ? 0 : t, true);
    ctx.restore();

    for (const s of ships) if (!s.back) drawShip(s.x, s.y, s.ang, shipS, '#e3f0f2');

    // tap chunks
    for (const p of fx.parts) {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = z.pal.light;
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    ctx.globalAlpha = 1;
    // floating numbers
    ctx.textAlign = 'center';
    for (const p of fx.texts) {
      const k = p.age;
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      ctx.font = p.big ? '18px Bungee, "Arial Black", sans-serif' : '700 13px "IBM Plex Mono", monospace';
      ctx.fillStyle = p.big ? view.gold : view.text;
      ctx.lineWidth = 3; ctx.strokeStyle = view.ink;
      const y = p.y - k * (p.big ? 50 : 30);
      ctx.strokeText(p.text, p.x, y); ctx.fillText(p.text, p.x, y);
    }
    ctx.globalAlpha = 1;
    if (view.hint) {
      ctx.font = '700 14px "IBM Plex Mono", monospace';
      ctx.fillStyle = view.text;
      ctx.globalAlpha = rm ? 1 : 0.65 + 0.35 * Math.sin(t * 3);
      ctx.fillText(view.hint, cx, Math.min(H - 64, cy + R * 1.25 + 18));
      ctx.globalAlpha = 1;
    }
  }

  return { resize, draw, update, tap, puff, hit, randomPoint };
}
