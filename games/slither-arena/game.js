// Slither Arena: steer a snake around a round arena full of bots. Eat to grow, make
// the others crash into your body, and be the longest when the 3-minute round ends.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, el } from '../shared/game-ui.js';

const sdk = initGame('slither-arena');
const { audio, input, theme, lifecycle } = sdk;
const root = document.querySelector('.gm-root');
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const pauseBtn = document.getElementById('pause');
const boostBtn = document.getElementById('boost');

// ---------- tuning ----------
const TAU = Math.PI * 2;
const ARENA = 1600;          // arena radius in world units
const ROUND = 180;           // seconds
const MAXSEG = 240, PSTEP = 5, PATH = 1536;
const SPEED = 165, BOOST = 2.05, BOOST_COST = 5.5, MIN_BOOST = 14;
const FOOD_AMBIENT = 600, FOOD_CAP = 1100;
const OFF = ARENA + 256;
const CELL = 64, GN = Math.ceil(OFF * 2 / CELL);
const FCELL = 128, FGN = Math.ceil(OFF * 2 / FCELL);
const MODES = {
  classic: { bots: 15, pers: ['greedy', 'greedy', 'greedy', 'greedy', 'greedy', 'greedy', 'hunter', 'hunter', 'hunter', 'hunter', 'coward', 'coward', 'coward', 'coward', 'coward'], playerBias: 0.85 },
  swarm: { bots: 18, pers: ['hunter', 'hunter', 'hunter', 'hunter', 'hunter', 'hunter', 'hunter', 'hunter', 'hunter', 'greedy', 'greedy', 'greedy', 'greedy', 'greedy', 'coward', 'coward', 'coward', 'coward'], playerBias: 0.5 }
};
const NAMES = ['Noodle', 'Ziggy', 'Pretzel', 'Comet', 'Pebble', 'Tango', 'Mochi', 'Sprout', 'Ripple', 'Orbit', 'Kiwi', 'Juno', 'Sable', 'Fern', 'Biscuit', 'Wisp', 'Dash', 'Nova', 'Clover', 'Pip'];
const SKINS = [
  { id: 'mint', name: 'Mint', need: 0, cols: ['#7CF0A0', '#7CF0A0', '#45C97A'] },
  { id: 'coral', name: 'Coral', need: 0, cols: ['#FF8A6B', '#FF8A6B', '#FFC46B', '#FFC46B'] },
  { id: 'tide', name: 'Tide', need: 150, cols: ['#4FC3F7', '#4FC3F7', '#4FC3F7', '#E3F7FF'] },
  { id: 'buzz', name: 'Buzz', need: 300, cols: ['#FFD84D', '#FFD84D', '#FFD84D', '#3A2F55', '#3A2F55'] },
  { id: 'berry', name: 'Berry', need: 500, cols: ['#C86BFA', '#C86BFA', '#FF6BB5', '#FF6BB5'] },
  { id: 'ember', name: 'Ember', need: 750, cols: ['#FF5A4A', '#FF7A3D', '#FFA43D', '#FFCB3D', '#FFA43D', '#FF7A3D'] },
  { id: 'prism', name: 'Prism', need: 1000, cols: ['#FF6B6B', '#FFB36B', '#FFE76B', '#7CF0A0', '#6BC8FF', '#A98BFF', '#FF8BE0'] }
];
const BOT_COLS = [['#E86B8A'], ['#8A9BFF', '#8A9BFF', '#5C6BD6'], ['#F2A65A'], ['#5ED3C4', '#5ED3C4', '#2E9C8F'], ['#D9D36B'],
  ['#B07CE8'], ['#7FD06B', '#4F9E3F'], ['#E87C5A', '#E87C5A', '#F2C35A'], ['#6BB8E8'], ['#E8E8F0', '#E8E8F0', '#9C9CC0']];
const FOOD_COLS = ['#FF6B8B', '#FFD84D', '#6BE3FF', '#9BE564', '#C78BFF', '#FF9F5A'];

const rnd = Math.random;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const reduced = () => theme.reducedMotion();
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---------- sprites (drawn once per colour) ----------
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; }
const ballCache = new Map(), glowCache = new Map();
function ball(col) {
  let c = ballCache.get(col);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(24, 21, 3, 32, 32, 31);
  gr.addColorStop(0, mix(col, '#ffffff', 0.5)); gr.addColorStop(0.45, col); gr.addColorStop(1, mix(col, '#000000', 0.42));
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill();
  g.lineWidth = 2.5; g.strokeStyle = mix(col, '#000000', 0.62); g.stroke();
  ballCache.set(col, c);
  return c;
}
function glow(col) {
  let c = glowCache.get(col);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const [r, gg, b] = rgb(col);
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.2, col);
  gr.addColorStop(0.38, `rgba(${r},${gg},${b},0.55)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  glowCache.set(col, c);
  return c;
}

// ---------- saves ----------
let save = sdk.store.read('save', { best: 0, skin: 'mint', rounds: 0 });
const skinOf = id => SKINS.find(s => s.id === id) || SKINS[0];
const unlocked = s => save.best >= s.need;

// ---------- canvas size ----------
let W = 0, H = 0, dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = canvas.clientWidth || innerWidth;
  H = canvas.clientHeight || innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  draw();
}
addEventListener('resize', resize);

// ---------- world state ----------
let state = 'menu', mode = 'classic', roundId = 0;
let snakes = [], player = null, food = [], parts = [], feed = [];
let tLeft = ROUND, roundT = 0, simT = 0, kills = 0, dyingT = 0, endLen = 0, endMass = 0, deathBy = null;
let cam = { x: 0, y: 0, z: 0.7 }, shake = 0;
const board = [];
let hintT = 0, nextMile = 100, eatT = 0, eatCombo = 0;
const warned = new Set();
let sid = 0;

// ---------- spatial hashes ----------
const sgrid = Array.from({ length: GN * GN }, () => []);
const sUsed = [];
const fgrid = Array.from({ length: FGN * FGN }, () => []);
const fUsed = [];
const qbuf = [];
const sc = v => clamp(((v + OFF) / CELL) | 0, 0, GN - 1);
const fc = v => clamp(((v + OFF) / FCELL) | 0, 0, FGN - 1);

function buildSegGrid() {
  for (const c of sUsed) sgrid[c].length = 0;
  sUsed.length = 0;
  for (let si = 0; si < snakes.length; si++) {
    const s = snakes[si];
    if (!s.alive) continue;
    for (let j = 0; j < s.n; j++) {
      const c = sc(s.sy[j]) * GN + sc(s.sx[j]);
      const cell = sgrid[c];
      if (!cell.length) sUsed.push(c);
      cell.push((si << 10) | j);
    }
  }
}
function querySegs(x, y, rad) {
  qbuf.length = 0;
  const x0 = sc(x - rad), x1 = sc(x + rad), y0 = sc(y - rad), y1 = sc(y + rad);
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const cell = sgrid[gy * GN + gx];
    for (let k = 0; k < cell.length; k++) qbuf.push(cell[k]);
  }
  return qbuf;
}
function buildFoodGrid() {
  for (const c of fUsed) fgrid[c].length = 0;
  fUsed.length = 0;
  for (let i = 0; i < food.length; i++) {
    const c = fc(food[i].y) * FGN + fc(food[i].x);
    if (!fgrid[c].length) fUsed.push(c);
    fgrid[c].push(i);
  }
}

// ---------- snakes ----------
function makeSnake(o) {
  const s = {
    id: sid++, name: o.name, bot: !!o.bot, pers: o.pers || null, cols: o.cols, mass: o.mass,
    x: o.x, y: o.y, a: o.a, ta: o.a, spd: SPEED, boost: false, alive: true,
    px: new Float32Array(PATH), py: new Float32Array(PATH), h: 0, since: 0,
    sx: new Float32Array(MAXSEG), sy: new Float32Array(MAXSEG), n: 2, r: 10, sp: 5,
    drop: 0, think: rnd() * 0.2, respawn: 0, kills: 0, hunt: rnd() * 6, safe: 0, side: 0, goal: o.a, careless: false
  };
  resetPath(s);
  layout(s);
  return s;
}
function resetPath(s) {
  const c = Math.cos(s.a), sn = Math.sin(s.a);
  s.h = PATH - 1; s.since = 0;
  for (let k = 0; k < PATH; k++) {
    const i = (s.h - k + PATH) % PATH;
    s.px[i] = s.x - c * PSTEP * k; s.py[i] = s.y - sn * PSTEP * k;
  }
}
// place every body segment along the recorded path of the head
function layout(s) {
  const raw = 7 + s.mass * 0.3;
  s.r = 8 + Math.min(17, Math.sqrt(s.mass) * 0.62);
  s.n = Math.max(2, Math.min(MAXSEG, Math.round(raw)));
  s.sp = s.r * 0.5 * clamp(raw / MAXSEG, 1, 1.8);
  const { px, py, sx, sy } = s;
  sx[0] = s.x; sy[0] = s.y;
  const lx = px[s.h], ly = py[s.h], since = s.since;
  for (let i = 1; i < s.n; i++) {
    const d = i * s.sp;
    if (d <= since) { const t = d / since; sx[i] = s.x + (lx - s.x) * t; sy[i] = s.y + (ly - s.y) * t; continue; }
    const e = (d - since) / PSTEP;
    let k = e | 0, f = e - k;
    if (k >= PATH - 1) { k = PATH - 2; f = 1; }
    const i0 = (s.h - k + PATH) % PATH, i1 = (i0 - 1 + PATH) % PATH;
    sx[i] = px[i0] + (px[i1] - px[i0]) * f;
    sy[i] = py[i0] + (py[i1] - py[i0]) * f;
  }
}
function move(s, h) {
  const tr = 4.6 - Math.min(2, (s.r - 9) * 0.11);
  const d = angDiff(s.ta, s.a), m = tr * h;
  s.a += d > m ? m : d < -m ? -m : d;
  if (s.boost && s.mass <= MIN_BOOST) s.boost = false;
  const want = s.boost ? SPEED * BOOST : SPEED;
  s.spd += (want - s.spd) * Math.min(1, h * 7);
  const c = Math.cos(s.a), sn = Math.sin(s.a), dist = s.spd * h;
  s.x += c * dist; s.y += sn * dist;
  s.since += dist;
  while (s.since >= PSTEP) {
    s.since -= PSTEP;
    s.h = (s.h + 1) % PATH;
    s.px[s.h] = s.x - c * s.since; s.py[s.h] = s.y - sn * s.since;
  }
  if (s.boost) {
    const cost = BOOST_COST * h * (1 + s.mass / 900);
    s.mass -= cost;
    s.drop += cost * 0.65;
    if (s.drop >= 1.5) {
      const j = s.n - 1;
      addFood(s.sx[j] + (rnd() - 0.5) * 6, s.sy[j] + (rnd() - 0.5) * 6, s.drop, s.cols[j % s.cols.length]);
      s.drop = 0;
    }
  }
}
const active = s => s.alive && (s !== player || state === 'play');

function spawnSpot(minD) {
  let best = null;
  for (let t = 0; t < 40; t++) {
    const ang = rnd() * TAU, rr = ARENA * (0.1 + 0.6 * Math.sqrt(rnd()));
    const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr;
    best = { x, y, a: ang + (rnd() < 0.5 ? 1 : -1) * Math.PI / 2 + (rnd() - 0.5) * 0.6 };
    if (player && player.alive && Math.hypot(x - player.x, y - player.y) < minD) continue;
    if (querySegs(x, y, 170).length) continue;
    return best;
  }
  return best;
}
function botMass() { const u = rnd(); return Math.round(u < 0.6 ? 10 + rnd() * 50 : u < 0.9 ? 60 + rnd() * 90 : 150 + rnd() * 120); }
function makeBot(i, pers) {
  const p = spawnSpot(800);
  return makeSnake({ ...p, name: NAMES[i % NAMES.length], bot: true, pers, mass: botMass(), cols: botCols() });
}
function botCols() { return rnd() < 0.25 ? SKINS[2 + ((rnd() * (SKINS.length - 2)) | 0)].cols : BOT_COLS[(rnd() * BOT_COLS.length) | 0]; }
function respawnBot(s) {
  const p = spawnSpot(800);
  Object.assign(s, { x: p.x, y: p.y, a: p.a, ta: p.a, goal: p.a, mass: botMass(), cols: botCols(), alive: true, boost: false, spd: SPEED, drop: 0 });
  resetPath(s);
  layout(s);
}

// ---------- food ----------
function addFood(x, y, v, col) {
  if (food.length >= FOOD_CAP) return;
  food.push({ x, y, v, r: 3.2 + Math.min(7, Math.sqrt(v) * 1.9), c: col, ph: rnd() * TAU, eaten: false });
}
function ambientFood() {
  const ang = rnd() * TAU, rr = (ARENA - 40) * Math.sqrt(rnd());
  addFood(Math.cos(ang) * rr, Math.sin(ang) * rr, rnd() < 0.15 ? 2 : 1, FOOD_COLS[(rnd() * FOOD_COLS.length) | 0]);
}
function dropBody(s) {
  const left = FOOD_CAP - food.length;
  const count = Math.min(140, Math.round(s.n / 1.5), left);
  if (count < 1) return;
  const v = (s.mass * 0.8) / count;
  for (let k = 0; k < count; k++) {
    const j = Math.floor(k * s.n / count);
    addFood(s.sx[j] + (rnd() - 0.5) * s.r * 1.4, s.sy[j] + (rnd() - 0.5) * s.r * 1.4, v, s.cols[j % s.cols.length]);
  }
}
function eat(h) {
  for (const s of snakes) {
    if (!active(s)) continue;
    const reach = s.r + (s === player ? 44 : 32);
    const x0 = fc(s.x - reach), x1 = fc(s.x + reach), y0 = fc(s.y - reach), y1 = fc(s.y + reach);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
      const cell = fgrid[gy * FGN + gx];
      for (let k = 0; k < cell.length; k++) {
        const f = food[cell[k]];
        if (!f || f.eaten) continue;
        const dx = s.x - f.x, dy = s.y - f.y, d2 = dx * dx + dy * dy;
        const er = s.r + f.r + 2;
        if (d2 < er * er) {
          f.eaten = true;
          s.mass += f.v;
          if (s === player) ateFx(f);
        } else if (d2 < reach * reach) {
          const d = Math.sqrt(d2), pull = Math.min(d, (230 + s.spd) * h);
          f.x += dx / d * pull; f.y += dy / d * pull;
        }
      }
    }
  }
}
let lastEat = 0;
function ateFx() {
  if (simT - lastEat > 0.6) eatCombo = 0;
  lastEat = simT;
  if (eatT <= 0) {
    audio.play('tap', { pitch: 1 + Math.min(eatCombo, 10) * 0.05 });
    eatT = 0.08;
    eatCombo++;
  }
}
function compactFood() {
  let w = 0;
  for (let i = 0; i < food.length; i++) if (!food[i].eaten) food[w++] = food[i];
  food.length = w;
}

// ---------- particles and messages ----------
function burst(x, y, col, n) {
  const count = reduced() ? Math.ceil(n / 4) : n;
  for (let i = 0; i < count && parts.length < 220; i++) {
    const a = rnd() * TAU, v = 60 + rnd() * 160;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + rnd() * 0.4, t: 0, c: col });
  }
}
function say(text) { status.textContent = text; }
function feedMsg(text, col) { feed.push({ text, col, t: 0 }); if (feed.length > 3) feed.shift(); }

// ---------- deaths ----------
const deaths = [];
function collide() {
  deaths.length = 0;
  for (const s of snakes) {
    if (!active(s)) continue;
    const lim = ARENA - s.r * 0.6;
    if (s.x * s.x + s.y * s.y > lim * lim) { deaths.push(s, null); continue; }
    const q = querySegs(s.x, s.y, s.r + 30);
    for (let k = 0; k < q.length; k++) {
      const o = snakes[q[k] >> 10];
      if (o === s) continue;
      const j = q[k] & 1023;
      const dx = o.sx[j] - s.x, dy = o.sy[j] - s.y, rr = s.r * 0.72 + o.r * 0.8;
      if (dx * dx + dy * dy < rr * rr) { deaths.push(s, o); break; }
    }
  }
  for (let k = 0; k < deaths.length; k += 2) kill(deaths[k], deaths[k + 1]);
}
function onScreen(x, y) {
  return Math.abs(x - cam.x) * cam.z < W / 2 + 40 && Math.abs(y - cam.y) * cam.z < H / 2 + 40;
}
function kill(s, by) {
  if (!s.alive) return;
  s.alive = false;
  dropBody(s);
  burst(s.x, s.y, s.cols[0], 22);
  if (by) by.kills++;
  if (s === player) {
    state = 'dying';
    dyingT = 1.5;
    deathBy = by;
    endLen = Math.floor(s.mass);
    endMass = s.mass;
    if (!reduced()) shake = 1;
    audio.play('error');
    setHud(false);
    say(by ? `You crashed into ${by.name}. Length ${endLen}.` : `You hit the wall. Length ${endLen}.`);
    return;
  }
  s.respawn = 2.5 + rnd() * 3;
  if (by && by === player && state === 'play') {
    kills++;
    audio.play('coin');
    feedMsg(`${s.name} crashed into you`, '#FFD84D');
    say(`${s.name} crashed into you. ${kills} ${kills === 1 ? 'crash' : 'crashes'} caused.`);
    if (!reduced()) shake = Math.max(shake, 0.35);
  } else if (state === 'play' && onScreen(s.x, s.y)) {
    audio.play('pop', { pitch: 0.7 });
  }
}

// ---------- bots ----------
const OFFS = [-2, -1.3, -0.8, -0.4, 0.4, 0.8, 1.3, 2];
function danger(s, ang, L) {
  const c = Math.cos(ang), sn = Math.sin(ang);
  let d = 0;
  for (let k = 1; k <= 3; k++) {
    const t = L * k / 3, px = s.x + c * t, py = s.y + sn * t, w = 4 - k;
    const lim = ARENA - s.r * 1.5;
    if (px * px + py * py > lim * lim) { d += w * 3; continue; }
    const rad = s.r + 26;
    const q = querySegs(px, py, rad + 26);
    for (let i = 0; i < q.length; i++) {
      const o = snakes[q[i] >> 10];
      if (o === s) continue;
      const j = q[i] & 1023, dx = o.sx[j] - px, dy = o.sy[j] - py, rr = rad + o.r * 0.6;
      if (dx * dx + dy * dy < rr * rr) { d += w; break; }
    }
  }
  return d;
}
function think(s) {
  const P = s.pers;
  s.think = (P === 'greedy' ? 0.17 : P === 'hunter' ? 0.12 : 0.1) + rnd() * 0.06;
  let gx = null, gy = 0, wantBoost = false;
  // hunters: get in front of a nearby snake, the player first
  // (they give up after a while, and leave a new player alone for the first seconds)
  s.hunt -= s.think;
  if (s.hunt < -4) s.hunt = 5 + rnd() * 4;
  if (P === 'hunter' && s.mass > 18 && s.hunt > 0) {
    let best = null, bd = 560;
    for (const o of snakes) {
      if (o === s || !active(o)) continue;
      let d = Math.hypot(o.x - s.x, o.y - s.y);
      if (o === player) { if (roundT < 12) continue; d *= MODES[mode].playerBias; }
      else if (o.mass > s.mass * 1.6) continue;
      else d *= 1.4;
      if (d < bd) { bd = d; best = o; }
    }
    if (best) {
      const d = Math.hypot(best.x - s.x, best.y - s.y), lead = 70 + d * 0.55;
      gx = best.x + Math.cos(best.a) * lead; gy = best.y + Math.sin(best.a) * lead;
      wantBoost = d < 360 && s.mass > 30 && rnd() < 0.7;
    }
  }
  // cowards: run from bigger heads
  if (P === 'coward') {
    let fx = 0, fy = 0;
    for (const o of snakes) {
      if (o === s || !active(o) || o.mass < s.mass * 0.7) continue;
      const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy);
      if (d < 260 && d > 0) { fx += dx / d * (260 - d); fy += dy / d * (260 - d); }
    }
    if (fx || fy) { gx = s.x + fx; gy = s.y + fy; wantBoost = s.mass > 40 && rnd() < 0.3; }
  }
  // everybody: food
  if (gx === null) {
    const R = 300, x0 = fc(s.x - R), x1 = fc(s.x + R), y0 = fc(s.y - R), y1 = fc(s.y + R);
    let best = null, bs = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const cell = fgrid[cy * FGN + cx];
      for (let k = 0; k < cell.length; k++) {
        const f = food[cell[k]];
        if (!f || f.eaten) continue;
        const dx = f.x - s.x, dy = f.y - s.y, d = Math.hypot(dx, dy);
        if (d > R) continue;
        const front = 1 + 0.7 * Math.cos(angDiff(Math.atan2(dy, dx), s.a));
        const score = f.v * front / (d + 30);
        if (score > bs) { bs = score; best = f; }
      }
    }
    if (best) {
      gx = best.x; gy = best.y;
      wantBoost = P === 'greedy' && best.v >= 3 && s.mass > 40 && rnd() < 0.5;
    }
  }
  let desired;
  if (gx === null) {
    const dc = Math.hypot(s.x, s.y);
    desired = dc > ARENA * 0.7 ? Math.atan2(-s.y, -s.x) + (rnd() - 0.5) : s.a + (rnd() - 0.5) * 0.9;
  } else desired = Math.atan2(gy - s.y, gx - s.x);
  // look ahead and steer clear of bodies and the wall (sometimes they miss it)
  const miss = P === 'greedy' ? 0.05 : P === 'hunter' ? 0.03 : 0.01;
  s.careless = rnd() < miss;
  s.goal = desired;
  s.boost = wantBoost && s.mass > MIN_BOOST + 6;
  avoid(s);
}
// runs often: keep the goal unless the way there is blocked
function avoid(s) {
  s.safe = 0.05;
  let desired = s.goal;
  if (!s.careless) {
    const P = s.pers;
    const L = (P === 'coward' ? 150 : P === 'greedy' ? 100 : 120) + s.r * 3 + (s.boost ? 70 : 0);
    const d0 = danger(s, desired, L);
    if (d0 > 0) {
      let best = desired, bsc = d0 * 10, side = 0;
      for (const off of OFFS) {
        // stick to the side picked last time, so it does not dither into the obstacle
        const a = s.a + off, dd = danger(s, a, L), scv = dd * 10 + Math.abs(angDiff(a, desired)) * 0.8 + (s.side && Math.sign(off) !== s.side ? 2 : 0);
        if (scv < bsc) { bsc = scv; best = a; side = Math.sign(off); }
      }
      desired = best;
      s.side = side || s.side;
      if (d0 >= 3 && P !== 'hunter') s.boost = false;
    } else s.side = 0;
  }
  s.ta = desired;
}

// ---------- input ----------
let pointer = null, steerMode = 'pointer', steerId = null;
let keyL = false, keyR = false, keyBoost = false, ptrBoost = false, btnBoost = false;
const boostTouches = new Set();
let touchUI = matchMedia('(pointer: coarse)').matches;
function releaseInputs() {
  keyL = keyR = keyBoost = ptrBoost = btnBoost = false;
  boostTouches.clear(); steerId = null;
  boostBtn.classList.remove('on');
}
function useTouch() { if (!touchUI) { touchUI = true; if (state === 'play') boostBtn.hidden = false; } }

input.attach(canvas, {
  onDragStart(p) {
    if (state !== 'play') return true;
    if (p.type === 'mouse') { ptrBoost = true; pointer = p; steerMode = 'pointer'; return true; }
    useTouch();
    if (steerId == null) { steerId = p.id; pointer = p; steerMode = 'pointer'; } else boostTouches.add(p.id);
    return true;
  },
  onDragMove(p) { if (p.type === 'mouse' || p.id === steerId) { pointer = p; steerMode = 'pointer'; } },
  onDragEnd(p) {
    if (p.type === 'mouse') ptrBoost = false;
    else if (p.id === steerId) steerId = null;
    else boostTouches.delete(p.id);
  },
  onHover(p) { pointer = p; steerMode = 'pointer'; }
});
const boostOn = e => { e.preventDefault(); btnBoost = true; boostBtn.classList.add('on'); };
const boostOff = () => { btnBoost = false; boostBtn.classList.remove('on'); };
boostBtn.addEventListener('pointerdown', boostOn);
boostBtn.addEventListener('pointerup', boostOff);
boostBtn.addEventListener('pointercancel', boostOff);
boostBtn.addEventListener('pointerleave', boostOff);
boostBtn.addEventListener('contextmenu', e => e.preventDefault());
pauseBtn.addEventListener('click', openPause);

input.keys({
  onKey(name) {
    if (state === 'menu' || state === 'over') {
      if (name === 'action') { closePanel(); start(mode); }
      return;
    }
    if (state !== 'play') return;
    if (name === 'left') { keyL = true; steerMode = 'keys'; }
    else if (name === 'right') { keyR = true; steerMode = 'keys'; }
    else if (name === 'action' || name === 'up') keyBoost = true;
    else if (name === 'pause' || name === 'back') openPause();
  },
  onKeyUp(name) {
    if (name === 'left') keyL = false;
    else if (name === 'right') keyR = false;
    else if (name === 'action' || name === 'up') keyBoost = false;
  }
});

function steerPlayer() {
  const p = player;
  if (keyL || keyR) p.ta = p.a + (keyR ? 1 : 0) - (keyL ? 1 : 0);
  else if (steerMode === 'keys') p.ta = p.a;
  else if (pointer) {
    const hx = (p.x - cam.x) * cam.z + W / 2, hy = (p.y - cam.y) * cam.z + H / 2;
    const dx = pointer.x - hx, dy = pointer.y - hy;
    if (dx * dx + dy * dy > 64) p.ta = Math.atan2(dy, dx);
  }
  const want = keyBoost || ptrBoost || btnBoost || boostTouches.size > 0;
  if (want && !p.boost && p.mass > MIN_BOOST) audio.play('move');
  p.boost = want && p.mass > MIN_BOOST;
}

// ---------- round flow ----------
function setupWorld(withPlayer) {
  snakes = []; food = []; parts = []; feed = []; player = null;
  for (const c of sUsed) sgrid[c].length = 0;
  sUsed.length = 0;
  const m = MODES[mode];
  if (withPlayer) {
    const a = rnd() * TAU;
    player = makeSnake({ x: Math.cos(a) * 200, y: Math.sin(a) * 200, a: a + Math.PI / 2, name: 'You', mass: 10, cols: skinOf(save.skin).cols });
    snakes.push(player);
    buildSegGrid();
  }
  const names = [...NAMES].sort(() => rnd() - 0.5);
  for (let i = 0; i < m.bots; i++) {
    const b = makeBot(0, m.pers[i % m.pers.length]);
    b.name = names[i % names.length];
    snakes.push(b);
    buildSegGrid();
  }
  for (let i = 0; i < FOOD_AMBIENT; i++) ambientFood();
  buildFoodGrid();
  if (player) { cam.x = player.x; cam.y = player.y; }
}

function start(m = mode) {
  closePanel();
  lifecycle.resume('menu');
  mode = m;
  roundId++;
  releaseInputs();
  setupWorld(true);
  state = 'play';
  tLeft = ROUND; roundT = 0; kills = 0; dyingT = 0; endLen = 0; deathBy = null; shake = 0;
  nextMile = 100; warned.clear(); hintT = 6;
  steerMode = 'pointer'; pointer = null;
  cam.z = zoomFor(player.r);
  setHud(true);
  sdk.start(mode);
  audio.play('level');
  say(`Round started. ${fmtTime(ROUND)} on the clock. Length 10.`);
}

function setHud(on) {
  pauseBtn.hidden = !on;
  boostBtn.hidden = !(on && touchUI);
  if (!on) releaseInputs();
}

function rankOf(mass) {
  let r = 1;
  for (const s of snakes) if (s !== player && s.alive && s.mass > mass) r++;
  return r;
}

async function finish(died, quit = false) {
  if (state === 'over') return;
  const id = roundId;
  state = 'over';
  closePanel();
  setHud(false);
  const len = died ? endLen : Math.floor(player.mass);
  const rank = rankOf(died ? endMass : player.mass), total = snakes.length;
  const won = !died && rank === 1;
  audio.play(died ? 'lose' : won ? 'win' : 'level');
  const prevBest = save.best;
  const newSkins = SKINS.filter(k => k.need > prevBest && k.need <= len);
  save.best = Math.max(save.best, len);
  save.rounds++;
  sdk.store.write('save', save);
  const xp = Math.min(60, Math.round(5 + len / 25 + kills * 3 + (won ? 10 : 0)));
  say(`${died ? 'Out' : quit ? 'Round over' : 'Time up'}. Length ${len}, rank ${rank} of ${total}.${newSkins.length ? ` New skin: ${newSkins.map(k => k.name).join(', ')}.` : ''}`);
  const result = await sdk.over({ mode, score: len, xp, won, note: `Best length ${save.best}` });
  if (id !== roundId || state !== 'over') return;
  const extra = [{ label: 'Menu', onClick: menu }];
  gameOver(sdk, {
    title: died ? (deathBy ? `Crashed into ${deathBy.name}` : 'Hit the wall') : won ? 'Longest snake' : quit ? 'Round over' : 'Time up',
    scoreLabel: 'Length',
    score: len,
    result,
    won,
    stats: [['Rank', `${rank}/${total}`], ['Takedowns', kills], ['Time', fmtTime(roundT)]],
    onAgain: () => start(mode),
    extra
  });
  if (newSkins.length) {
    const box = root.querySelector('.gm-panel');
    if (box) box.insertBefore(el('p', { class: 'sa-pick' }, `New skin unlocked: ${newSkins.map(k => k.name).join(', ')}`), box.children[1]);
  }
}

function openPause() {
  if (state !== 'play' || isPanelOpen()) return;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  releaseInputs();
  lifecycle.pause('menu');
  panel({
    title: 'Paused',
    body: [el('p', {}, `Length ${Math.floor(player.mass)} · ${fmtTime(tLeft)} left`)],
    buttons: [
      { label: 'Resume', primary: true, onClick: resumeGame },
      { label: 'End round', onClick: () => { lifecycle.resume('menu'); finish(false, true); } }
    ],
    onEscape: resumeGame
  });
}
function resumeGame() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  lifecycle.resume('menu');
}

function menu() {
  state = 'menu';
  setHud(false);
  lifecycle.resume('menu');
  if (!snakes.length || player) setupWorld(false);
  const pick = el('p', { class: 'sa-pick', 'aria-live': 'polite' });
  const btns = [];
  const showPick = s => { pick.textContent = unlocked(s) ? `Skin: ${s.name}` : `${s.name}: reach length ${s.need} to unlock`; };
  for (const s of SKINS) {
    const open = unlocked(s);
    const b = el('button', {
      type: 'button', class: 'gm-btn sa-skin',
      'aria-pressed': String(save.skin === s.id),
      'aria-label': open ? `${s.name} skin` : `${s.name} skin, locked: reach length ${s.need}`,
      'aria-disabled': open ? null : 'true',
      style: open ? { background: `linear-gradient(90deg, ${s.cols.map((c, i) => `${c} ${Math.round(i / s.cols.length * 100)}% ${Math.round((i + 1) / s.cols.length * 100)}%`).join(', ')})` } : null,
      onclick: () => {
        showPick(s);
        if (!unlocked(s)) { audio.play('error'); return; }
        save.skin = s.id;
        sdk.store.write('save', save);
        for (const x of btns) x.setAttribute('aria-pressed', String(x === b));
        audio.play('tap');
      }
    }, open ? '' : String(s.need));
    btns.push(b);
  }
  showPick(skinOf(save.skin));
  panel({
    title: 'Slither Arena',
    body: [
      el('p', {}, 'Eat dots to grow. Hit another snake and you are out. Be the longest when the 3 minutes end.'),
      el('div', { class: 'sa-skins', role: 'group', 'aria-label': 'Skins' }, btns),
      pick,
      save.best ? el('p', {}, `Best length ${save.best}`) : null
    ],
    buttons: [
      { label: 'Play', primary: true, onClick: () => start('classic') },
      { label: 'Hunter swarm', onClick: () => start('swarm') }
    ]
  });
}

sdk.onRestart(() => { closePanel(); start(mode); });
lifecycle.onPause(releaseInputs);

// ---------- simulation ----------
function step(h) {
  simT += h;
  if (player && player.alive && state === 'play') steerPlayer();
  for (const s of snakes) {
    if (!s.alive) {
      if (s.bot) { s.respawn -= h; if (s.respawn <= 0) respawnBot(s); }
      continue;
    }
    if (s.bot) { s.think -= h; s.safe -= h; if (s.think <= 0) think(s); else if (s.safe <= 0) avoid(s); }
    if (active(s)) move(s, h);
  }
  for (const s of snakes) if (s.alive) layout(s);
  buildSegGrid();
  collide();
  eat(h);
  compactFood();
  for (let i = 0; i < 4 && food.length < FOOD_AMBIENT; i++) ambientFood();
  buildFoodGrid();
}

function zoomFor(r) { return clamp(Math.sqrt(W * H) / (760 + (r - 10) * 30), 0.36, 1.35); }

const WARN = [[120, '2 minutes left'], [60, '1 minute left'], [30, '30 seconds left'], [10, '10 seconds left']];
function frame(dt) {
  eatT -= dt;
  // camera
  let tgt = null;
  if (player && player.alive) tgt = player;
  else if (state === 'menu') { for (const s of snakes) if (s.alive && (!tgt || s.mass > tgt.mass)) tgt = s; }
  if (tgt) {
    const k = Math.min(1, dt * (state === 'menu' ? 1.5 : 9));
    cam.x += (tgt.x - cam.x) * k; cam.y += (tgt.y - cam.y) * k;
  }
  const zt = zoomFor(tgt ? tgt.r : 14) * (state === 'menu' ? 0.8 : 1);
  cam.z += (zt - cam.z) * Math.min(1, dt * 1.5);
  shake = Math.max(0, shake - dt * 2.5);
  // particles and messages
  for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
  parts = parts.filter(p => p.t < p.life);
  for (const f of feed) f.t += dt;
  feed = feed.filter(f => f.t < 3);
  hintT = Math.max(0, hintT - dt);
  board.length = 0;
  for (const s of snakes) if (s.alive) board.push(s);
  board.sort((a, b) => b.mass - a.mass);
  if (state === 'play') {
    roundT += dt;
    tLeft -= dt;
    for (const [t, msg] of WARN) {
      if (tLeft <= t && !warned.has(t)) { warned.add(t); say(msg); feedMsg(msg, theme.color('text')); if (t <= 10) audio.play('tap', { pitch: 0.8 }); }
    }
    const len = Math.floor(player.mass);
    if (len >= nextMile) { say(`Length ${nextMile}`); feedMsg(`Length ${nextMile}`, '#7CF0A0'); audio.play('pop'); nextMile += 100; }
    if (tLeft <= 0) { tLeft = 0; finish(false); }
  } else if (state === 'dying') {
    dyingT -= dt;
    if (dyingT <= 0) finish(true);
  }
}

sdk.loop(dt => {
  if (dt > 0) {
    const n = Math.ceil(dt / 0.025), h = dt / n;
    for (let i = 0; i < n; i++) step(h);
    frame(dt);
  }
  draw();
  // state on the root element for automated checks (no globals)
  root.dataset.state = state;
  root.dataset.len = player ? String(player.alive ? Math.floor(player.mass) : endLen) : '0';
});
theme.onThemeChange(draw);

// ---------- drawing ----------
function drawSnake(s, vx0, vx1, vy0, vy1) {
  const { sx, sy, n, r, cols } = s;
  if (s.boost) {
    ctx.globalAlpha = 0.3;
    const g = glow(cols[0]), R = r * 2.3;
    for (let i = n - 1; i >= 0; i -= 2) {
      const x = sx[i], y = sy[i];
      if (x < vx0 - R || x > vx1 + R || y < vy0 - R || y > vy1 + R) continue;
      ctx.drawImage(g, x - R, y - R, R * 2, R * 2);
    }
    ctx.globalAlpha = 1;
  }
  for (let i = n - 1; i >= 0; i--) {
    const x = sx[i], y = sy[i];
    if (x < vx0 - r || x > vx1 + r || y < vy0 - r || y > vy1 + r) continue;
    const tail = n - 1 - i;
    const rr = i === 0 ? r * 1.1 : tail < 5 ? r * (0.6 + tail * 0.08) : r;
    ctx.drawImage(ball(cols[i % cols.length]), x - rr, y - rr, rr * 2, rr * 2);
  }
  // eyes
  const c = Math.cos(s.a), sn = Math.sin(s.a);
  const look = s === player ? s.ta : s.a, lc = Math.cos(look), ls = Math.sin(look);
  for (const side of [-1, 1]) {
    const ex = s.x + c * r * 0.32 - sn * side * r * 0.48, ey = s.y + sn * r * 0.32 + c * side * r * 0.48;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex, ey, r * 0.36, 0, TAU); ctx.fill();
    ctx.fillStyle = '#140A26';
    ctx.beginPath(); ctx.arc(ex + lc * r * 0.14, ey + ls * r * 0.14, r * 0.19, 0, TAU); ctx.fill();
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function draw() {
  if (!W) return;
  const rm = reduced();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('ink');
  ctx.fillRect(0, 0, W, H);
  const z = cam.z;
  let ox = 0, oy = 0;
  if (shake > 0 && !rm) { ox = (rnd() - 0.5) * shake * 12; oy = (rnd() - 0.5) * shake * 12; }
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z + ox), dpr * (H / 2 - cam.y * z + oy));
  const hw = W / 2 / z, hh = H / 2 / z;
  const vx0 = cam.x - hw, vx1 = cam.x + hw, vy0 = cam.y - hh, vy1 = cam.y + hh;

  // arena floor and grid
  ctx.fillStyle = theme.color('bg');
  ctx.beginPath(); ctx.arc(0, 0, ARENA, 0, TAU); ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = theme.color('line');
  ctx.lineWidth = 2;
  ctx.beginPath();
  const G = 96;
  for (let x = Math.floor(vx0 / G) * G; x <= vx1; x += G) { ctx.moveTo(x, vy0); ctx.lineTo(x, vy1); }
  for (let y = Math.floor(vy0 / G) * G; y <= vy1; y += G) { ctx.moveTo(vx0, y); ctx.lineTo(vx1, y); }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = theme.color('accent-2');
  ctx.lineWidth = 12;
  ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.arc(0, 0, ARENA + 6, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 1;

  // food
  for (const f of food) {
    if (f.x < vx0 - 20 || f.x > vx1 + 20 || f.y < vy0 - 20 || f.y > vy1 + 20) continue;
    const R = f.r * 2.6 * (rm ? 1 : 1 + 0.16 * Math.sin(simT * 4 + f.ph));
    ctx.drawImage(glow(f.c), f.x - R, f.y - R, R * 2, R * 2);
  }
  // snakes, the player on top
  for (const s of snakes) if (s.alive && s !== player) drawSnake(s, vx0, vx1, vy0, vy1);
  if (player && player.alive) drawSnake(player, vx0, vx1, vy0, vy1);
  // names
  ctx.font = `700 ${12 / z}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.color('text');
  ctx.globalAlpha = 0.8;
  for (const s of snakes) {
    if (!s.alive || s === player || s.x < vx0 || s.x > vx1 || s.y < vy0 || s.y > vy1) continue;
    ctx.fillText(s.name, s.x, s.y - s.r - 8 / z);
  }
  ctx.globalAlpha = 1;
  // particles
  for (const p of parts) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state !== 'menu' && player) drawHud();
}

function drawHud() {
  const small = W < 520;
  const text = theme.color('text'), ink = theme.color('ink');
  // length, beside the pause button
  const len = player.alive ? Math.floor(player.mass) : endLen;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = theme.color('muted');
  ctx.font = '700 10px "IBM Plex Mono", monospace';
  ctx.fillText('LENGTH', 62, 10);
  ctx.fillStyle = text;
  ctx.font = `${small ? 18 : 22}px Bungee, sans-serif`;
  ctx.fillText(String(len), 62, 22);
  // clock
  ctx.textAlign = 'center';
  ctx.font = `${small ? 18 : 24}px Bungee, sans-serif`;
  ctx.fillStyle = tLeft <= 10 ? theme.color('accent-2') : text;
  const tx = small ? W / 2 - 4 : W / 2;
  ctx.fillText(fmtTime(tLeft), tx, 12);
  // messages under the clock
  ctx.font = `700 ${small ? 12 : 14}px "IBM Plex Mono", monospace`;
  feed.forEach((f, i) => {
    ctx.globalAlpha = Math.min(1, 3 - f.t);
    ctx.fillStyle = f.col;
    ctx.fillText(f.text, W / 2, (small ? 128 : 48) + i * 18);
  });
  ctx.globalAlpha = 1;
  // leaderboard
  const bw = small ? 124 : 172, lh = small ? 15 : 18, rows = Math.min(5, board.length);
  const pr = board.indexOf(player);
  const extraRow = pr >= rows || (pr < 0 && player);
  const bh = 10 + (rows + (extraRow ? 1 : 0)) * lh;
  const bx = W - bw - 8, by = 8;
  ctx.globalAlpha = 0.72; ctx.fillStyle = ink; roundRect(bx, by, bw, bh, 8); ctx.fill(); ctx.globalAlpha = 1;
  ctx.font = `700 ${small ? 11 : 13}px "IBM Plex Mono", monospace`;
  const row = (i, s, rank) => {
    const y = by + 6 + i * lh;
    const me = s === player;
    ctx.fillStyle = me ? theme.color('gold') : text;
    ctx.textAlign = 'left';
    const nm = me ? 'You' : s.name.slice(0, small ? 7 : 10);
    ctx.fillText(`${rank}. ${nm}`, bx + 8, y);
    ctx.textAlign = 'right';
    ctx.fillText(String(me && !s.alive ? endLen : Math.floor(s.mass)), bx + bw - 8, y);
  };
  for (let i = 0; i < rows; i++) row(i, board[i], i + 1);
  if (extraRow) row(rows, player, pr >= 0 ? pr + 1 : rankOf(endMass));
  // mini-map
  const mr = clamp(Math.min(W, H) * 0.1, 32, 58);
  const mx = W - mr - 10, my = H - mr - 10, k = mr / ARENA;
  ctx.globalAlpha = 0.75; ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = theme.color('accent-2'); ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = theme.color('muted');
  for (const s of snakes) {
    if (!s.alive || s === player) continue;
    const r = s.mass > 200 ? 2.4 : 1.5;
    ctx.fillRect(mx + s.x * k - r / 2, my + s.y * k - r / 2, r, r);
  }
  if (player.alive) {
    ctx.fillStyle = theme.color('gold');
    ctx.beginPath(); ctx.arc(mx + player.x * k, my + player.y * k, 3.2, 0, TAU); ctx.fill();
  }
  // a short hint at the start
  if (hintT > 0 && state === 'play') {
    ctx.globalAlpha = Math.min(1, hintT);
    ctx.textAlign = 'center';
    ctx.fillStyle = text;
    ctx.font = `700 ${small ? 12 : 14}px "IBM Plex Mono", monospace`;
    const hy = H - (small ? 120 : 40);
    if (touchUI) { ctx.fillText('Touch to steer.', W / 2, hy); ctx.fillText('Hold Boost to speed up.', W / 2, hy + 18); }
    else ctx.fillText('Steer with the mouse or arrows. Hold click or Space to boost.', W / 2, hy);
    ctx.globalAlpha = 1;
  }
  ctx.textBaseline = 'alphabetic';
}

resize();
menu();
