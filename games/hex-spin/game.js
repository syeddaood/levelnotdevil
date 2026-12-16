// Hex Spin: blocks slide in from six sides toward a hexagon you turn in 60° steps.
// They stack on its sides; when every side has a block on the same layer, that ring clears.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, el } from '../shared/game-ui.js';

const sdk = initGame('hex-spin');
const { audio, input, theme, lifecycle } = sdk;
const root = document.querySelector('.gm-root');
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const pauseBtn = document.getElementById('pause');
const holdBtn = document.getElementById('hold');
const holdCanvas = document.getElementById('holdc');
const hctx = holdCanvas.getContext('2d');

// ---------- rules and tuning ----------
const A0 = 58;            // apothem of the centre hexagon
const BH = 21;            // thickness of one block layer
const MAXL = 7;           // a stack this tall reaches the edge
const SPRINT_RINGS = 20;
const COLS = ['#FF6B8B', '#63DEF7', '#9BE564', '#C78BFF', '#FF9F5A'];
const STAR = '#FFD84D';
const S60 = Math.PI / 3, K = 2 / Math.sqrt(3), TAU = Math.PI * 2;
const mod6 = n => ((n % 6) + 6) % 6;
const reduced = () => theme.reducedMotion();
const rand = Math.random;

// ---------- state ----------
let state = 'menu', mode = 'classic', roundId = 0;
let rot = 0, visFrom = 0, visTo = 0, visT = 1;
let stacks = [[], [], [], [], [], []], falling = [];
let hold = null, holdUsed = false;
let score = 0, rings = 0, level = 1, playT = 0, penalty = 0;
let combo = 0, bestCombo = 0, landings = 0, lastClear = -99, spawnT = 0;
let fx = [], pops = [], pulse = 0, hintT = 0, overSide = -1;
let save = sdk.store.read('save', { sprint: null, chillRings: 0 });

// ---------- layout ----------
let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, sc = 1, base = 0;
const laneSpawn = [300, 300, 300, 300, 300, 300];
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = canvas.clientWidth || innerWidth;
  H = canvas.clientHeight || innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const flat = W >= H;
  base = flat ? -Math.PI / 2 : 0;
  const D = (A0 + MAXL * BH) * 1.14, Rc = D * K;
  sc = flat ? Math.min(W / (2 * Rc), (H - 88) / (2 * D)) : Math.min((W - 8) / (2 * D), (H - 112) / (2 * Rc));
  sc = Math.max(0.3, sc);
  cx = W / 2; cy = H / 2;
  for (let L = 0; L < 6; L++) {
    const a = base + L * S60, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const vis = Math.min(c > 0.01 ? W / 2 / c : 1e9, s > 0.01 ? H / 2 / s : 1e9) / sc;
    laneSpawn[L] = Math.max(A0 + MAXL * BH + 40, Math.min(vis + 6, 380));
  }
  draw();
}
addEventListener('resize', resize);

// ---------- speed ----------
const speed = () => (mode === 'chill' ? 66 : mode === 'sprint' ? 125 : Math.min(240, 84 + (level - 1) * 12));
const inFlight = () => (mode === 'chill' ? 2 : mode === 'sprint' ? 3 : Math.min(6, 1 + Math.ceil(level / 2)));
const spawnGap = () => (mode === 'chill' ? 1.1 : mode === 'sprint' ? 0.3 : Math.max(0.3, 1.0 - level * 0.06));
const waveLevel = () => (mode === 'classic' ? level : mode === 'sprint' ? 4 : 2);

// ---------- blocks ----------
function newKind(lv) {
  const r = rand();
  return r < 0.07 ? 'star' : (lv >= 2 && r < 0.07 + Math.min(0.24, 0.1 + lv * 0.015)) ? 'tall' : 'one';
}
function newBlock(lane, kind, d) {
  return { lane, kind, c: kind === 'star' ? STAR : COLS[(rand() * COLS.length) | 0], d, fast: false };
}
function laneFree(L) {
  for (const b of falling) if (b.lane === L && b.d > laneSpawn[L] - BH * 3.2) return false;
  return true;
}
function spawnWave() {
  const lv = waveLevel();
  const free = [0, 1, 2, 3, 4, 5].filter(laneFree);
  if (!free.length) return;
  const roll = rand();
  if (lv >= 3 && roll < 0.22) {
    const pairs = free.filter(L => free.includes(mod6(L + 1)));
    if (pairs.length) {
      const L = pairs[(rand() * pairs.length) | 0], L2 = mod6(L + 1), d = Math.max(laneSpawn[L], laneSpawn[L2]);
      falling.push(newBlock(L, newKind(lv), d), newBlock(L2, newKind(lv), d));
      return;
    }
  }
  if (lv >= 5 && roll < 0.34) {
    const pairs = free.filter(L => L < 3 && free.includes(L + 3));
    if (pairs.length) {
      const L = pairs[(rand() * pairs.length) | 0], d = Math.max(laneSpawn[L], laneSpawn[L + 3]);
      falling.push(newBlock(L, newKind(lv), d), newBlock(L + 3, newKind(lv), d));
      return;
    }
  }
  const L = free[(rand() * free.length) | 0];
  falling.push(newBlock(L, newKind(lv), laneSpawn[L]));
}
const sideOf = b => mod6(b.lane - rot);
const topOf = side => A0 + stacks[side].length * BH;
const etaOf = b => (b.d - topOf(sideOf(b))) / (speed() * (b.fast ? 5 : 1));
function nextBlock() {
  let best = null, be = Infinity;
  for (const b of falling) { const e = etaOf(b); if (e < be) { be = e; best = b; } }
  return best;
}

// ---------- actions ----------
function turn(dir) {
  if (state !== 'play') return;
  const cur = visAngle();
  rot += dir;
  visFrom = cur; visTo = rot; visT = reduced() ? 1 : 0;
  audio.play('move', { pitch: dir > 0 ? 1.08 : 0.94 });
}
function drop() {
  if (state !== 'play') return;
  const b = nextBlock();
  if (b && !b.fast) { b.fast = true; audio.play('tap', { pitch: 0.8 }); }
}
function doHold() {
  if (state !== 'play') return;
  const b = nextBlock();
  if (!b || holdUsed) { audio.play('error'); return; }
  holdUsed = true;
  if (hold) {
    const h = hold;
    hold = { kind: b.kind, c: b.c };
    b.kind = h.kind; b.c = h.c; b.fast = false;
  } else {
    hold = { kind: b.kind, c: b.c };
    falling.splice(falling.indexOf(b), 1);
  }
  audio.play('pop');
  drawHold();
}
const kindName = k => (k === 'tall' ? 'tall block' : k === 'star' ? 'star block' : 'block');

function land(b, side) {
  const n = b.kind === 'tall' ? 2 : 1;
  const st = stacks[side];
  for (let i = 0; i < n; i++) st.push({ c: b.c, star: b.kind === 'star', drop: 0, pop: 1, tall: b.kind === 'tall' ? i + 1 : 0 });
  landings++;
  holdUsed = false;
  drawHold();
  if (mode !== 'sprint') score += n;
  audio.play('place', { pitch: 0.9 + st.length * 0.07 });
  checkRings();
  if (state === 'play' && stacks[side].length >= MAXL) overflow(side);
}

function checkRings() {
  let minH = Infinity;
  for (const st of stacks) minH = Math.min(minH, st.length);
  if (!minH) return 0;
  const remove = new Set();
  let stars = 0;
  for (let j = 0; j < minH; j++) {
    remove.add(j);
    for (const st of stacks) if (st[j].star) { remove.add(j + 1); stars++; }
  }
  const idx = [...remove].sort((a, b) => b - a);
  for (let s = 0; s < 6; s++) {
    const st = stacks[s];
    st.forEach((c, i) => { c.oi = i; });
    for (const j of idx) {
      if (j >= st.length) continue;
      const c = st[j];
      fx.push({ kind: 'shard', side: s, layer: j + c.drop, c: c.c, t: 0 });
      st.splice(j, 1);
    }
    st.forEach((c, i) => { c.drop += c.oi - i; });
  }
  rings += minH;
  combo = landings - lastClear <= 3 ? combo + 1 : 1;
  lastClear = landings;
  bestCombo = Math.max(bestCombo, combo);
  const pts = 100 * minH * minH * combo + stars * 50;
  if (mode !== 'sprint') score += pts;
  for (let j = 0; j < minH; j++) fx.push({ kind: 'wave', r: A0 + (j + 0.5) * BH, t: -j * 0.08 });
  if (!reduced()) pulse = 1;
  audio.play('clear', { pitch: 1 + Math.min(combo - 1, 6) * 0.1 });
  if (stars) audio.play('coin');
  const label = minH > 1 ? `${minH} rings` : 'Ring';
  popup(mode === 'sprint' ? `${label}` : `+${pts}`, combo > 1 ? `Combo x${combo}` : stars ? 'Star bonus' : '');
  if (mode === 'sprint') {
    say(`${Math.max(0, SPRINT_RINGS - rings)} rings to go.`);
    if (rings >= SPRINT_RINGS) finish('sprint-done');
  } else say(`${label} cleared. Score ${score}.`);
  return minH;
}

function overflow(side) {
  if (mode === 'classic') { overSide = side; finish('overflow'); return; }
  for (let j = 0; j < stacks[side].length; j++) fx.push({ kind: 'shard', side, layer: j, c: stacks[side][j].c, t: 0 });
  stacks[side] = [];
  combo = 0;
  audio.play('error');
  if (mode === 'sprint') { penalty += 5; popup('+5s', 'Stack wiped'); say('Stack reached the edge and was wiped. 5 seconds added.'); }
  else { popup('Wiped', 'Stack reached the edge'); say('Stack reached the edge and was wiped.'); }
}

function popup(big, small) { pops.push({ big, small, t: 0 }); if (pops.length > 2) pops.shift(); }
function say(t) { status.textContent = t; }

// ---------- round flow ----------
function start(m = mode) {
  closePanel();
  lifecycle.resume('menu');
  mode = m;
  roundId++;
  rot = 0; visFrom = 0; visTo = 0; visT = 1;
  stacks = [[], [], [], [], [], []]; falling = [];
  hold = null; holdUsed = false;
  score = 0; rings = 0; level = 1; playT = 0; penalty = 0;
  combo = 0; bestCombo = 0; landings = 0; lastClear = -99; spawnT = 0.6;
  fx = []; pops = []; pulse = 0; hintT = 10; overSide = -1;
  state = 'play';
  pauseBtn.hidden = false; holdBtn.hidden = false;
  drawHold();
  sdk.start(mode);
  audio.play('level');
  say(mode === 'sprint' ? `Sprint: clear ${SPRINT_RINGS} rings as fast as you can.` : mode === 'chill' ? 'Chill round started. No game over.' : 'Round started.');
}

const fmt = t => `${t.toFixed(1)}s`;

async function finish(why) {
  if (state !== 'play') return;
  const id = roundId;
  state = 'over';
  closePanel();
  pauseBtn.hidden = true; holdBtn.hidden = true;
  let result, opts;
  if (mode === 'sprint') {
    const t = Math.round((playT + penalty) * 10) / 10;
    const prev = save.sprint;
    save.sprint = prev == null ? t : Math.min(prev, t);
    sdk.store.write('save', save);
    audio.play('win');
    say(`Sprint done in ${fmt(t)}.`);
    result = await sdk.over({ mode, score: t, lowerIsBetter: true, xp: 25, won: true, note: `Sprint ${fmt(save.sprint)}` });
    opts = {
      title: 'Sprint done', scoreLabel: 'Time', score: fmt(t), won: true,
      stats: [['Penalty', `${penalty}s`], ['Best combo', bestCombo], ['Best', fmt(save.sprint)]]
    };
  } else {
    const best = Math.max(score, sdk.best(mode) || 0);
    if (mode === 'chill') { save.chillRings = Math.max(save.chillRings || 0, rings); sdk.store.write('save', save); }
    audio.play(why === 'overflow' ? 'lose' : 'level');
    say(`${why === 'overflow' ? 'Game over' : 'Round over'}. Score ${score}, ${rings} rings.`);
    const xp = Math.min(40, Math.round((mode === 'chill' ? 3 : 5) + rings * (mode === 'chill' ? 0.6 : 1.2)));
    result = await sdk.over({ mode, score, xp, note: mode === 'chill' ? `Chill best ${best}` : `Best ${best}` });
    opts = {
      title: why === 'overflow' ? 'Stack hit the edge' : 'Round over', score,
      stats: [['Rings', rings], ...(mode === 'classic' ? [['Level', level]] : []), ['Best combo', bestCombo]]
    };
  }
  // a short beat so the end can be seen before the panel covers it
  await new Promise(r => sdk.timer(r, why === 'overflow' ? 900 : 300));
  if (id !== roundId || state !== 'over') return;
  gameOver(sdk, { ...opts, result, onAgain: () => start(mode), extra: [{ label: 'Menu', onClick: menu }] });
}

function openPause() {
  if (state !== 'play' || isPanelOpen()) return;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  lifecycle.pause('menu');
  const buttons = [{ label: 'Resume', primary: true, onClick: resumeGame }];
  if (mode === 'sprint') buttons.push({ label: 'Restart', onClick: () => start('sprint') });
  else buttons.push({ label: 'End round', onClick: () => { lifecycle.resume('menu'); finish('quit'); } });
  panel({
    title: 'Paused',
    body: [el('p', {}, mode === 'sprint' ? `${rings} of ${SPRINT_RINGS} rings · ${fmt(playT + penalty)}` : `Score ${score} · ${rings} rings`)],
    buttons,
    onEscape: resumeGame
  });
}
function resumeGame() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  lifecycle.resume('menu');
}

function menu() {
  state = 'menu';
  pauseBtn.hidden = true; holdBtn.hidden = true;
  lifecycle.resume('menu');
  const bc = sdk.best('classic');
  const bits = [];
  if (bc != null) bits.push(`Best ${bc}`);
  if (save.sprint != null) bits.push(`Sprint ${fmt(save.sprint)}`);
  panel({
    title: 'Hex Spin',
    body: [
      el('p', {}, 'Turn the hexagon so falling blocks land where you want. Fill a whole ring to clear it.'),
      el('p', {}, 'Classic speeds up until a stack hits the edge. Sprint: clear 20 rings fast. Chill: slow, no game over.'),
      bits.length ? el('p', { class: 'hs-best' }, bits.join(' · ')) : null
    ],
    buttons: [
      { label: 'Play', primary: true, onClick: () => start('classic') },
      { label: 'Sprint', onClick: () => start('sprint') },
      { label: 'Chill', onClick: () => start('chill') }
    ]
  });
}

// ---------- input ----------
let touchUI = matchMedia('(pointer: coarse)').matches;
input.attach(canvas, {
  onTap(p) {
    if (p.type === 'touch') touchUI = true;
    if (state !== 'play') return;
    turn(p.x < p.w / 2 ? -1 : 1);
  },
  onSwipe(dir) {
    if (state !== 'play') return;
    if (dir === 'left') turn(-1);
    else if (dir === 'right') turn(1);
    else if (dir === 'down') drop();
    else if (dir === 'up') doHold();
  }
});
input.keys({
  onKey(name, e) {
    if (state === 'menu' || state === 'over') {
      if (name === 'action') { closePanel(); start(mode); }
      return;
    }
    if (state !== 'play') return;
    if (name === 'left') turn(-1);
    else if (name === 'right') turn(1);
    else if (name === 'down' || name === 'action') { if (!e.repeat) drop(); }
    else if (name === 'hold' || name === 'up') { if (!e.repeat) doHold(); }
    else if (name === 'pause' || name === 'back') openPause();
  }
});
holdBtn.addEventListener('click', e => { doHold(); if (e.detail) holdBtn.blur(); });
pauseBtn.addEventListener('click', openPause);
sdk.onRestart(() => { closePanel(); start(mode); });

// ---------- loop ----------
function visAngle() {
  if (visT >= 1) return visTo;
  // ease out with a small overshoot
  const t = visT, c1 = 1.6, c3 = c1 + 1;
  const e = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  return visFrom + (visTo - visFrom) * e;
}

function update(dt) {
  visT = Math.min(1, visT + dt / 0.14);
  pulse = Math.max(0, pulse - dt * 4);
  hintT = Math.max(0, hintT - dt);
  for (const f of fx) f.t += dt;
  fx = fx.filter(f => f.t < (f.kind === 'wave' ? 0.6 : 0.5));
  for (const p of pops) p.t += dt;
  pops = pops.filter(p => p.t < 1.2);
  for (const st of stacks) for (const c of st) { c.drop = Math.max(0, c.drop - dt * 9); c.pop = Math.max(0, c.pop - dt * 5); }
  if (state !== 'play') return;
  playT += dt;
  if (mode === 'classic') {
    const lv = 1 + Math.floor(playT / 18);
    if (lv > level) { level = lv; audio.play('level'); popup(`Level ${level}`, 'Faster'); say(`Level ${level}.`); }
  }
  const v = speed();
  for (const b of falling) b.d -= v * (b.fast ? 5 : 1) * dt;
  // land the closest first, so two blocks in one lane stack in order
  const order = [...falling].sort((a, b) => a.d - b.d);
  for (const b of order) {
    const side = sideOf(b);
    if (b.d <= topOf(side)) {
      falling.splice(falling.indexOf(b), 1);
      land(b, side);
      if (state !== 'play') return;
    }
  }
  spawnT -= dt;
  if (spawnT <= 0 && falling.length < inFlight()) { spawnWave(); spawnT = spawnGap(); }
}

sdk.loop(dt => {
  update(dt);
  draw();
  root.dataset.state = state;
  root.dataset.score = String(score);
  root.dataset.rings = String(rings);
  root.dataset.falling = String(falling.length);
  root.dataset.heights = stacks.map(s => s.length).join(',');
  const nb = state === 'play' ? nextBlock() : null;
  root.dataset.next = nb ? `${nb.lane},${nb.kind}` : '';
  root.dataset.rot = String(rot);
});
theme.onThemeChange(() => { draw(); drawHold(); });

// ---------- drawing ----------
function px(r, a) { return [cx + Math.cos(a) * r * sc, cy + Math.sin(a) * r * sc]; }
function trap(r0, r1, th) {
  const a = th - S60 / 2, b = th + S60 / 2;
  ctx.beginPath();
  let p = px(r0 * K, a); ctx.moveTo(p[0], p[1]);
  p = px(r0 * K, b); ctx.lineTo(p[0], p[1]);
  p = px(r1 * K, b); ctx.lineTo(p[0], p[1]);
  p = px(r1 * K, a); ctx.lineTo(p[0], p[1]);
  ctx.closePath();
}
function hexPath(r, rotA) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const p = px(r * K, rotA + i * S60 + S60 / 2);
    if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
  }
  ctx.closePath();
}
function lighten(hex, t) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${Math.round(r + (255 - r) * t)},${Math.round(g + (255 - g) * t)},${Math.round(b + (255 - b) * t)})`;
}
function starAt(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    const X = x + Math.cos(a) * rr, Y = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
  }
  ctx.closePath();
  ctx.fill();
}
function block(r0, r1, th, col, star, popAmt) {
  trap(r0 + 0.8, r1 - 0.8, th);
  ctx.fillStyle = popAmt > 0 ? lighten(col, popAmt * 0.6) : col;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 2 * sc);
  ctx.strokeStyle = theme.color('ink');
  ctx.stroke();
  // a light edge on the outer side
  const rr = (r1 - 3.5) * K, pa = px(rr, th - S60 / 2), pb = px(rr, th + S60 / 2);
  const ix = (pb[0] - pa[0]) * 0.1, iy = (pb[1] - pa[1]) * 0.1;
  ctx.beginPath();
  ctx.moveTo(pa[0] + ix, pa[1] + iy); ctx.lineTo(pb[0] - ix, pb[1] - iy);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(1, 2.2 * sc);
  ctx.stroke();
  if (star) {
    const m = px((r0 + r1) / 2, th);
    ctx.fillStyle = theme.color('ink');
    starAt(m[0], m[1], Math.max(4, BH * 0.32 * sc));
  }
}

function draw() {
  if (!W) return;
  const rm = reduced();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('bg');
  ctx.fillRect(0, 0, W, H);
  if (pulse > 0 && !rm) {
    const k = 1 + pulse * 0.025;
    ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
  }
  const far = Math.hypot(W, H) / sc;
  // lane sectors
  for (let L = 0; L < 6; L++) {
    const th = base + L * S60;
    ctx.beginPath();
    let p = px(0, 0); ctx.moveTo(p[0], p[1]);
    p = px(far, th - S60 / 2); ctx.lineTo(p[0], p[1]);
    p = px(far, th + S60 / 2); ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.fillStyle = theme.color(L % 2 ? 'ink' : 'surface');
    ctx.globalAlpha = 0.55;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // the edge: a stack that reaches this line ends a classic round
  const edge = A0 + MAXL * BH;
  hexPath(edge, base);
  ctx.strokeStyle = theme.color('accent-2');
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const vr = base + visAngle() * S60;
  // stacks
  for (let s = 0; s < 6; s++) {
    const st = stacks[s], th = vr + s * S60;
    const danger = st.length >= MAXL - 2;
    for (let j = 0; j < st.length; j++) {
      const c = st[j], r0 = A0 + (j + c.drop) * BH;
      block(r0, r0 + BH, th, c.c, c.star, c.pop);
    }
    if (s === overSide && state === 'over') {
      trap(A0, edge, th);
      ctx.fillStyle = theme.color('accent-2');
      ctx.globalAlpha = 0.35;
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (danger && state === 'play') {
      trap(A0 + st.length * BH, edge, th);
      ctx.fillStyle = theme.color('accent-2');
      ctx.globalAlpha = 0.18;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // landing guide for the next block
  const nb = state === 'play' ? nextBlock() : null;
  if (nb) {
    const side = sideOf(nb), top = topOf(side), th = base + nb.lane * S60;
    if (visT >= 1) {
      trap(top + 1, top + BH * (nb.kind === 'tall' ? 2 : 1) - 1, th);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = theme.color('text');
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
  // falling blocks
  for (const b of falling) {
    const th = base + b.lane * S60, n = b.kind === 'tall' ? 2 : 1;
    for (let i = 0; i < n; i++) block(b.d + i * BH, b.d + (i + 1) * BH, th, b.c, b.kind === 'star', 0);
    if (b === nb) {
      trap(b.d, b.d + n * BH, th);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }
  // effects
  for (const f of fx) {
    if (f.t < 0) continue;
    if (f.kind === 'shard') {
      const k = f.t / 0.5, out = rm ? 0 : k * BH * 1.5;
      ctx.globalAlpha = 1 - k;
      const r0 = A0 + f.layer * BH + out;
      block(r0, r0 + BH, vr + f.side * S60, f.c, false, 1 - k);
    } else {
      const k = f.t / 0.6;
      ctx.globalAlpha = (1 - k) * 0.9;
      hexPath(f.r + (rm ? 0 : k * 120), vr);
      ctx.strokeStyle = theme.color('gold');
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // centre hexagon
  hexPath(A0 - 2, vr);
  ctx.fillStyle = theme.color('surface');
  ctx.fill();
  ctx.lineWidth = Math.max(2, 3 * sc);
  ctx.strokeStyle = theme.color('accent');
  ctx.stroke();
  // a notch shows the turn
  const nt = px(A0 - 10, vr);
  ctx.fillStyle = theme.color('accent');
  ctx.beginPath(); ctx.arc(nt[0], nt[1], Math.max(2, 3 * sc), 0, TAU); ctx.fill();
  if (state !== 'menu') {
    ctx.fillStyle = theme.color('text');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const big = mode === 'sprint' ? String(Math.max(0, SPRINT_RINGS - rings)) : String(rings);
    ctx.font = `${Math.max(14, Math.round(A0 * sc * (big.length > 2 ? 0.5 : 0.62)))}px Bungee, sans-serif`;
    ctx.fillText(big, cx, cy + 1);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state !== 'menu') drawHud(rm);
}

function drawHud(rm) {
  const small = W < 480;
  const text = theme.color('text');
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.color('muted');
  ctx.font = '700 10px "IBM Plex Mono", monospace';
  ctx.fillText(mode === 'sprint' ? 'TIME' : 'SCORE', 62, 10);
  ctx.fillStyle = text;
  ctx.font = `${small ? 18 : 22}px Bungee, sans-serif`;
  ctx.fillText(mode === 'sprint' ? fmt(playT + penalty) : String(score), 62, 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = theme.color('muted');
  ctx.font = '700 10px "IBM Plex Mono", monospace';
  ctx.fillText(mode === 'classic' ? 'LEVEL' : 'RINGS', W - 12, 10);
  ctx.fillStyle = text;
  ctx.font = `${small ? 18 : 22}px Bungee, sans-serif`;
  ctx.fillText(mode === 'classic' ? String(level) : mode === 'sprint' ? `${Math.min(rings, SPRINT_RINGS)}/${SPRINT_RINGS}` : `${rings}`, W - 12, 22);
  // pop-ups above the hexagon
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  pops.forEach((p, i) => {
    const k = p.t / 1.2, y = cy - (A0 + BH * 1.2) * sc - 14 - (rm ? 0 : k * 24) - i * 4;
    ctx.globalAlpha = Math.min(1, (1 - k) * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.color('ink');
    ctx.font = `${small ? 20 : 26}px Bungee, sans-serif`;
    ctx.strokeText(p.big, cx, y);
    ctx.fillStyle = theme.color('gold');
    ctx.fillText(p.big, cx, y);
    if (p.small) {
      ctx.font = `700 ${small ? 12 : 14}px "IBM Plex Mono", monospace`;
      ctx.strokeText(p.small, cx, y + (small ? 18 : 22));
      ctx.fillStyle = text;
      ctx.fillText(p.small, cx, y + (small ? 18 : 22));
    }
  });
  ctx.globalAlpha = 1;
  // hint for the first seconds
  if (hintT > 0 && state === 'play') {
    ctx.globalAlpha = Math.min(1, hintT) * 0.9;
    ctx.fillStyle = text;
    ctx.font = `700 ${small ? 12 : 14}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = 'bottom';
    const msg = touchUI ? 'Tap left or right to turn. Swipe down to drop.' : 'Left/right to turn. Down drops. C holds.';
    ctx.fillText(msg, cx, H - (small ? 92 : 14));
    if (touchUI) {
      ctx.font = `${small ? 26 : 32}px Bungee, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.globalAlpha *= 0.6;
      ctx.fillText('‹', 18, cy);
      ctx.fillText('›', W - 18, cy);
    }
    ctx.globalAlpha = 1;
  }
  ctx.textBaseline = 'alphabetic';
}

function drawHold() {
  const w = holdCanvas.width, h = holdCanvas.height;
  hctx.clearRect(0, 0, w, h);
  holdBtn.classList.toggle('used', holdUsed);
  holdBtn.setAttribute('aria-label', `Hold block (C). ${hold ? `Holding a ${kindName(hold.kind)}` : 'Empty'}${holdUsed ? ', used until the next landing' : ''}`);
  if (!hold) {
    hctx.strokeStyle = theme.color('muted');
    hctx.setLineDash([6, 5]);
    hctx.lineWidth = 3;
    hctx.strokeRect(14, 14, w - 28, h - 28);
    hctx.setLineDash([]);
    return;
  }
  const n = hold.kind === 'tall' ? 2 : 1, bh = 22, y0 = (h - n * bh) / 2;
  for (let i = 0; i < n; i++) {
    hctx.beginPath();
    const y = y0 + i * bh, inset = 8 + i * 0;
    hctx.moveTo(inset, y + bh); hctx.lineTo(w - inset, y + bh); hctx.lineTo(w - inset - 8, y + 1); hctx.lineTo(inset + 8, y + 1); hctx.closePath();
    hctx.fillStyle = hold.c; hctx.fill();
    hctx.lineWidth = 3; hctx.strokeStyle = theme.color('ink'); hctx.stroke();
  }
  if (hold.kind === 'star') {
    hctx.fillStyle = theme.color('ink');
    const x = w / 2, y = h / 2, r = 9;
    hctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; i ? hctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : hctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    hctx.closePath(); hctx.fill();
  }
}

resize();
menu();
