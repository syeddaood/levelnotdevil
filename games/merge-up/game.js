// Merge Up: slide every tile one way; two equal tiles that meet become one tile of their sum.
// Boards 3x3 to 6x6, a 3-minute blitz, optional wildcards and blockers, limited undo and
// colour themes earned by making big tiles.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, toast, el } from '../shared/game-ui.js';
import { THEMES, themeById, tileColors, mix } from './themes.js';

const sdk = initGame('merge-up');
const { audio, input, theme } = sdk;
const $ = id => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d'), stage = $('stage'), status = $('status');
const scoreEl = $('score'), bestEl = $('best'), timeEl = $('time'), timeBox = $('timeBox'), scoreBox = $('scoreBox');
const undoBtn = $('undoBtn'), undoN = $('undoN'), pauseBtn = $('pauseBtn');

const BLITZ_SECONDS = 180;
const UNDOS = 3;
const TARGET = { 3: 256, 4: 2048, 5: 4096, 6: 8192 };
const DIRS = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };

// ---- settings and saves ----
const prefs = Object.assign({ size: 4, mode: 'classic', wild: false, block: false, theme: 'sunrise' }, sdk.store.read('prefs', {}));
const unlocks = Object.assign({ maxEver: 0 }, sdk.store.read('unlocks', {}));
const savePrefs = () => sdk.store.write('prefs', prefs);
let skin = themeById(prefs.theme);
if (skin.req > unlocks.maxEver) skin = THEMES[0];

// ---- round state ----
let N = 4, mode = 'classic', wild = false, block = false;
let grid = [], score = 0, moves = 0, sinceBlock = 0, undos = UNDOS, undoStack = [];
let timeLeft = BLITZ_SECONDS, lastShownSec = -1, maxTile = 0, celebrated = false;
let state = 'menu'; // menu | play | paused | over
let nextId = 1;
const rand = sdk.rng(Date.now());

const modeKey = () => `${mode}-${N}${wild ? 'w' : ''}${block ? 'b' : ''}`;
const say = t => { status.textContent = ''; status.textContent = t; };

// ---- animation ----
const reduced = () => theme.reducedMotion();
let SLIDE = 0.11, POP = 0.16;
let animT = 1, ghosts = [], particles = [], dirty = true, bumpT = 0, bumpDir = null;

function newTile(v, kind, r, c) { return { id: nextId++, v, kind, r, c, fromR: r, fromC: c, pop: false, spawn: false, life: 0 }; }

function emptyCells() {
  const out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!grid[r][c]) out.push([r, c]);
  return out;
}

function spawn() {
  const e = emptyCells();
  if (!e.length) return null;
  const [r, c] = e[rand.int(e.length)];
  let t;
  const wildOnBoard = grid.flat().some(x => x && x.kind === 'wild');
  if (wild && moves > 6 && !wildOnBoard && rand.chance(0.06)) t = newTile(0, 'wild', r, c);
  else t = newTile(rand.chance(0.1) ? 4 : 2, 'num', r, c);
  t.spawn = true;
  grid[r][c] = t;
  return t;
}

function maybeBlocker() {
  if (!block) return;
  sinceBlock++;
  const count = grid.flat().filter(x => x && x.kind === 'block').length;
  const cap = N >= 5 ? 2 : 1;
  const e = emptyCells();
  if (moves < 15 || sinceBlock < 16 || count >= cap || e.length < Math.max(4, N)) return;
  if (!rand.chance(0.35)) return;
  const [r, c] = e[rand.int(e.length)];
  const t = newTile(0, 'block', r, c);
  t.life = 10 + N * 2;
  t.spawn = true;
  grid[r][c] = t;
  sinceBlock = 0;
  say('A blocker landed. It crumbles in ' + t.life + ' moves.');
}

const canMerge = (a, b) => a.kind !== 'block' && b.kind !== 'block' &&
  ((a.kind === 'num' && b.kind === 'num' && a.v === b.v) || ((a.kind === 'wild') !== (b.kind === 'wild')));
const mergeValue = (a, b) => (a.kind === 'wild' ? b.v : a.v) * 2;

function hasMoves() {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const t = grid[r][c];
    if (!t) return true;
    if (c + 1 < N && grid[r][c + 1] && canMerge(t, grid[r][c + 1])) return true;
    if (r + 1 < N && grid[r + 1][c] && canMerge(t, grid[r + 1][c])) return true;
  }
  return false;
}

// ---- snapshots (undo and save) ----
function snapshot() {
  return { cells: grid.map(row => row.map(t => (t ? [t.v, t.kind, t.life] : 0))), score, moves, sinceBlock };
}
function restore(s) {
  grid = s.cells.map((row, r) => row.map((x, c) => {
    if (!x) return null;
    const t = newTile(x[0], x[1], r, c); t.life = x[2] || 0; return t;
  }));
  score = s.score; moves = s.moves; sinceBlock = s.sinceBlock || 0;
}
function saveGame() {
  if (mode !== 'classic' || state !== 'play') return;
  sdk.store.write('save', { N, wild, block, undos, maxTile, celebrated, snap: snapshot() });
}
const clearSave = () => sdk.store.remove('save');

// ---- the move ----
function move(dir) {
  if (state !== 'play') return;
  finishAnim();
  const before = snapshot();
  for (const row of grid) for (const t of row) if (t) { t.fromR = t.r; t.fromC = t.c; t.pop = false; t.spawn = false; }
  let moved = false, gained = 0, bestMerge = 0, merges = 0;
  ghosts = [];
  for (let i = 0; i < N; i++) {
    const cells = [];
    for (let j = 0; j < N; j++) {
      if (dir === 'left') cells.push([i, j]);
      else if (dir === 'right') cells.push([i, N - 1 - j]);
      else if (dir === 'up') cells.push([j, i]);
      else cells.push([N - 1 - j, i]);
    }
    let seg = [];
    const flush = () => {
      if (!seg.length) return;
      const ts = seg.map(([r, c]) => grid[r][c]).filter(Boolean);
      for (const [r, c] of seg) grid[r][c] = null;
      let k = 0, last = null;
      for (const t of ts) {
        if (last && canMerge(last, t)) {
          const [r, c] = seg[k - 1];
          const v = mergeValue(last, t);
          const nt = newTile(v, 'num', r, c);
          nt.pop = true;
          ghosts.push({ v: last.v, kind: last.kind, fromR: last.fromR, fromC: last.fromC, r, c });
          ghosts.push({ v: t.v, kind: t.kind, fromR: t.fromR, fromC: t.fromC, r, c });
          grid[r][c] = nt;
          gained += v; merges++; bestMerge = Math.max(bestMerge, v);
          last = null; moved = true;
        } else {
          const [r, c] = seg[k++];
          if (t.r !== r || t.c !== c) moved = true;
          t.r = r; t.c = c; grid[r][c] = t; last = t;
        }
      }
      seg = [];
    };
    for (const cell of cells) {
      const t = grid[cell[0]][cell[1]];
      if (t && t.kind === 'block') flush(); else seg.push(cell);
    }
    flush();
  }

  if (!moved) {
    // nothing slid: a small nudge so the key press does not feel ignored
    bumpT = reduced() ? 0 : 0.14; bumpDir = dir; dirty = true;
    audio.play('tap', { pitch: 0.7 });
    return;
  }

  undoStack.push(before);
  if (undoStack.length > UNDOS) undoStack.shift();
  moves++;
  score += gained;

  // blockers wear down one step per move
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const t = grid[r][c];
    if (t && t.kind === 'block' && --t.life <= 0) {
      grid[r][c] = null;
      ghosts.push({ v: 0, kind: 'block', fromR: r, fromC: c, r, c, crumble: true });
      if (!reduced()) burst(r, c, '#8A84A3', 8);
      say('A blocker crumbled.');
    }
  }

  spawn();
  maybeBlocker();
  startAnim();

  if (merges) {
    audio.play('pop', { pitch: 0.8 + Math.min(1.2, Math.log2(bestMerge) * 0.07) });
    if (bestMerge >= 64 && !reduced()) {
      for (const row of grid) for (const t of row) if (t && t.pop && t.v === bestMerge) burst(t.r, t.c, tileColors(skin, t.v).face, 10);
    }
    scoreBox.classList.remove('bump'); void scoreBox.offsetWidth; scoreBox.classList.add('bump');
  } else audio.play('move');

  if (bestMerge > maxTile) {
    maxTile = bestMerge;
    if (maxTile >= 64) say(`Made ${maxTile}. Score ${score}.`);
    onNewMax();
  }
  hud();
  describeBoard();
  if (!hasMoves()) { end('stuck'); return; }
  saveGame();
}

function onNewMax() {
  if (!celebrated && maxTile >= TARGET[N]) {
    celebrated = true;
    audio.play('win');
    toast(`You made ${maxTile}!`);
  } else if (maxTile >= 128) audio.play('coin', { pitch: 0.9 + Math.min(0.6, (Math.log2(maxTile) - 7) * 0.1) });
  if ([512, 1024, 2048, 4096].includes(maxTile)) sdk.award('tile' + maxTile, `Made ${maxTile}`);
  if (maxTile > unlocks.maxEver) {
    const prev = unlocks.maxEver;
    unlocks.maxEver = maxTile;
    sdk.store.write('unlocks', unlocks);
    for (const th of THEMES) if (th.req > prev && th.req <= maxTile) {
      sdk.timer(() => toast(`New theme: ${th.name}`), celebrated && maxTile >= TARGET[N] ? 2400 : 0);
      say(`New theme unlocked: ${th.name}. Pick it from the menu.`);
    }
  }
}

function undo() {
  if (state !== 'play' || !undos || !undoStack.length) { audio.play('error'); return; }
  finishAnim();
  restore(undoStack.pop());
  undos--;
  ghosts = [];
  audio.play('move', { pitch: 0.8 });
  say(`Undone. ${undos} undo${undos === 1 ? '' : 's'} left.`);
  hud(); describeBoard(); dirty = true;
  saveGame();
}

// ---- rounds ----
function begin({ resume = null } = {}) {
  closePanel();
  N = prefs.size; mode = prefs.mode; wild = prefs.wild; block = prefs.block;
  grid = Array.from({ length: N }, () => Array(N).fill(null));
  score = 0; moves = 0; sinceBlock = 0; undos = UNDOS; undoStack = []; maxTile = 0; celebrated = false;
  timeLeft = BLITZ_SECONDS; lastShownSec = -1; ghosts = []; particles = [];
  if (resume) {
    N = resume.N; wild = resume.wild; block = resume.block; mode = 'classic';
    restore(resume.snap); undos = resume.undos; maxTile = resume.maxTile; celebrated = resume.celebrated;
    for (const row of grid) for (const t of row) if (t) t.spawn = true;
  } else {
    clearSave();
    spawn(); spawn();
    for (const row of grid) for (const t of row) if (t && t.kind === 'num') maxTile = Math.max(maxTile, t.v);
  }
  state = 'play';
  timeBox.hidden = mode !== 'blitz';
  timeBox.classList.remove('warn');
  sdk.start(mode);
  startAnim();
  layout();
  hud();
  describeBoard();
  say(`${mode === 'blitz' ? 'Blitz' : 'New game'} on ${N} by ${N}. Use the arrow keys or swipe.`);
  if (resume) saveGame();
}

async function end(why) {
  if (state !== 'play') return;
  state = 'over';
  clearSave();
  audio.play(why === 'time' ? 'level' : 'lose');
  const xp = Math.max(5, Math.min(40, Math.round(Math.log2(Math.max(2, maxTile)) * 3 + score / 1500)));
  const title = why === 'time' ? 'Time is up' : 'No moves left';
  say(`${title}. Score ${score}. Top tile ${maxTile}.`);
  const result = await sdk.over({ mode: modeKey(), score, xp, note: `Top tile ${Math.max(maxTile, unlocks.maxEver)}` });
  hud();
  // let the last slide finish before the panel covers the board
  sdk.timer(() => {
    if (state !== 'over') return;
    gameOver(sdk, {
      title, score, result,
      stats: [['Top tile', maxTile], ['Moves', moves]],
      onAgain: () => begin(),
      extra: [{ label: 'Menu', quiet: true, onClick: menu }]
    });
  }, reduced() ? 0 : 450);
}

// ---- HUD ----
function hud() {
  scoreEl.textContent = score;
  const b = sdk.best(modeKey()) || 0;
  bestEl.textContent = Math.max(b, score);
  undoN.textContent = undos;
  undoBtn.disabled = state !== 'play' || !undos || !undoStack.length;
  undoBtn.setAttribute('aria-label', `Undo, ${undos} left`);
  showTime();
}
function showTime() {
  if (mode !== 'blitz') return;
  const s = Math.max(0, Math.ceil(timeLeft));
  if (s === lastShownSec) return;
  lastShownSec = s;
  timeEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  timeBox.classList.toggle('warn', s <= 10);
  if (state === 'play') {
    if (s === 60) say('One minute left.');
    if (s === 10) say('Ten seconds left.');
    if (s <= 5 && s > 0) audio.play('tap', { pitch: 1.4 });
  }
}
function describeBoard() {
  const e = emptyCells().length;
  canvas.setAttribute('aria-label', `${N} by ${N} board. Score ${score}. Top tile ${maxTile}. ${e} empty cell${e === 1 ? '' : 's'}.`);
}

// ---- menus ----
function seg(label, options, get, set) {
  const btns = options.map(([value, text]) => el('button', {
    type: 'button', class: 'gm-btn', 'aria-pressed': String(get() === value),
    onclick: () => { set(value); btns.forEach((b, i) => b.setAttribute('aria-pressed', String(get() === options[i][0]))); refreshBest(); }
  }, text));
  return el('div', { class: 'mu-opt', role: 'group', 'aria-label': label }, el('span', {}, label), el('div', { class: 'mu-seg' }, btns));
}
function toggle(text, key) {
  const b = el('button', {
    type: 'button', class: 'gm-btn', 'aria-pressed': String(prefs[key]),
    onclick: () => { prefs[key] = !prefs[key]; b.setAttribute('aria-pressed', String(prefs[key])); savePrefs(); refreshBest(); }
  }, text);
  return b;
}
let bestLine = null;
function refreshBest() {
  if (!bestLine) return;
  const k = `${prefs.mode}-${prefs.size}${prefs.wild ? 'w' : ''}${prefs.block ? 'b' : ''}`;
  const b = sdk.best(k);
  bestLine.replaceChildren(b ? 'Best here: ' : 'No score yet on this setup', b ? el('b', {}, String(b)) : '');
}

function menu() {
  state = state === 'play' || state === 'paused' ? state : 'menu';
  const save = sdk.store.read('save', null);
  bestLine = el('p', { class: 'mu-best' });
  const body = el('div', { class: 'mu-menu' },
    seg('Board', [[3, '3×3'], [4, '4×4'], [5, '5×5'], [6, '6×6']], () => prefs.size, v => { prefs.size = v; savePrefs(); }),
    seg('Mode', [['classic', 'Classic'], ['blitz', 'Blitz 3:00']], () => prefs.mode, v => { prefs.mode = v; savePrefs(); }),
    el('div', { class: 'mu-opt', role: 'group', 'aria-label': 'Extras' }, el('span', {}, 'Extras'),
      el('div', { class: 'mu-seg' }, toggle('Wildcards', 'wild'), toggle('Blockers', 'block'),
        el('button', { type: 'button', class: 'gm-btn', onclick: themesPanel }, 'Themes'))),
    bestLine);
  refreshBest();
  let buttons;
  if (state === 'paused') buttons = [{ label: 'Resume', primary: true, onClick: resumeGame }, { label: 'New game', onClick: () => begin() }];
  else {
    buttons = [{ label: 'Play', primary: true, onClick: () => begin() }];
    if (save && save.snap) buttons.push({ label: `Continue ${save.N}×${save.N}`, onClick: () => begin({ resume: save }) });
  }
  panel({ title: state === 'paused' ? 'Paused' : 'Merge Up', body: [body], buttons, onEscape: state === 'paused' ? resumeGame : null });
}

function themesPanel() {
  const grid2 = el('div', { class: 'mu-themes' }, THEMES.map(th => {
    const locked = th.req > unlocks.maxEver;
    return el('button', {
      type: 'button', class: 'gm-btn mu-theme', 'aria-disabled': locked ? 'true' : null, 'aria-pressed': String(skin.id === th.id),
      'aria-label': locked ? `${th.name}, locked: make a ${th.req} tile` : th.name,
      onclick: () => {
        if (locked) { audio.play('error'); toast(`Make a ${th.req} tile to unlock ${th.name}`); return; }
        skin = th; prefs.theme = th.id; savePrefs(); dirty = true; draw();
        grid2.querySelectorAll('.mu-theme').forEach((b, i) => b.setAttribute('aria-pressed', String(THEMES[i].id === th.id)));
        audio.play('tap');
      }
    }, el('span', { class: 'mu-sw', 'aria-hidden': 'true' }, [0, 2, 5, 8].map(i => el('i', { style: { background: th.ramp[i] } }))),
    th.name, locked ? el('small', {}, `Make ${th.req}`) : null);
  }));
  panel({ title: 'Themes', body: [el('p', {}, 'Make bigger tiles to earn more.'), grid2], buttons: [{ label: 'Done', primary: true, onClick: menu }], onEscape: menu });
}

function pauseGame() {
  if (state !== 'play') return;
  state = 'paused';
  say('Paused.');
  menu();
}
function resumeGame() {
  if (state !== 'paused') return;
  closePanel();
  state = 'play';
  say('Back in the game.');
  hud();
}

// ---- input ----
input.attach(canvas, { onSwipe: dir => { if (!isPanelOpen()) move(dir); } }, { swipeMin: 24 });
input.keys({
  // a panel already handled this key (Escape closing it): do not act on it twice
  onRaw: e => e.defaultPrevented,
  onKey(name) {
    if (isPanelOpen()) {
      if (name === 'action' && state === 'menu') begin();
      else if ((name === 'back' || name === 'pause') && state === 'paused') resumeGame();
      return;
    }
    if (state !== 'play') return;
    if (DIRS[name]) move(name);
    else if (name === 'undo') undo();
    else if (name === 'pause' || name === 'back') pauseGame();
  }
});
undoBtn.addEventListener('click', undo);
pauseBtn.addEventListener('click', () => { if (state === 'play') pauseGame(); else if (!isPanelOpen()) menu(); });
sdk.onRestart(() => { closePanel(); if (state === 'play') clearSave(); begin(); });
theme.onThemeChange(() => { dirty = true; draw(); });
sdk.lifecycle.onTeardown(saveGame);

// ---- drawing ----
let W = 0, H = 0, dpr = 1, B = { x: 0, y: 0, s: 0, gap: 0, cell: 0 };
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = stage.clientWidth; H = stage.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  layout();
  dirty = true; draw();
}
function layout() {
  const pad = Math.max(10, Math.min(W, H) * 0.04);
  const s = Math.max(120, Math.min(W - pad * 2, H - pad * 2, 720));
  const gap = Math.max(4, s * (N >= 6 ? 0.018 : N === 5 ? 0.022 : 0.028));
  B = { x: Math.round((W - s) / 2), y: Math.round((H - s) / 2), s, gap, cell: (s - gap * (N + 1)) / N };
}
addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

const ease = t => 1 - (1 - t) ** 3;
function startAnim() {
  SLIDE = reduced() ? 0 : 0.11; POP = reduced() ? 0 : 0.16;
  animT = 0; dirty = true;
  if (!SLIDE && !POP) finishAnim();
}
function finishAnim() {
  animT = 1; ghosts = [];
  for (const row of grid) for (const t of row) if (t) { t.fromR = t.r; t.fromC = t.c; t.pop = false; t.spawn = false; }
  dirty = true;
}
const cellX = c => B.x + B.gap + c * (B.cell + B.gap);
const cellY = r => B.y + B.gap + r * (B.cell + B.gap);

function burst(r, c, color, n) {
  const x = cellX(c) + B.cell / 2, y = cellY(r) + B.cell / 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand.next() * 0.5, sp = B.cell * (1.6 + rand.next() * 1.6);
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + rand.next() * 0.2, age: 0, color, s: Math.max(3, B.cell * 0.07) });
  }
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(cx, cy, R, r, pts = 5) {
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / pts, d = i % 2 ? r : R;
    ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  ctx.closePath();
}

function deco(kind, s, h, col) {
  ctx.save();
  rr(-h, -h, s, s - Math.max(2, s * 0.06), s * 0.14);
  ctx.clip();
  ctx.fillStyle = col; ctx.strokeStyle = col;
  if (kind === 'shine') {
    ctx.fillStyle = '#FFFFFF'; ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.moveTo(-h, -h); ctx.lineTo(-h + s * 0.45, -h); ctx.lineTo(-h, -h + s * 0.45); ctx.fill();
  } else if (kind === 'dots') {
    ctx.globalAlpha = 0.16;
    const st = s / 5;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { ctx.beginPath(); ctx.arc(-h + i * st + (j % 2) * st / 2, -h + j * st, s * 0.03, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === 'flame') {
    ctx.globalAlpha = 0.2;
    ctx.beginPath(); ctx.moveTo(-h, h);
    for (let i = 0; i <= 6; i++) ctx.lineTo(-h + (i * s) / 6, h - s * (i % 2 ? 0.34 : 0.16));
    ctx.lineTo(h, h); ctx.fill();
  } else if (kind === 'waves') {
    ctx.globalAlpha = 0.22; ctx.lineWidth = Math.max(1.5, s * 0.035);
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      const y0 = h - s * (0.18 + k * 0.16);
      for (let x = -h; x <= h; x += 2) ctx.lineTo(x, y0 + Math.sin((x / s) * Math.PI * 4) * s * 0.035);
      ctx.stroke();
    }
  } else if (kind === 'stripes') {
    ctx.globalAlpha = 0.15; ctx.lineWidth = s * 0.08;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(-h + k * s * 0.35, h); ctx.lineTo(-h + k * s * 0.35 + s, -h); ctx.stroke(); }
  } else if (kind === 'stars') {
    ctx.globalAlpha = 0.45;
    const sp = [[-0.32, -0.3], [0.3, -0.34], [0.36, 0.26], [-0.3, 0.3], [0.05, -0.4]];
    for (const [a, b] of sp) { star(a * s, b * s, s * 0.04, s * 0.016, 4); ctx.fill(); }
  }
  ctx.restore();
}

function drawTile(t, x, y, k = 1, alpha = 1) {
  const s = B.cell, h = s / 2, lip = Math.max(2, s * 0.06), rad = s * 0.14;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x + h, y + h);
  if (k !== 1) ctx.scale(k, k);
  let face, shade, text;
  if (t.kind === 'block') { face = '#4A4560'; shade = '#2B2740'; text = '#E3F0F2'; }
  else if (t.kind === 'wild') { face = '#FFD84D'; shade = '#B8860B'; text = '#0D061D'; }
  else ({ face, shade, text } = tileColors(skin, t.v));
  ctx.fillStyle = shade; rr(-h, -h + lip, s, s - lip, rad); ctx.fill();
  ctx.fillStyle = face; rr(-h, -h, s, s - lip, rad); ctx.fill();
  const cy = -lip / 2;
  if (t.kind === 'block') {
    // a cracked stone slab; the number is how many moves until it crumbles
    ctx.strokeStyle = '#8A84A3'; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-h * 0.7, -h * 0.5); ctx.lineTo(-h * 0.2, -h * 0.1); ctx.lineTo(-h * 0.35, h * 0.4);
    ctx.moveTo(-h * 0.2, -h * 0.1); ctx.lineTo(h * 0.3, -h * 0.25); ctx.lineTo(h * 0.65, -h * 0.65); ctx.stroke();
    ctx.fillStyle = text;
    ctx.font = `700 ${Math.round(s * 0.26)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, t.life)), h * 0.38, h * 0.38);
  } else if (t.kind === 'wild') {
    ctx.fillStyle = '#0D061D';
    star(0, cy - s * 0.06, s * 0.26, s * 0.11); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; star(0, cy - s * 0.06, s * 0.12, s * 0.05); ctx.fill();
    ctx.fillStyle = text;
    ctx.font = `${Math.round(s * 0.18)}px Bungee, "Arial Black", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('×2', 0, cy + s * 0.3);
  } else {
    deco(skin.deco, s, h, text === '#FFFFFF' ? '#FFFFFF' : mix(face, '#0D061D', 0.6));
    const label = String(t.v), d = label.length;
    let fs = s * (d <= 2 ? 0.44 : d === 3 ? 0.36 : d === 4 ? 0.29 : 0.24);
    ctx.font = `${Math.round(fs)}px Bungee, "Arial Black", sans-serif`;
    const w = ctx.measureText(label).width;
    if (w > s * 0.84) { fs *= (s * 0.84) / w; ctx.font = `${Math.round(fs)}px Bungee, "Arial Black", sans-serif`; }
    ctx.fillStyle = text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, cy + fs * 0.04);
  }
  ctx.restore();
}

function draw() {
  if (!W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('bg');
  ctx.fillRect(0, 0, W, H);
  if (!grid.length) return;
  let ox = 0, oy = 0;
  if (bumpT > 0 && bumpDir) { const k = Math.sin((1 - bumpT / 0.14) * Math.PI) * 4; ox = DIRS[bumpDir][1] * k; oy = DIRS[bumpDir][0] * k; }
  ctx.translate(ox, oy);
  ctx.fillStyle = theme.color('ink');
  rr(B.x, B.y, B.s, B.s, Math.max(8, B.s * 0.03)); ctx.fill();
  ctx.fillStyle = theme.color('line');
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { rr(cellX(c), cellY(r), B.cell, B.cell, B.cell * 0.14); ctx.fill(); }

  const slideK = SLIDE ? Math.min(1, (animT * (SLIDE + POP)) / SLIDE) : 1;
  const popT = SLIDE + POP ? Math.max(0, animT * (SLIDE + POP) - SLIDE) / (POP || 1) : 1;
  const e = ease(slideK);
  const sliding = slideK < 1;
  for (const g of ghosts) {
    if (g.crumble) { if (sliding) drawTile(g, cellX(g.c), cellY(g.r), 1 - 0.3 * e, 1 - e); continue; }
    if (!sliding) continue;
    drawTile(g, cellX(g.fromC) + (cellX(g.c) - cellX(g.fromC)) * e, cellY(g.fromR) + (cellY(g.r) - cellY(g.fromR)) * e);
  }
  for (const row of grid) for (const t of row) {
    if (!t) continue;
    if (t.pop || t.spawn) {
      if (sliding) continue;
      const k = t.pop ? 1 + 0.16 * Math.sin(Math.min(1, popT) * Math.PI) : 0.3 + 0.7 * ease(Math.min(1, popT));
      drawTile(t, cellX(t.c), cellY(t.r), k, t.spawn ? Math.min(1, 0.3 + popT) : 1);
    } else {
      drawTile(t, cellX(t.fromC) + (cellX(t.c) - cellX(t.fromC)) * e, cellY(t.fromR) + (cellY(t.r) - cellY(t.fromR)) * e);
    }
  }
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
  }
  ctx.globalAlpha = 1;
}

sdk.loop(dt => {
  if (state === 'play' && mode === 'blitz' && !isPanelOpen()) {
    timeLeft -= dt;
    showTime();
    if (timeLeft <= 0) { timeLeft = 0; showTime(); end('time'); }
  }
  if (animT < 1) {
    const total = SLIDE + POP;
    animT = total ? Math.min(1, animT + dt / total) : 1;
    if (animT >= 1) finishAnim();
    dirty = true;
  }
  if (bumpT > 0) { bumpT = Math.max(0, bumpT - dt); dirty = true; }
  if (particles.length) {
    for (const p of particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy = p.vy * 0.9 + 300 * dt; }
    particles = particles.filter(p => p.age < p.life);
    dirty = true;
  }
  if (dirty) { dirty = false; draw(); }
});

if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true; });

// first frame: an empty board behind the menu
N = prefs.size; mode = prefs.mode; wild = prefs.wild; block = prefs.block;
grid = Array.from({ length: N }, () => Array(N).fill(null));
resize();
hud();
menu();
