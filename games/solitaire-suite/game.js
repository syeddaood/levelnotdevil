// Solitaire Suite: Klondike, Spider, FreeCell, Pyramid and TriPeaks on one quiet table.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, el } from '../shared/game-ui.js';
import { VARIANTS, ORDER, EASY_OK, newGame, snapshot, legal, bestHint, cardName, cid, isUp, PY_SLOTS, TP_SLOTS } from './rules.js';
import { solve } from './solver.js';
import { CardArt, PAD, roundRect } from './cards.js';
import { SEEDS } from './seeds.js';

const sdk = initGame('solitaire-suite');
const { audio, input, theme } = sdk;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const statusEl = $('status'), hintEl = $('hint'), hudName = $('hudName'), hudStats = $('hudStats');
const dailyUrl = new URLSearchParams(location.search).has('daily');
const art = new CardArt();
const reduced = () => theme.reducedMotion();

// ---------- saved data ----------
const settings = Object.assign({ easy: false, last: 'klondike1' }, sdk.store.read('settings', {}));
if (!VARIANTS[settings.last]) settings.last = 'klondike1';
const saveSettings = () => sdk.store.write('settings', settings);
const stats = sdk.store.read('stats', {});
const statFor = vid => (stats[vid] = stats[vid] || { played: 0, won: 0, bestTime: null, bestScore: null });

// ---------- game state ----------
let g = null;            // the current deal (rules.js)
let undoStack = [];
let mode = 'menu';       // menu | dealing | play | auto | won | over
let time = 0, started = false, isDaily = false, easy = false, finishing = false;
let sel = null;          // Pyramid: the selected card's pile
let held = null;         // keyboard: { pile, idx } picked up
let cursor = null;       // keyboard: { pile, idx }
let kbd = false;         // show the keyboard cursor
let hintHL = null;       // { m, until }
let drag = null;
let stuckShown = -1;
let dealToken = 0;
let clock = 0, winT = 0, lastSec = -1;
let wiggle = null;       // { pile, idx, t }

let W = 0, H = 0, dpr = 1, LY = null;
const sprites = new Map();
let dirty = true;

const fmt = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const vname = V => V.name + (V.sub ? ` · ${V.sub}` : '');
function announce(t) { statusEl.textContent = ''; statusEl.textContent = t; }

// ---------- layout ----------
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = canvas.clientWidth || innerWidth;
  H = canvas.clientHeight || innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  layout(true);
}
addEventListener('resize', resize);

const FAM_GEO = {
  klondike: { cols: 7, gap: 0.14, hf: 4.9 },
  freecell: { cols: 8, gap: 0.12, hf: 5.1 },
  spider: { cols: 10, gap: 0.1, hf: 5.4 },
  pyramid: { cols: 7, gap: 0.12, hf: 4.2 },
  tripeaks: { cols: 10, gap: 0.06, hf: 3.9 }
};

function computeLayout() {
  const fam = g ? g.V.fam : 'klondike';
  const geo = FAM_GEO[fam];
  const m = Math.max(6, Math.min(W, H) * 0.025);
  const aw = W - 2 * m, ah = H - 2 * m;
  const cw = Math.max(18, Math.min(aw / (geo.cols + (geo.cols - 1) * geo.gap), ah / geo.hf / 1.4, 118));
  const ch = cw * 1.4, gap = cw * geo.gap;
  const gridW = geo.cols * cw + (geo.cols - 1) * geo.gap * cw;
  const x0 = (W - gridW) / 2;
  const colX = i => x0 + i * (cw + gap);
  const P = [];
  const L = { m, cw, ch, gap, x0, colX, P, bottom: H - m };
  if (!g) return L;
  const tabY = m + ch + ch * 0.2;
  g.piles.forEach((pl, i) => {
    const k = pl.kind;
    let o = { x: colX(0), y: m, fan: 'none' };
    if (fam === 'klondike') {
      if (k === 'stock') o = { x: colX(0), y: m, fan: 'none' };
      else if (k === 'waste') o = { x: colX(1), y: m, fan: g.V.draw === 3 ? 'waste3' : 'none' };
      else if (k === 'found') o = { x: colX(3 + pl.i), y: m, fan: 'none' };
      else o = { x: colX(pl.i), y: tabY, fan: 'down' };
    } else if (fam === 'freecell') {
      if (k === 'cell') o = { x: colX(pl.i), y: m, fan: 'none' };
      else if (k === 'found') o = { x: colX(4 + pl.i), y: m, fan: 'none' };
      else o = { x: colX(pl.i), y: tabY, fan: 'down' };
    } else if (fam === 'spider') {
      if (k === 'stock') o = { x: colX(0), y: m, fan: 'deals' };
      else if (k === 'found') o = { x: colX(9) - (7 - pl.i) * cw * 0.34, y: m, fan: 'none' };
      else o = { x: colX(pl.i), y: tabY, fan: 'down' };
    } else if (fam === 'pyramid') {
      const y0 = Math.max(m, (H - ch * 4) / 2);
      if (k === 'stock') o = { x: colX(0), y: y0, fan: 'none' };
      else if (k === 'waste') o = { x: colX(1), y: y0, fan: 'none' };
      else if (k === 'discard') o = { x: colX(6), y: y0, fan: 'none' };
      else o = { x: colX(pl.c + 3 - pl.row / 2), y: y0 + pl.row * ch * 0.5, fan: 'none' };
    } else if (fam === 'tripeaks') {
      const y0 = Math.max(m, (H - ch * 3.9) / 2);
      const ys = y0 + ch * 2.9;
      if (k === 'stock') o = { x: W / 2 - cw - gap * 3, y: ys, fan: 'left' };
      else if (k === 'waste') o = { x: W / 2 + gap * 3, y: ys, fan: 'none' };
      else o = { x: colX(pl.x), y: y0 + pl.row * ch * 0.5, fan: 'none' };
    }
    P[i] = o;
  });
  return L;
}

/** Where each card of pile i sits: [{x, y}] */
function pileCardPos(i) {
  const a = g.st.p[i], o = LY.P[i], { cw, ch } = LY;
  const out = [];
  if (o.fan === 'down') {
    let fd = ch * 0.1, fu = ch * 0.27;
    let nd = 0, nu = 0;
    for (let k = 0; k < a.length - 1; k++) isUp(a[k]) ? nu++ : nd++;
    const avail = LY.bottom - o.y - ch;
    if (nd * fd + nu * fu > avail) {
      fd = Math.max(ch * 0.05, Math.min(fd, (avail - nu * fu) / Math.max(1, nd)));
      if (nd * fd + nu * fu > avail) fu = Math.max(ch * 0.13, (avail - nd * fd) / Math.max(1, nu));
    }
    let y = o.y;
    for (let k = 0; k < a.length; k++) { out.push({ x: o.x, y }); y += isUp(a[k]) ? fu : fd; }
  } else if (o.fan === 'waste3') {
    const n = a.length;
    for (let k = 0; k < n; k++) out.push({ x: o.x + Math.max(0, k - (n - 3)) * cw * 0.3, y: o.y });
  } else if (o.fan === 'deals') {
    for (let k = 0; k < a.length; k++) out.push({ x: o.x + Math.floor(k / 10) * cw * 0.12, y: o.y });
  } else if (o.fan === 'left') {
    const n = a.length, step = Math.min(cw * 0.12, (W / 2 - LY.m - cw * 1.2) / Math.max(1, n - 1));
    for (let k = 0; k < n; k++) out.push({ x: o.x - (n - 1 - k) * step, y: o.y });
  } else for (let k = 0; k < a.length; k++) out.push({ x: o.x, y: o.y });
  return out;
}

let cardAt = new Map();  // id -> { pile, idx, x, y }
let rects = [];          // hit list, in draw order
function layout(instant) {
  LY = computeLayout();
  art.setSize(LY.cw, LY.ch, dpr);
  if (g) sync(instant);
  dirty = true;
}

function sync(instant = false, dealFrom = null) {
  if (!g) return;
  const red = reduced();
  cardAt = new Map();
  rects = [];
  let z = 0, order = 0;
  g.piles.forEach((pl, i) => {
    const pos = pileCardPos(i);
    g.st.p[i].forEach((v, k) => {
      const id = cid(v), up = isUp(v);
      const t = pos[k];
      cardAt.set(id, { pile: i, idx: k, x: t.x, y: t.y });
      rects.push({ pile: i, idx: k, x: t.x, y: t.y });
      let sp = sprites.get(id);
      if (!sp) {
        const from = dealFrom || t;
        sp = { id, x: from.x, y: from.y, fx: from.x, fy: from.y, tx: t.x, ty: t.y, t: 1, dur: 0, delay: 0, up: dealFrom ? false : up, ft: 1, z: 0 };
        sprites.set(id, sp);
        if (dealFrom && !red) { sp.t = 0; sp.dur = 0.3; sp.delay = order++ * Math.min(0.016, 0.75 / g.S.length); }
        else { sp.x = t.x; sp.y = t.y; }
      }
      sp.z = z++;
      if (sp.tx !== t.x || sp.ty !== t.y) {
        sp.fx = sp.x; sp.fy = sp.y; sp.tx = t.x; sp.ty = t.y;
        const d = Math.hypot(sp.tx - sp.fx, sp.ty - sp.fy);
        if (instant || red || d < 0.5) { sp.x = sp.tx; sp.y = sp.ty; sp.t = 1; }
        else { sp.t = 0; sp.dur = Math.min(0.3, 0.13 + d / 2600); sp.delay = 0; }
      }
      if (sp.up !== up) { sp.up = up; sp.ft = instant || red ? 1 : 0; }
    });
  });
  if (cursor && g.st.p[cursor.pile]) cursor.idx = g.st.p[cursor.pile].length - 1;
  dirty = true;
}

// ---------- drawing ----------
const ease = t => 1 - Math.pow(1 - t, 3);
function cardImg(id, up) { return up ? art.face(g.S[id], g.R[id]) : art.back(); }

function drawCard(sp, x, y, extraUp = null) {
  const { cw, ch } = LY;
  const up = extraUp == null ? sp.up : extraUp;
  if (sp.ft < 1) { // flipping: squash, show the old side for the first half
    const f = sp.ft, sx = Math.abs(1 - 2 * f);
    const showUp = f < 0.5 ? !up : up;
    ctx.save();
    ctx.translate(x + cw / 2, y);
    ctx.scale(Math.max(0.02, sx), 1);
    ctx.drawImage(cardImg(sp.id, showUp), -cw / 2 - PAD, -PAD, cw + PAD * 2, ch + PAD * 2);
    ctx.restore();
  } else ctx.drawImage(cardImg(sp.id, up), x - PAD, y - PAD, cw + PAD * 2, ch + PAD * 2);
}

function slotOutline(x, y, label) {
  const { cw, ch } = LY;
  roundRect(ctx, x + 1, y + 1, cw - 2, ch - 2, Math.max(3, cw * 0.08));
  ctx.fillStyle = 'rgba(99,222,247,0.05)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(99,222,247,0.32)';
  ctx.stroke();
  if (label) {
    ctx.fillStyle = 'rgba(216,237,241,0.42)';
    ctx.font = `700 ${Math.round(cw * 0.3)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + cw / 2, y + ch / 2);
  }
}

function drawRecycle(x, y, ok) {
  const { cw, ch } = LY;
  const cx = x + cw / 2, cy = y + ch / 2, r = cw * 0.22;
  ctx.strokeStyle = ok ? 'rgba(99,222,247,0.75)' : 'rgba(216,237,241,0.25)';
  ctx.lineWidth = Math.max(2, cw * 0.05);
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI * 0.35, Math.PI * 1.45);
  ctx.stroke();
  if (ok) {
    const a = -Math.PI * 0.35, ax = cx + Math.cos(a) * r, ay = cy + Math.sin(a) * r;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.moveTo(ax + r * 0.45, ay - r * 0.05);
    ctx.lineTo(ax - r * 0.2, ay - r * 0.45);
    ctx.lineTo(ax - r * 0.1, ay + r * 0.35);
    ctx.fill();
  }
}

function label(text, x, y) {
  ctx.fillStyle = theme.color('muted');
  ctx.font = `700 ${Math.max(11, Math.round(LY.cw * 0.2))}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x, y);
}

function outline(x, y, w, h, color, lw = 3) {
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, Math.max(4, LY.cw * 0.1));
  ctx.lineWidth = lw;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** The rectangle covering cards idx..end of pile i (or its empty slot). */
function pileRect(i, idx = -1) {
  const a = g.st.p[i], o = LY.P[i], { cw, ch } = LY;
  if (!a.length || idx < 0) {
    if (!a.length) return { x: o.x, y: o.y, w: cw, h: ch };
    idx = a.length - 1;
  }
  if (idx >= a.length) idx = a.length - 1;
  const first = cardAt.get(cid(a[idx])), last = cardAt.get(cid(a[a.length - 1]));
  const x0 = Math.min(first.x, last.x), y0 = Math.min(first.y, last.y);
  return { x: x0, y: y0, w: Math.max(first.x, last.x) - x0 + cw, h: Math.max(first.y, last.y) - y0 + ch };
}

function draw() {
  if (!W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('bg');
  ctx.fillRect(0, 0, W, H);
  const gr = ctx.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, Math.max(W, H) * 0.7);
  gr.addColorStop(0, 'rgba(62,240,192,0.07)');
  gr.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);
  if (!g) {
    if (mode === 'dealing') {
      ctx.fillStyle = theme.color('text');
      ctx.font = '700 14px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(easy || isDaily ? 'Shuffling a deal you can win…' : 'Shuffling…', W / 2, H / 2);
    }
    return;
  }
  const { cw, ch } = LY;
  const fam = g.V.fam;
  // empty slots
  g.piles.forEach((pl, i) => {
    const o = LY.P[i], a = g.st.p[i];
    if (a.length) return;
    if (pl.kind === 'stock') {
      if (fam === 'klondike') { slotOutline(o.x, o.y); drawRecycle(o.x, o.y, g.st.p[1].length > 0); }
      else if (fam === 'pyramid') { slotOutline(o.x, o.y); drawRecycle(o.x, o.y, g.st.p[1].length > 0 && g.st.recycles < 2); }
      else if (fam === 'tripeaks') slotOutline(o.x, o.y);
    } else if (pl.kind === 'found' && fam !== 'spider') slotOutline(o.x, o.y, 'A');
    else if (pl.kind === 'cell') slotOutline(o.x, o.y);
    else if (pl.kind === 'tab') slotOutline(o.x, o.y, fam === 'klondike' ? 'K' : '');
    else if (pl.kind === 'discard' || (pl.kind === 'waste' && fam !== 'klondike')) slotOutline(o.x, o.y);
  });
  if (fam === 'spider' && g.st.runs === 0) {
    ctx.fillStyle = theme.color('muted');
    ctx.font = `700 ${Math.max(11, Math.round(cw * 0.22))}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('Build K to A in one suit', LY.colX(9) + cw, LY.m + ch / 2);
  }
  // labels
  if (fam === 'tripeaks') label(`${g.st.p[0].length} left`, LY.P[0].x + cw / 2, LY.P[0].y + ch + 6);
  if (fam === 'pyramid') label(g.st.p[0].length ? `${g.st.p[0].length}` : `${2 - g.st.recycles} turns`, LY.P[0].x + cw / 2, LY.P[0].y + ch + 4);
  if (mode === 'won' && !reduced()) return drawWin();

  const dragIds = drag && drag.active ? new Set(drag.ids) : null;
  const list = [...sprites.values()].filter(s => cardAt.has(s.id));
  list.sort((a, b) => ((a.t < 1) - (b.t < 1)) || a.z - b.z);
  const heldIds = held ? new Set(g.st.p[held.pile].slice(held.idx).map(cid)) : null;
  for (const sp of list) {
    if (dragIds && dragIds.has(sp.id)) continue;
    let x = sp.x, y = sp.y;
    if (heldIds && heldIds.has(sp.id)) y -= Math.max(4, ch * 0.06);
    if (wiggle) { const c = cardAt.get(sp.id); if (c.pile === wiggle.pile && c.idx >= wiggle.idx) x += Math.sin(wiggle.t * 40) * 4 * (1 - wiggle.t / 0.3); }
    drawCard(sp, x, y);
  }
  // spider: deals left
  if (fam === 'spider' && g.st.p[0].length) {
    const o = LY.P[0], n = g.st.p[0].length / 10, bx = o.x + Math.floor((g.st.p[0].length - 1) / 10) * cw * 0.12 + cw - 4, by = o.y + ch - 4;
    ctx.fillStyle = theme.color('gold');
    ctx.beginPath(); ctx.arc(bx, by, Math.max(9, cw * 0.2), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1B1B2F';
    ctx.font = `700 ${Math.max(11, Math.round(cw * 0.24))}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(n), bx, by + 1);
  }
  // pyramid selection
  if (sel != null && g.st.p[sel].length) { const r = pileRect(sel); outline(r.x, r.y, r.w, r.h, theme.color('accent'), 3); }
  // hint
  if (hintHL && clock < hintHL.until) {
    const a = 0.55 + 0.45 * Math.abs(Math.sin(clock * 3));
    ctx.globalAlpha = reduced() ? 1 : a;
    for (const r of hintRects(hintHL.m)) outline(r.x, r.y, r.w, r.h, theme.color('gold'), 3);
    ctx.globalAlpha = 1;
  }
  // keyboard cursor
  if (kbd && cursor && g.st.p[cursor.pile]) {
    const r = pileRect(cursor.pile, cursor.idx);
    outline(r.x, r.y - (held && held.pile === cursor.pile ? Math.max(4, ch * 0.06) : 0), r.w, r.h, held ? theme.color('gold') : theme.color('accent'), 3);
  }
  // dragged cards on top
  if (dragIds) {
    drag.ids.forEach((id, k) => {
      const sp = sprites.get(id);
      drawCard(sp, drag.x + (drag.offs[k] ? drag.offs[k].x : 0), drag.y + (drag.offs[k] ? drag.offs[k].y : 0));
    });
  }
  if (mode === 'won') drawWinReduced();
}

function hintRects(m) {
  if (m.t === 'draw' || m.t === 'recycle' || m.t === 'deal') return [pileRect(0)];
  if (m.t === 'pair') return [pileRect(m.a), ...(m.b >= 0 ? [pileRect(m.b)] : [])];
  if (m.t === 'mv') return [pileRect(m.from, g.st.p[m.from].length - m.n), pileRect(m.to)];
  return [];
}

function drawWin() {
  const n = sprites.size, cx = W / 2, cy = H / 2, R0 = Math.min(W, H) * 0.34;
  const ids = [...sprites.keys()].sort((a, b) => a - b);
  const rot = winT * 0.35;
  ids.forEach((id, i) => {
    const sp = sprites.get(id);
    const p = ease(Math.max(0, Math.min(1, (winT - i * (0.9 / n)) / 0.8)));
    const ang = (i / n) * Math.PI * 2 + rot;
    const tx = cx + Math.cos(ang) * R0 - LY.cw / 2, ty = cy + Math.sin(ang) * R0 - LY.ch / 2;
    const x = sp.x + (tx - sp.x) * p, y = sp.y + (ty - sp.y) * p;
    ctx.save();
    ctx.translate(x + LY.cw / 2, y + LY.ch / 2);
    ctx.rotate((ang + Math.PI / 2) * p);
    ctx.drawImage(art.face(g.S[id], g.R[id]), -LY.cw / 2 - PAD, -LY.ch / 2 - PAD, LY.cw + PAD * 2, LY.ch + PAD * 2);
    ctx.restore();
  });
  ctx.fillStyle = theme.color('gold');
  ctx.font = `400 ${Math.round(Math.min(W, H) * 0.08)}px "Bungee", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = Math.min(1, winT * 2);
  ctx.fillText('You won', cx, cy);
  ctx.globalAlpha = 1;
}

function drawWinReduced() {
  const bh = Math.min(W, H) * 0.16;
  ctx.fillStyle = 'rgba(13,6,29,0.8)';
  ctx.fillRect(0, H / 2 - bh / 2, W, bh);
  ctx.fillStyle = theme.color('gold');
  ctx.font = `400 ${Math.round(Math.min(W, H) * 0.08)}px "Bungee", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('You won', W / 2, H / 2);
}

// ---------- the loop ----------
sdk.loop(dt => {
  clock += dt;
  if (g && (mode === 'play' || mode === 'auto') && started && !isPanelOpen()) {
    time += dt;
    const s = Math.floor(time);
    if (s !== lastSec) { lastSec = s; hud(); }
  }
  let anim = false;
  for (const sp of sprites.values()) {
    if (sp.t < 1) {
      if (sp.delay > 0) { sp.delay -= dt; anim = true; continue; }
      sp.t = Math.min(1, sp.t + dt / sp.dur);
      const e = ease(sp.t);
      sp.x = sp.fx + (sp.tx - sp.fx) * e;
      sp.y = sp.fy + (sp.ty - sp.fy) * e;
      anim = true;
    }
    if (sp.ft < 1 && sp.t >= 0.5) { sp.ft = Math.min(1, sp.ft + dt / 0.16); anim = true; }
  }
  if (wiggle) { wiggle.t += dt; anim = true; if (wiggle.t > 0.3) wiggle = null; }
  if (hintHL) { anim = true; if (clock > hintHL.until) { hintHL = null; dirty = true; } }
  if (mode === 'won') {
    winT += dt;
    if (reduced() || (isPanelOpen() && winT > 4)) { if (dirty) { draw(); dirty = false; } return; }
    anim = true;
  }
  if (anim || dirty) { draw(); dirty = false; }
});

// ---------- HUD ----------
function hud() {
  if (!g) { hudName.textContent = 'Solitaire Suite'; hudStats.textContent = mode === 'dealing' ? 'Shuffling…' : ' '; return; }
  hudName.textContent = vname(g.V) + (isDaily ? ' · Daily' : easy ? ' · Easy' : '');
  hudStats.textContent = `${fmt(time)} · ${g.st.moves} ${g.st.moves === 1 ? 'move' : 'moves'} · ${g.st.score} pts`;
  $('bUndo').disabled = !undoStack.length || mode !== 'play';
}

let hintTimer = null;
function showHint(text) {
  hintEl.textContent = text;
  hintEl.classList.add('on');
  announce(text);
  if (hintTimer) hintTimer();
  hintTimer = sdk.timer(() => hintEl.classList.remove('on'), 4500);
}
function hideHint() { hintEl.classList.remove('on'); }

// ---------- dealing ----------
function randomSeed() { return (Math.random() * 4294967296) >>> 0; }

function findSeed(vid, nextSeed, { tries, budget, wallMs, fallback }, tok, done) {
  let it = null, seed = 0, n = 0;
  const t0 = performance.now();
  const step = () => {
    if (tok !== dealToken) return;
    const s0 = performance.now();
    while (performance.now() - s0 < 12) {
      if (!it) {
        if (n >= tries || (wallMs && performance.now() - t0 > wallMs)) { done(fallback()); return; }
        seed = nextSeed(); n++;
        it = solve(newGame(vid, seed), budget);
      }
      const r = it.next();
      if (r.done) { if (r.value) { done(seed); return; } it = null; }
    }
    sdk.timer(step, 0);
  };
  step();
}

function startVariant(vid, { daily = false } = {}) {
  closePanel();
  hideHint();
  const tok = ++dealToken;
  if (!daily) { settings.last = vid; saveSettings(); }
  isDaily = daily;
  easy = !daily && settings.easy && EASY_OK.has(vid);
  g = null; mode = 'dealing'; sprites.clear();
  hud(); dirty = true;
  const go = seed => begin(vid, seed, tok);
  if (daily) {
    const r = sdk.dailyRng('klondike');
    const first = (r.next() * 4294967296) >>> 0;
    let firstUsed = false;
    findSeed(vid, () => { if (!firstUsed) { firstUsed = true; return first; } return (r.next() * 4294967296) >>> 0; },
      { tries: 40, budget: 60000, wallMs: 0, fallback: () => first }, tok, go);
  } else if (easy) {
    const list = SEEDS[vid] || [];
    findSeed(vid, randomSeed, { tries: 30, budget: 50000, wallMs: 2500, fallback: () => list[Math.floor(Math.random() * list.length)] || randomSeed() }, tok, go);
  } else go(randomSeed());
}

function begin(vid, seed, tok) {
  if (tok !== dealToken) return;
  g = newGame(vid, seed);
  undoStack = []; time = 0; lastSec = -1; started = false; finishing = false;
  sel = null; held = null; hintHL = null; stuckShown = -1; drag = null;
  mode = 'play';
  sprites.clear();
  LY = computeLayout();
  art.setSize(LY.cw, LY.ch, dpr);
  const o = LY.P[0];
  sync(false, { x: o.x, y: o.y });
  cursor = null;
  const st = statFor(vid); st.played++; sdk.store.write('stats', stats);
  sdk.start(isDaily ? 'daily' : vid);
  audio.play('place');
  hud();
  save();
  announce(`${vname(g.V)} dealt${isDaily ? ', today’s deal' : easy ? ', a deal you can win' : ''}. ${rulesLine(g.V.fam)}`);
  // cards that are already safe to send home (FreeCell aces, for one) go up once the deal lands
  const g0 = g;
  sdk.timer(() => { if (g === g0 && mode === 'play' && !g.st.moves) runAuto(checkEnd); }, reduced() ? 100 : 1100);
}

function rulesLine(fam) {
  return {
    klondike: 'Build down in alternating colours. Move aces up to the foundations.',
    spider: 'Build down from king to ace in one suit to clear a run.',
    freecell: 'Use the four free cells to sort every suit up from the ace.',
    pyramid: 'Pair cards that add up to 13. Kings go alone.',
    tripeaks: 'Play cards one higher or lower than the pile card.'
  }[fam];
}

// ---------- save and resume ----------
function save() {
  if (!g || mode === 'won' || mode === 'over') return;
  sdk.store.write('cur', { vid: g.vid, seed: g.seed, st: g.st, undo: undoStack.slice(-80), time, started, isDaily, easy, day: sdk.todayKey() });
}
function savedGame() {
  const s = sdk.store.read('cur', null);
  if (!s || !VARIANTS[s.vid] || !s.st || !Array.isArray(s.st.p)) return null;
  if (s.isDaily && s.day !== sdk.todayKey()) return null;
  return s;
}
function resume(s) {
  try {
    const ng = newGame(s.vid, s.seed);
    if (s.st.p.length !== ng.piles.length) throw new Error('bad save');
    ng.st = s.st;
    g = ng;
  } catch { sdk.store.remove('cur'); startVariant(settings.last); return; }
  ++dealToken;
  undoStack = Array.isArray(s.undo) ? s.undo : [];
  time = s.time || 0; started = !!s.started; isDaily = !!s.isDaily; easy = !!s.easy;
  finishing = false; sel = null; held = null; hintHL = null; drag = null; stuckShown = -1;
  mode = 'play';
  sprites.clear();
  layout(true);
  sdk.start(isDaily ? 'daily' : g.vid);
  hud();
  announce(`Back to your ${vname(g.V)} game.`);
  afterMove();
}

// ---------- actions ----------
function describe(m) {
  if (m.t === 'draw') return 'Turned over a stock card.';
  if (m.t === 'recycle') return 'Turned the pile over.';
  if (m.t === 'deal') return 'Dealt a new row.';
  if (m.t === 'pair') {
    const a = g.st.p[m.a], b = m.b >= 0 ? g.st.p[m.b] : null;
    return b ? `Removed the ${cardName(g, a[a.length - 1])} and the ${cardName(g, b[b.length - 1])}.` : `Removed the ${cardName(g, a[a.length - 1])}.`;
  }
  const a = g.st.p[m.from], v = a[a.length - m.n], kt = g.piles[m.to].kind;
  const where = kt === 'found' ? 'its foundation' : kt === 'cell' ? 'a free cell' : kt === 'waste' ? 'the pile' : g.st.p[m.to].length ? `the ${cardName(g, g.st.p[m.to][g.st.p[m.to].length - 1])}` : 'an empty column';
  return `Moved the ${cardName(g, v)} ${kt === 'found' || kt === 'cell' || kt === 'waste' ? 'to' : 'onto'} ${where}.`;
}

function soundFor(m) {
  if (m.t === 'draw' || m.t === 'deal') audio.play('tap');
  else if (m.t === 'recycle') audio.play('move');
  else if (m.t === 'pair') audio.play('pop', { pitch: 1 + (g.st.moves % 6) * 0.05 });
  else {
    const kt = g.piles[m.to].kind;
    if (kt === 'found' && g.V.fam === 'spider') audio.play('coin');
    else if (kt === 'found') audio.play('pop', { pitch: 0.8 + g.st.p[m.to].length * 0.04 });
    else if (g.V.fam === 'tripeaks') audio.play('pop', { pitch: 0.85 + Math.min(12, g.st.chain) * 0.05 });
    else audio.play('place');
  }
}

function fail(pile, idx) {
  audio.play('error');
  if (pile != null && !reduced()) wiggle = { pile, idx: Math.max(0, idx), t: 0 };
  dirty = true;
}

function act(m) {
  if (!g || mode !== 'play' || !m) return false;
  if (m.t === 'select') { sel = sel === m.pile ? null : m.pile; audio.play('tap'); dirty = true; announce(sel != null ? `Picked the ${cardName(g, g.st.p[sel][0])}. Pick a card that adds up to 13.` : 'Cleared the pick.'); return true; }
  if (!legal(g, m)) return false;
  const text = describe(m);
  undoStack.push(snapshot(g.st));
  g.F.apply(g, m);
  started = true;
  soundFor(m);
  if (m.flipped) audio.play('move');
  sel = null; held = null; hintHL = null; hideHint();
  sync(); hud(); save();
  announce(text);
  afterMove();
  return true;
}

function afterMove() { runAuto(checkEnd); }

function runAuto(then) {
  const m = g && g.F.autoStep(g, finishing);
  if (!m) { if (mode === 'auto') mode = 'play'; hud(); then && then(); return; }
  mode = 'auto';
  hud();
  sdk.timer(() => {
    if (!g || mode !== 'auto') return;
    const mv = g.st.moves;
    g.F.apply(g, m);
    g.st.moves = mv;
    soundFor(m);
    sync(); hud(); save();
    runAuto(then);
  }, reduced() ? 40 : finishing ? 80 : 130);
}

function checkEnd() {
  if (!g || mode !== 'play') return;
  if (g.F.won(g)) return win();
  if (g.F.canFinish(g)) { finishing = true; announce('All cards are face up. Finishing for you.'); runAuto(checkEnd); return; }
  if (g.F.stuck(g) && stuckShown !== g.st.moves) {
    stuckShown = g.st.moves;
    panel({
      title: 'No more moves',
      body: [el('p', {}, 'Nothing left can move. Undo a few moves, or end this deal.')],
      buttons: [{ label: 'Undo', primary: true, onClick: undo }, { label: 'End deal', onClick: giveUp }],
      onEscape: () => {}
    });
    announce('No more moves. Undo, or end this deal.');
  }
}

function undo() {
  if (!g || mode !== 'play' || !undoStack.length) { if (g && mode === 'play') audio.play('error'); return; }
  g.st = undoStack.pop();
  finishing = false; sel = null; held = null; hintHL = null; hideHint();
  audio.play('move', { pitch: 0.8 });
  sync(); hud(); save();
  announce('Undone.');
}

function hint() {
  if (!g || mode !== 'play') return;
  const h = bestHint(g);
  if (!h) { showHint('No moves left. Undo, or start a new deal from the menu.'); return; }
  hintHL = { m: h.m, until: clock + 3.5 };
  showHint(h.why);
  audio.play('tap', { pitch: 1.3 });
  dirty = true;
}

function win() {
  mode = 'won'; winT = 0;
  hideHint();
  const secs = Math.round(time);
  const score = g.st.score + g.F.winBonus(g, secs);
  g.st.score = score;
  const st = statFor(g.vid);
  st.won++;
  if (st.bestTime == null || secs < st.bestTime) st.bestTime = secs;
  st.bestScore = Math.max(st.bestScore || 0, score);
  sdk.store.write('stats', stats);
  sdk.store.remove('cur');
  for (const sp of sprites.values()) { sp.up = true; sp.ft = 1; sp.t = 1; sp.x = sp.tx; sp.y = sp.ty; }
  audio.play('win');
  hud();
  announce(`You won ${vname(g.V)} in ${fmt(secs)} with ${g.st.moves} moves. Score ${score}.`);
  dirty = true;
  const V = g.V, moves = g.st.moves, daily = isDaily;
  sdk.timer(async () => {
    const result = await sdk.over({ mode: V.id, score, xp: V.xp, won: true, isDaily: daily, note: `Won ${V.name} in ${fmt(secs)}` });
    gameOver(sdk, {
      title: 'You won!', score, result, won: true,
      stats: [['Time', fmt(secs)], ['Best time', fmt(st.bestTime)], ['Moves', moves], ['Wins', st.won]],
      onAgain: () => startVariant(V.id),
      extra: [{ label: 'Table menu', onClick: openMenu }]
    });
  }, reduced() ? 700 : 2600);
}

async function giveUp() {
  if (!g) return;
  mode = 'over';
  const V = g.V, score = g.st.score, pct = Math.round(g.F.progress(g) * 100), moves = g.st.moves;
  sdk.store.remove('cur');
  hud();
  const result = await sdk.over({ mode: V.id, score, xp: Math.round(pct / 12), won: false, isDaily: false, note: `${V.name}: ${pct}% cleared` });
  announce(`Deal over. ${pct}% cleared.`);
  gameOver(sdk, {
    title: 'Deal over', score, result,
    stats: [['Cleared', pct + '%'], ['Moves', moves]],
    onAgain: () => startVariant(V.id),
    extra: [{ label: 'Table menu', onClick: openMenu }]
  });
}

// ---------- menu ----------
function openMenu() {
  hideHint();
  held = null;
  const inGame = g && (mode === 'play' || mode === 'auto');
  const saved = !inGame ? savedGame() : null;
  const dailyDone = sdk.isDailyDone();
  const grid = el('div', { class: 'ss-grid' }, ORDER.map(vid => {
    const V = VARIANTS[vid], s = stats[vid];
    return el('button', {
      type: 'button', class: 'gm-btn gm-btn-quiet',
      'aria-pressed': g && g.vid === vid && !isDaily ? 'true' : 'false',
      'aria-label': `${V.name} ${V.sub}${s && s.won ? `, won ${s.won}, best time ${fmt(s.bestTime)}` : ''}`,
      onclick: () => startVariant(vid)
    }, el('b', {}, V.name), el('span', {}, (V.sub || 'Classic') + (s && s.won ? ` · best ${fmt(s.bestTime)}` : '')));
  }));
  const easyText = () => `Easy deals: ${settings.easy ? 'on' : 'off'}`;
  const easyBtn = el('button', {
    type: 'button', class: 'gm-btn gm-btn-quiet', 'aria-pressed': String(settings.easy),
    onclick: () => { settings.easy = !settings.easy; saveSettings(); easyBtn.textContent = easyText(); easyBtn.setAttribute('aria-pressed', String(settings.easy)); }
  }, easyText());
  const dailyBtn = el('button', { type: 'button', class: 'gm-btn gm-btn-quiet', onclick: () => startVariant('klondike1', { daily: true }) },
    dailyDone ? 'Daily deal: done' : 'Daily deal');
  const body = [
    el('p', { class: 'ss-intro' }, 'Pick a game. Drag cards, or tap one to send it to its best spot.'),
    grid,
    el('div', { class: 'ss-opts' }, easyBtn, dailyBtn),
    el('p', { class: 'ss-note' }, 'Easy deals can always be won in Klondike, FreeCell, Pyramid and TriPeaks. For an easier Spider, pick 1 suit.')
  ];
  let buttons;
  if (inGame) buttons = [{ label: 'Continue', primary: true }, { label: 'New deal', onClick: () => startVariant(g.vid, { daily: isDaily }) }];
  else if (saved) buttons = [{ label: 'Continue', primary: true, onClick: () => resume(saved) }];
  else if (dailyUrl && !dailyDone) buttons = [{ label: 'Play today’s deal', primary: true, onClick: () => startVariant('klondike1', { daily: true }) }];
  else buttons = [{ label: 'Play', primary: true, onClick: () => startVariant(settings.last) }];
  panel({ title: 'Solitaire Suite', body, buttons, onEscape: inGame ? () => {} : null });
}

$('bMenu').addEventListener('click', () => { if (mode === 'won') return; openMenu(); });
$('bUndo').addEventListener('click', undo);
$('bHint').addEventListener('click', hint);

// ---------- pointer input ----------
function hitCard(p) {
  for (let k = rects.length - 1; k >= 0; k--) {
    const r = rects[k];
    if (p.x >= r.x && p.x <= r.x + LY.cw && p.y >= r.y && p.y <= r.y + LY.ch) return { pile: r.pile, idx: r.idx };
  }
  if (!g) return null;
  for (let i = 0; i < g.piles.length; i++) {
    if (g.st.p[i].length) continue;
    const o = LY.P[i];
    if (p.x >= o.x && p.x <= o.x + LY.cw && p.y >= o.y && p.y <= o.y + LY.ch) return { pile: i, idx: -1 };
  }
  // a little forgiveness on narrow columns: the nearest column top within half a card
  return null;
}

function pickable(pile, idx) {
  if (idx < 0) return false;
  return g.F.canPick(g, pile, idx);
}

function tap(h) {
  if (!h) { if (sel != null) { sel = null; dirty = true; } return; }
  kbd = false;
  if (held) { dropHeld(h.pile); return; }
  const m = g.F.tapMove(g, h.pile, h.idx, sel);
  if (!m) {
    if (g.V.fam === 'spider' && g.piles[h.pile].kind === 'stock' && g.st.p[0].length) { showHint('Fill every empty column before you deal a new row.'); fail(h.pile, 0); return; }
    if (h.idx >= 0 || g.piles[h.pile].kind === 'stock') fail(h.pile, h.idx);
    if (sel != null) { sel = null; dirty = true; }
    return;
  }
  act(m);
}

function dropTarget(r, p) {
  const n = drag.ids.length;
  let best = null, bestA = 0;
  for (let i = 0; i < g.piles.length; i++) {
    if (i === drag.pile) continue;
    const m = g.F.dropMove(g, drag.pile, n, i);
    if (!m) continue;
    let t = pileRect(i);
    if (g.piles[i].kind === 'tab') t = { x: t.x, y: LY.P[i].y, w: t.w, h: Math.max(t.y + t.h, LY.P[i].y + LY.ch) - LY.P[i].y };
    const ix = Math.max(0, Math.min(r.x + r.w, t.x + t.w) - Math.max(r.x, t.x));
    const iy = Math.max(0, Math.min(r.y + r.h, t.y + t.h) - Math.max(r.y, t.y));
    let a = ix * iy;
    if (p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y && p.y <= t.y + t.h) a += 1e6;
    if (a > bestA) { bestA = a; best = m; }
  }
  return best;
}

input.attach(canvas, {
  onDragStart(p) {
    if (!g || mode !== 'play' || isPanelOpen()) return false;
    const h = hitCard(p);
    drag = { h, x0: p.x, y0: p.y, active: false, ids: [], offs: [] };
    if (h && pickable(h.pile, h.idx) && !held) {
      const a = g.st.p[h.pile];
      drag.pile = h.pile;
      drag.ids = a.slice(h.idx).map(cid);
      const c0 = cardAt.get(drag.ids[0]);
      drag.grabX = p.x - c0.x; drag.grabY = p.y - c0.y;
      drag.offs = drag.ids.map(id => { const c = cardAt.get(id); return { x: c.x - c0.x, y: c.y - c0.y }; });
    }
    return true;
  },
  onDragMove(p) {
    if (!drag || !drag.ids.length) return;
    if (!drag.active && Math.hypot(p.x - drag.x0, p.y - drag.y0) > 7) { drag.active = true; sel = null; kbd = false; audio.play('move'); }
    if (drag.active) { drag.x = p.x - drag.grabX; drag.y = p.y - drag.grabY; dirty = true; }
  },
  onDragEnd(p, cancelled) {
    const d = drag;
    drag = null;
    if (!d || !g || mode !== 'play') return;
    if (!d.active) { if (!cancelled) tap(d.h); return; }
    dirty = true;
    if (cancelled) return;
    // snap the dragged sprites to where they were dropped, so a failed drop glides back
    d.ids.forEach((id, k) => { const sp = sprites.get(id); sp.x = d.x + d.offs[k].x; sp.y = d.y + d.offs[k].y; sp.tx = NaN; });
    drag = d;
    const m = dropTarget({ x: d.x, y: d.y, w: LY.cw, h: LY.ch }, p);
    drag = null;
    if (!m || !act(m)) { sync(); }
  }
});

// ---------- keyboard ----------
function navTargets() {
  const out = [];
  const fam = g.V.fam;
  g.piles.forEach((pl, i) => {
    const a = g.st.p[i];
    if (pl.kind === 'slot') {
      if (!a.length) return;
      if (fam === 'pyramid' ? g.F.free(g, i) : g.F.open(g, i)) out.push({ pile: i, idx: 0 });
      return;
    }
    if (pl.kind === 'found' && fam === 'spider') return;
    if (pl.kind === 'discard') return;
    out.push({ pile: i, idx: a.length - 1 });
  });
  return out;
}
function centerOf(t) { const r = pileRect(t.pile, t.idx); return { x: r.x + r.w / 2, y: r.y + Math.min(r.h, LY.ch) / 2 }; }

function cursorValid() {
  if (!cursor || !g.st.p[cursor.pile]) return false;
  return navTargets().some(t => t.pile === cursor.pile);
}

function moveCursor(dir) {
  const ts = navTargets();
  if (!ts.length) return;
  if (!cursorValid()) { cursor = ts.find(t => g.piles[t.pile].kind === 'tab' || g.piles[t.pile].kind === 'slot') || ts[0]; return; }
  const a = g.st.p[cursor.pile];
  if (g.piles[cursor.pile].kind === 'tab' && a.length) {
    if (cursor.idx > a.length - 1) cursor.idx = a.length - 1;
    if (dir === 'up' && cursor.idx > 0 && pickable(cursor.pile, cursor.idx - 1) && !held) { cursor.idx--; return; }
    if (dir === 'down' && cursor.idx < a.length - 1) { cursor.idx++; return; }
  }
  const c = centerOf(cursor);
  const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  let best = null, bestS = Infinity;
  for (const t of ts) {
    if (t.pile === cursor.pile) continue;
    const q = centerOf(t), dx = q.x - c.x, dy = q.y - c.y;
    const along = dx * v[0] + dy * v[1], across = Math.abs(dx * v[1] - dy * v[0]);
    if (along <= 4) continue;
    const s = along + across * 2.2;
    if (s < bestS) { bestS = s; best = t; }
  }
  if (best) cursor = { ...best };
}

function sayCursor() {
  if (!cursor) return;
  const a = g.st.p[cursor.pile], pl = g.piles[cursor.pile];
  const name = { stock: 'stock', waste: 'pile', found: 'foundation', cell: 'free cell', tab: `column ${pl.i + 1}`, slot: 'card', discard: 'discard' }[pl.kind];
  const card = cursor.idx >= 0 && a[cursor.idx] !== undefined ? (isUp(a[cursor.idx]) ? cardName(g, a[cursor.idx]) : 'face-down card') : 'empty';
  const more = pl.kind === 'tab' && cursor.idx >= 0 && cursor.idx < a.length - 1 ? `, with ${a.length - 1 - cursor.idx} on top` : '';
  announce(`${name}: ${card}${more}`);
}

function dropHeld(pile) {
  const h = held;
  if (pile === h.pile) { held = null; dirty = true; announce('Put back.'); return; }
  const m = g.F.dropMove(g, h.pile, g.st.p[h.pile].length - h.idx, pile);
  if (!m || !act(m)) { fail(h.pile, h.idx); announce('That card cannot go there.'); }
}

function keySpace() {
  if (!cursorValid()) { moveCursor('down'); dirty = true; sayCursor(); return; }
  const { pile, idx } = cursor;
  if (held) { dropHeld(pile); return; }
  const kind = g.piles[pile].kind;
  if (kind === 'stock' || g.V.fam === 'pyramid' || g.V.fam === 'tripeaks') { const m = g.F.tapMove(g, pile, idx, sel); if (!m || !act(m)) fail(pile, idx); return; }
  if (pickable(pile, idx)) {
    held = { pile, idx };
    audio.play('move');
    announce(`Picked up the ${cardName(g, g.st.p[pile][idx])}. Move to a pile and press Space.`);
  } else { fail(pile, idx); announce('Nothing to pick up here.'); }
  dirty = true;
}

input.keys({
  onKey(name, e) {
    if (isPanelOpen()) {
      // Space or Enter with the focus outside the panel: press its main button
      if (name === 'action') { const b = document.querySelector('.gm-panel .gm-btn-primary'); if (b) b.click(); }
      return;
    }
    if (!g || mode !== 'play') return;
    if (name === 'undo') return undo();
    if (name === 'back') {
      if (held || sel != null) { held = null; sel = null; dirty = true; announce('Cancelled.'); } else openMenu();
      return;
    }
    if (['left', 'right', 'up', 'down'].includes(name)) {
      if (!kbd) { kbd = true; if (!cursorValid()) { moveCursor(name); dirty = true; sayCursor(); return; } }
      moveCursor(name); dirty = true; sayCursor();
      return;
    }
    if (name === 'action') {
      kbd = true;
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (!cursorValid()) { moveCursor('down'); dirty = true; return; }
        const m = g.F.tapMove(g, cursor.pile, cursor.idx, sel);
        if (!m || !act(m)) fail(cursor.pile, cursor.idx);
      } else keySpace();
    }
  },
  onRaw(e) {
    if (e.code === 'KeyH' && !isPanelOpen()) { hint(); return true; }
    if (e.code === 'KeyN' && !isPanelOpen() && g && mode === 'play') { startVariant(g.vid, { daily: isDaily }); return true; }
    return false;
  }
});

sdk.onRestart(() => {
  closePanel();
  startVariant(g ? g.vid : settings.last, { daily: isDaily });
});
theme.onThemeChange(() => { dirty = true; });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { art.reset(); layout(true); });

resize();
mode = 'menu';
hud();
openMenu();
