// Block Drop: drag pieces from a tray of three onto an 8x8 board. Full rows and columns
// clear; clears on back-to-back placements build a combo. Combos earn bombs, big clears
// earn new pieces, and there is one undo. ?daily=1 deals the same pieces to everyone.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, toast, el } from '../shared/game-ui.js';
import { PIECES, COLORS, STONE, pickPiece } from './pieces.js';

const sdk = initGame('block-drop');
const { audio, input, theme } = sdk;
const $ = id => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d'), stage = $('stage'), status = $('status');
const scoreEl = $('score'), bestEl = $('best'), bestLabel = $('bestLabel');
const bombBtn = $('bombBtn'), swapBtn = $('swapBtn'), undoBtn = $('undoBtn'), menuBtn = $('menuBtn');
const bombN = $('bombN'), swapN = $('swapN');

const SIZE = 8, MAX_POWER = 3;
const urlDaily = new URLSearchParams(location.search).has('daily');
const reduced = () => theme.reducedMotion();
const say = t => { status.textContent = ''; status.textContent = t; };
const SHADES = COLORS.map(c => shade(c, 0.4));

// ---- round state ----
let board = [], tray = [null, null, null], score = 0, combo = 0, bestCombo = 0, bombs = 0, shuffles = 0;
let undoLeft = 1, undoSnap = null, placed = 0, lines = 0, isDaily = false;
let state = 'menu'; // menu | play | paused | over
let rand = sdk.rng(Date.now()), seqRand = null, seq = [], seqIndex = 0;
let fitsNow = [true, true, true], stuck = false;

// ---- interaction state ----
let sel = -1, ghost = null;            // keyboard / tap placement
let bombMode = false, aim = null;      // bomb aiming
let drag = null, back = null;          // pointer drag and the slide back to the tray
let fx = [], pops = [], texts = [], particles = [], trayIn = 1, pulse = 0, dirty = true;

const emptyBoard = () => Array.from({ length: SIZE }, () => Array(SIZE).fill(0));

function canPlace(pi, r, c) {
  if (pi == null) return false;
  for (const [dr, dc] of PIECES[pi].cells) {
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE || board[rr][cc]) return false;
  }
  return true;
}
function fits(pi) {
  if (pi == null) return false;
  const p = PIECES[pi];
  for (let r = 0; r <= SIZE - p.h; r++) for (let c = 0; c <= SIZE - p.w; c++) if (canPlace(pi, r, c)) return true;
  return false;
}

// ---- dealing ----
function nextFromSeq() {
  while (seq.length <= seqIndex) seq.push(pickPiece(seqRand));
  return seq[seqIndex++];
}
function deal() {
  if (isDaily) { tray = [nextFromSeq(), nextFromSeq(), nextFromSeq()]; }
  else {
    // classic is kind: it tries a few hands so at least one piece fits
    for (let t = 0; t < 16; t++) {
      tray = [pickPiece(rand), pickPiece(rand), pickPiece(rand)];
      if (tray.some(fits)) break;
    }
  }
  trayIn = reduced() ? 1 : 0;
}

// ---- actions ----
function snapshot() {
  undoSnap = { board: board.map(r => r.slice()), tray: tray.slice(), score, combo, bombs, shuffles, seqIndex, placed, lines };
}

function place(i, r, c) {
  const pi = tray[i];
  if (!canPlace(pi, r, c)) { audio.play('error'); return false; }
  snapshot();
  const p = PIECES[pi];
  for (const [dr, dc] of p.cells) {
    board[r + dr][c + dc] = p.color + 1;
    pops.push({ r: r + dr, c: c + dc, t: 0 });
  }
  tray[i] = null;
  sel = -1; ghost = null;
  placed++;
  score += p.cells.length;
  const rows = [], cols = [];
  for (let y = 0; y < SIZE; y++) if (board[y].every(Boolean)) rows.push(y);
  for (let x = 0; x < SIZE; x++) if (board.every(row => row[x])) cols.push(x);
  const L = rows.length + cols.length;
  if (L) {
    combo++;
    bestCombo = Math.max(bestCombo, combo);
    lines += L;
    const pts = 5 * L * (L + 1) * combo;
    score += pts;
    const hit = new Map();
    for (const y of rows) for (let x = 0; x < SIZE; x++) hit.set(y * SIZE + x, [y, x]);
    for (const x of cols) for (let y = 0; y < SIZE; y++) hit.set(y * SIZE + x, [y, x]);
    let sx = 0, sy = 0, k = 0;
    for (const [y, x] of hit.values()) {
      fx.push({ r: y, c: x, color: board[y][x] - 1, t: 0, delay: reduced() ? 0 : (Math.abs(y - r) + Math.abs(x - c)) * 0.018 });
      if (!reduced()) burst(B.x + (x + 0.5) * B.cell, B.y + (y + 0.5) * B.cell, COLORS[board[y][x] - 1], 2);
      board[y][x] = 0;
      sx += x; sy += y; k++;
    }
    const cx = sx / k, cy = sy / k;
    floatText(`+${pts}`, cx, cy, '#FFFFFF', 1);
    if (combo >= 2) floatText(`Combo ×${combo}`, cx, cy - 0.9, '#FFD84D', 1.2);
    audio.play('clear', { pitch: 1 + Math.min(0.7, (combo - 1) * 0.12) });
    let msg = `Cleared ${L} line${L > 1 ? 's' : ''}${combo >= 2 ? `, combo ${combo}` : ''}. Score ${score}.`;
    if (combo % 3 === 0 && bombs < MAX_POWER) {
      bombs++; msg += ' Bomb earned.';
      sdk.timer(() => { audio.play('coin'); toast('Bomb earned'); }, 250);
    }
    if (L >= 3 && shuffles < MAX_POWER) {
      shuffles++; msg += ' New pieces earned.';
      sdk.timer(() => { audio.play('coin', { pitch: 1.2 }); toast('New pieces earned'); }, 600);
    }
    if (board.every(row => row.every(v => !v))) {
      score += 300; msg += ' Board clear, 300 bonus.';
      floatText('Board clear +300', 3.5, 3.5, '#3EF0C0', 1.3);
      sdk.timer(() => audio.play('win'), 200);
    }
    say(msg);
  } else {
    combo = 0;
    audio.play('place');
    say(`Placed. Score ${score}.`);
  }
  if (tray.every(x => x == null)) deal();
  afterAction();
  return true;
}

function blast(r, c) {
  let n = 0;
  for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (y >= 0 && x >= 0 && y < SIZE && x < SIZE && board[y][x]) n++;
  if (!n) { audio.play('error'); say('Nothing to blast there.'); return; }
  snapshot();
  for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) {
    if (y < 0 || x < 0 || y >= SIZE || x >= SIZE || !board[y][x]) continue;
    fx.push({ r: y, c: x, color: board[y][x] - 1, t: 0, delay: reduced() ? 0 : (Math.abs(y - r) + Math.abs(x - c)) * 0.03 });
    board[y][x] = 0;
  }
  bombs--;
  score += n * 2;
  bombMode = false; aim = null;
  audio.play('pop', { pitch: 0.5 });
  audio.tone(90, { dur: 0.25, type: 'sawtooth', vol: 0.3, slide: 40 });
  floatText(`+${n * 2}`, c, r, '#FFFFFF', 1);
  if (!reduced()) burst((c + 0.5) * B.cell + B.x, (r + 0.5) * B.cell + B.y, '#FF4A86', 18);
  say(`Blasted ${n} block${n > 1 ? 's' : ''}. Score ${score}.`);
  afterAction();
}

function swapTray() {
  if (state !== 'play') return;
  if (!shuffles) { audio.play('error'); say('No new pieces left. Big clears of 3 lines earn more.'); return; }
  snapshot();
  shuffles--;
  sel = -1; ghost = null; bombMode = false;
  deal();
  audio.play('move', { pitch: 1.3 });
  say('New pieces dealt.');
  afterAction();
}

function undo() {
  if (state !== 'play') return;
  if (!undoLeft || !undoSnap) { audio.play('error'); say(undoLeft ? 'Nothing to undo yet.' : 'The undo is used up.'); return; }
  closePanel();
  const s = undoSnap;
  board = s.board; tray = s.tray; score = s.score; combo = s.combo; bombs = s.bombs; shuffles = s.shuffles;
  seqIndex = s.seqIndex; placed = s.placed; lines = s.lines;
  undoLeft = 0; undoSnap = null;
  sel = -1; ghost = null; bombMode = false; aim = null; fx = []; pops = [];
  audio.play('move', { pitch: 0.8 });
  say(`Undone. Score ${score}.`);
  afterAction();
}

function toggleBomb() {
  if (state !== 'play' || isPanelOpen()) return;
  if (bombMode) { bombMode = false; aim = null; say('Bomb put away.'); hud(); dirty = true; return; }
  if (!bombs) { audio.play('error'); say('No bombs. A combo of 3 earns one.'); return; }
  bombMode = true; sel = -1; ghost = null;
  aim = aim || { r: 3, c: 3 };
  say('Bomb ready. Move with arrows or tap a cell, then press Space or tap it again to blast 3 by 3.');
  audio.play('tap');
  hud(); dirty = true;
}

function afterAction() {
  fitsNow = tray.map(fits);
  stuck = false;
  hud();
  describe();
  dirty = true;
  saveGame();
  if (tray.some((pi, i) => pi != null && fitsNow[i])) return;
  if (bombs || shuffles) {
    const how = bombs && shuffles ? 'a bomb or new pieces' : bombs ? 'a bomb' : 'new pieces';
    stuck = true;
    say(`No piece fits. Try ${how}.`);
    return;
  }
  if (undoLeft && undoSnap) {
    audio.play('error');
    say('No piece fits. Undo your last move, or end the round.');
    panel({
      title: 'No room left',
      body: [el('p', {}, 'No piece fits. Undo your last move, or end the round.')],
      buttons: [{ label: 'Undo', primary: true, onClick: undo }, { label: 'End round', onClick: () => end() }],
      onEscape: () => end()
    });
    return;
  }
  end();
}

// ---- rounds ----
function begin(daily, resume = null) {
  closePanel();
  isDaily = daily;
  board = emptyBoard();
  score = 0; combo = 0; bestCombo = 0; bombs = 1; shuffles = 1; undoLeft = 1; undoSnap = null; placed = 0; lines = 0;
  sel = -1; ghost = null; bombMode = false; aim = null; drag = null; back = null; stuck = false;
  fx = []; pops = []; texts = []; particles = [];
  seq = []; seqIndex = 0;
  if (resume) {
    isDaily = false;
    board = resume.board; tray = resume.tray; score = resume.score; combo = resume.combo; bestCombo = resume.bestCombo || 0;
    bombs = resume.bombs; shuffles = resume.shuffles; undoLeft = resume.undoLeft; placed = resume.placed; lines = resume.lines;
    rand = sdk.rng(Date.now());
    trayIn = 1;
  } else if (isDaily) {
    const layout = sdk.dailyRng('board');
    seqRand = sdk.dailyRng('pieces');
    // a few grey starting blocks, never a full line
    const n = 8 + layout.int(6);
    for (let k = 0; k < n * 3 && board.flat().filter(Boolean).length < n; k++) {
      const r = layout.int(SIZE), c = layout.int(SIZE);
      if (board[r][c]) continue;
      board[r][c] = STONE + 1;
      if (board[r].every(Boolean) || board.every(row => row[c])) board[r][c] = 0;
    }
    deal();
  } else {
    clearSave();
    rand = sdk.rng(Date.now());
    deal();
  }
  state = 'play';
  sdk.start(isDaily ? 'daily' : 'classic');
  bestLabel.textContent = isDaily ? 'Today' : 'Best';
  fitsNow = tray.map(fits);
  hud(); describe(); dirty = true;
  say(`${isDaily ? 'Daily board' : 'New game'}. Drag a piece onto the board, or press 1, 2 or 3 to pick one.`);
}

async function end() {
  if (state !== 'play') return;
  state = 'over';
  closePanel();
  clearSave();
  sel = -1; ghost = null; bombMode = false; drag = null;
  audio.play('lose');
  const xp = Math.max(5, Math.min(40, 5 + Math.round(score / 120)));
  const mode = isDaily ? 'daily' : 'classic';
  const prevBest = sdk.best('classic') || 0;
  say(`No room left. Game over. Score ${score}.`);
  const result = await sdk.over({ mode, score, xp, isDaily, note: isDaily ? `Daily ${score}` : `Best ${Math.max(prevBest, score)}` });
  hud();
  sdk.timer(() => {
    if (state !== 'over') return;
    gameOver(sdk, {
      title: isDaily ? 'Daily done' : 'No room left',
      score, result,
      stats: [['Lines', lines], ['Best combo', bestCombo], ['Pieces', placed]],
      onAgain: () => begin(isDaily),
      extra: [{ label: 'Menu', quiet: true, onClick: menu }]
    });
  }, reduced() ? 0 : 600);
}

function saveGame() {
  if (isDaily || state !== 'play') return;
  sdk.store.write('save', { board, tray, score, combo, bestCombo, bombs, shuffles, undoLeft, placed, lines });
}
const clearSave = () => sdk.store.remove('save');

// ---- HUD ----
function hud() {
  scoreEl.textContent = score;
  const b = isDaily ? sdk.best(`daily.${sdk.todayKey()}`) : sdk.best('classic');
  bestEl.textContent = Math.max(b || 0, score);
  bombN.textContent = bombs; swapN.textContent = shuffles;
  bombN.hidden = !bombs; swapN.hidden = !shuffles;
  const playing = state === 'play';
  bombBtn.disabled = !playing || (!bombs && !bombMode);
  swapBtn.disabled = !playing || !shuffles;
  undoBtn.disabled = !playing || !undoLeft || !undoSnap;
  bombBtn.setAttribute('aria-pressed', String(bombMode));
  bombBtn.setAttribute('aria-label', `Bomb, ${bombs} left`);
  swapBtn.setAttribute('aria-label', `New pieces, ${shuffles} left`);
  undoBtn.setAttribute('aria-label', `Undo, ${undoLeft} left`);
}
function describe() {
  const filled = board.flat().filter(Boolean).length;
  const left = tray.filter(x => x != null).length;
  canvas.setAttribute('aria-label', `8 by 8 board, ${filled} of 64 cells filled. ${left} piece${left === 1 ? '' : 's'} in the tray. Score ${score}.`);
}

// ---- menus ----
function menu() {
  if (state !== 'paused') state = 'menu';
  let daily = urlDaily;
  const done = sdk.isDailyDone();
  const todayBest = sdk.best(`daily.${sdk.todayKey()}`);
  const note = el('p', { class: 'bd-note' });
  const save = sdk.store.read('save', null);
  const showNote = () => {
    if (daily) note.replaceChildren(done ? 'Today’s daily is done. Your best: ' : 'Same board and pieces for everyone today.', done ? el('b', {}, String(todayBest ?? 0)) : '');
    else { const b = sdk.best('classic'); note.replaceChildren(b ? 'Your best: ' : 'Fill rows and columns to clear them.', b ? el('b', {}, String(b)) : ''); }
  };
  const opts = [['Classic', false], [done ? 'Daily (done)' : 'Daily board', true]];
  const btns = opts.map(([label, v]) => el('button', {
    type: 'button', class: 'gm-btn', 'aria-pressed': String(daily === v),
    onclick: () => { daily = v; btns.forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][1] === daily))); showNote(); }
  }, label));
  showNote();
  const body = el('div', { class: 'bd-menu' }, el('div', { class: 'bd-seg', role: 'group', 'aria-label': 'Mode' }, btns), note);
  const buttons = state === 'paused'
    ? [{ label: 'Resume', primary: true, onClick: resumeGame }, { label: 'New game', onClick: () => begin(daily) }]
    : [{ label: 'Play', primary: true, onClick: () => begin(daily) }];
  if (state !== 'paused' && save && save.board) buttons.push({ label: 'Continue', onClick: () => begin(false, save) });
  panel({ title: state === 'paused' ? 'Paused' : 'Block Drop', body: [body], buttons, onEscape: state === 'paused' ? resumeGame : null });
  menuDaily = () => daily;
}
let menuDaily = () => urlDaily;

function pauseGame() {
  if (state !== 'play' || isPanelOpen()) return;
  state = 'paused';
  drag = null;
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

// ---- layout ----
let W = 0, H = 0, dpr = 1, B = { x: 0, y: 0, cell: 30, s: 240 }, slots = [], land = false;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = stage.clientWidth; H = stage.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  layout();
  dirty = true; draw();
}
function layout() {
  const pad = 10, TR = 0.33;
  land = W / H > 1.15;
  if (!land) {
    const b = Math.min(W - pad * 2, (H - pad * 3) / (1 + TR), 640);
    const cell = Math.floor(b / SIZE), s = cell * SIZE, th = Math.round(s * TR);
    const total = s + pad + th;
    const x = Math.round((W - s) / 2), y = Math.round(Math.max(pad, (H - total) / 2));
    B = { x, y, cell, s };
    slots = [0, 1, 2].map(i => ({ x: x + (i * s) / 3, y: y + s + pad, w: s / 3, h: th }));
  } else {
    const TW = 0.4;
    const b = Math.min(H - pad * 2, (W - pad * 3) / (1 + TW), 720);
    const cell = Math.floor(b / SIZE), s = cell * SIZE, tw = Math.round(s * TW);
    const total = s + pad * 2 + tw;
    const x = Math.round((W - total) / 2), y = Math.round((H - s) / 2);
    B = { x, y, cell, s };
    slots = [0, 1, 2].map(i => ({ x: x + s + pad * 2, y: y + (i * s) / 3, w: tw, h: s / 3 }));
  }
}
/** The cell size of a piece in the tray: pieces up to 3 long share one size; longer ones shrink to fit. */
function trayCell(pi, i) {
  const p = PIECES[pi], sl = slots[i];
  return Math.min(B.cell * 0.62, (sl.w * 0.8) / Math.max(p.w, 3), (sl.h * 0.8) / Math.max(p.h, 3));
}
addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

// ---- drawing helpers ----
function shade(hex, k) {
  const n = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return '#' + n.map(v => Math.round(v * (1 - k)).toString(16).padStart(2, '0')).join('');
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
function blockAt(x, y, s, ci, alpha = 1, k = 1) {
  const inset = Math.max(1, s * 0.05);
  if (k !== 1) { x += (s * (1 - k)) / 2; y += (s * (1 - k)) / 2; s *= k; }
  const w = s - inset * 2, lip = Math.max(1.5, s * 0.1), r = s * 0.16;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = SHADES[ci]; rr(x + inset, y + inset, w, w, r); ctx.fill();
  ctx.fillStyle = COLORS[ci]; rr(x + inset, y + inset, w, w - lip, r); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  rr(x + inset + s * 0.14, y + inset + s * 0.12, s * 0.3, s * 0.11, s * 0.05); ctx.fill();
  ctx.globalAlpha = 1;
}
function pieceAt(pi, x, y, s, alpha = 1, k = 1) {
  const p = PIECES[pi];
  for (const [dr, dc] of p.cells) blockAt(x + dc * s, y + dr * s, s, p.color, alpha, k);
}
function floatText(text, c, r, color, size) {
  texts.push({ text, x: B.x + (c + 0.5) * B.cell, y: B.y + (r + 0.5) * B.cell, color, size, t: 0 });
}
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = B.cell * (2 + Math.random() * 4);
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - B.cell * 2, t: 0, life: 0.5 + Math.random() * 0.3, color, s: Math.max(3, B.cell * 0.14) });
  }
}

// ---- pointer geometry ----
function slotAt(x, y) { return slots.findIndex(s => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h); }
function cellAt(x, y) {
  const c = Math.floor((x - B.x) / B.cell), r = Math.floor((y - B.y) / B.cell);
  return r >= 0 && c >= 0 && r < SIZE && c < SIZE ? { r, c } : null;
}
function dragTopLeft() {
  const p = PIECES[tray[drag.i]];
  const lift = drag.type === 'mouse' ? 0 : (p.h * B.cell) / 2 + B.cell * 1.2;
  return { x: drag.x - (p.w * B.cell) / 2, y: drag.y - lift - (p.h * B.cell) / 2 };
}
function dragGhost() {
  if (!drag || tray[drag.i] == null) return null;
  const t = dragTopLeft();
  const c = Math.round((t.x - B.x) / B.cell), r = Math.round((t.y - B.y) / B.cell);
  return canPlace(tray[drag.i], r, c) ? { r, c } : null;
}
function slotCenter(i) { const s = slots[i]; return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }

// ---- keyboard / tap placement ----
function select(i) {
  if (state !== 'play' || isPanelOpen()) return;
  if (tray[i] == null) { audio.play('error'); say(`Slot ${i + 1} is empty.`); return; }
  bombMode = false; aim = null;
  if (sel === i && ghost) { dirty = true; return; }
  sel = i;
  const p = PIECES[tray[i]];
  const r0 = ghost ? Math.min(ghost.r, SIZE - p.h) : Math.floor((SIZE - p.h) / 2);
  const c0 = ghost ? Math.min(ghost.c, SIZE - p.w) : Math.floor((SIZE - p.w) / 2);
  ghost = { r: r0, c: c0 };
  if (!canPlace(tray[i], r0, c0)) {
    let best = null, bd = 1e9;
    for (let r = 0; r <= SIZE - p.h; r++) for (let c = 0; c <= SIZE - p.w; c++) {
      if (!canPlace(tray[i], r, c)) continue;
      const d = Math.abs(r - r0) + Math.abs(c - c0);
      if (d < bd) { bd = d; best = { r, c }; }
    }
    if (best) ghost = best;
  }
  audio.play('tap');
  say(`Piece ${i + 1} picked, ${p.cells.length} cell${p.cells.length > 1 ? 's' : ''}. ${where()}`);
  hud(); dirty = true;
}
function where() {
  if (bombMode && aim) return `Bomb aimed at row ${aim.r + 1}, column ${aim.c + 1}.`;
  if (sel < 0 || !ghost) return '';
  return `Row ${ghost.r + 1}, column ${ghost.c + 1}: ${canPlace(tray[sel], ghost.r, ghost.c) ? 'fits' : 'blocked'}.`;
}
function nudge(dr, dc) {
  if (bombMode && aim) {
    aim = { r: Math.max(0, Math.min(SIZE - 1, aim.r + dr)), c: Math.max(0, Math.min(SIZE - 1, aim.c + dc)) };
  } else if (sel >= 0 && ghost) {
    const p = PIECES[tray[sel]];
    ghost = { r: Math.max(0, Math.min(SIZE - p.h, ghost.r + dr)), c: Math.max(0, Math.min(SIZE - p.w, ghost.c + dc)) };
  } else { select(tray.findIndex(x => x != null)); return; }
  audio.play('move', { pitch: 1.2 });
  say(where());
  dirty = true;
}
function confirm() {
  if (bombMode && aim) { blast(aim.r, aim.c); return; }
  if (sel >= 0 && ghost) {
    if (!place(sel, ghost.r, ghost.c)) say(`It does not fit there. ${where()}`);
    return;
  }
  select(tray.findIndex(x => x != null));
}
function cancelSel() {
  if (bombMode) { bombMode = false; aim = null; say('Bomb put away.'); }
  else if (sel >= 0) { sel = -1; ghost = null; say('Piece put back.'); }
  hud(); dirty = true;
}

// ---- input ----
input.attach(canvas, {
  onDragStart(p) {
    if (state !== 'play' || isPanelOpen() || bombMode) return false;
    const i = slotAt(p.x, p.y);
    if (i < 0 || tray[i] == null) return false;
    drag = { i, x: p.x, y: p.y, x0: p.x, y0: p.y, t0: performance.now(), type: p.type, k: reduced() ? 1 : 0, moved: 0 };
    back = null;
    if (sel !== i) { sel = -1; ghost = null; }
    audio.play('tap', { pitch: 0.9 });
    dirty = true;
    return true;
  },
  onDragMove(p) {
    if (!drag) return;
    drag.x = p.x; drag.y = p.y;
    drag.moved = Math.max(drag.moved, Math.hypot(p.x - drag.x0, p.y - drag.y0));
    if (drag.moved > 8 && sel >= 0) { sel = -1; ghost = null; }
    dirty = true;
  },
  onDragEnd(p, cancelled) {
    if (!drag) return;
    const d = drag;
    drag = null;
    dirty = true;
    if (state !== 'play' || tray[d.i] == null) return;
    if (!cancelled && d.moved < 10 && performance.now() - d.t0 < 450) { select(d.i); return; }
    d.x = p.x; d.y = p.y;
    drag = d;
    const g = cancelled ? null : dragGhost();
    const from = dragTopLeft();
    drag = null;
    if (g) { place(d.i, g.r, g.c); return; }
    const pc = PIECES[tray[d.i]];
    back = { i: d.i, x: from.x + (pc.w * B.cell) / 2, y: from.y + (pc.h * B.cell) / 2, t: 0 };
    if (!cancelled && d.moved >= 10) audio.play('move', { pitch: 0.6 });
  },
  onTap(p) {
    if (state !== 'play' || isPanelOpen()) return;
    const cell = cellAt(p.x, p.y);
    if (bombMode) {
      if (!cell) return;
      // the second tap on the same cell blasts; the first only aims
      if (aim && aim.byPointer && aim.r === cell.r && aim.c === cell.c) blast(cell.r, cell.c);
      else { aim = { ...cell, byPointer: true }; audio.play('move', { pitch: 1.2 }); say(`${where()} Tap again to blast.`); dirty = true; }
      return;
    }
    if (sel >= 0 && cell) {
      const pc = PIECES[tray[sel]];
      const onGhost = ghost && cell.r >= ghost.r && cell.r < ghost.r + pc.h && cell.c >= ghost.c && cell.c < ghost.c + pc.w;
      if (onGhost && canPlace(tray[sel], ghost.r, ghost.c)) { place(sel, ghost.r, ghost.c); return; }
      ghost = { r: Math.max(0, Math.min(SIZE - pc.h, cell.r - Math.floor(pc.h / 2))), c: Math.max(0, Math.min(SIZE - pc.w, cell.c - Math.floor(pc.w / 2))) };
      audio.play('move', { pitch: 1.2 });
      say(`${where()} Tap the piece again to place it.`);
      dirty = true;
    } else if (sel >= 0) cancelSel();
  },
  onHover(p) {
    if (!bombMode || state !== 'play') return;
    const cell = cellAt(p.x, p.y);
    if (cell && (!aim || aim.r !== cell.r || aim.c !== cell.c)) { aim = { ...cell, byPointer: true }; dirty = true; }
  }
});

input.keys({
  onRaw(e) {
    if (e.defaultPrevented) return true; // a panel already used this key
    if (isPanelOpen() || state !== 'play') return false;
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Numpad1' || e.code === 'Numpad2' || e.code === 'Numpad3') { select(Number(e.code.slice(-1)) - 1); return true; }
    if (e.code === 'KeyB') { toggleBomb(); return true; }
    if (e.code === 'KeyN') { swapTray(); return true; }
    return false;
  },
  onKey(name) {
    if (isPanelOpen()) {
      if (name === 'action' && state === 'menu') begin(menuDaily());
      else if ((name === 'back' || name === 'pause') && state === 'paused') resumeGame();
      return;
    }
    if (state !== 'play') return;
    if (name === 'left') nudge(0, -1);
    else if (name === 'right') nudge(0, 1);
    else if (name === 'up') nudge(-1, 0);
    else if (name === 'down') nudge(1, 0);
    else if (name === 'action') confirm();
    else if (name === 'undo') undo();
    else if (name === 'back') { if (sel >= 0 || bombMode) cancelSel(); else pauseGame(); }
    else if (name === 'pause') pauseGame();
  }
});

// Let go of the button's focus so Space and Enter then reach the board (B, N and Z do the same).
const blurAfter = fn => e => { e.currentTarget.blur(); fn(); };
bombBtn.addEventListener('click', blurAfter(toggleBomb));
swapBtn.addEventListener('click', blurAfter(swapTray));
undoBtn.addEventListener('click', blurAfter(undo));
menuBtn.addEventListener('click', () => { if (state === 'play') pauseGame(); else if (!isPanelOpen()) menu(); });
sdk.onRestart(() => { closePanel(); begin(state === 'menu' ? urlDaily : isDaily); });
theme.onThemeChange(() => { dirty = true; draw(); });

// ---- draw ----
const ease = t => 1 - (1 - t) ** 3;
function draw() {
  if (!W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('bg');
  ctx.fillRect(0, 0, W, H);
  const { x: bx, y: by, cell, s } = B;
  ctx.fillStyle = theme.color('ink');
  rr(bx - 4, by - 4, s + 8, s + 8, 10); ctx.fill();
  ctx.fillStyle = theme.color('line');
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) { rr(bx + c * cell + 1.5, by + r * cell + 1.5, cell - 3, cell - 3, cell * 0.14); ctx.fill(); }

  // what the current ghost would do
  let gp = null, gpos = null, gvalid = false;
  if (drag && tray[drag.i] != null) { gp = tray[drag.i]; gpos = dragGhost(); gvalid = !!gpos; }
  else if (sel >= 0 && ghost && tray[sel] != null) { gp = tray[sel]; gpos = ghost; gvalid = canPlace(gp, ghost.r, ghost.c); }
  const hiRows = new Set(), hiCols = new Set();
  if (gp != null && gpos && gvalid) {
    const tmp = board.map(r => r.slice());
    for (const [dr, dc] of PIECES[gp].cells) tmp[gpos.r + dr][gpos.c + dc] = 1;
    for (let r = 0; r < SIZE; r++) if (tmp[r].every(Boolean)) hiRows.add(r);
    for (let c = 0; c < SIZE; c++) if (tmp.every(row => row[c])) hiCols.add(c);
  }

  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const v = board[r][c];
    if (!v) continue;
    const pop = pops.find(q => q.r === r && q.c === c);
    const k = pop ? 1 + 0.14 * Math.sin(Math.min(1, pop.t / 0.16) * Math.PI) : 1;
    blockAt(bx + c * cell, by + r * cell, cell, (hiRows.has(r) || hiCols.has(c)) && gp != null ? PIECES[gp].color : v - 1, 1, k);
  }
  if (hiRows.size || hiCols.size) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (const r of hiRows) { rr(bx, by + r * cell, s, cell, 6); ctx.fill(); }
    for (const c of hiCols) { rr(bx + c * cell, by, cell, s, 6); ctx.fill(); }
  }
  if (gp != null && gpos) {
    if (gvalid) pieceAt(gp, bx + gpos.c * cell, by + gpos.r * cell, cell, 0.42);
    if (!drag) {
      // keyboard ghost: a clear outline so it reads without colour
      ctx.strokeStyle = gvalid ? theme.color('accent') : theme.color('accent-2');
      ctx.lineWidth = 2.5;
      ctx.setLineDash(gvalid ? [] : [6, 4]);
      const a = reduced() ? 1 : 0.65 + 0.35 * Math.sin(pulse * 6);
      ctx.globalAlpha = a;
      for (const [dr, dc] of PIECES[gp].cells) { rr(bx + (gpos.c + dc) * cell + 3, by + (gpos.r + dr) * cell + 3, cell - 6, cell - 6, cell * 0.14); ctx.stroke(); }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
  }

  // clearing cells
  for (const f of fx) {
    const t = Math.max(0, f.t - f.delay) / 0.32;
    if (t >= 1) continue;
    if (reduced()) blockAt(bx + f.c * cell, by + f.r * cell, cell, f.color, 1 - t);
    else blockAt(bx + f.c * cell, by + f.r * cell, cell, f.color, 1 - ease(t) * 0.8, t < 0.25 ? 1 + t * 0.6 : 1.15 * (1 - ease((t - 0.25) / 0.75)));
  }

  // bomb aim
  if (bombMode && aim) {
    const x0 = bx + Math.max(0, aim.c - 1) * cell, y0 = by + Math.max(0, aim.r - 1) * cell;
    const x1 = bx + Math.min(SIZE, aim.c + 2) * cell, y1 = by + Math.min(SIZE, aim.r + 2) * cell;
    ctx.fillStyle = 'rgba(255,74,134,0.22)';
    rr(x0, y0, x1 - x0, y1 - y0, 8); ctx.fill();
    ctx.strokeStyle = theme.color('accent-2'); ctx.lineWidth = 3;
    rr(x0, y0, x1 - x0, y1 - y0, 8); ctx.stroke();
    const cx = bx + (aim.c + 0.5) * cell, cy = by + (aim.r + 0.5) * cell;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.28, 0, Math.PI * 2);
    ctx.moveTo(cx - cell * 0.45, cy); ctx.lineTo(cx + cell * 0.45, cy);
    ctx.moveTo(cx, cy - cell * 0.45); ctx.lineTo(cx, cy + cell * 0.45);
    ctx.stroke();
  }

  // tray
  const tin = ease(Math.min(1, trayIn));
  for (let i = 0; i < 3; i++) {
    const sl = slots[i];
    if (sel === i) {
      ctx.strokeStyle = theme.color('accent'); ctx.lineWidth = 2.5;
      rr(sl.x + 4, sl.y + 2, sl.w - 8, sl.h - 4, 10); ctx.stroke();
    }
    const pi = tray[i];
    if (pi == null || (drag && drag.i === i) || (back && back.i === i)) continue;
    const p = PIECES[pi];
    const { x, y } = slotCenter(i);
    const off = (1 - tin) * (land ? 40 : 30), tc = trayCell(pi, i);
    pieceAt(pi, x - (p.w * tc) / 2 + (land ? off : 0), y - (p.h * tc) / 2 + (land ? 0 : off), tc, (fitsNow[i] ? 1 : 0.3) * tin);
  }
  // slot numbers, for the keyboard, just left of each piece
  ctx.fillStyle = theme.color('muted');
  ctx.font = '700 12px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  for (let i = 0; i < 3; i++) {
    if (tray[i] == null || (drag && drag.i === i)) continue;
    const p = PIECES[tray[i]], { x, y } = slotCenter(i), tc = trayCell(tray[i], i);
    ctx.fillText(String(i + 1), x - (p.w * tc) / 2 - 6, y - (p.h * tc) / 2 - 2);
  }

  const caption = bombMode
    ? (land ? ['Pick a spot,', 'then tap again', 'or press Space'] : ['Pick a spot, then tap it again', 'or press Space to blast'])
    : stuck && state === 'play'
      ? (land ? ['No piece fits.', 'Use a bomb (B)', 'or new pieces (N)'] : ['No piece fits.', 'Use a bomb (B) or new pieces (N)'])
      : null;
  if (caption) {
    const t0 = slots[0], t2 = slots[2];
    const mx = (t0.x + t2.x + t2.w) / 2, my = (t0.y + t2.y + t2.h) / 2;
    ctx.fillStyle = bombMode ? 'rgba(13,6,29,0.95)' : 'rgba(13,6,29,0.78)';
    rr(t0.x, t0.y, t2.x + t2.w - t0.x, t2.y + t2.h - t0.y, 10); ctx.fill();
    ctx.fillStyle = bombMode ? theme.color('text') : theme.color('gold');
    ctx.font = `700 ${Math.round(Math.max(12, Math.min(16, B.cell * 0.4)))}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    caption.forEach((ln, k) => ctx.fillText(ln, mx, my + (k - (caption.length - 1) / 2) * 20));
  }

  // piece in hand
  if (drag && tray[drag.i] != null) {
    const p = PIECES[tray[drag.i]];
    const t = dragTopLeft();
    const k = ease(drag.k);
    const tc = trayCell(tray[drag.i], drag.i), sz = tc + (cell - tc) * k;
    const cx = t.x + (p.w * cell) / 2, cy = t.y + (p.h * cell) / 2;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
    pieceAt(tray[drag.i], cx - (p.w * sz) / 2, cy - (p.h * sz) / 2, sz, gvalid ? 0.95 : 0.85);
    ctx.restore();
  }
  if (back && tray[back.i] != null) {
    const p = PIECES[tray[back.i]];
    const e = ease(Math.min(1, back.t / 0.16));
    const to = slotCenter(back.i);
    const tc = trayCell(tray[back.i], back.i), sz = cell + (tc - cell) * e;
    const cx = back.x + (to.x - back.x) * e, cy = back.y + (to.y - back.y) * e;
    pieceAt(tray[back.i], cx - (p.w * sz) / 2, cy - (p.h * sz) / 2, sz, fitsNow[back.i] ? 1 : 0.3 + 0.7 * (1 - e));
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of texts) {
    const k = t.t / 1.1;
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
    const fs = Math.round(Math.max(16, B.cell * 0.55) * t.size);
    ctx.font = `${fs}px Bungee, "Arial Black", sans-serif`;
    const y = t.y - (reduced() ? 0 : ease(Math.min(1, k)) * B.cell * 1.1);
    const x = Math.max(bx + ctx.measureText(t.text).width / 2 + 4, Math.min(bx + s - ctx.measureText(t.text).width / 2 - 4, t.x));
    ctx.lineWidth = 5; ctx.strokeStyle = '#0D061D'; ctx.lineJoin = 'round';
    ctx.strokeText(t.text, x, y);
    ctx.fillStyle = t.color; ctx.fillText(t.text, x, y);
  }
  ctx.globalAlpha = 1;
}

sdk.loop(dt => {
  if (drag && drag.k < 1) { drag.k = Math.min(1, drag.k + dt / 0.1); dirty = true; }
  if (back) { back.t += dt; if (reduced() || back.t >= 0.16) back = null; dirty = true; }
  if (trayIn < 1) { trayIn = Math.min(1, trayIn + dt / 0.22); dirty = true; }
  if (pops.length) { for (const q of pops) q.t += dt; pops = pops.filter(q => q.t < 0.16); dirty = true; }
  if (fx.length) { for (const f of fx) f.t += dt; fx = fx.filter(f => f.t - f.delay < 0.32); dirty = true; }
  if (texts.length) { for (const t of texts) t.t += dt; texts = texts.filter(t => t.t < 1.1); dirty = true; }
  if (particles.length) {
    for (const p of particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += B.cell * 14 * dt; }
    particles = particles.filter(p => p.t < p.life);
    dirty = true;
  }
  if ((sel >= 0 && ghost && !drag) || bombMode) { pulse += dt; if (!reduced()) dirty = true; }
  if (dirty) { dirty = false; draw(); }
});

if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true; });

board = emptyBoard();
resize();
hud();
menu();
