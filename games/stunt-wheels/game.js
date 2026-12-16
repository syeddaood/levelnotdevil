// Stunt Wheels: a side-view driving game with home-made physics (physics.js), 30 levels
// (levels.js), a garage, ghost races against your best run, and a level editor (editor.js).
import { initGame } from '../shared/sdk.js';
import { panel, closePanel, isPanelOpen, toast, el } from '../shared/game-ui.js';
import { makeWorld, step, groundY, TICK, CAR, speedOf } from './physics.js';
import { buildLevel, LEVEL_COUNT, WORLDS, encodeCustom, decodeCustom, customToLevel, defaultCustom } from './levels.js';
import { makeRenderer, PALETTES } from './render.js';
import { makeEditor } from './editor.js';

const sdk = initGame('stunt-wheels');
const { audio, input, theme } = sdk;
const $ = id => document.getElementById(id);
const root = $('root'), canvas = $('c'), statusEl = $('status');
const timeEl = $('time'), subEl = $('sub'), coinsEl = $('coins').querySelector('span');
const gasBtn = $('gas'), brakeBtn = $('brake');

const say = text => { statusEl.textContent = ''; statusEl.textContent = text; };
const fmtTime = s => {
  const cs = Math.floor(s * 100 + 1e-6), m = Math.floor(cs / 6000), rest = cs % 6000;
  const t = `${Math.floor(rest / 100)}.${String(rest % 100).padStart(2, '0')}`;
  return m ? `${m}:${t.padStart(5, '0')}` : t;
};
const reduced = () => theme.reducedMotion();

// ---------- saved progress ----------
const UPGRADES = [
  { id: 'engine', name: 'Engine', desc: 'More power and a higher top speed.' },
  { id: 'tyres', name: 'Tyres', desc: 'More grip on steep slopes.' },
  { id: 'susp', name: 'Suspension', desc: 'Firmer springs for big landings.' },
  { id: 'air', name: 'Air control', desc: 'Turn faster in the air.' }
];
const COSTS = [10, 25, 45, 75, 120];

function loadProg() {
  const d = sdk.store.read('prog', null) || {};
  const p = { unlocked: 1, best: {}, wallet: 0, up: { engine: 0, tyres: 0, susp: 0, air: 0 } };
  if (Number.isInteger(d.unlocked)) p.unlocked = Math.max(1, Math.min(LEVEL_COUNT, d.unlocked));
  if (d.best && typeof d.best === 'object') for (const [k, v] of Object.entries(d.best)) if (Number.isFinite(v) && v > 0) p.best[k] = v;
  if (Number.isFinite(d.wallet) && d.wallet >= 0) p.wallet = Math.floor(d.wallet);
  if (d.up) for (const u of UPGRADES) p.up[u.id] = Math.max(0, Math.min(COSTS.length, Math.floor(d.up[u.id]) || 0));
  return p;
}
let prog = loadProg();
const saveProg = () => sdk.store.write('prog', prog);
const doneCount = () => Object.keys(prog.best).length;

// ---------- ghosts: one pose every 8 ticks (15 a second), stored as 16-bit deltas ----------
function encodeGhost(rec) {
  const n = rec.length / 3;
  const arr = new Int16Array(n * 3);
  let px = 0, py = 0, pa = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.round(rec[i * 3] * 100), y = Math.round(rec[i * 3 + 1] * 100), a = Math.round(rec[i * 3 + 2] * 1000);
    arr[i * 3] = Math.max(-32768, Math.min(32767, x - px)); arr[i * 3 + 1] = Math.max(-32768, Math.min(32767, y - py)); arr[i * 3 + 2] = Math.max(-32768, Math.min(32767, a - pa));
    px += arr[i * 3]; py += arr[i * 3 + 1]; pa += arr[i * 3 + 2];
  }
  const bytes = new Uint8Array(arr.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(s);
}
function decodeGhost(str) {
  try {
    const bin = atob(str);
    if (bin.length % 6) return null;
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const arr = new Int16Array(bytes.buffer);
    const out = new Float32Array(arr.length);
    let x = 0, y = 0, a = 0;
    for (let i = 0; i < arr.length; i += 3) { x += arr[i]; y += arr[i + 1]; a += arr[i + 2]; out[i] = x / 100; out[i + 1] = y / 100; out[i + 2] = a / 1000; }
    return out;
  } catch { return null; }
}
function loadGhost(n) {
  const g = sdk.store.read('ghost' + n, null);
  return g && typeof g.d === 'string' ? decodeGhost(g.d) : null;
}
function ghostPose(fr, t) {
  if (!fr || fr.length < 6) return null;
  const n = fr.length / 3;
  const f = Math.max(0, Math.min(n - 1, t * 15 - 1));
  const i = Math.min(n - 2, Math.floor(f)), u = Math.min(1, f - i);
  const x = fr[i * 3] + (fr[i * 3 + 3] - fr[i * 3]) * u;
  const y = fr[i * 3 + 1] + (fr[i * 3 + 4] - fr[i * 3 + 1]) * u;
  const a = fr[i * 3 + 2] + (fr[i * 3 + 5] - fr[i * 3 + 2]) * u;
  return poseFrom(x, y, a, t);
}
function poseFrom(x, y, a, t) {
  const cos = Math.cos(a), sin = Math.sin(a);
  return {
    x, y, a,
    wheels: CAR.mounts.map(([mx, my]) => {
      const ly = my - CAR.rest + 0.1;
      return { x: x + mx * cos - ly * sin, y: y + mx * sin + ly * cos, spin: -t * 30 };
    })
  };
}

// ---------- state ----------
const R = makeRenderer(canvas);
let mode = 'menu'; // menu | ready | drive | crash | done | edit
let paused = false;
let run = null;
let acc = 0, gameT = 0, crashT = 0;
let parts = [];
const keys = { gas: false, brake: false }, pedal = { gas: false, brake: false };
const levelCache = new Map();
const getLevel = n => { if (!levelCache.has(n)) levelCache.set(n, buildLevel(n)); return levelCache.get(n); };
let sharedLevel = null;
let customGhost = null, customBest = null; // best run on the current custom level, this visit only
let menuLevel = null; // a level shown behind the menus
let customCode = '';

const editor = makeEditor({
  R, sdk, say,
  onTest: c => startCustom(c, true),
  onShare: c => share(c),
  onMenu: () => editorMenu()
});

function newRun(kind, n, level, extra = {}) {
  closePanel();
  paused = false;
  root.classList.remove('editing');
  const world = makeWorld(level, prog.up);
  run = {
    kind, n, level, world, time: 0, tick: 0, got: 0, flips: 0, rec: [],
    taken: new Array(level.coins.length).fill(false),
    ghost: kind === 'level' ? loadGhost(n) : customGhost,
    flagY: groundY(world.terrain, level.flag),
    stuck: 0, ...extra
  };
  mode = 'ready';
  root.classList.remove('nohud');
  acc = 0; parts = [];
  snapCam();
  sdk.start(kind === 'level' ? 'level' : 'custom');
  hud(true);
  say(kind === 'level' ? `Level ${n}. Hold gas to go.` : 'Custom level. Hold gas to go.');
}

function startLevel(n) {
  n = Math.max(1, Math.min(LEVEL_COUNT, n));
  newRun('level', n, getLevel(n));
}
function startCustom(c, test) {
  const code = encodeCustom(c);
  if (code !== customCode) { customGhost = null; customBest = null; customCode = code; }
  newRun('custom', 0, customToLevel(c), { custom: c, test, code });
}
function restart() {
  if (!run) return;
  if (run.kind === 'level') startLevel(run.n);
  else newRun('custom', 0, run.level, { custom: run.custom, test: run.test, code: run.code });
}

// ---------- camera ----------
function snapCam() {
  const c = run.world.car;
  R.cam.x = c.x + 4; R.cam.y = c.y + 0.8; R.cam.ppm = R.basePpm();
}
function followCam(dt) {
  const c = run.world.car;
  const k = Math.min(1, dt * 4);
  const tx = c.x + Math.max(-4, Math.min(7, c.vx * 0.32)) + 2;
  const ty = c.y + 0.8 + Math.max(-2, Math.min(2, c.vy * 0.08));
  R.cam.x += (tx - R.cam.x) * k;
  R.cam.y += (ty - R.cam.y) * k;
  const want = R.basePpm() * (1 - Math.min(0.22, speedOf(c) / 90));
  R.cam.ppm += (want - R.cam.ppm) * Math.min(1, dt * 2);
}

// ---------- the drive ----------
function physicsTick() {
  const w = run.world, c = w.car, L = run.level;
  const gas = keys.gas || pedal.gas, brake = keys.brake || pedal.brake;
  if (mode === 'ready' && (gas || brake) && !isPanelOpen()) { mode = 'drive'; say('Go'); }
  const ev = step(w, mode === 'drive' ? { gas, brake } : { gas: false, brake: false });
  if (mode !== 'drive') return;
  run.time += TICK;
  if (++run.tick % 8 === 0 && run.rec.length < 3 * 15 * 600) run.rec.push(c.x, c.y, c.a);
  // coins
  for (let i = 0; i < L.coins.length; i++) {
    if (run.taken[i]) continue;
    const [x, y] = L.coins[i];
    if (Math.abs(x - c.x) > 3) continue;
    if (Math.hypot(x - c.x, y - c.y) < 1.3 || c.wheels.some(wh => Math.hypot(x - wh.x, y - wh.y) < 0.8)) {
      run.taken[i] = true; run.got++;
      audio.play('coin', { pitch: 1 + (run.got % 5) * 0.06 });
      burst(x, y, '#ffd84d', reduced() ? 2 : 7, 3);
    }
  }
  if (ev.flip) {
    const k = Math.abs(ev.flip);
    run.flips += k;
    audio.play('pop', { pitch: 1.2 });
    toast(`${ev.flip > 0 ? 'Backflip' : 'Front flip'}${k > 1 ? ' x' + k : ''} +${k} coin${k > 1 ? 's' : ''}`);
    say(`${ev.flip > 0 ? 'Backflip' : 'Front flip'}.`);
  }
  if (ev.land > 9) { audio.play('place', { pitch: 0.8 }); for (const wh of c.wheels) burst(wh.x, wh.y - CAR.wheelR, PALETTES[L.world].dust, reduced() ? 1 : 5, 2); }
  // dust from spinning wheels
  if (!reduced() && gas && run.tick % 4 === 0) for (const wh of c.wheels) if (wh.ground && (wh.slip > 0.2 || speedOf(c) > 6)) parts.push({ x: wh.x - 0.3, y: wh.y - CAR.wheelR + 0.1, vx: -c.vx * 0.15 - 0.5, vy: 0.8 + Math.random(), age: 0, life: 0.5, s: 0.12, col: PALETTES[L.world].dust });
  // stuck on the roof, nose or tail counts as a crash too
  const tilt = Math.abs(Math.atan2(Math.sin(c.a), Math.cos(c.a)));
  if (speedOf(c) < 0.8 && tilt > 1.2) run.stuck += TICK; else run.stuck = 0;
  if (ev.crash || c.y < L.killY || run.stuck > 1.5) crash(c.y < L.killY ? 'fell' : 'crash');
  else if (c.x >= L.flag) finish();
}

function burst(x, y, col, n, sp) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = sp * (0.4 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, age: 0, life: 0.45 + Math.random() * 0.3, s: 0.08 + Math.random() * 0.08, col });
  }
  if (parts.length > 220) parts.splice(0, parts.length - 220);
}

function crash(kind) {
  mode = 'crash';
  crashT = 0;
  const c = run.world.car;
  audio.play('error');
  if (kind !== 'fell') {
    const n = reduced() ? 3 : 12;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 4;
      parts.push({ x: c.x, y: c.y + 0.3, vx: Math.cos(a) * s + c.vx * 0.3, vy: Math.sin(a) * s + 3, age: 0, life: 0.8, s: 0.25, col: i % 2 ? '#ffe07a' : '#ff4a86', piece: true, rot: a, vr: (Math.random() - 0.5) * 12, grav: true });
    }
  }
  say(kind === 'fell' ? 'Fell in. Starting again.' : 'Crash. Starting again.');
}

async function finish() {
  mode = 'done';
  const L = run.level, ms = Math.round(run.time * 1000);
  audio.play('win');
  const r = run;
  if (r.kind === 'level') {
    const n = r.n, key = String(n), prev = prog.best[key];
    const first = !prev, better = !prev || ms < prev;
    const earned = r.got + r.flips + (first ? 5 : 0);
    prog.wallet += earned;
    if (better) {
      prog.best[key] = ms;
      if (r.rec.length >= 6) sdk.store.write('ghost' + n, { ms, d: encodeGhost(r.rec) });
    }
    if (n < LEVEL_COUNT && prog.unlocked < n + 1) prog.unlocked = n + 1;
    saveProg();
    const note = `Level ${Math.min(LEVEL_COUNT, doneCount())} of ${LEVEL_COUNT} done`;
    const xp = first ? Math.min(25, 10 + Math.floor(n / 2)) : better ? 5 : 2;
    const res = await sdk.over({ mode: 'level' + n, score: ms, lowerIsBetter: true, xp: 0, won: true, note });
    const prof = sdk.levelComplete({ level: n, xp, note });
    say(`Flag reached in ${fmtTime(run.time)} seconds.${better && !first ? ' New best.' : ''} ${earned} coins.`);
    finishPanel({ ms, first, better, prev, earned, prof, res });
  } else {
    const better = customBest == null || ms < customBest;
    if (better) { customBest = ms; if (r.rec.length >= 6) customGhost = decodeGhost(encodeGhost(r.rec)); }
    const res = await sdk.over({ mode: 'custom', score: ms, lowerIsBetter: true, xp: 2, won: true });
    say(`Flag reached in ${fmtTime(run.time)} seconds.`);
    finishPanel({ ms, first: false, better, prev: null, earned: 0, prof: res.profile, res, xpGained: res.xp });
  }
  sdk.breakAd('level_complete');
}

function xpBlock(prof, gained) {
  if (!prof) return null;
  return el('div', { class: 'gm-xp' },
    el('span', {}, `+${gained} XP · Level ${prof.level}${prof.leveledUp ? ' (level up!)' : ''}`),
    el('div', { class: 'gm-xp-bar', role: 'progressbar', 'aria-label': 'Progress to the next level', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(prof.progress * 100) },
      el('span', { style: { width: Math.round(prof.progress * 100) + '%' } })));
}

function finishPanel({ ms, first, better, prev, earned, prof, xpGained }) {
  const r = run;
  const body = [];
  if (r.kind === 'level' && better && !first) body.push(el('span', { class: 'gm-tag' }, 'New best'));
  if (r.kind === 'level' && first) body.push(el('span', { class: 'gm-tag' }, 'Level cleared'));
  body.push(el('p', {}, 'Time'), el('div', { class: 'gm-score' }, fmtTime(ms / 1000)));
  const stats = [];
  if (r.kind === 'level') stats.push(['Best', fmtTime(prog.best[String(r.n)] / 1000)]);
  stats.push(['Coins', r.kind === 'level' ? `+${earned}` : `${r.got}/${r.level.coins.length}`]);
  stats.push(['Flips', r.flips]);
  body.push(el('dl', { class: 'gm-stats' }, stats.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v))))));
  if (r.kind === 'level' && prev && !better) body.push(el('p', {}, `${fmtTime((ms - prev) / 1000)} behind your best. Race the ghost again?`));
  body.push(xpBlock(prof, xpGained != null ? xpGained : prof ? prof.gained : 0));
  let buttons;
  if (r.kind === 'level') {
    buttons = r.n < LEVEL_COUNT
      ? [{ label: 'Next level', primary: true, onClick: () => startLevel(r.n + 1) }, { label: 'Retry', onClick: restart }, { label: 'Levels', quiet: true, onClick: levelsPanel }]
      : [{ label: 'Levels', primary: true, onClick: levelsPanel }, { label: 'Retry', onClick: restart }];
    if (r.n === LEVEL_COUNT && first) body.unshift(el('p', {}, 'That was the last level. You beat them all.'));
  } else {
    buttons = [{ label: 'Retry', primary: true, onClick: restart }];
    if (r.test) buttons.push({ label: 'Back to editor', onClick: openEditor }, { label: 'Share', quiet: true, onClick: () => share(r.custom) });
    else buttons.push({ label: 'Edit a copy', onClick: () => openEditor(r.custom) }, { label: 'Menu', quiet: true, onClick: mainMenu });
  }
  panel({ title: 'Flag reached', body, buttons });
}

// ---------- menus ----------
function mainMenu() {
  mode = 'menu';
  paused = false;
  run = null;
  root.classList.add('nohud');
  root.classList.remove('editing');
  const next = nextLevel();
  menuLevel = getLevel(next);
  R.cam.x = 18; R.cam.y = 1.5; R.cam.ppm = R.basePpm();
  panel({
    title: 'Stunt Wheels',
    body: [
      el('p', {}, 'Drive over hills, jumps and loops to the flag. Land on your wheels, not your roof.'),
      el('p', { class: 'sw-wallet' }, `${doneCount()} of ${LEVEL_COUNT} levels · ${prog.wallet} coins`)
    ],
    buttons: [
      { label: doneCount() ? `Play level ${next}` : 'Play', primary: true, onClick: () => startLevel(next) },
      { label: 'Levels', onClick: levelsPanel },
      { label: 'Garage', onClick: garagePanel },
      { label: 'Editor', onClick: () => openEditor() }
    ]
  });
  say('Stunt Wheels menu.');
}

// the first open level not beaten yet, else the last open one
function nextLevel() {
  for (let n = 1; n <= prog.unlocked; n++) if (!prog.best[String(n)]) return n;
  return Math.min(prog.unlocked, LEVEL_COUNT);
}

function levelsPanel() {
  if (mode !== 'menu') { mode = 'menu'; paused = false; }
  const grid = el('div', { class: 'sw-levels' });
  const nx = nextLevel();
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    if ((n - 1) % 10 === 0) grid.append(el('h3', {}, WORLDS[(n - 1) / 10].name + (WORLDS[(n - 1) / 10].gravity < 20 ? ' (low gravity)' : '')));
    const best = prog.best[String(n)], locked = n > prog.unlocked;
    const b = el('button', {
      type: 'button', class: 'sw-lvl' + (best ? ' done' : '') + (n === nx ? ' next' : ''),
      'aria-label': locked ? `Level ${n}, locked` : `Level ${n}${best ? ', best ' + fmtTime(best / 1000) + ' seconds' : ''}`,
      'aria-disabled': locked ? 'true' : null
    }, el('b', {}, String(n)), el('small', {}, locked ? 'locked' : best ? fmtTime(best / 1000) : 'new'));
    b.addEventListener('click', () => {
      if (locked) { audio.play('error'); say(`Finish level ${n - 1} to open level ${n}.`); return; }
      startLevel(n);
    });
    grid.append(b);
  }
  panel({
    title: 'Levels',
    body: [el('p', { class: 'sw-wallet' }, `${prog.wallet} coins`), grid],
    buttons: [{ label: 'Back', primary: true, onClick: mainMenu }],
    onEscape: mainMenu
  });
  const nextBtn = grid.querySelector('.sw-lvl.next') || grid.querySelector('.sw-lvl');
  if (nextBtn && document.hasFocus()) nextBtn.focus({ preventScroll: false });
}

function garagePanel(focusId) {
  const back = mainMenu;
  mode = 'menu';
  const list = el('div', { class: 'sw-gar' });
  for (const u of UPGRADES) {
    const lv = prog.up[u.id], max = lv >= COSTS.length, cost = COSTS[lv];
    const pips = el('div', { class: 'sw-pips', 'aria-hidden': 'true' }, COSTS.map((_, i) => el('span', { class: i < lv ? 'on' : '' })));
    const btn = el('button', { type: 'button', class: 'gm-btn' + (!max && prog.wallet >= cost ? ' gm-btn-primary' : ''), 'data-up': u.id, 'aria-label': max ? `${u.name} is maxed` : `Upgrade ${u.name} to level ${lv + 1} for ${cost} coins` }, max ? 'Max' : `${cost} coins`);
    if (max) btn.setAttribute('aria-disabled', 'true');
    btn.addEventListener('click', () => {
      if (max) return;
      if (prog.wallet < cost) { audio.play('error'); say(`You need ${cost - prog.wallet} more coins.`); toast(`Need ${cost - prog.wallet} more coins`); return; }
      prog.wallet -= cost; prog.up[u.id]++;
      saveProg();
      audio.play('level');
      say(`${u.name} is now level ${prog.up[u.id]}.`);
      garagePanel(u.id);
    });
    list.append(el('div', { class: 'sw-up' }, el('div', {}, el('h3', {}, `${u.name} ${lv}/${COSTS.length}`), pips), btn, el('p', {}, u.desc)));
  }
  panel({
    title: 'Garage',
    body: [el('p', { class: 'sw-wallet' }, `${prog.wallet} coins`), el('p', {}, 'Collect coins and do flips to earn more.'), list],
    buttons: [{ label: 'Back', primary: true, onClick: back || mainMenu }],
    onEscape: back || mainMenu
  });
  if (focusId && document.hasFocus()) { const b = list.querySelector(`[data-up="${focusId}"]`); if (b) b.focus(); }
}

function pauseMenu() {
  if (!run || (mode !== 'ready' && mode !== 'drive')) return;
  paused = true;
  keys.gas = keys.brake = pedal.gas = pedal.brake = false;
  const buttons = [{ label: 'Resume', primary: true, onClick: resumeRun }, { label: 'Restart', onClick: restart }];
  if (run.kind === 'custom' && run.test) buttons.push({ label: 'Back to editor', onClick: openEditor });
  else buttons.push({ label: 'Levels', onClick: levelsPanel }, { label: 'Garage', onClick: garagePanel });
  buttons.push({ label: 'Main menu', quiet: true, onClick: mainMenu });
  panel({ title: 'Paused', body: [el('p', {}, run.kind === 'level' ? `Level ${run.n} · ${fmtTime(run.time)}` : `Custom level · ${fmtTime(run.time)}`)], buttons, onEscape: resumeRun });
  say('Paused.');
}
function resumeRun() { paused = false; acc = 0; say('Resumed.'); }

// ---------- editor ----------
function openEditor(c) {
  closePanel();
  paused = false;
  mode = 'edit';
  root.classList.add('editing');
  const start = c || (run && run.kind === 'custom' && run.test ? run.custom : null) || editor.get() || sdk.store.read('custom', null) || defaultCustom();
  const ok = start && Array.isArray(start.pts) && start.pts.length >= 4 && Array.isArray(start.coins) && Number.isFinite(start.flag);
  editor.open(ok ? start : defaultCustom());
  run = null;
}

function editorMenu() {
  panel({
    title: 'Editor',
    body: [el('p', {}, 'Ground tool: tap to add points, drag them to shape hills and jumps. Coins tool: tap to place coins. Flag tool: tap to set the finish.'),
      el('p', {}, 'Keys: arrows move the picked point, [ and ] pick another, N adds one, Delete removes it, T test-drives.')],
    buttons: [
      { label: 'Keep editing', primary: true },
      { label: 'New level', onClick: () => { editor.open(defaultCustom()); say('New level.'); } },
      { label: 'Main menu', quiet: true, onClick: mainMenu }
    ],
    onEscape: () => {}
  });
}

function share(c) {
  const code = encodeCustom(c);
  const url = `${location.origin}/games/stunt-wheels/#lvl=${code}`;
  const field = el('input', { class: 'sw-link', type: 'text', readonly: true, value: url, 'aria-label': 'Link to your level' });
  const back = mode === 'edit' ? () => {} : null;
  panel({
    title: 'Share your level',
    body: [el('p', {}, 'Anyone with this link can drive your level.'), field],
    buttons: [
      { label: 'Copy link', primary: true, close: false, onClick: () => copy(url, field) },
      { label: 'Done', onClick: back || (() => { if (run && run.test) openEditor(); }) }
    ],
    onEscape: () => {}
  });
}
function copy(text, field) {
  const fallback = () => { field.focus(); field.select(); toast('Select the link and copy it'); say('Select the link and copy it.'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(`Try my Stunt Wheels level: ${text}`).then(() => { toast('Link copied'); say('Link copied.'); audio.play('coin'); }, fallback);
  else fallback();
}

function sharedPanel(c) {
  mode = 'menu';
  run = null;
  root.classList.add('nohud');
  menuLevel = customToLevel(c);
  R.cam.x = c.pts[0] + 14; R.cam.y = c.pts[1] + 1.5; R.cam.ppm = R.basePpm();
  panel({
    title: 'Shared level',
    body: [el('p', {}, `Someone made this level for you. It has ${c.coins.length} coins.`)],
    buttons: [
      { label: 'Play', primary: true, onClick: () => startCustom(c, false) },
      { label: 'Edit a copy', onClick: () => openEditor(c) },
      { label: 'Main menu', quiet: true, onClick: mainMenu }
    ]
  });
  say('A shared level. Press Play.');
}

// ---------- HUD ----------
let lastHud = '';
function hud(force) {
  if (!run) return;
  const t = fmtTime(run.time);
  const best = run.kind === 'level' ? prog.best[String(run.n)] : customBest;
  const sub = (run.kind === 'level' ? `Level ${run.n}` : 'Custom') + (best ? ` · best ${fmtTime(best / 1000)}` : '') + (mode === 'ready' ? ' · hold gas' : '');
  const coins = `${run.got}/${run.level.coins.length}`;
  const key = t + sub + coins;
  if (!force && key === lastHud) return;
  lastHud = key;
  timeEl.textContent = t; subEl.textContent = sub; coinsEl.textContent = coins;
}

// ---------- input ----------
function setKey(name, on) {
  if (name === 'right' || name === 'up') keys.gas = on;
  else if (name === 'left' || name === 'down') keys.brake = on;
}
input.keys({
  onKey(name, e) {
    if (mode === 'edit') {
      if (isPanelOpen()) return;
      if (name === 'back' || name === 'pause') { editorMenu(); return; }
      editor.key(name, e);
      return;
    }
    if (isPanelOpen()) return;
    if (name === 'restart') { if (run && mode !== 'menu') restart(); return; }
    if (name === 'back' || name === 'pause') { pauseMenu(); return; }
    if (mode === 'ready' || mode === 'drive') setKey(name, true);
  },
  onKeyUp(name) { setKey(name, false); },
  onRaw(e) {
    if (mode !== 'edit' || isPanelOpen()) return false;
    if (/^(BracketLeft|BracketRight|KeyN|Insert|Delete|KeyT|Equal|Minus|NumpadAdd|NumpadSubtract)$/.test(e.code)) return editor.key(null, e);
    return false;
  }
});
addEventListener('blur', () => { keys.gas = keys.brake = pedal.gas = pedal.brake = false; gasBtn.classList.remove('down'); brakeBtn.classList.remove('down'); });

function pedalButton(btn, which) {
  const on = e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ } pedal[which] = true; btn.classList.add('down'); };
  const off = () => { pedal[which] = false; btn.classList.remove('down'); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointercancel', off);
  btn.addEventListener('lostpointercapture', off);
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
pedalButton(gasBtn, 'gas');
pedalButton(brakeBtn, 'brake');
if (matchMedia('(pointer: coarse)').matches) root.classList.add('touch');
root.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') root.classList.add('touch'); }, { passive: true });

input.attach(canvas, {
  onDragStart(p) { return mode === 'edit' ? editor.down(p) : false; },
  onDragMove(p) { if (mode === 'edit') editor.move(p); },
  onDragEnd(p, cancel) { if (mode === 'edit') editor.up(p, cancel); }
});
$('menuBtn').addEventListener('click', () => { if (mode === 'ready' || mode === 'drive') pauseMenu(); else if (mode !== 'edit') mainMenu(); });
$('restartBtn').addEventListener('click', () => { if (run) restart(); });

sdk.onRestart(() => {
  closePanel();
  if (mode === 'edit') { const c = editor.get(); if (c) startCustom(c, true); return; }
  if (run) restart(); else startLevel(nextLevel());
});

// ---------- loop ----------
sdk.loop(dt => {
  gameT += dt;
  if (mode === 'edit') { editor.draw(gameT); return; }
  if (run && !paused && (mode === 'ready' || mode === 'drive')) {
    acc += dt;
    let n = 0;
    while (acc >= TICK && n < 14 && (mode === 'ready' || mode === 'drive')) { physicsTick(); acc -= TICK; n++; }
    if (n >= 14) acc = 0;
  }
  if (mode === 'crash') {
    crashT += dt;
    if (crashT > 0.6) restart();
  }
  // particles
  for (const p of parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.grav) { p.vy -= 18 * dt; p.rot += p.vr * dt; } }
  parts = parts.filter(p => p.age < p.life);
  draw(dt);
  if (run) hud();
});

function draw(dt) {
  if (run) {
    followCam(dt);
    const c = run.world.car;
    const pose = { x: c.x, y: c.y, a: c.a, wheels: c.wheels };
    const ghost = run.ghost && mode !== 'ready' ? ghostPose(run.ghost, run.time) : run.ghost ? ghostPose(run.ghost, 0) : null;
    R.draw({ level: run.level, world: run.world, t: gameT, flagY: run.flagY, taken: run.taken, car: mode === 'crash' && !reduced() && crashT > 0.05 ? null : pose, ghost, parts });
    if (mode === 'ready') banner(run.kind === 'level' ? `Level ${run.n}` : 'Custom level', 'Hold gas to go');
    if (mode === 'crash') banner('Crash', null);
  } else if (menuLevel) {
    R.cam.x += dt * 1.5;
    R.draw({ level: menuLevel, t: gameT, flagY: null, taken: [], parts: [] });
  }
}

function banner(a, b) {
  const ctx = R.ctx;
  R.screenTf();
  ctx.textAlign = 'center';
  const y = R.H * 0.3;
  ctx.font = `${Math.round(Math.min(34, R.W / 12))}px Bungee, "Arial Black", sans-serif`;
  ctx.lineWidth = 6; ctx.strokeStyle = '#0d061d'; ctx.strokeText(a, R.W / 2, y);
  ctx.fillStyle = '#ffe07a'; ctx.fillText(a, R.W / 2, y);
  if (b) {
    ctx.font = '700 15px "IBM Plex Mono", monospace';
    ctx.lineWidth = 4; ctx.strokeText(b, R.W / 2, y + 28);
    ctx.fillStyle = '#ffffff'; ctx.fillText(b, R.W / 2, y + 28);
  }
}

function resize() { R.resize(); if (run) R.cam.ppm = R.basePpm(); }
addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(root);
resize();

// ---------- boot ----------
function hashLevel() {
  const m = /(?:^|[#&])lvl=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!m) return undefined;
  return decodeCustom(m[1]);
}
const fromHash = hashLevel();
if (fromHash) { sharedLevel = fromHash; sharedPanel(sharedLevel); }
else {
  mainMenu();
  if (fromHash === null) toast('That level link is broken');
}
addEventListener('hashchange', () => {
  const c = hashLevel();
  if (c) { sharedLevel = c; closePanel(); run = null; sharedPanel(c); }
});
