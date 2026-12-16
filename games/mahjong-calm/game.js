// Mahjong Calm: match pairs of free tiles until the stack is gone. Every board can be cleared.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, el } from '../shared/game-ui.js';
import { LAYOUTS, prepare, isFree, kindPairs, deal, freePairs, solveFirst } from './board.js';
import { SETS, SET_ORDER } from './tiles.js';

const sdk = initGame('mahjong-calm');
const { audio, input, theme } = sdk;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const statusEl = $('status'), tipEl = $('tip'), hudA = $('hudA'), hudB = $('hudB');
const dailyUrl = new URLSearchParams(location.search).has('daily');
const reduced = () => theme.reducedMotion();

const settings = Object.assign({ layout: 'garden', set: 'classic', mode: 'zen' }, sdk.store.read('settings', {}));
const saveSettings = () => sdk.store.write('settings', settings);
const prepared = new Map(LAYOUTS.map(L => [L.id, prepare(L)]));

// ---------- game state ----------
let B = null;           // { layout, P, T, set, mode, kinds, alive, isDaily }
let mode = 'menu';      // menu | play | won | over
let sel = null, cursor = null, kbd = false;
let hintPair = null, hintUntil = 0;
let undoStack = [];
let pairs = 0, shuffles = 0, hints = 0, time = 0, started = false, lastSec = -1;
let streak = 0, lastMatch = -10;
let clock = 0, winT = 0;
let fades = [];          // removed tiles fading out: { i, t }
let shakes = new Map();  // tile -> time left
let flipT = 1;           // shuffle animation
let petals = [];
let W = 0, H = 0, dpr = 1, G = null; // G: geometry
let dirty = true;
const faceCache = new Map();
let cacheKey = '';

const fmt = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function announce(t) { statusEl.textContent = ''; statusEl.textContent = t; }
const tilesLeft = () => (B ? B.alive.reduce((a, b) => a + b, 0) : 0);
const timeLimit = () => (B ? Math.round(B.T.length / 2 * 6) : 0);
const label = i => SETS[B.set].label(B.kinds[i]);

// ---------- sizing ----------
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = canvas.clientWidth || innerWidth;
  H = canvas.clientHeight || innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  geometry();
  dirty = true;
}
addEventListener('resize', resize);

function geometry() {
  if (!B) { G = null; return; }
  const bx = B.P.box;
  const spanX = (bx.maxX - bx.minX) / 2, spanY = (bx.maxY - bx.minY) / 2, Z = bx.maxZ;
  const m = Math.max(6, Math.min(W, H) * 0.03);
  const AR = 1.28, D = 0.1, TH = 0.1;
  const w = Math.max(14, Math.min((W - 2 * m) / (spanX + TH + Z * D), (H - 2 * m) / (spanY * AR + TH + Z * D), 80));
  const h = w * AR, d = w * D, th = w * TH;
  const bw = spanX * w + th + Z * d, bh = spanY * h + th + Z * d;
  const ox = (W - bw) / 2 + Z * d, oy = (H - bh) / 2 + Z * d;
  G = { w, h, d, th, ox, oy };
  const key = `${B.set}|${w.toFixed(2)}|${dpr}`;
  if (cacheKey !== key) { faceCache.clear(); cacheKey = key; }
}
function tilePos(i) {
  const t = B.T[i], bx = B.P.box;
  return { x: G.ox + (t.x - bx.minX) / 2 * G.w - t.z * G.d, y: G.oy + (t.y - bx.minY) / 2 * G.h - t.z * G.d };
}

// ---------- drawing ----------
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function face(kind) {
  let img = faceCache.get(kind);
  if (img) return img;
  const { w, h } = G;
  img = document.createElement('canvas');
  img.width = Math.ceil(w * dpr); img.height = Math.ceil(h * dpr);
  const c = img.getContext('2d');
  c.scale(dpr, dpr);
  const r = Math.max(3, w * 0.12);
  const gr = c.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, '#FFFBF1'); gr.addColorStop(1, '#F1E8D6');
  rr(c, 0.5, 0.5, w - 1, h - 1, r);
  c.fillStyle = gr; c.fill();
  c.lineWidth = 1; c.strokeStyle = 'rgba(60,40,20,0.35)'; c.stroke();
  const s = Math.min(w * 0.94, h * 0.76);
  c.save();
  c.translate((w - s) / 2, (h - s) / 2);
  c.scale(s / 100, s / 100);
  SETS[B.set].draw(c, kind);
  c.restore();
  faceCache.set(kind, img);
  return img;
}

function drawTile(i, alpha = 1, lift = 0) {
  const p = tilePos(i), { w, h, th } = G;
  let x = p.x, y = p.y - lift;
  const sh = shakes.get(i);
  if (sh) x += Math.sin(sh * 50) * 3 * (sh / 0.3);
  const r = Math.max(3, w * 0.12);
  ctx.globalAlpha = alpha;
  if (B.T[i].z > 0) { rr(ctx, x + th * 2.2, y + th * 2.4, w, h, r); ctx.fillStyle = 'rgba(10,4,25,0.28)'; ctx.fill(); }
  // the tile's body: a darker slab under the face
  rr(ctx, x + th, y + th, w, h, r);
  ctx.fillStyle = '#B79E78'; ctx.fill();
  rr(ctx, x + th * 0.5, y + th * 0.5, w, h, r);
  ctx.fillStyle = '#D8C5A2'; ctx.fill();
  const free = B.alive[i] && isFree(B.T, B.alive, i);
  if (flipT < 1) {
    const sx = Math.abs(1 - 2 * flipT);
    ctx.save(); ctx.translate(x + w / 2, y); ctx.scale(Math.max(0.03, sx), 1);
    ctx.drawImage(face(B.kinds[i]), -w / 2, 0, w, h);
    ctx.restore();
  } else ctx.drawImage(face(B.kinds[i]), x, y, w, h);
  if (B.alive[i] && !free) { rr(ctx, x, y, w, h, r); ctx.fillStyle = 'rgba(30,14,60,0.26)'; ctx.fill(); }
  if (sel === i) {
    rr(ctx, x, y, w, h, r); ctx.fillStyle = 'rgba(99,222,247,0.28)'; ctx.fill();
    rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, r + 1); ctx.lineWidth = 3; ctx.strokeStyle = theme.color('accent'); ctx.stroke();
  }
  if (hintPair && clock < hintUntil && (hintPair[0] === i || hintPair[1] === i)) {
    ctx.globalAlpha = alpha * (reduced() ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(clock * 3)));
    rr(ctx, x - 2, y - 2, w + 4, h + 4, r + 2); ctx.lineWidth = 3.5; ctx.strokeStyle = theme.color('gold'); ctx.stroke();
    ctx.globalAlpha = alpha;
  }
  if (kbd && cursor === i) {
    ctx.setLineDash([6, 4]);
    rr(ctx, x - 3, y - 3, w + 6, h + 6, r + 3); ctx.lineWidth = 2.5; ctx.strokeStyle = theme.color('bright'); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  if (!W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('bg');
  ctx.fillRect(0, 0, W, H);
  const gr = ctx.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, Math.max(W, H) * 0.75);
  gr.addColorStop(0, 'rgba(255,158,196,0.10)');
  gr.addColorStop(0.55, 'rgba(99,222,247,0.04)');
  gr.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);
  if (!B || !G) return;
  for (const i of B.P.order) if (B.alive[i]) drawTile(i);
  for (const f of fades) drawTile(f.i, 1 - f.t, f.t * G.h * 0.5);
  if (mode === 'won') {
    for (const p of petals) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.55, p.a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = Math.min(1, winT * 1.5);
    ctx.fillStyle = theme.color('gold');
    ctx.font = `400 ${Math.round(Math.min(W, H) * 0.08)}px "Bungee", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Board clear', W / 2, H / 2);
    ctx.globalAlpha = 1;
  }
}

// ---------- loop ----------
sdk.loop(dt => {
  clock += dt;
  let anim = false;
  if (B && mode === 'play' && started && !isPanelOpen()) {
    time += dt;
    const s = Math.floor(time);
    if (s !== lastSec) { lastSec = s; hud(); if (B.mode === 'timed' && time >= timeLimit()) timeUp(); }
  }
  if (fades.length) { for (const f of fades) f.t += dt / 0.35; fades = fades.filter(f => f.t < 1); anim = true; }
  if (shakes.size) { for (const [i, t] of shakes) { if (t - dt <= 0) shakes.delete(i); else shakes.set(i, t - dt); } anim = true; }
  if (flipT < 1) { flipT = Math.min(1, flipT + dt / 0.35); anim = true; }
  if (hintPair && clock < hintUntil + 0.1) anim = true;
  if (mode === 'won') {
    winT += dt;
    if (!reduced() && !(isPanelOpen() && winT > 5)) {
      for (const p of petals) { p.x += (p.vx + Math.sin(clock * 1.5 + p.ph) * 12) * dt; p.y += p.vy * dt; p.a += p.va * dt; p.life -= dt * 0.25; }
      anim = true;
    }
  }
  if (anim || dirty) { draw(); dirty = false; }
});

// ---------- HUD ----------
function hud() {
  if (!B) { hudA.textContent = 'Mahjong Calm'; hudB.textContent = ' '; return; }
  const left = tilesLeft() / 2;
  hudA.textContent = `${left} ${left === 1 ? 'pair' : 'pairs'} left`;
  const name = `${B.layout.name} · ${SETS[B.set].name}`;
  if (B.mode === 'timed') hudB.textContent = `${fmt(timeLimit() - time)} left · ${name}`;
  else if (B.isDaily) hudB.textContent = `Daily · ${fmt(time)}`;
  else hudB.textContent = `Zen · ${name}`;
  $('bUndo').disabled = !undoStack.length || mode !== 'play';
}

let tipCancel = null;
function tip(text, ms = 4000) {
  tipEl.textContent = text;
  tipEl.classList.add('on');
  announce(text);
  if (tipCancel) tipCancel();
  tipCancel = sdk.timer(() => tipEl.classList.remove('on'), ms);
}
const hideTip = () => tipEl.classList.remove('on');

// ---------- sounds: soft sine tones ----------
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
const soft = (f, o = {}) => audio.tone(f, { type: 'sine', vol: 0.22, dur: 0.3, ...o });
const sSelect = () => soft(660, { vol: 0.12, dur: 0.12 });
const sBlocked = () => soft(196, { vol: 0.14, dur: 0.18 });
function sMatch() {
  const f = PENTA[Math.min(PENTA.length - 1, streak)];
  soft(f, { dur: 0.4 }); soft(f * 1.5, { vol: 0.1, dur: 0.5, delay: 0.06 });
}
const sShuffle = () => soft(392, { slide: 784, dur: 0.35, vol: 0.14 });
function sWin() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => soft(f, { delay: k * 0.12, dur: 0.6, vol: 0.18 })); }

// ---------- starting a board ----------
function newBoard({ layoutId, set, gmode, isDaily }) {
  closePanel(); hideTip();
  const r = isDaily ? sdk.dailyRng() : sdk.rng(Date.now() ^ Math.floor(Math.random() * 1e9));
  if (isDaily) { layoutId = LAYOUTS[r.int(LAYOUTS.length)].id; set = SET_ORDER[r.int(SET_ORDER.length)]; gmode = 'zen'; }
  if (layoutId === 'random') layoutId = LAYOUTS[r.int(LAYOUTS.length)].id;
  const P = prepared.get(layoutId);
  const layout = LAYOUTS.find(L => L.id === layoutId);
  const idx = P.T.map(t => t.i);
  let kinds = null;
  for (let k = 0; k < 20 && !kinds; k++) kinds = deal(P.T, idx, kindPairs(idx.length / 2, SETS[set].count, r), r);
  if (!kinds) { kinds = new Int16Array(idx.length); idx.forEach((i, n) => { kinds[i] = Math.floor(n / 2) % SETS[set].count; }); }
  B = { layout, P, T: P.T, set, mode: gmode, kinds, alive: new Uint8Array(P.T.length).fill(1), isDaily };
  sel = null; cursor = null; hintPair = null; undoStack = []; fades = []; shakes.clear(); petals = [];
  pairs = 0; shuffles = 0; hints = 0; time = 0; lastSec = -1; started = false; streak = 0; winT = 0;
  flipT = reduced() ? 1 : 0;
  mode = 'play';
  geometry();
  sdk.start(isDaily ? 'daily' : gmode);
  hud(); save(); dirty = true;
  announce(`${layout.name} board with ${SETS[set].name.toLowerCase()} tiles, ${idx.length / 2} pairs. ${gmode === 'timed' ? `You have ${fmt(timeLimit())}.` : 'Take your time.'} Match two free tiles that look the same.`);
}

function save() {
  if (!B || mode !== 'play') return;
  sdk.store.write('cur', {
    layout: B.layout.id, set: B.set, mode: B.mode, isDaily: B.isDaily, day: sdk.todayKey(),
    kinds: Array.from(B.kinds), alive: Array.from(B.alive), undo: undoStack.slice(-120),
    pairs, shuffles, hints, time, started
  });
}
function savedBoard() {
  const s = sdk.store.read('cur', null);
  if (!s || !prepared.has(s.layout) || !SETS[s.set] || !Array.isArray(s.kinds) || !Array.isArray(s.alive)) return null;
  if (s.kinds.length !== prepared.get(s.layout).T.length || s.alive.length !== s.kinds.length) return null;
  if (s.isDaily && s.day !== sdk.todayKey()) return null;
  return s;
}
function resume(s) {
  const P = prepared.get(s.layout);
  B = { layout: LAYOUTS.find(L => L.id === s.layout), P, T: P.T, set: s.set, mode: s.mode, kinds: Int16Array.from(s.kinds), alive: Uint8Array.from(s.alive), isDaily: !!s.isDaily };
  undoStack = Array.isArray(s.undo) ? s.undo : [];
  pairs = s.pairs || 0; shuffles = s.shuffles || 0; hints = s.hints || 0; time = s.time || 0; started = !!s.started;
  sel = null; cursor = null; hintPair = null; fades = []; shakes.clear(); petals = []; flipT = 1; lastSec = -1; winT = 0;
  mode = 'play';
  geometry();
  sdk.start(B.isDaily ? 'daily' : B.mode);
  hud(); dirty = true;
  announce(`Back to your board. ${tilesLeft() / 2} pairs left.`);
  checkStuck();
}

// ---------- play ----------
function score(cleared) {
  let s = pairs * 10 - shuffles * 20 - hints * 5;
  if (cleared) {
    s += 300;
    if (B.mode === 'timed') s += Math.round(Math.max(0, timeLimit() - time)) * 2;
    if (B.isDaily) s += Math.max(0, 600 - Math.round(time));
  }
  return Math.max(0, s);
}

function choose(i) {
  if (!B || mode !== 'play') return;
  if (!B.alive[i]) return;
  if (!isFree(B.T, B.alive, i)) {
    sBlocked();
    if (!reduced()) shakes.set(i, 0.3);
    announce(`The ${label(i)} is blocked. A tile needs a free left or right side and nothing on top.`);
    dirty = true;
    return;
  }
  started = true;
  if (sel === null || sel === i) {
    sel = sel === i ? null : i;
    sSelect();
    if (sel !== null) announce(`Selected the ${label(i)}. Now pick its match.`);
    dirty = true;
    return;
  }
  if (B.kinds[sel] === B.kinds[i]) return match(sel, i);
  sel = i;
  sSelect();
  announce(`Selected the ${label(i)}.`);
  dirty = true;
}

function match(a, b) {
  B.alive[a] = 0; B.alive[b] = 0;
  undoStack.push({ t: 'm', a, b });
  pairs++; started = true;
  streak = clock - lastMatch < 5 ? streak + 1 : 0;
  lastMatch = clock;
  sel = null; hintPair = null; hideTip();
  if (!reduced()) fades.push({ i: a, t: 0 }, { i: b, t: 0 });
  sMatch();
  const left = tilesLeft() / 2;
  announce(`Matched two ${label(a)} tiles. ${left} ${left === 1 ? 'pair' : 'pairs'} left.`);
  if (!B.alive[cursor] || !isFree(B.T, B.alive, cursor)) cursor = nearestFree(cursor);
  hud(); save(); dirty = true;
  if (left === 0) return win();
  checkStuck();
}

const NO_WAY = 'These tiles cannot all be cleared from here, even after a shuffle. Undo a few moves to try another way.';
function reshuffled() {
  const idx = [];
  const counts = new Map();
  for (let i = 0; i < B.T.length; i++) if (B.alive[i]) { idx.push(i); counts.set(B.kinds[i], (counts.get(B.kinds[i]) || 0) + 1); }
  const pairsList = [];
  for (const [k, n] of counts) for (let j = 0; j < n / 2; j++) pairsList.push(k);
  const nk = idx.length >= 2 ? deal(B.T, idx, pairsList, sdk.rng(Date.now() ^ Math.floor(Math.random() * 1e9))) : null;
  return { idx, nk };
}

function checkStuck() {
  const sb = $('bShuffle'), ub = $('bUndo');
  sb.classList.remove('mj-pulse'); ub.classList.remove('mj-pulse');
  if (!B || mode !== 'play' || !tilesLeft() || freePairs(B.T, B.alive, B.kinds).length) return;
  if (reshuffled().nk) {
    sb.classList.add('mj-pulse');
    tip('No matching pairs are free. Shuffle to keep going: the new board can still be cleared.', 6000);
  } else {
    ub.classList.add('mj-pulse');
    tip(NO_WAY, 7000);
  }
}

function shuffle() {
  if (!B || mode !== 'play') return;
  const { idx, nk } = reshuffled();
  if (idx.length < 2) return;
  if (!nk) { tip(NO_WAY, 7000); $('bUndo').classList.add('mj-pulse'); return; }
  undoStack.push({ t: 's', kinds: Array.from(B.kinds) });
  for (const i of idx) B.kinds[i] = nk[i];
  shuffles++; started = true;
  sel = null; hintPair = null;
  flipT = reduced() ? 1 : 0;
  sShuffle();
  $('bShuffle').classList.remove('mj-pulse');
  hideTip();
  announce('Shuffled. The board can still be cleared.');
  hud(); save(); dirty = true;
}

function undo() {
  if (!B || mode !== 'play' || !undoStack.length) return;
  const u = undoStack.pop();
  if (u.t === 'm') { B.alive[u.a] = 1; B.alive[u.b] = 1; pairs--; announce(`Put back two ${label(u.a)} tiles.`); }
  else { B.kinds = Int16Array.from(u.kinds); flipT = reduced() ? 1 : 0; announce('Shuffle undone.'); }
  sel = null; hintPair = null; fades = []; hideTip();
  $('bUndo').classList.remove('mj-pulse');
  soft(440, { vol: 0.12, dur: 0.15, slide: 330 });
  hud(); save(); checkStuck(); dirty = true;
}

function hint() {
  if (!B || mode !== 'play') return;
  let pair = solveFirst(B.T, B.alive, B.kinds, 5000);
  let why = 'These two match, and taking them keeps the board clearable.';
  if (!pair) {
    const ps = freePairs(B.T, B.alive, B.kinds);
    if (!ps.length) { checkStuck(); return; }
    pair = ps[0];
    why = 'These two match.';
  }
  hints++;
  hintPair = pair; hintUntil = clock + 3;
  tip(`${why} (${label(pair[0])})`, 3000);
  soft(880, { vol: 0.1, dur: 0.15 });
  hud(); dirty = true;
}

async function win() {
  mode = 'won'; winT = 0;
  const secs = Math.round(time);
  const sc = score(true);
  sdk.store.remove('cur');
  sWin();
  hud();
  announce(`Board clear. Score ${sc}.`);
  if (!reduced()) {
    const cols = ['#FF9EC4', '#FFD84D', '#63DEF7', '#3EF0C0', '#FFFFFF'];
    petals = Array.from({ length: 36 }, () => ({ x: Math.random() * W, y: H + Math.random() * H * 0.4, vx: (Math.random() - 0.5) * 20, vy: -(30 + Math.random() * 50), r: 4 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - 0.5) * 2, ph: Math.random() * 6, life: 2.5 + Math.random() * 1.5, col: cols[Math.floor(Math.random() * cols.length)] }));
  }
  dirty = true;
  const st = sdk.store.read('stats', {});
  const k = B.isDaily ? 'daily' : B.mode;
  const rec = st[k] || { cleared: 0, bestTime: null };
  rec.cleared++;
  if (rec.bestTime == null || secs < rec.bestTime) rec.bestTime = secs;
  st[k] = rec;
  sdk.store.write('stats', st);
  const b = B;
  sdk.timer(async () => {
    const result = await sdk.over({ mode: b.isDaily ? 'daily' : b.mode, score: sc, xp: b.mode === 'timed' ? 30 : 20, won: true, isDaily: b.isDaily, note: `Cleared ${b.layout.name}` });
    const stats = [['Pairs', pairs], ['Shuffles', shuffles]];
    if (b.mode === 'timed' || b.isDaily) stats.unshift(['Time', fmt(secs)], ['Best time', fmt(rec.bestTime)]);
    gameOver(sdk, { title: 'Board clear', score: sc, result, won: true, stats, onAgain: () => newBoard(again(b)), extra: [{ label: 'Menu', onClick: openMenu }] });
  }, reduced() ? 600 : 2200);
}

async function timeUp() {
  if (mode !== 'play') return;
  mode = 'over';
  sel = null;
  sdk.store.remove('cur');
  soft(330, { dur: 0.5, slide: 220, vol: 0.16 });
  const sc = score(false), b = B;
  hud(); dirty = true;
  announce(`Time is up. You matched ${pairs} pairs.`);
  const result = await sdk.over({ mode: 'timed', score: sc, xp: Math.min(20, Math.round(pairs / 3)), won: false, note: `${pairs} pairs in time` });
  gameOver(sdk, { title: 'Time is up', score: sc, result, stats: [['Pairs', pairs], ['Left', tilesLeft() / 2]], onAgain: () => newBoard(again(b)), extra: [{ label: 'Menu', onClick: openMenu }] });
}

const again = b => ({ layoutId: settings.layout, set: settings.set, gmode: b.isDaily ? settings.mode : b.mode, isDaily: false });

// ---------- menu ----------
function group(title, cls, items, current, onPick) {
  const btns = items.map(([id, text]) => {
    const b = el('button', { type: 'button', class: 'gm-btn gm-btn-quiet', 'aria-pressed': String(id === current), onclick: () => { for (const o of btns) o.setAttribute('aria-pressed', String(o === b)); onPick(id); } }, text);
    return b;
  });
  return el('div', { class: 'mj-group', role: 'group', 'aria-label': title }, el('h3', {}, title), el('div', { class: 'mj-opts ' + cls }, btns));
}

function openMenu() {
  hideTip();
  const inGame = B && mode === 'play';
  const saved = !inGame ? savedBoard() : null;
  const done = sdk.isDailyDone();
  const body = [
    el('p', { class: 'mj-intro' }, 'Match two free tiles that look the same. A tile is free when nothing sits on it and its left or right side is open.'),
    group('Layout', '', [...LAYOUTS.map(L => [L.id, L.name]), ['random', 'Random']], settings.layout, id => { settings.layout = id; saveSettings(); }),
    group('Tiles', 'four', SET_ORDER.map(id => [id, SETS[id].name]), settings.set, id => { settings.set = id; saveSettings(); }),
    group('Mode', 'two', [['zen', 'Zen'], ['timed', 'Timed']], settings.mode, id => { settings.mode = id; saveSettings(); }),
    el('button', { type: 'button', class: 'gm-btn gm-btn-quiet mj-daily', onclick: () => newBoard({ isDaily: true }) }, done ? 'Daily board: done today' : 'Daily board')
  ];
  const fresh = () => newBoard({ layoutId: settings.layout, set: settings.set, gmode: settings.mode, isDaily: false });
  let buttons;
  if (inGame) buttons = [{ label: 'Continue', primary: true }, { label: 'New board', onClick: fresh }];
  else if (saved) buttons = [{ label: 'Continue', primary: true, onClick: () => resume(saved) }, { label: 'New board', onClick: fresh }];
  else if (dailyUrl && !done) buttons = [{ label: 'Play the daily', primary: true, onClick: () => newBoard({ isDaily: true }) }, { label: 'Play', onClick: fresh }];
  else buttons = [{ label: 'Play', primary: true, onClick: fresh }];
  panel({ title: 'Mahjong Calm', body, buttons, onEscape: inGame ? () => {} : null });
}

$('bMenu').addEventListener('click', () => { if (mode !== 'won') openMenu(); });
$('bUndo').addEventListener('click', undo);
$('bHint').addEventListener('click', hint);
$('bShuffle').addEventListener('click', shuffle);

// ---------- pointer ----------
function hitTile(p) {
  if (!B || !G) return null;
  const order = B.P.order;
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    if (!B.alive[i]) continue;
    const q = tilePos(i);
    if (p.x >= q.x && p.x <= q.x + G.w + G.th && p.y >= q.y && p.y <= q.y + G.h + G.th) return i;
  }
  return null;
}
input.attach(canvas, {
  onTap(p) {
    if (isPanelOpen() || mode !== 'play') return;
    kbd = false;
    const i = hitTile(p);
    if (i === null) { if (sel !== null) { sel = null; dirty = true; } return; }
    choose(i);
  }
});

// ---------- keyboard ----------
function freeTiles() { const out = []; for (let i = 0; i < B.T.length; i++) if (isFree(B.T, B.alive, i)) out.push(i); return out; }
function center(i) { const q = tilePos(i); return { x: q.x + G.w / 2, y: q.y + G.h / 2 }; }
function nearestFree(from) {
  const fs = freeTiles();
  if (!fs.length) return null;
  if (from == null) return fs.sort((a, b) => center(a).y - center(b).y || center(a).x - center(b).x)[0];
  const c = center(from);
  return fs.reduce((best, i) => { const q = center(i), d = Math.hypot(q.x - c.x, q.y - c.y); return d < best.d ? { i, d } : best; }, { i: fs[0], d: Infinity }).i;
}
function moveCursor(dir) {
  if (cursor == null || !B.alive[cursor] || !isFree(B.T, B.alive, cursor)) { cursor = nearestFree(cursor); return; }
  const c = center(cursor), v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  let best = null, bestS = Infinity;
  for (const i of freeTiles()) {
    if (i === cursor) continue;
    const q = center(i), dx = q.x - c.x, dy = q.y - c.y;
    const along = dx * v[0] + dy * v[1], across = Math.abs(dx * v[1] - dy * v[0]);
    if (along <= 2) continue;
    const s = along + across * 2;
    if (s < bestS) { bestS = s; best = i; }
  }
  if (best !== null) cursor = best;
}
input.keys({
  onKey(name) {
    if (isPanelOpen()) {
      // Space or Enter with the focus outside the panel: press its main button
      if (name === 'action') { const b = document.querySelector('.gm-panel .gm-btn-primary'); if (b) b.click(); }
      return;
    }
    if (!B || mode !== 'play') return;
    if (name === 'undo') return undo();
    if (name === 'rotate') return shuffle();
    if (name === 'back') { if (sel !== null) { sel = null; dirty = true; announce('Cleared the selection.'); } else openMenu(); return; }
    if (['left', 'right', 'up', 'down'].includes(name)) {
      kbd = true; moveCursor(name); dirty = true;
      if (cursor != null) announce(`${label(cursor)}${sel === cursor ? ', selected' : ''}`);
      return;
    }
    if (name === 'action') {
      kbd = true;
      if (cursor == null || !B.alive[cursor] || !isFree(B.T, B.alive, cursor)) { cursor = nearestFree(cursor); dirty = true; if (cursor != null) announce(label(cursor)); return; }
      choose(cursor);
    }
  },
  onRaw(e) {
    if (e.code === 'KeyH' && !isPanelOpen()) { hint(); return true; }
    return false;
  }
});

sdk.onRestart(() => {
  closePanel();
  if (B) newBoard(B.isDaily ? { isDaily: true } : { layoutId: settings.layout, set: settings.set, gmode: settings.mode, isDaily: false });
  else newBoard({ layoutId: settings.layout, set: settings.set, gmode: settings.mode, isDaily: false });
});
theme.onThemeChange(() => { dirty = true; });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { faceCache.clear(); cacheKey = ''; geometry(); dirty = true; });

resize();
hud();
openMenu();
