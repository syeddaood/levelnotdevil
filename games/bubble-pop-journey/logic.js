// Bubble Pop Journey: board rules with no drawing, so they can be tested on their own.
// The field is 420 x 600 logical units. Bubbles sit on a hex grid of 10 columns; every
// other row is shifted right by one radius.
import { rng as makeRng } from '../shared/daily.js';

export const COLS = 10;
export const R = 20;
export const ROWH = R * Math.sqrt(3);
export const FW = COLS * 2 * R + R;        // 420
export const FH = 600;
export const LINE = 500;                     // bubbles must stay above this
export const SHOOT = { x: FW / 2, y: 556 };
export const STONE = 9;
export const LEVELS = 60;
export const MIN_ANGLE = 0.14, MAX_ANGLE = Math.PI - 0.14;

// ---------- grid basics ----------
export const shifted = (s, r) => ((r + s.parity) & 1) === 1;
export const get = (s, r, c) => (r >= 0 && r < s.grid.length && c >= 0 && c < COLS ? s.grid[r][c] : null);
export const pos = (s, r, c) => ({ x: R + c * 2 * R + (shifted(s, r) ? R : 0), y: s.topY + R + r * ROWH });

export function neighbors(s, r, c) {
  const odd = shifted(s, r);
  const d = odd
    ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
    : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
  const out = [];
  for (const [dr, dc] of d) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && cc >= 0 && cc < COLS) out.push([rr, cc]);
  }
  return out;
}

export function newState(rows = 0, parity = 0, topY = 0) {
  return { grid: Array.from({ length: rows }, () => Array(COLS).fill(null)), parity, topY };
}

export function clone(s) {
  return { grid: s.grid.map(row => row.map(b => (b ? { ...b } : null))), parity: s.parity, topY: s.topY };
}

function ensureRow(s, r) { while (s.grid.length <= r) s.grid.push(Array(COLS).fill(null)); }
function trim(s) { while (s.grid.length && s.grid[s.grid.length - 1].every(b => !b)) s.grid.pop(); }

export function each(s, fn) {
  for (let r = 0; r < s.grid.length; r++) for (let c = 0; c < COLS; c++) if (s.grid[r][c]) fn(s.grid[r][c], r, c);
}

export function colorsLeft(s) {
  const set = new Set();
  each(s, b => { if (b.k !== STONE) set.add(b.k); });
  return [...set].sort((a, b) => a - b);
}

export function countColored(s) { let n = 0; each(s, b => { if (b.k !== STONE) n++; }); return n; }

export function lowestY(s) {
  for (let r = s.grid.length - 1; r >= 0; r--) if (s.grid[r].some(Boolean)) return s.topY + R + r * ROWH + R;
  return -Infinity;
}

// ---------- shooting ----------
const HIT = (2 * R * 0.84) ** 2; // a little forgiving: shots slip through tight gaps

/** Follow a shot from the launcher at `angle` (radians, 0 = right, PI/2 = up). */
export function trace(s, angle, from = SHOOT) {
  angle = Math.min(MAX_ANGLE, Math.max(MIN_ANGLE, angle));
  let x = from.x, y = from.y, dx = Math.cos(angle), dy = -Math.sin(angle);
  const pts = [{ x, y }], STEP = 3.5;
  let hit = false;
  for (let i = 0; i < 4000 && !hit; i++) {
    x += dx * STEP; y += dy * STEP;
    if (x < R) { const t = (R - (x - dx * STEP)) / (dx * STEP); pts.push({ x: R, y: y - dy * STEP * (1 - t) }); x = 2 * R - x; dx = -dx; }
    else if (x > FW - R) { const t = (FW - R - (x - dx * STEP)) / (dx * STEP); pts.push({ x: FW - R, y: y - dy * STEP * (1 - t) }); x = 2 * (FW - R) - x; dx = -dx; }
    if (y <= s.topY + R) { y = s.topY + R; hit = true; break; }
    const rr = Math.round((y - s.topY - R) / ROWH);
    for (let r = rr - 1; r <= rr + 1 && !hit; r++) {
      if (r < 0 || r >= s.grid.length) continue;
      const c0 = Math.round((x - R - (shifted(s, r) ? R : 0)) / (2 * R));
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (!get(s, r, c)) continue;
        const p = pos(s, r, c);
        if ((p.x - x) ** 2 + (p.y - y) ** 2 < HIT) { hit = true; break; }
      }
    }
  }
  const cell = snapCell(s, x, y);
  const end = pos(s, cell.r, cell.c);
  pts.push({ x, y });
  return { pts, hit: { x, y }, cell, end };
}

/** The empty cell nearest to (x, y) that touches the ceiling or another bubble. */
export function snapCell(s, x, y) {
  const rr = Math.max(0, Math.round((y - s.topY - R) / ROWH));
  let best = null, bd = Infinity, any = null, ad = Infinity;
  for (let r = Math.max(0, rr - 1); r <= rr + 1; r++) {
    for (let c = 0; c < COLS; c++) {
      if (get(s, r, c)) continue;
      const p = pos(s, r, c);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < ad) { ad = d; any = { r, c }; }
      if (d >= bd) continue;
      if (r === 0 || neighbors(s, r, c).some(([a, b]) => get(s, a, b))) { bd = d; best = { r, c }; }
    }
  }
  return best || any || { r: 0, c: 0 };
}

/**
 * Put a bubble of colour k at (r, c) and resolve it.
 * Returns { popped, cracked, dropped } (lists of { r, c, k, x, y }).
 */
export function place(s, r, c, k) {
  ensureRow(s, r);
  s.grid[r][c] = { k, a: false };
  const out = { popped: [], cracked: [], dropped: [] };
  const rec = (rr, cc, b) => ({ r: rr, c: cc, k: b.k, ...pos(s, rr, cc) });
  // the group of this colour
  const seen = new Set([r * COLS + c]), group = [[r, c]];
  for (let i = 0; i < group.length; i++) {
    const [gr, gc] = group[i];
    for (const [nr, nc] of neighbors(s, gr, gc)) {
      const b = get(s, nr, nc), key = nr * COLS + nc;
      if (b && b.k === k && !seen.has(key)) { seen.add(key); group.push([nr, nc]); }
    }
  }
  if (group.length >= 3) {
    for (const [gr, gc] of group) {
      const b = s.grid[gr][gc];
      if (b.a) { b.a = false; out.cracked.push(rec(gr, gc, b)); }
      else { out.popped.push(rec(gr, gc, b)); s.grid[gr][gc] = null; }
    }
    out.dropped = dropFloating(s);
  }
  trim(s);
  return out;
}

/** Remove every bubble that no longer hangs from the ceiling. */
export function dropFloating(s) {
  const seen = new Set(), q = [];
  for (let c = 0; c < COLS; c++) if (get(s, 0, c)) { seen.add(c); q.push([0, c]); }
  for (let i = 0; i < q.length; i++) {
    for (const [nr, nc] of neighbors(s, q[i][0], q[i][1])) {
      const key = nr * COLS + nc;
      if (get(s, nr, nc) && !seen.has(key)) { seen.add(key); q.push([nr, nc]); }
    }
  }
  const out = [];
  each(s, (b, r, c) => { if (!seen.has(r * COLS + c)) { out.push({ r, c, k: b.k, ...pos(s, r, c) }); s.grid[r][c] = null; } });
  trim(s);
  return out;
}

/** Drop everything left (used for stones once the coloured bubbles are gone). */
export function dropAll(s) {
  const out = [];
  each(s, (b, r, c) => { out.push({ r, c, k: b.k, ...pos(s, r, c) }); s.grid[r][c] = null; });
  trim(s);
  return out;
}

/** Boss walls hide rows above the field: slide the wall down while too little of it shows. */
export function revealWall(s) {
  let moved = 0;
  while (s.topY < 0 && lowestY(s) < R + ROWH * 5) { s.topY += ROWH; moved++; }
  return moved;
}

/** Endless mode: push a new row in at the top. */
export function addTopRow(s, rand, colors) {
  const row = Array(COLS).fill(null).map(() => ({ k: rand.int(colors), a: false }));
  // some pairs, so new rows are friendly
  for (let c = 1; c < COLS; c++) if (rand.chance(0.4)) row[c].k = row[c - 1].k;
  s.grid.unshift(row);
  s.parity ^= 1;
}

/** The next colour for the launcher: one that is still on the board. */
export function nextColor(s, rand, colors) {
  const left = colorsLeft(s);
  return left.length ? rand.pick(left) : rand.int(colors);
}

// ---------- levels ----------
export const WORLDS = ['Shallows', 'Kelp Forest', 'Coral Bay', 'Deep Reef', 'Glow Trench', 'Abyss'];
const SHAPES = ['rows', 'pyramid', 'stripes', 'islands', 'diamond', 'zigzag', 'checker', 'arch', 'wave', 'columns'];
export const SHAPE_NAMES = {
  rows: 'Full house', pyramid: 'Funnel', stripes: 'Stripes', islands: 'Islands', diamond: 'Diamond',
  zigzag: 'Zigzag', checker: 'Patchwork', arch: 'Arch', wave: 'Waves', columns: 'Chimes', wall: 'Boss wall'
};

function mask(shape, r, c, rows, rand, extra) {
  const mid = (COLS - 1) / 2;
  switch (shape) {
    case 'pyramid': return c >= Math.floor(r / 2) && c <= COLS - 1 - Math.ceil(r / 2);
    case 'diamond': { const half = Math.min(r + 2, rows - r + 1); return Math.abs(c - mid) <= half; }
    case 'islands': {
      if (r === 0) return true;
      const stems = extra.stems;
      if (r < 3) return stems.some(s => c === s);
      return stems.some(s => Math.abs(c - s) <= 1 + (r > 3 && r < rows - 1 ? 1 : 0));
    }
    case 'zigzag': { const off = Math.abs(((r * 2) % 8) - 4); return r < 2 || (c >= off && c <= off + 5); }
    case 'arch': return r < 2 || c <= 2 || c >= COLS - 3;
    case 'wave': { const depth = rows - 2 + Math.round(2 * Math.sin((c / COLS) * Math.PI * 2 + extra.phase)); return r < depth; }
    case 'columns': return r === 0 || c % 3 !== 1;
    default: return true;
  }
}

function colorFor(shape, r, c, k, rand, s, same) {
  if (shape === 'stripes') return rand.chance(0.85) ? Math.floor(c / 2) % k : rand.int(k);
  if (shape === 'checker') return rand.chance(0.85) ? (Math.floor(c / 2) + Math.floor(r / 2) * 2) % k : rand.int(k);
  // clusters: copy a colour from a neighbour above or to the left now and then
  if (rand.chance(same)) {
    const opts = neighbors(s, r, c).filter(([a, b]) => (a < r || (a === r && b < c)) && get(s, a, b) && get(s, a, b).k !== STONE);
    if (opts.length) { const [a, b] = rand.pick(opts); return s.grid[a][b].k; }
  }
  return rand.int(k);
}

// Playtests with a bot (greedy, with aim noise) ranked the layouts of each world from
// easy to hard (ORDER: level -> layout) and set the shot limits (SHOTS; for boss walls the
// par used for stars).
export const ORDER = [2,3,1,8,5,4,9,7,6,10,13,12,19,14,17,16,18,15,11,20,22,23,26,29,27,21,24,25,28,30,31,36,38,37,34,39,32,33,35,40,43,41,48,46,49,44,45,42,47,50,58,55,57,53,56,52,59,51,54,60];
export const SHOTS = [22,22,22,22,22,26,26,35,44,34,15,18,18,23,23,34,41,47,52,35,15,23,23,30,32,33,34,38,52,55,21,38,39,40,43,49,53,53,58,66,19,24,42,44,45,52,61,63,87,57,31,35,57,66,66,72,74,77,88,63];

/** Level n (1..60): its layout, with the tuned shot limit. */
export function makeLevel(n) {
  const lv = makeLayout(ORDER ? ORDER[n - 1] : n);
  lv.n = n;
  if (SHOTS) { if (lv.boss) lv.par = SHOTS[n - 1]; else lv.shots = SHOTS[n - 1]; }
  return lv;
}

/**
 * Layout number n (1..60). Everything comes from a fixed seed, so a level is the same on
 * every device. Returns { n, world, boss, shape, colors, state, shots, dropEvery, hidden }.
 */
export function makeLayout(n) {
  const rand = makeRng(`bubble-pop-journey|level|${n}`);
  const world = Math.ceil(n / 10), i = (n - 1) % 10;
  const boss = n % 10 === 0;
  const colors = n <= 4 ? 3 : n <= 12 ? 4 : n <= 40 || boss ? 5 : 6;
  const same = Math.max(0.4, 0.62 - n * 0.005);
  let shape, rows, hidden = 0, dropEvery = 0;
  if (boss) {
    shape = 'wall';
    rows = [12, 13, 13, 14, 14, 15][world - 1];  // part of the wall hides above the field
    hidden = rows - 7;
    dropEvery = [8, 8, 7, 7, 7, 6][world - 1];
  } else {
    shape = n <= 2 ? 'rows' : SHAPES[(i + world * 3) % SHAPES.length];
    rows = Math.min(10, 4 + Math.floor(n / 6) + (shape === 'islands' || shape === 'diamond' ? 2 : 0));
    if (colors === 6 && (shape === 'pyramid' || shape === 'columns' || shape === 'checker')) rows -= 2;
    if (n >= 8) dropEvery = Math.max(8, 14 - Math.floor(n / 8));
  }
  const s = newState(rows, 0, -hidden * ROWH);
  const extra = { stems: rand.chance(0.5) ? [2, 7] : [1, 4, 8], phase: rand.next() * 6 };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!mask(shape, r, c, rows, rand, extra)) continue;
      s.grid[r][c] = { k: colorFor(shape, r, c, colors, rand, s, same), a: false };
    }
  }
  // stones from level 14: they never pop, only fall
  if (n >= 14) {
    let want = Math.min(8, 1 + Math.floor((n - 10) / 8) + (boss ? 3 : 0));
    for (let tries = 0; tries < 200 && want > 0; tries++) {
      const r = 2 + rand.int(Math.max(1, rows - 3)), c = rand.int(COLS);
      const b = get(s, r, c);
      if (!b || b.k === STONE) continue;
      const up = neighbors(s, r, c).filter(([a]) => a < r);
      if (up.every(([a, cc]) => get(s, a, cc) && get(s, a, cc).k !== STONE)) { b.k = STONE; want--; }
    }
  }
  // armoured bubbles from level 25, and on every boss wall: a match only cracks the shell
  if (n >= 25 || boss) {
    let want = boss ? 4 + world * 2 : Math.floor((n - 20) / 8);
    for (let tries = 0; tries < 300 && want > 0; tries++) {
      const r = rand.int(rows), c = rand.int(COLS), b = get(s, r, c);
      if (b && b.k !== STONE && !b.a) { b.a = true; want--; }
    }
  }
  dropFloating(s);
  const count = countColored(s);
  // Shot limits come from playtests with a simple bot (see the notes in the report).
  const per = 1.75 + Math.min(0.9, n * 0.012) + (colors - 3) * -0.12;
  const shots = boss ? 0 : Math.ceil(count / per) + 4;
  return { n, world, boss, shape, colors, state: s, shots, par: Math.ceil(count / 3), dropEvery, hidden, count };
}

/** Stars for a cleared level. */
export function starsFor(level, shotsUsed) {
  if (level.boss) {
    const par = level.par;
    return shotsUsed <= par ? 3 : shotsUsed <= par * 1.35 ? 2 : 1;
  }
  const left = level.shots - shotsUsed;
  return left >= Math.ceil(level.shots * 0.3) ? 3 : left >= Math.ceil(level.shots * 0.12) ? 2 : 1;
}
