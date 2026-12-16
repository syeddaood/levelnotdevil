// Stunt Wheels levels. Each of the 30 levels is a hand-written recipe of pieces (hills,
// jumps, loops...) that a builder turns into terrain, with small seeded variations.
// Also: the compact link format for levels made in the editor.

export const WORLDS = [
  { name: 'Meadow', gravity: 20 },
  { name: 'Canyon', gravity: 20 },
  { name: 'Moon', gravity: 12 }
];

// Tokens: f<len> flat, h<n>:<amp>:<wl> hills, b<n> bumps, c<h>:<len> climb (or descend),
// j<gap>:<ramp>:<drop> jump over a gap, k<h> kicker, v<depth>:<len> valley, d<h> drop,
// s<n>:<h> steps, L<r> loop, t<h>:<len> table top
const RECIPES = [
  'f10 h3:1:16 f8 h2:1.4:14 f6 h3:0.8:10',
  'f8 h4:1.6:14 b6 f6 h3:2:16 c2:12 c-2:12',
  'f10 h2:1.2:14 j3:1.2:0.5 f8 h3:1.5:12 b5',
  'f8 c4:18 f6 c-4:14 h3:1.8:12 j4:1.4:0.8 f6 h2:2:14',
  'f8 v3:16 h2:2:14 d2.5 f10 b8 j4:1.5:1 h3:1.6:12',
  'f10 h3:2.2:14 j5:1.6:1 f6 t2:10 b6 v3.5:18 h2:2:14',
  'f8 c6:22 h2:1.2:10 c-6:18 k1 f8 j5:1.8:1.5 h4:2:12',
  'f10 j4:1.5:0.5 h2:2:14 j6:1.8:1.5 b10 d3 h3:2.4:14',
  'f8 v4:18 v4:16 h3:2.6:14 s4:0.5 f6 j6:2:1 h2:2:12',
  'f8 h2:1.5:14 L4 f10 j5:1.8:1 h3:2.4:14 t2.5:12',
  'f8 h3:2.6:16 j6:1.8:1 c5:16 d4 h3:2:12',
  'f8 b8 t3:14 j7:2:1.5 v4:16 h3:2.8:14 k1.2',
  'f8 c7:24 j6:2:2 h2:3:16 s5:0.6 c-5:14 h2:2:12',
  'f8 L4.5 h3:2.4:14 j7:2:1.5 b10 d4 h3:2.6:14',
  'f8 v5:18 j8:2.2:2 h4:2.8:14 t3:10 j6:1.8:1 v4:16',
  'f8 h3:3:16 s6:0.6 c-4:12 j8:2.2:1.5 k1.4 h3:2.6:12 d5',
  'f8 c8:26 h2:2:12 d6 j7:2:1 L4.5 h3:3:16',
  'f8 j6:2:1 j7:2:1.5 j8:2.2:2 h3:3:14 v5:18 b12',
  'f8 t4:12 v6:20 h4:3.2:16 j9:2.4:2 s5:0.7 h2:2.5:12',
  'f8 L5 j8:2.2:1.5 h3:3:16 c6:20 d6 j9:2.4:2 h3:3:14',
  'f8 h3:2.5:18 j8:1.8:1 h3:3:18 j10:2:1.5 b8',
  'f8 v5:20 j12:2.2:2 h4:3:16 t3:14 j10:2:1',
  'f8 c8:26 j12:2.4:3 h3:3.5:18 L5 h2:3:16',
  'f8 j10:2:1 s6:0.8 j12:2.4:2 v6:22 h3:3.5:18 d6',
  'f8 L5 h3:3.5:18 j14:2.6:3 b12 j12:2.2:2 t4:12',
  'f8 h4:4:20 j14:2.6:2 v6:22 j16:2.8:3 h3:3:16',
  'f8 c10:30 d8 j14:2.6:2 L5.5 h4:3.5:18 s6:0.8',
  'f8 j12:2.4:1 j14:2.6:2 j16:2.8:3 h4:4:20 v7:24 k1.6',
  'f8 L5 t5:14 j16:2.8:3 h4:4:20 L5.5 j14:2.6:2 b14',
  'f8 h3:4:20 j18:3:3 L6 c8:26 d8 j16:2.8:2 v7:24 L5.5 h4:4:20'
];

export const LEVEL_COUNT = RECIPES.length;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const smooth = u => u * u * (3 - 2 * u);
const r2 = v => Math.round(v * 100) / 100;

function builder() {
  const B = { x: 0, y: 0, pls: [], cur: [], loops: [], coins: [] };
  B.pt = (x, y) => { B.cur.push(r2(x), r2(y)); B.x = x; B.y = y; };
  B.fn = (len, f, step = 0.8) => {
    const x0 = B.x, y0 = B.y, n = Math.max(1, Math.ceil(len / step));
    for (let i = 1; i <= n; i++) { const u = i / n; B.pt(x0 + len * u, y0 + f(u)); }
  };
  B.gap = (w, dy) => { B.pls.push(B.cur); B.cur = []; B.pt(B.x + w, B.y + dy); };
  B.coin = (x, y) => B.coins.push([r2(x), r2(y)]);
  return B;
}

const PIECES = {
  f(B, R, [len = 8]) { B.fn(len, () => 0, 2); },
  h(B, R, [n = 2, amp = 1.5, wl = 14]) {
    for (let i = 0; i < n; i++) {
      const a = amp * (0.75 + 0.5 * R()), l = Math.max(wl * (0.85 + 0.3 * R()), a * 6.5), x0 = B.x, y0 = B.y;
      B.fn(l, u => a * (1 - Math.cos(2 * Math.PI * u)) / 2);
      if (R() < 0.7) B.coin(x0 + l / 2, y0 + a + 1.3);
    }
  },
  b(B, R, [n = 6]) {
    const x0 = B.x, y0 = B.y;
    for (let i = 0; i < n; i++) B.fn(2.4, u => 0.22 * Math.sin(Math.PI * u), 0.4);
    B.coin(x0 + n * 1.1, y0 + 1.6);
  },
  c(B, R, [h = 3, len = 16]) {
    const x0 = B.x, y0 = B.y;
    B.fn(len, u => h * smooth(u));
    B.coin(x0 + len * 0.5, y0 + h * 0.5 + 1.3);
  },
  j(B, R, [gap = 4, ramp = 1.5, drop = 1]) {
    // a slightly downhill run-up, a curved ramp, the gap, then a landing slope
    B.fn(18, u => -1.2 * smooth(u), 2);
    const rl = 6;
    B.fn(rl, u => ramp * u * u, 0.5);
    const xe = B.x, ye = B.y;
    for (let k = 1; k <= 3; k++) {
      const u = k / 4;
      B.coin(xe + gap * u, ye + 1.2 + 4 * u * (1 - u) * (1 + gap * 0.12));
    }
    B.gap(gap, -drop - ramp * 0.4);
    B.fn(9, u => -1.6 * (1 - (1 - u) * (1 - u)), 0.6);
    B.fn(5, () => 0, 2.5);
  },
  k(B, R, [h = 1]) {
    B.fn(3.5, u => h * u * u, 0.5);
    B.fn(1.2, u => -h * smooth(u), 0.3);
    B.fn(6, () => 0, 3);
  },
  v(B, R, [depth = 3, len = 16]) {
    len = Math.max(len, depth * 7);
    const x0 = B.x, y0 = B.y;
    B.fn(len, u => -depth * (1 - Math.cos(2 * Math.PI * u)) / 2);
    B.coin(x0 + len / 2 - 1.2, y0 - depth + 1.2); B.coin(x0 + len / 2 + 1.2, y0 - depth + 1.2);
  },
  d(B, R, [h = 3]) {
    B.fn(2, u => -0.15 * u, 1);
    B.fn(h * 0.45, u => -h * smooth(u), 0.3);
    B.fn(8, u => -0.8 * smooth(u), 1);
    B.coin(B.x - 6, B.y + 1.4);
  },
  s(B, R, [n = 4, h = 0.5]) {
    for (let i = 0; i < n; i++) { B.fn(1.3, u => h * smooth(u), 0.25); B.fn(2.6, () => 0, 1.3); }
    B.coin(B.x - 1.3, B.y + 1.4);
  },
  L(B, R, [r = 4]) {
    B.fn(28, u => -6 * smooth(u), 1);
    B.fn(6, () => 0, 2);
    const lx = B.x + 1;
    B.loops.push({ x: r2(lx), y: r2(B.y), r });
    B.coin(lx - 1.2, B.y + 2 * r - 1.3); B.coin(lx, B.y + 2 * r - 1.1); B.coin(lx + 1.2, B.y + 2 * r - 1.3);
    B.fn(2 * r + 10, () => 0, 1);
  },
  t(B, R, [h = 2, len = 10]) {
    const rl = Math.max(5, h * 2.4);
    B.fn(rl, u => h * smooth(u), 0.5);
    const x0 = B.x;
    B.fn(len, () => 0, 2);
    B.coin(x0 + len * 0.35, B.y + 1.3); B.coin(x0 + len * 0.65, B.y + 1.3);
    B.fn(rl, u => -h * smooth(u), 0.5);
  }
};

function finish(B, world, extra = {}) {
  B.fn(18, () => 0, 3);
  const flag = B.x - 8;
  B.fn(40, () => 0, 4);
  B.pls.push(B.cur);
  let minY = Infinity;
  for (const pl of B.pls) for (let i = 1; i < pl.length; i += 2) minY = Math.min(minY, pl[i]);
  for (const L of B.loops) minY = Math.min(minY, L.y);
  return { ground: B.pls, loops: B.loops, coins: B.coins, start: 3, flag, killY: minY - 14, world, gravity: WORLDS[world].gravity, ...extra };
}

/** Level n (1-based). */
export function buildLevel(n) {
  const recipe = RECIPES[n - 1];
  const R = rng(n * 7919 + 17);
  const B = builder();
  B.pt(-12, 0);
  B.fn(20, () => 0, 4);
  for (const tok of recipe.split(/\s+/)) {
    const fn = PIECES[tok[0]];
    if (!fn) continue;
    fn(B, R, tok.slice(1).split(':').map(Number));
  }
  return finish(B, Math.floor((n - 1) / 10), { n });
}

// ---------- editor levels and their link format ----------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    const k = Math.min(4, Math.ceil((bytes.length - i) * 4 / 3));
    for (let j = 0; j < k; j++) s += B64[(n >> (18 - 6 * j)) & 63];
  }
  return s;
}
function fromB64(s) {
  const out = [];
  let buf = 0, bits = 0;
  for (const ch of s) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error('bad');
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return out;
}
const zig = v => (v >= 0 ? v * 2 : -v * 2 - 1);
const unzig = v => (v & 1 ? -(v + 1) / 2 : v / 2);
function putV(out, v) { v = Math.max(0, Math.round(v)); while (v > 127) { out.push((v & 127) | 128); v = Math.floor(v / 128); } out.push(v); }
function getV(r) { let v = 0, m = 1; for (let k = 0; k < 5; k++) { if (r.i >= r.b.length) throw new Error('short'); const b = r.b[r.i++]; v += (b & 127) * m; if (!(b & 128)) return v; m *= 128; } throw new Error('long'); }

/** A custom level: { pts: [x, y, ...], coins: [[x, y]], flag } -> short text for a link. */
export function encodeCustom(c) {
  const out = [1];
  const n = c.pts.length / 2;
  putV(out, n);
  let px = 0, py = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.round(c.pts[i * 2] * 2), y = Math.round(c.pts[i * 2 + 1] * 4);
    if (i === 0) { putV(out, zig(x)); putV(out, zig(y)); } else { putV(out, x - px); putV(out, zig(y - py)); }
    px = x; py = y;
  }
  putV(out, c.coins.length);
  for (const [x, y] of c.coins) { putV(out, zig(Math.round(x * 2))); putV(out, zig(Math.round(y * 4))); }
  putV(out, zig(Math.round(c.flag * 2)));
  return toB64(out);
}

/** Read a link's level, or null if it is broken. */
export function decodeCustom(s) {
  try {
    if (typeof s !== 'string' || s.length > 4000) return null;
    const r = { b: fromB64(s), i: 0 };
    if (getV(r) !== 1) return null;
    const n = getV(r);
    if (n < 2 || n > 400) return null;
    const pts = [];
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      if (i === 0) { x = unzig(getV(r)); y = unzig(getV(r)); } else { const dx = getV(r); if (dx < 1) return null; x += dx; y += unzig(getV(r)); }
      if (Math.abs(y) > 800 || x > 8000) return null;
      pts.push(x / 2, y / 4);
    }
    const nc = getV(r);
    if (nc > 200) return null;
    const coins = [];
    for (let i = 0; i < nc; i++) coins.push([unzig(getV(r)) / 2, unzig(getV(r)) / 4]);
    const flag = unzig(getV(r)) / 2;
    if (flag <= pts[0] || flag > pts[pts.length - 2]) return null;
    return { pts, coins, flag };
  } catch { return null; }
}

/** Turn an editor level into a playable one. */
export function customToLevel(c) {
  const ground = [c.pts.slice()];
  // a flat lead-in before the first point and a run-out after the last, so the car never starts on an edge
  const x0 = c.pts[0], y0 = c.pts[1], xe = c.pts[c.pts.length - 2], ye = c.pts[c.pts.length - 1];
  ground[0].unshift(x0 - 12, y0);
  ground[0].push(xe + 40, ye);
  let minY = Infinity;
  for (let i = 1; i < ground[0].length; i += 2) minY = Math.min(minY, ground[0][i]);
  return { ground, loops: [], coins: c.coins.map(p => p.slice()), start: x0 + 2, flag: c.flag, killY: minY - 14, world: 0, gravity: 20, custom: true };
}

export function defaultCustom() {
  const pts = [];
  for (let x = 0; x <= 120; x += 6) pts.push(x, x < 12 ? 0 : Math.round(Math.sin(x / 9) * 2 * 4) / 4);
  return { pts, coins: [[30, 3], [60, 3]], flag: 110 };
}
