// Bubble Pop Journey: aim, bank off the walls, and pop groups of three or more.
// 60 levels in six worlds (a boss wall every tenth level) and a relaxed endless mode.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, toast, el } from '../shared/game-ui.js';
import * as L from './logic.js';

const sdk = initGame('bubble-pop-journey');
const { audio, input, theme } = sdk;
const root = document.getElementById('root');
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const hud = {
  level: document.getElementById('hudLevel'), world: document.getElementById('hudWorld'),
  score: document.getElementById('hudScore'), shots: document.getElementById('hudShots'), shotsLabel: document.getElementById('hudShotsLabel')
};
const { R, FW, FH, LINE, SHOOT, ROWH, STONE } = L;

// Six colours, each with its own inner symbol so they never rely on colour alone.
const COLORS = ['#FF4A86', '#63DEF7', '#FFD84D', '#3EF0C0', '#A99BFF', '#FF8A3D'];
const NAMES = ['pink triangle', 'blue ring', 'yellow star', 'green square', 'violet diamond', 'orange cross'];
const SPEED = 1400;            // shot speed, logical units per second
const NEXT = { x: SHOOT.x - 96, y: SHOOT.y + 10 };
const ENDLESS_EVERY = 7;       // endless: a new row every 7 shots
const ENDLESS_COLORS = 5;

// ---------- saves ----------
let prog = sdk.store.read('progress', { stars: [], best: [] });
const starsOf = n => prog.stars[n - 1] || 0;
const totalStars = () => prog.stars.reduce((a, b) => a + (b || 0), 0);
const nextLevel = () => { let n = 1; while (n < L.LEVELS && starsOf(n) > 0) n++; return n; };
const unlocked = n => n === 1 || starsOf(n - 1) > 0 || starsOf(n) > 0;

// ---------- state ----------
let mode = 'level';            // 'level' | 'endless'
let level = null, st = null;   // level spec and live board
let phase = 'idle';            // idle | aim | fly | over
let cur = 0, nxt = 1, rand = sdk.rng(Date.now());
let shots = 0, score = 0, popTotal = 0, colorsN = 3, startCount = 1;
let angle = Math.PI / 2, aimOn = true, aiming = false, held = { left: false, right: false }, holdT = 0;
let proj = null, slide = 0, shake = 0, gen = 0;
let parts = [], falling = [], popups = [], decor = [];
const motion = () => !theme.reducedMotion();

// ---------- layout ----------
let W = 0, H = 0, dpr = 1, s = 1, ox = 0, oy = 0;
let sprites = [];
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = canvas.clientWidth || 300;
  H = canvas.clientHeight || 300;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  s = Math.min(W / FW, H / FH);
  ox = (W - FW * s) / 2;
  oy = Math.max(0, (H - FH * s) / 2);
  makeSprites();
  draw();
}
addEventListener('resize', resize);
theme.onThemeChange(() => { makeSprites(); draw(); });
const toLogical = p => ({ x: (p.x - ox) / s, y: (p.y - oy) / s });

// ---------- art ----------
function symbol(g, k, r) {
  g.beginPath();
  const t = r * 0.46;
  switch (k) {
    case 0: g.moveTo(0, -t); g.lineTo(t * 0.95, t * 0.7); g.lineTo(-t * 0.95, t * 0.7); g.closePath(); g.fill(); break;
    case 1: g.lineWidth = r * 0.17; g.arc(0, 0, t * 0.72, 0, Math.PI * 2); g.stroke(); break;
    case 2: for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? t * 0.45 : t; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); break;
    case 3: g.rect(-t * 0.68, -t * 0.68, t * 1.36, t * 1.36); g.fill(); break;
    case 4: g.moveTo(0, -t); g.lineTo(t * 0.75, 0); g.lineTo(0, t); g.lineTo(-t * 0.75, 0); g.closePath(); g.fill(); break;
    case 5: { const w = t * 0.36; g.rect(-w, -t * 0.85, w * 2, t * 1.7); g.rect(-t * 0.85, -w, t * 1.7, w * 2); g.fill(); break; }
  }
}

function bubbleSprite(k, armour) {
  const px = Math.ceil((2 * R + 4) * s * dpr);
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  const r = R * s * dpr * 0.97;
  g.translate(px / 2, px / 2);
  if (k === STONE) {
    g.fillStyle = '#6d6585';
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#857c9f';
    g.beginPath(); g.arc(-r * 0.25, -r * 0.3, r * 0.55, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3b3450'; g.lineWidth = r * 0.1; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-r * 0.5, -r * 0.1); g.lineTo(-r * 0.1, r * 0.15); g.lineTo(r * 0.15, -r * 0.35); g.moveTo(-r * 0.1, r * 0.15); g.lineTo(r * 0.05, r * 0.55); g.stroke();
    g.strokeStyle = 'rgba(13,6,29,0.6)'; g.lineWidth = r * 0.08;
    g.beginPath(); g.arc(0, 0, r * 0.96, 0, Math.PI * 2); g.stroke();
    return c;
  }
  g.fillStyle = COLORS[k];
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  const sh = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  sh.addColorStop(0, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.45, 'rgba(255,255,255,0.08)'); sh.addColorStop(1, 'rgba(13,6,29,0.28)');
  g.fillStyle = sh; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(13,6,29,0.55)'; g.lineWidth = r * 0.08;
  g.beginPath(); g.arc(0, 0, r * 0.96, 0, Math.PI * 2); g.stroke();
  g.fillStyle = g.strokeStyle = 'rgba(13,6,29,0.72)';
  symbol(g, k, r);
  if (armour) {
    g.strokeStyle = '#E3F0F2'; g.lineWidth = r * 0.2;
    g.beginPath(); g.arc(0, 0, r * 0.84, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#0D061D'; g.lineWidth = r * 0.06;
    g.beginPath(); g.arc(0, 0, r * 0.96, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.72, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#0D061D';
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; g.beginPath(); g.arc(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, r * 0.07, 0, Math.PI * 2); g.fill(); }
  }
  return c;
}

function makeSprites() {
  sprites = COLORS.map((_, k) => [bubbleSprite(k, false), bubbleSprite(k, true)]);
  sprites[STONE] = [bubbleSprite(STONE, false), bubbleSprite(STONE, false)];
}

// x, y logical; scale multiplies the radius
function drawBubble(k, x, y, scale = 1, armour = false, alpha = 1) {
  const sp = sprites[k] && sprites[k][armour ? 1 : 0];
  if (!sp) return;
  const size = (2 * R + 4) * s * scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sp, ox + x * s - size / 2, oy + y * s - size / 2, size, size);
  ctx.globalAlpha = 1;
}

// ---------- rounds ----------
function setupQueue() {
  cur = L.nextColor(st, rand, colorsN);
  nxt = L.nextColor(st, rand, colorsN);
}

function resetFx() { proj = null; parts = []; falling = []; popups = []; slide = 0; shake = 0; aiming = false; }

function startLevel(n) {
  closePanel();
  gen++;
  mode = 'level';
  level = L.makeLevel(n);
  st = L.clone(level.state);
  colorsN = level.colors;
  startCount = L.countColored(st);
  rand = sdk.rng(Date.now() ^ (n * 7919));
  shots = 0; score = 0; popTotal = 0;
  angle = Math.PI / 2; aimOn = true;
  resetFx();
  setupQueue();
  phase = 'aim';
  sdk.start('journey');
  sdk.store.write('last', { mode: 'level', n });
  const world = L.WORLDS[level.world - 1];
  const goal = level.boss ? `Boss wall. It moves down every ${level.dropEvery} shots.` : `Clear the board in ${level.shots} shots.`;
  toast(level.boss ? `Level ${n}: boss wall` : `Level ${n}: ${L.SHAPE_NAMES[level.shape]}`);
  say(`Level ${n}, ${world}. ${goal}`);
  updateHud();
}

function startEndless() {
  closePanel();
  gen++;
  mode = 'endless';
  level = null;
  st = L.newState(0, 0, 0);
  colorsN = ENDLESS_COLORS;
  rand = sdk.rng(Date.now());
  for (let i = 0; i < 6; i++) L.addTopRow(st, rand, colorsN);
  startCount = L.countColored(st);
  shots = 0; score = 0; popTotal = 0;
  angle = Math.PI / 2; aimOn = true;
  resetFx();
  setupQueue();
  phase = 'aim';
  sdk.start('endless');
  sdk.store.write('last', { mode: 'endless' });
  toast('Endless: relax and pop');
  say(`Endless mode. A new row comes every ${ENDLESS_EVERY} shots.`);
  updateHud();
}

function updateHud() {
  if (mode === 'endless') {
    hud.level.textContent = 'Endless';
    hud.world.textContent = `best ${sdk.best('endless') || 0}`;
    hud.shots.textContent = String(ENDLESS_EVERY - (shots % ENDLESS_EVERY));
    hud.shotsLabel.textContent = 'new row in';
    hud.shots.classList.toggle('warn', ENDLESS_EVERY - (shots % ENDLESS_EVERY) <= 2);
  } else if (level) {
    hud.level.textContent = `Level ${level.n}`;
    hud.world.textContent = level.boss ? `${L.WORLDS[level.world - 1]} boss` : L.WORLDS[level.world - 1];
    if (level.boss) {
      const left = level.dropEvery - (shots % level.dropEvery);
      hud.shots.textContent = String(left);
      hud.shotsLabel.textContent = 'wall moves in';
      hud.shots.classList.toggle('warn', left <= 2);
    } else {
      const left = Math.max(0, level.shots - shots);
      hud.shots.textContent = String(left);
      hud.shotsLabel.textContent = left === 1 ? 'shot left' : 'shots left';
      hud.shots.classList.toggle('warn', left <= 5);
    }
  }
  hud.score.textContent = String(score);
}

// ---------- shooting ----------
function setAim(l) {
  const dy = SHOOT.y - l.y;
  if (dy < 14) { aimOn = false; return; }
  angle = Math.min(L.MAX_ANGLE, Math.max(L.MIN_ANGLE, Math.atan2(dy, l.x - SHOOT.x)));
  aimOn = true;
}

const canShoot = () => phase === 'aim' && !isPanelOpen() && !proj;

function shoot() {
  if (!canShoot() || !aimOn) return;
  const t = L.trace(st, angle);
  const pts = t.pts.slice(0, -1).concat([t.end]);
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); segs.push(d); total += d; }
  proj = { pts, segs, total, d: 0, k: cur, cell: t.cell, seg: 0 };
  phase = 'fly';
  audio.play('tap', { pitch: 0.8 });
}

function swap() {
  if (phase !== 'aim' || proj) return;
  [cur, nxt] = [nxt, cur];
  audio.play('move', { pitch: 1.3 });
  say(`Swapped. Now shooting ${NAMES[cur]}.`);
}

function projPos() {
  let d = proj.d;
  for (let i = 0; i < proj.segs.length; i++) {
    if (d <= proj.segs[i] || i === proj.segs.length - 1) {
      const a = proj.pts[i], b = proj.pts[i + 1], f = proj.segs[i] ? Math.min(1, d / proj.segs[i]) : 1;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, seg: i };
    }
    d -= proj.segs[i];
  }
  return proj.pts[proj.pts.length - 1];
}

function burst(b, n) {
  const count = motion() ? n : Math.min(2, n);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 180;
    parts.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.5, t: 0, k: b.k, r: 2 + Math.random() * 3 });
  }
}

function land() {
  const { cell, k } = proj;
  proj = null;
  const res = L.place(st, cell.r, cell.c, k);
  shots++;
  let gained = 0;
  if (res.popped.length) {
    res.popped.forEach(b => { burst(b, 8); gained += 10; });
    audio.play('pop', { pitch: 1 + Math.min(0.8, res.popped.length * 0.05) });
    popTotal += res.popped.length;
  }
  if (res.cracked.length) {
    res.cracked.forEach(b => burst({ ...b, k: 9 }, 5));
    audio.play('place', { pitch: 1.6 });
  }
  if (res.dropped.length) {
    const n = res.dropped.length;
    const bonus = n * 20 + (n >= 5 ? n * 10 : 0);
    gained += bonus;
    res.dropped.forEach(b => falling.push({ ...b, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 80 }));
    sdk.timer(() => audio.play('coin', { pitch: 1 + Math.min(0.5, n * 0.03) }), 120);
    popTotal += n;
  }
  if (!res.popped.length && !res.cracked.length) audio.play('place');
  if (gained) {
    score += gained;
    const at = res.popped[0] || res.dropped[0];
    popups.push({ x: at.x, y: at.y, text: `+${gained}`, t: 0 });
  }

  // all coloured bubbles gone: stones fall too
  if (L.countColored(st) === 0) {
    L.dropAll(st).forEach(b => falling.push({ ...b, vx: (Math.random() - 0.5) * 120, vy: -60 }));
    if (mode === 'level') return win();
    score += 500;
    popups.push({ x: FW / 2, y: 200, text: 'Clear +500', t: 0 });
    audio.play('level');
    for (let i = 0; i < 5; i++) L.addTopRow(st, rand, colorsN);
    slide = ROWH * 2;
  }

  // the ceiling (or the boss wall) moves down, or endless pushes a row in
  let moved = false;
  if (mode === 'level' && level.dropEvery && shots % level.dropEvery === 0) { st.topY += ROWH; moved = true; }
  const revealed = mode === 'level' && level.boss ? L.revealWall(st) : 0;
  if (revealed && !moved) { slide = ROWH * revealed; audio.play('place', { pitch: 0.6 }); }
  if (mode === 'endless' && shots % ENDLESS_EVERY === 0) { L.addTopRow(st, rand, colorsN); moved = true; }
  if (moved) {
    slide = ROWH * (1 + revealed);
    if (motion()) shake = 0.25;
    audio.tone(90, { dur: 0.25, type: 'sawtooth', vol: 0.25, slide: 60 });
  }

  updateHud();
  const left = mode === 'level' && !level.boss ? level.shots - shots : null;
  const bits = [];
  if (res.popped.length) bits.push(`Popped ${res.popped.length}`);
  if (res.dropped.length) bits.push(`dropped ${res.dropped.length}`);
  if (res.cracked.length) bits.push(`cracked ${res.cracked.length} shell${res.cracked.length > 1 ? 's' : ''}`);
  if (moved) bits.push(mode === 'endless' ? 'a new row came in' : level.boss ? 'the wall moved down' : 'the ceiling moved down');
  if (left != null) bits.push(`${left} ${left === 1 ? 'shot' : 'shots'} left`);
  if (bits.length) say(bits.join(', ') + '.');

  if (L.lowestY(st) > LINE) return lose('line');
  if (left != null && left <= 0) return lose('shots');

  cur = L.colorsLeft(st).includes(nxt) ? nxt : L.nextColor(st, rand, colorsN);
  nxt = L.nextColor(st, rand, colorsN);
  phase = 'aim';
}

// ---------- endings ----------
function win() {
  phase = 'over';
  const n = level.n, my = gen;
  const stars = L.starsFor(level, shots);
  const leftBonus = level.boss ? 0 : Math.max(0, level.shots - shots) * 50;
  score += leftBonus;
  if (leftBonus) popups.push({ x: FW / 2, y: 260, text: `Shots left +${leftBonus}`, t: 0 });
  updateHud();
  audio.play('win');
  const prevStars = starsOf(n), prevBest = prog.best[n - 1] || 0;
  prog.stars[n - 1] = Math.max(prevStars, stars);
  prog.best[n - 1] = Math.max(prevBest, score);
  sdk.store.write('progress', prog);
  const xp = Math.min(40, 8 + stars * 6 + Math.floor(n / 5) + (level.boss ? 8 : 0));
  const note = n < L.LEVELS ? `Level ${nextLevel()}` : `Journey done · ${totalStars()} stars`;
  sdk.levelComplete({ level: n, xp, note });
  say(`Level ${n} cleared with ${stars} ${stars === 1 ? 'star' : 'stars'}. Score ${score}.`);
  sdk.timer(async () => {
    if (my !== gen) return;
    await sdk.over({ mode: 'journey', score, xp: 0, won: true, note });
    if (my !== gen) return;
    const last = n === L.LEVELS;
    panel({
      title: last ? 'Journey complete!' : level.boss ? 'Boss wall down!' : `Level ${n} cleared`,
      body: [
        el('div', { class: 'bp-stars', role: 'img', 'aria-label': `${stars} of 3 stars` }, [1, 2, 3].map(i => el('span', { class: i <= stars ? 'on' : null, 'aria-hidden': 'true' }, '★'))),
        score > prevBest && prevBest ? el('span', { class: 'gm-tag' }, 'New best') : null,
        el('div', { class: 'gm-score' }, String(score)),
        el('dl', { class: 'gm-stats' }, [['Shots', shots], ['Best', Math.max(prevBest, score)], ['Stars', `${totalStars()}/${L.LEVELS * 3}`]].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, String(b))))),
        el('p', { class: 'bp-sum' }, `+${xp} XP`)
      ],
      buttons: [
        last ? { label: 'Journey map', primary: true, onClick: openMap } : { label: 'Next level', primary: true, onClick: () => startLevel(n + 1) },
        { label: 'Replay', onClick: () => startLevel(n) },
        last ? { label: 'Endless', onClick: startEndless } : { label: 'Map', onClick: openMap }
      ]
    });
  }, motion() ? 1100 : 300);
}

function lose(why) {
  phase = 'over';
  const my = gen;
  audio.play('lose');
  const reason = why === 'shots' ? 'Out of shots' : mode === 'endless' ? 'The bubbles reached the line' : 'Too close to the line';
  say(`${reason}. Score ${score}.`);
  sdk.timer(async () => {
    if (my !== gen) return;
    if (mode === 'endless') {
      const xp = Math.min(40, 5 + Math.floor(score / 300));
      const best = Math.max(score, sdk.best('endless') || 0);
      const result = await sdk.over({ mode: 'endless', score, xp, note: `Endless best ${best}` });
      if (my !== gen) return;
      gameOver(sdk, { title: 'Game over', score, result, stats: [['Popped', popTotal], ['Shots', shots]], onAgain: startEndless, extra: [{ label: 'Journey', onClick: menu }] });
    } else {
      const n = level.n;
      const cleared = Math.round(((startCount - L.countColored(st)) / Math.max(1, startCount)) * 100);
      const result = await sdk.over({ mode: 'journey', score, xp: Math.min(10, 3 + Math.floor(popTotal / 15)), won: false, note: `Level ${n}` });
      if (my !== gen) return;
      gameOver(sdk, { title: reason, score, result: { ...result, best: null, isBest: false }, stats: [['Level', n], ['Cleared', `${cleared}%`]], onAgain: () => startLevel(n), extra: [{ label: 'Map', onClick: openMap }] });
    }
  }, motion() ? 900 : 200);
}

// ---------- panels ----------
function menu() {
  const n = nextLevel();
  const done = totalStars() > 0;
  panel({
    title: 'Bubble Pop Journey',
    body: [
      el('p', {}, 'Match three or more to pop them. Clear the board to move on.'),
      el('p', { class: 'bp-sum' }, done ? `★ ${totalStars()} of ${L.LEVELS * 3} stars. Next: level ${n}.` : '60 levels, six worlds, a boss wall every ten.')
    ],
    buttons: [
      { label: done ? `Play level ${n}` : 'Play', primary: true, onClick: () => startLevel(n) },
      { label: 'Journey map', onClick: openMap },
      { label: 'Endless', onClick: startEndless },
      { label: 'How to play', quiet: true, onClick: () => help(menu) }
    ]
  });
}

function pauseMenu() {
  if (phase === 'idle') { menu(); return; }
  panel({
    title: 'Paused',
    body: [el('p', {}, mode === 'endless' ? `Endless · score ${score}` : `Level ${level.n} · score ${score}`)],
    buttons: [
      { label: 'Resume', primary: true, onClick: () => {} },
      { label: 'Restart', onClick: () => (mode === 'endless' ? startEndless() : startLevel(level.n)) },
      { label: 'Journey map', onClick: openMap },
      mode === 'endless' ? { label: 'Journey', onClick: () => startLevel(nextLevel()) } : { label: 'Endless', onClick: startEndless },
      { label: 'How to play', quiet: true, onClick: () => help(null) }
    ],
    onEscape: () => {}
  });
}

function help(after) {
  panel({
    title: 'How to play',
    body: [el('div', { class: 'bp-help' },
      el('p', {}, 'Aim with the mouse, or drag on the screen and let go to shoot. The guide line shows one bounce off the wall.'),
      el('p', {}, 'Three or more of a colour pop. Bubbles left hanging fall for a bonus. Each colour has its own symbol.'),
      el('p', {}, 'Grey stones never pop, but they fall. Shelled bubbles need two pops.'),
      el('p', {}, 'Keys: left and right aim, Space shoots, X swaps with the next bubble. Tap the small bubble to swap too.')
    )],
    buttons: [{ label: 'Got it', primary: true, onClick: after || null }],
    onEscape: after || (() => {})
  });
}

function openMap() {
  const next = nextLevel();
  let focusBtn = null;
  const worlds = L.WORLDS.map((name, w) => {
    const grid = el('div', { class: 'bp-grid' });
    let got = 0;
    for (let i = 0; i < 10; i++) {
      const n = w * 10 + i + 1, sCount = starsOf(n), open = unlocked(n), boss = n % 10 === 0;
      got += sCount;
      const row = Math.floor(i / 5), colIdx = row % 2 ? 4 - (i % 5) : i % 5;
      let dir = '';
      if (i < 9) dir = i % 5 === 4 ? 'to-d' : row % 2 ? 'to-l' : 'to-r';
      const label = `Level ${n}${boss ? ', boss wall' : ''}, ${open ? (sCount ? `${sCount} of 3 stars` : 'not cleared') : 'locked'}`;
      const b = el('button', {
        type: 'button', class: `bp-node ${dir}${boss ? ' boss' : ''}${sCount ? ' done' : ''}${n === next ? ' next' : ''}`,
        'aria-label': label, disabled: !open,
        style: { gridRow: String(row + 1), gridColumn: String(colIdx + 1) },
        onclick: () => { closePanel(); startLevel(n); }
      }, String(n), el('i', { 'aria-hidden': 'true' }, open ? '★'.repeat(sCount) + '☆'.repeat(3 - sCount) : 'lock'));
      if (n === next) focusBtn = b;
      grid.append(b);
    }
    return el('section', { class: 'bp-world' }, el('h3', {}, `${w + 1}. ${name}`, el('span', {}, `★ ${got}/30`)), grid);
  });
  panel({
    title: 'Journey',
    body: [el('p', { class: 'bp-sum' }, `★ ${totalStars()} of ${L.LEVELS * 3}`), el('div', { class: 'bp-map' }, worlds)],
    buttons: [{ label: 'Back', onClick: () => { if (phase === 'idle') menu(); } }, { label: 'Endless', quiet: true, onClick: startEndless }],
    onEscape: () => { if (phase === 'idle') menu(); }
  });
  if (focusBtn) {
    focusBtn.scrollIntoView({ block: 'center' });
    if (document.hasFocus()) focusBtn.focus({ preventScroll: true });
  }
}

function say(t) { status.textContent = t; }

// ---------- input ----------
input.attach(canvas, {
  onDragStart(p) {
    if (!canShoot()) return false;
    const l = toLogical(p);
    if (Math.hypot(l.x - NEXT.x, l.y - NEXT.y) < R * 1.6) { swap(); return false; }
    aiming = true;
    setAim(l);
    return true;
  },
  onDragMove(p) { if (aiming) setAim(toLogical(p)); },
  onDragEnd(p, cancelled) {
    if (!aiming) return;
    aiming = false;
    if (cancelled) return;
    setAim(toLogical(p));
    if (aimOn) shoot();
    else aimOn = true; // let go below the launcher: no shot
  },
  onHover(p) { if (phase === 'aim' && !isPanelOpen()) setAim(toLogical(p)); }
});

input.keys({
  onKey(name) {
    if (isPanelOpen()) return;
    if (name === 'left') { held.left = true; if (!holdT) nudge(1); }
    else if (name === 'right') { held.right = true; if (!holdT) nudge(-1); }
    else if (name === 'action' || name === 'up') { aimOn = true; shoot(); }
    else if (name === 'rotate') swap();
    else if (name === 'back' || name === 'pause') pauseMenu();
  },
  onKeyUp(name) {
    if (name === 'left') held.left = false;
    if (name === 'right') held.right = false;
    if (!held.left && !held.right) holdT = 0;
  }
});
function nudge(dir) {
  aimOn = true;
  angle = Math.min(L.MAX_ANGLE, Math.max(L.MIN_ANGLE, angle + dir * 0.02));
}

document.getElementById('menuBtn').addEventListener('click', e => { if (e.detail > 0) e.currentTarget.blur(); pauseMenu(); });

sdk.onRestart(() => {
  closePanel();
  if (mode === 'endless' && phase !== 'idle') startEndless();
  else startLevel(level ? level.n : nextLevel());
});

// ---------- loop ----------
for (let i = 0; i < 14; i++) decor.push({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 6, v: 0.02 + Math.random() * 0.04 });

sdk.loop(dt => {
  const paused = isPanelOpen();
  if (!paused) {
    if (held.left || held.right) {
      holdT += dt;
      const speed = holdT < 0.2 ? 0.5 : 1.5;
      angle = Math.min(L.MAX_ANGLE, Math.max(L.MIN_ANGLE, angle + (held.left ? 1 : -1) * speed * dt));
      aimOn = true;
    }
    if (proj) {
      proj.d += SPEED * dt;
      const p = projPos();
      if (p.seg > proj.seg) { proj.seg = p.seg; audio.play('move', { pitch: 1.6 }); }
      if (proj.d >= proj.total) land();
    }
    for (const q of parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; }
    parts = parts.filter(q => q.t < q.life);
    for (const f of falling) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 1500 * dt; }
    falling = falling.filter(f => f.y < FH + R * 2);
    for (const u of popups) u.t += dt;
    popups = popups.filter(u => u.t < 0.9);
    if (slide > 0) slide = Math.max(0, slide - Math.max(40, slide * 6) * dt);
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (motion()) for (const d of decor) { d.y -= d.v * dt; if (d.y < -0.05) { d.y = 1.05; d.x = Math.random(); } }
  }
  draw();
});

// ---------- drawing ----------
function draw() {
  if (!W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('bg');
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * 6 * shake * 4, (Math.random() - 0.5) * 6 * shake * 4);

  // the field
  const fx = ox, fy = oy, fw = FW * s, fh = FH * s;
  const grad = ctx.createLinearGradient(0, fy, 0, fy + fh);
  grad.addColorStop(0, theme.color('surface'));
  grad.addColorStop(1, theme.color('ink'));
  ctx.fillStyle = grad;
  roundRect(fx, fy, fw, fh, 10 * s); ctx.fill();
  ctx.strokeStyle = theme.color('line'); ctx.lineWidth = Math.max(2, 3 * s);
  roundRect(fx, fy, fw, fh, 10 * s); ctx.stroke();

  ctx.save();
  roundRect(fx, fy, fw, fh, 10 * s); ctx.clip();
  // rising specks
  ctx.fillStyle = theme.color('line');
  for (const d of decor) { ctx.beginPath(); ctx.arc(fx + d.x * fw, fy + d.y * fh, d.r * s, 0, Math.PI * 2); ctx.fill(); }

  if (st) {
    const off = -slide;
    // ceiling slab (when it has moved down) or the boss wall's top
    const top = st.topY + off;
    if (top > 0) {
      ctx.fillStyle = theme.color('line');
      ctx.fillRect(fx, fy, fw, top * s);
      ctx.strokeStyle = theme.color('surface'); ctx.lineWidth = 2 * s;
      for (let x = -top; x < FW; x += 18) { ctx.beginPath(); ctx.moveTo(fx + x * s, fy + top * s); ctx.lineTo(fx + (x + top) * s, fy); ctx.stroke(); }
    }
    if (mode === 'level' && level.boss) {
      const g2 = ctx.createLinearGradient(0, fy, 0, fy + 30 * s);
      g2.addColorStop(0, 'rgba(255,74,134,0.55)'); g2.addColorStop(1, 'rgba(255,74,134,0)');
      ctx.fillStyle = g2; ctx.fillRect(fx, fy, fw, 30 * s);
    }

    // danger line
    const near = L.lowestY(st) > LINE - ROWH * 1.6;
    ctx.strokeStyle = near ? theme.color('accent-2') : theme.color('line');
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.setLineDash([8 * s, 8 * s]);
    ctx.beginPath(); ctx.moveTo(fx, fy + LINE * s); ctx.lineTo(fx + fw, fy + LINE * s); ctx.stroke();
    ctx.setLineDash([]);

    // the board
    L.each(st, (b, r, c) => {
      const p = L.pos(st, r, c);
      if (p.y + off < -R) return;
      drawBubble(b.k, p.x, p.y + off, 1, b.a);
    });

    // guide line with one bounce
    if (phase === 'aim' && aimOn && !isPanelOpen()) drawGuide();

    // the launcher
    drawLauncher();

    // moving shot
    if (proj) { const p = projPos(); drawBubble(proj.k, p.x, p.y); }

    for (const f of falling) drawBubble(f.k, f.x, f.y, 1, false, Math.max(0, Math.min(1, 1 - (f.y - LINE) / 160)));
    for (const q of parts) {
      ctx.globalAlpha = 1 - q.t / q.life;
      ctx.fillStyle = q.k === 9 ? '#E3F0F2' : COLORS[q.k] || '#fff';
      ctx.beginPath(); ctx.arc(fx + q.x * s, fy + q.y * s, q.r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(18 * s)}px "IBM Plex Mono", monospace`;
    for (const u of popups) {
      const y = u.y - (motion() ? u.t * 50 : 0);
      ctx.globalAlpha = Math.min(1, (0.9 - u.t) * 3);
      ctx.lineWidth = 4 * s; ctx.strokeStyle = theme.color('ink'); ctx.strokeText(u.text, fx + u.x * s, fy + y * s);
      ctx.fillStyle = theme.color('gold'); ctx.fillText(u.text, fx + u.x * s, fy + y * s);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.restore();
}

function drawGuide() {
  const t = L.trace(st, angle);
  const pts = t.pts.slice(0, -1).concat([t.hit]);
  // only up to the second wall touch: the guide shows one bounce
  const show = pts.slice(0, Math.min(pts.length, 3));
  const last = show.length === pts.length;
  ctx.fillStyle = COLORS[cur];
  let carry = 0, n = 0;
  for (let i = 1; i < show.length; i++) {
    const a = show[i - 1], b = show[i], d = Math.hypot(b.x - a.x, b.y - a.y);
    for (let k = carry; k < d; k += 16) {
      const f = k / d, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      if (Math.hypot(x - SHOOT.x, y - SHOOT.y) < R * 1.4) continue;
      ctx.globalAlpha = Math.max(0.25, 0.9 - n * 0.012);
      ctx.beginPath(); ctx.arc(ox + x * s, oy + y * s, Math.max(1.5, 3 * s), 0, Math.PI * 2); ctx.fill();
      n++;
    }
    carry = 16 - ((d - carry) % 16);
  }
  ctx.globalAlpha = 1;
  if (last) {
    const p = t.end;
    ctx.strokeStyle = COLORS[cur]; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.setLineDash([4 * s, 4 * s]);
    ctx.beginPath(); ctx.arc(ox + p.x * s, oy + p.y * s, R * s * 0.92, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
}

function drawLauncher() {
  const x = ox + SHOOT.x * s, y = oy + SHOOT.y * s;
  // barrel
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-angle);
  ctx.fillStyle = theme.color('bright');
  ctx.strokeStyle = theme.color('ink'); ctx.lineWidth = 2 * s;
  roundRect(0, -R * 0.5 * s, R * 2.1 * s, R * s, R * 0.4 * s); ctx.fill(); ctx.stroke();
  ctx.restore();
  // shell base
  ctx.fillStyle = theme.color('accent');
  ctx.strokeStyle = theme.color('ink'); ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.arc(x, y + R * 0.9 * s, R * 1.6 * s, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(13,6,29,0.35)'; ctx.lineWidth = 2 * s;
  for (let i = 1; i < 5; i++) {
    const a = Math.PI + (i * Math.PI) / 5;
    ctx.beginPath(); ctx.moveTo(x, y + R * 0.9 * s); ctx.lineTo(x + Math.cos(a) * R * 1.5 * s, y + R * 0.9 * s + Math.sin(a) * R * 1.5 * s); ctx.stroke();
  }
  if (!proj && phase !== 'over') drawBubble(cur, SHOOT.x, SHOOT.y);
  // next bubble with swap arrows
  if (phase !== 'over') {
    drawBubble(nxt, NEXT.x, NEXT.y, 0.75);
    const nx = ox + NEXT.x * s, ny = oy + NEXT.y * s, rr = R * 1.05 * s;
    ctx.strokeStyle = theme.color('muted'); ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath(); ctx.arc(nx, ny, rr, -Math.PI * 0.9, -Math.PI * 0.35); ctx.stroke();
    ctx.beginPath(); ctx.arc(nx, ny, rr, Math.PI * 0.1, Math.PI * 0.65); ctx.stroke();
    ctx.fillStyle = theme.color('muted');
    ctx.font = `700 ${Math.max(10, Math.round(11 * s))}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('next', nx, ny + rr + 10 * s);
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- boot ----------
resize();
// a preview board behind the first menu
level = L.makeLevel(nextLevel());
st = L.clone(level.state);
colorsN = level.colors;
setupQueue();
updateHud();
menu();
