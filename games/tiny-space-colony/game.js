// Tiny Space Colony: an idle game. Tap the world for ore, build things that mine for you,
// open new zones, and rebirth for stars that raise everything for good.
// Production runs on real time (Date.now), so pausing or leaving never loses ore.
import { initGame } from '../shared/sdk.js';
import { panel, closePanel, isPanelOpen, toast, el } from '../shared/game-ui.js';
import {
  ZONES, BUILDINGS, TIERS, TIER_NAMES, ORE_MULT, MAT_MULT, COLONY_UPS,
  STAR_BONUS, STAR_UNIT, OFFLINE_CAP, COST_GROWTH, RATE_BOOST, fmt, fmtTime
} from './data.js';
import { makeScene, drawIcon } from './art.js';

const sdk = initGame('tiny-space-colony');
const { audio, input, theme, lifecycle } = sdk;
const $ = id => document.getElementById(id);
const canvas = $('c'), statusEl = $('status'), listEl = $('list');
const oreEl = $('ore'), rateEl = $('rate'), zoneEl = $('zone'), prevBtn = $('zprev'), nextBtn = $('znext');
const tabBtns = [...document.querySelectorAll('[data-tab]')];

// ---------- state ----------
const FRESH = () => ({
  ore: 0, mats: [0, 0, 0, 0, 0], owned: {}, ups: {}, zones: 1, zone: 0,
  runOre: 0, allOre: 0, stars: 0, rebirths: 0, taps: 0, mile: 0, zoneXp: 1,
  last: Date.now(), buyN: 1, seen: false
});
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);

function load() {
  const d = sdk.store.read('save', null);
  const f = FRESH();
  if (!d || typeof d !== 'object') return f;
  const s = { ...f };
  for (const k of ['ore', 'runOre', 'allOre', 'stars', 'rebirths', 'taps', 'mile', 'last']) s[k] = num(d[k], f[k]);
  s.zones = Math.min(ZONES.length, Math.max(1, Math.floor(num(d.zones, 1))));
  s.zone = Math.min(s.zones - 1, Math.floor(num(d.zone, 0)));
  s.zoneXp = Math.max(1, Math.floor(num(d.zoneXp, 1)));
  s.mats = f.mats.map((_, i) => num(Array.isArray(d.mats) ? d.mats[i] : 0));
  if (d.owned && typeof d.owned === 'object') for (const b of BUILDINGS) s.owned[b.id] = Math.floor(num(d.owned[b.id]));
  if (d.ups && typeof d.ups === 'object') for (const k of Object.keys(d.ups)) if (d.ups[k]) s.ups[k] = 1;
  s.buyN = d.buyN === 10 || d.buyN === 'max' ? d.buyN : 1;
  s.seen = !!d.seen;
  return s;
}

let S = load();
const R = { ore: 0, mat: [0, 0, 0, 0, 0], per: {}, mult: 1, tapMult: 1, tapPct: 0 };

const owned = b => S.owned[b.id] || 0;
const tierKey = (b, i) => `${b.id}:${i}`;
const starMult = () => 1 + STAR_BONUS * S.stars;
const zoneBuildings = (z = S.zone) => BUILDINGS.filter(b => b.z === z);
const have = cur => (cur === 0 ? S.ore : S.mats[cur]);
const resName = cur => ZONES[cur].res;

function recalc() {
  let all = 1, tapMult = 1, tapPct = 0;
  for (const u of COLONY_UPS) if (S.ups[u.id]) { if (u.all) all += u.all; if (u.tap) tapMult *= u.tap; if (u.pct) tapPct += u.pct; }
  R.mult = all * starMult();
  R.tapMult = tapMult; R.tapPct = tapPct;
  R.ore = 0; R.mat.fill(0);
  for (const b of BUILDINGS) {
    let tiers = 0;
    for (let i = 0; i < TIERS.length; i++) if (S.ups[tierKey(b, i)]) tiers++;
    const each = b.rate * RATE_BOOST * 2 ** tiers * R.mult;
    R.per[b.id] = each;
    const r = each * owned(b);
    R.ore += r;
    if (b.z) R.mat[b.z] += r;
  }
}

const tapValue = () => R.tapMult * starMult() + R.ore * R.tapPct;

function gain(sec) {
  if (!(sec > 0)) return;
  const o = R.ore * sec;
  S.ore += o; S.runOre += o; S.allOre += o;
  for (let z = 1; z < S.mats.length; z++) S.mats[z] += R.mat[z] * sec;
}

// ---------- prices ----------
function bCost(b, n) {
  const c0 = b.cost * COST_GROWTH ** owned(b);
  const c = c0 * (COST_GROWTH ** n - 1) / (COST_GROWTH - 1);
  return c < 1e9 ? Math.ceil(c) : c;
}
function bMax(b) {
  const c0 = b.cost * COST_GROWTH ** owned(b);
  return Math.max(0, Math.floor(Math.log(S.ore * (COST_GROWTH - 1) / c0 + 1) / Math.log(COST_GROWTH)));
}
function buyCount(b) {
  if (S.buyN !== 'max') return S.buyN;
  let n = Math.max(1, bMax(b));
  while (n > 1 && bCost(b, n) > S.ore) n--;
  return n;
}
const canPay = (cost, cur = 0) => have(cur) >= cost * (1 - 1e-9);

function availableUps() {
  const out = [];
  for (const b of BUILDINGS) {
    if (b.z >= S.zones) continue;
    for (let i = 0; i < TIERS.length; i++) {
      const key = tierKey(b, i);
      if (S.ups[key]) continue;
      if (owned(b) >= TIERS[i]) {
        out.push({ key, name: `${b.name} ${TIER_NAMES[i]}`, desc: `${b.name} output x2`, cost: b.cost * (b.z ? MAT_MULT : ORE_MULT)[i], cur: b.z, shape: b.shape, zone: b.z });
      }
      break;
    }
  }
  for (const u of COLONY_UPS) {
    if (S.ups[u.id] || S.runOre < u.cost * 0.2) continue;
    out.push({ key: u.id, name: u.name, desc: u.desc, cost: u.cost, cur: 0, shape: u.all ? 'bolt' : u.pct ? 'star' : 'pick', zone: 0 });
  }
  out.sort((a, b) => a.cost / Math.max(1, have(a.cur)) - b.cost / Math.max(1, have(b.cur)));
  return out;
}

const starsTotalFor = ore => Math.floor(Math.cbrt(ore / STAR_UNIT) + 1e-9);
const starsAvail = () => Math.max(0, starsTotalFor(S.allOre) - S.stars);
const nextStarAt = () => STAR_UNIT * (starsTotalFor(S.allOre) + 1) ** 3;
const noteText = () => `Zone ${S.zones} · ${fmt(S.allOre)} ore`;

// ---------- feedback ----------
const say = text => { statusEl.textContent = ''; statusEl.textContent = text; };

let saves = 0;
function save() {
  S.last = Date.now();
  sdk.store.write('save', S);
  if (++saves % 6 === 1 && S.allOre > 0) sdk.setNote(noteText());
}

// ---------- actions ----------
let state = 'menu';
const scene = makeScene(canvas, { reducedMotion: theme.reducedMotion });

function mine(x, y) {
  const v = tapValue();
  S.ore += v; S.runOre += v; S.allOre += v;
  if (S.zone > 0) S.mats[S.zone] += v;
  S.taps++;
  scene.tap(x, y, '+' + fmt(v));
  audio.play('tap', { pitch: 0.85 + Math.random() * 0.35 });
  dirty = true;
}

let lastKeyMine = 0;
function mineKey() {
  const now = performance.now();
  if (now - lastKeyMine < 70) return;
  lastKeyMine = now;
  const p = scene.randomPoint();
  mine(p.x, p.y);
}

function buyBuilding(b) {
  const n = buyCount(b), c = bCost(b, n);
  if (!canPay(c)) { audio.play('error'); say(`Not enough ore. ${b.name} costs ${fmt(c)}.`); return; }
  S.ore = Math.max(0, S.ore - c);
  S.owned[b.id] = owned(b) + n;
  recalc();
  audio.play('coin', { pitch: 1 + Math.min(0.5, owned(b) / 200) });
  say(`Bought ${n > 1 ? n + ' ' : ''}${b.name}. You have ${owned(b)}.`);
  save();
  refresh();
}

function buyUp(u) {
  if (!canPay(u.cost, u.cur)) { audio.play('error'); say(`Not enough ${resName(u.cur)}. ${u.name} costs ${fmt(u.cost)}.`); return; }
  if (u.cur === 0) S.ore = Math.max(0, S.ore - u.cost); else S.mats[u.cur] = Math.max(0, S.mats[u.cur] - u.cost);
  S.ups[u.key] = 1;
  recalc();
  audio.play('pop');
  say(`Upgrade done: ${u.name}.`);
  save();
  refresh();
}

function unlockZone() {
  const z = S.zones;
  if (z >= ZONES.length) return;
  const c = ZONES[z].unlock;
  if (!canPay(c)) { audio.play('error'); say(`Not enough ore. ${ZONES[z].name} costs ${fmt(c)}.`); return; }
  S.ore = Math.max(0, S.ore - c);
  S.zones++;
  S.zone = z;
  recalc();
  audio.play('level');
  toast(`${ZONES[z].name} unlocked`);
  say(`${ZONES[z].name} unlocked. New buildings that make ${ZONES[z].res}.`);
  const first = z >= S.zoneXp;
  if (first) S.zoneXp = z + 1;
  sdk.levelComplete({ level: z + 1, xp: first ? 15 + 10 * z : 5, note: noteText() });
  save();
  setTab('build');
}

function switchZone(d) {
  const z = Math.max(0, Math.min(S.zones - 1, S.zone + d));
  if (z === S.zone) return;
  S.zone = z;
  audio.play('move');
  say(`${ZONES[z].name}.`);
  refresh();
}

function askRebirth() {
  const n = starsAvail();
  if (n < 1) return;
  panel({
    title: 'Rebirth?',
    body: [
      el('p', {}, `Start a new colony with ${S.stars + n} stars. Each star adds 10% to everything, forever.`),
      el('div', { class: 'tsc-gain' }, `+${n} stars`),
      el('p', {}, 'Your ore, buildings, upgrades and zones reset.')
    ],
    buttons: [
      { label: 'Rebirth', primary: true, onClick: () => doRebirth(n) },
      { label: 'Not now', quiet: true }
    ],
    onEscape: () => {}
  });
}

function doRebirth(n) {
  const keep = { stars: S.stars + n, rebirths: S.rebirths + 1, allOre: S.allOre, taps: S.taps, mile: S.mile, zoneXp: S.zoneXp, buyN: S.buyN, seen: true };
  S = { ...FRESH(), ...keep };
  recalc();
  audio.play('win');
  toast(`Rebirth. ${S.stars} stars shine on you`);
  say(`Rebirth done. ${S.stars} stars, +${Math.round(STAR_BONUS * S.stars * 100)}% to everything.`);
  sdk.levelComplete({ level: S.rebirths, xp: Math.min(60, 30 + n), note: `Rebirth ${S.rebirths} · ${S.stars} stars` });
  save();
  setTab('build');
}

function askReset() {
  panel({
    title: 'Start over?',
    body: [el('p', {}, 'This wipes the whole save, stars included. It cannot be undone.')],
    buttons: [
      { label: 'Keep playing', primary: true },
      { label: 'Wipe save', quiet: true, onClick: () => { S = FRESH(); S.seen = true; recalc(); save(); setTab('build'); say('Save wiped. A fresh colony.'); } }
    ],
    onEscape: () => {}
  });
}

// ---------- side panel ----------
let tab = 'build', renderedKey = '', rows = [];

function setTab(t) {
  tab = t;
  for (const b of tabBtns) b.setAttribute('aria-pressed', String(b.dataset.tab === t));
  renderedKey = '';
  listEl.scrollTop = 0;
  refresh();
}
for (const b of tabBtns) b.addEventListener('click', () => { audio.play('tap'); setTab(b.dataset.tab); });
prevBtn.addEventListener('click', () => switchZone(-1));
nextBtn.addEventListener('click', () => switchZone(1));

function structureKey() {
  if (tab === 'build') return `b${S.zone}|${S.buyN}|${S.zones}`;
  if (tab === 'ups') return 'u' + availableUps().map(u => u.key).join(',');
  return `c${S.zones}|${S.zone}|${starsAvail() > 0}|${S.stars}`;
}

function item({ id, icon, zone = 0, onClick }) {
  const cv = el('canvas', { 'aria-hidden': 'true' });
  drawIcon(cv, icon, zone);
  const name = el('span', { class: 'tsc-name' }), sub = el('span', { class: 'tsc-sub' }), cost = el('span', { class: 'tsc-cost' });
  const btn = el('button', { type: 'button', class: 'tsc-item', 'data-id': id, onclick: onClick }, cv, el('span', {}, name, sub), cost);
  return { btn, name, sub, cost };
}

function render() {
  const fid = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null;
  listEl.textContent = '';
  rows = [];
  if (tab === 'build') {
    const z = ZONES[S.zone];
    const buyBtn = el('button', { type: 'button', class: 'gm-btn gm-btn-quiet', 'data-id': 'buyn', 'aria-label': 'Change how many to buy at once' }, `Buy ${S.buyN === 'max' ? 'max' : 'x' + S.buyN}`);
    buyBtn.addEventListener('click', () => { S.buyN = S.buyN === 1 ? 10 : S.buyN === 10 ? 'max' : 1; audio.play('tap'); renderedKey = ''; refresh(); });
    listEl.append(el('div', { class: 'tsc-bar' }, el('span', {}, `${z.name} buildings`), buyBtn));
    zoneBuildings().forEach((b, i) => {
      const r = item({ id: b.id, icon: b.shape, zone: b.z, onClick: () => buyBuilding(b) });
      r.btn.prepend(el('span', { class: 'tsc-key', 'aria-hidden': 'true' }, String(i + 1)));
      r.kind = 'b'; r.b = b;
      r.own = el('span', { class: 'tsc-own' });
      r.name.append(b.name, r.own);
      rows.push(r);
      listEl.append(r.btn);
    });
    if (S.zone === S.zones - 1 && S.zones < ZONES.length) {
      const nz = ZONES[S.zones];
      const go = el('button', { type: 'button', class: 'gm-btn', 'data-id': 'gozones' }, 'See zones');
      go.addEventListener('click', () => setTab('colony'));
      listEl.append(el('div', { class: 'tsc-card' }, el('p', {}, `Next zone: ${nz.name}, for ${fmt(nz.unlock)} ore.`), go));
    }
  } else if (tab === 'ups') {
    const ups = availableUps();
    if (!ups.length) listEl.append(el('p', { class: 'tsc-empty' }, 'No upgrades yet. Build more and mine more to find some.'));
    for (const u of ups) {
      const r = item({ id: u.key, icon: u.shape, zone: u.zone, onClick: () => buyUp(u) });
      r.kind = 'u'; r.u = u;
      rows.push(r);
      listEl.append(r.btn);
    }
  } else {
    const zc = el('div', { class: 'tsc-card' }, el('h3', {}, 'Zones'));
    ZONES.forEach((z, i) => {
      if (i < S.zones) {
        const b = el('button', { type: 'button', class: 'gm-btn', 'data-id': 'zone' + i, 'aria-pressed': String(i === S.zone) }, i === S.zone ? `${z.name} (here)` : `Go to ${z.name}`);
        b.addEventListener('click', () => { S.zone = i; audio.play('move'); setTab('build'); });
        zc.append(b);
      } else if (i === S.zones) {
        const r = item({ id: 'unlock', icon: 'gate', zone: Math.min(i, ZONES.length - 1), onClick: unlockZone });
        r.kind = 'z'; r.z = z;
        rows.push(r);
        zc.append(r.btn);
      }
    });
    if (S.zones >= ZONES.length) zc.append(el('p', {}, 'Every zone is open. Rebirth to grow even faster.'));
    else if (S.zones + 1 < ZONES.length) zc.append(el('p', {}, `${ZONES.length - S.zones - 1} more zone${ZONES.length - S.zones - 1 > 1 ? 's' : ''} out there.`));
    listEl.append(zc);

    const n = starsAvail();
    const rc = el('div', { class: 'tsc-card' }, el('h3', {}, 'Rebirth'),
      el('p', {}, `Stars: ${S.stars} (+${Math.round(STAR_BONUS * S.stars * 100)}% to everything). Rebirth resets the colony but keeps your stars. More ore mined means more stars.`));
    const starLine = el('p', {});
    rc.append(starLine);
    const rb = el('button', { type: 'button', class: 'gm-btn' + (n > 0 ? ' gm-btn-primary' : ''), 'data-id': 'rebirth' }, n > 0 ? `Rebirth for +${n} stars` : 'Rebirth');
    if (n < 1) rb.setAttribute('aria-disabled', 'true');
    rb.addEventListener('click', () => { if (starsAvail() > 0) askRebirth(); else { audio.play('error'); say(`No stars yet. Next star at ${fmt(nextStarAt())} ore mined.`); } });
    rc.append(rb);
    rows.push({ kind: 'r', line: starLine, btn: rb });
    listEl.append(rc);

    const stats = el('dl', { class: 'tsc-stats' });
    rows.push({ kind: 's', dl: stats });
    const sc = el('div', { class: 'tsc-card' }, el('h3', {}, 'Colony'), stats,
      el('p', {}, `While you are away, your colony keeps mining for up to ${OFFLINE_CAP / 3600} hours.`));
    const reset = el('button', { type: 'button', class: 'gm-btn gm-btn-quiet', 'data-id': 'reset' }, 'Start over');
    reset.addEventListener('click', askReset);
    sc.append(reset);
    listEl.append(sc);
  }
  renderedKey = structureKey();
  if (fid) { const f = listEl.querySelector(`[data-id="${CSS.escape(fid)}"]`); if (f) f.focus({ preventScroll: false }); }
}

const setText = (node, t) => { if (node.textContent !== t) node.textContent = t; };
const setAttr = (node, k, v) => { if (node.getAttribute(k) !== v) node.setAttribute(k, v); };

function update() {
  if (structureKey() !== renderedKey) render();
  for (const r of rows) {
    if (r.kind === 'b') {
      const b = r.b, n = buyCount(b), c = bCost(b, n), ok = canPay(c);
      setText(r.own, owned(b) ? String(owned(b)) : '');
      setText(r.sub, `+${fmt(R.per[b.id])}/s each · ${b.desc}`);
      setText(r.cost, `${fmt(c)}${n > 1 ? ' (x' + n + ')' : ''}`);
      r.btn.classList.toggle('ok', ok);
      setAttr(r.btn, 'aria-disabled', String(!ok));
      setAttr(r.btn, 'aria-label', `Buy ${n > 1 ? n + ' ' : ''}${b.name} for ${fmt(c)} ore. Each makes ${fmt(R.per[b.id])} ore per second. You have ${owned(b)}.`);
    } else if (r.kind === 'u') {
      const u = r.u, ok = canPay(u.cost, u.cur);
      setText(r.name, u.name);
      setText(r.sub, u.desc);
      setText(r.cost, `${fmt(u.cost)} ${u.cur ? resName(u.cur) : ''}`.trim());
      r.btn.classList.toggle('ok', ok);
      setAttr(r.btn, 'aria-disabled', String(!ok));
      setAttr(r.btn, 'aria-label', `Upgrade ${u.name} for ${fmt(u.cost)} ${resName(u.cur)}. ${u.desc}.`);
    } else if (r.kind === 'z') {
      const ok = canPay(r.z.unlock);
      setText(r.name, `Unlock ${r.z.name}`);
      setText(r.sub, `Buildings that make ${r.z.res}`);
      setText(r.cost, fmt(r.z.unlock));
      r.btn.classList.toggle('ok', ok);
      setAttr(r.btn, 'aria-disabled', String(!ok));
      setAttr(r.btn, 'aria-label', `Unlock ${r.z.name} for ${fmt(r.z.unlock)} ore.`);
    } else if (r.kind === 'r') {
      const n = starsAvail();
      setText(r.line, n > 0 ? `Rebirth now for +${n} stars (+${Math.round(STAR_BONUS * n * 100)}% more).` : `Next star at ${fmt(nextStarAt())} ore mined (now ${fmt(S.allOre)}).`);
      setText(r.btn, n > 0 ? `Rebirth for +${n} stars` : 'Rebirth');
    } else if (r.kind === 's') {
      const rowsS = [['Ore mined, all time', fmt(S.allOre)], ['This colony', fmt(S.runOre)], ['Each tap', fmt(tapValue())], ['Taps', fmt(S.taps)], ['Rebirths', String(S.rebirths)]];
      const t = rowsS.map(x => x.join(':')).join('|');
      if (r.dl.dataset.t !== t) {
        r.dl.dataset.t = t;
        r.dl.textContent = '';
        for (const [k, v] of rowsS) r.dl.append(el('dt', {}, k), el('dd', {}, v));
      }
    }
  }
  // HUD
  setText(oreEl, `${fmt(S.ore)} ore`);
  setText(rateEl, `+${fmt(R.ore)} per second`);
  const z = ZONES[S.zone];
  const zt = S.zone > 0 ? `${z.name} · ${fmt(S.mats[S.zone])} ${z.res}` : `${z.name} · Zone 1 of ${ZONES.length}`;
  if (zoneEl.dataset.t !== zt) { zoneEl.dataset.t = zt; zoneEl.textContent = ''; if (S.zone > 0) zoneEl.append(`${z.name} · `, el('b', {}, fmt(S.mats[S.zone])), ` ${z.res}`); else zoneEl.append(zt); }
  prevBtn.hidden = S.zone <= 0;
  nextBtn.hidden = S.zone >= S.zones - 1;
  // dots on tabs: something new to buy
  const upOk = availableUps().some(u => canPay(u.cost, u.cur));
  const zoneOk = S.zones < ZONES.length && canPay(ZONES[S.zones].unlock);
  dot(tabBtns[1], upOk && tab !== 'ups');
  dot(tabBtns[2], (zoneOk || starsAvail() > 0 && S.rebirths === 0 && S.zones >= 3) && tab !== 'colony');
  checkMilestones();
  dirty = false;
}

function dot(btn, on) {
  const d = btn.querySelector('.tsc-dot');
  if (on && !d) btn.append(el('span', { class: 'tsc-dot', 'aria-hidden': 'true' }));
  if (!on && d) d.remove();
  const base = btn.textContent;
  setAttr(btn, 'aria-label', on ? `${base}, something new` : base);
}

function checkMilestones() {
  if (S.allOre < 1000) return;
  const m = Math.floor(Math.log10(S.allOre) / 3 + 1e-9);
  if (m > S.mile) {
    S.mile = m;
    const amount = fmt(10 ** (3 * m));
    toast(`${amount} ore mined`);
    say(`Milestone: ${amount} ore mined.`);
    audio.play('clear');
    sdk.levelComplete({ level: m, xp: Math.min(30, 4 + m * 3), note: noteText() });
    save();
  }
}

let dirty = true;
const refresh = () => { dirty = true; update(); };

// ---------- away earnings ----------
function awayGain(sec) {
  const before = S.ore, mb = [...S.mats];
  const used = Math.min(sec, OFFLINE_CAP);
  gain(used);
  return { sec, capped: sec > OFFLINE_CAP, ore: S.ore - before, mats: S.mats.map((m, i) => m - mb[i]) };
}

function awayBody(a) {
  const body = [el('p', {}, `You were away ${fmtTime(a.sec)}. Your colony mined`), el('div', { class: 'tsc-gain' }, `${fmt(a.ore)} ore`)];
  const extra = a.mats.map((m, i) => (i && m > 0 ? `${fmt(m)} ${ZONES[i].res}` : null)).filter(Boolean);
  if (extra.length) body.push(el('p', {}, `plus ${extra.join(', ')}.`));
  if (a.capped) body.push(el('p', {}, `The colony stops after ${OFFLINE_CAP / 3600} hours, so check in now and then.`));
  return body;
}

function cameBack(sec) {
  const a = awayGain(sec);
  if (a.ore <= 0) return;
  say(`Welcome back. You mined ${fmt(a.ore)} ore while away.`);
  if (sec >= 300 && !isPanelOpen() && state === 'play') {
    panel({ title: 'Welcome back', body: awayBody(a), buttons: [{ label: 'Collect', primary: true, onClick: () => audio.play('coin') }], onEscape: () => {} });
  } else toast(`+${fmt(a.ore)} ore while away`);
  refresh();
}

// ---------- start ----------
function play() {
  if (state === 'play') return;
  state = 'play';
  S.seen = true;
  sdk.start('idle');
  say(`Playing. ${fmt(S.ore)} ore. Tap the world or press Space to mine.`);
  save();
}

function menu(away) {
  state = 'menu';
  let body, title = 'Tiny Space Colony', label = 'Play';
  if (away && away.ore > 0) { title = 'Welcome back'; label = 'Collect'; body = awayBody(away); }
  else if (S.seen) body = [el('p', {}, `Your colony has ${fmt(S.ore)} ore and is still digging.`)];
  else body = [el('p', {}, 'Tap the world to mine ore. Spend it on buildings that mine for you, even while you are away.'), el('p', {}, 'Open new zones, then rebirth for stars that boost everything.')];
  panel({ title, body, buttons: [{ label, primary: true, onClick: () => { audio.play('coin'); play(); } }] });
}

// ---------- input ----------
input.attach(canvas, {
  onDragStart(p) {
    if (state !== 'play' || isPanelOpen()) return true;
    if (scene.hit(p.x, p.y)) mine(p.x, p.y);
    return true;
  }
});

input.keys({
  onKey(name) {
    if (state === 'menu') { if (name === 'action') { closePanel(); play(); } return; }
    if (isPanelOpen()) return;
    if (name === 'action') mineKey();
    else if (name === 'left') switchZone(-1);
    else if (name === 'right') switchZone(1);
  },
  onRaw(e) {
    if (state !== 'play' || isPanelOpen()) return false;
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (!m) return false;
    const b = zoneBuildings()[+m[1] - 1];
    if (!b) return false;
    buyBuilding(b);
    return true;
  }
});

sdk.onRestart(() => { closePanel(); if (state !== 'play') play(); say('Back to your colony.'); });
lifecycle.onPause(save);
lifecycle.onTeardown(save);
sdk.timer(save, 5000, { repeat: true });

// ---------- loop ----------
let lastNow = Date.now(), uiT = 0, puffT = 0;
function view() {
  let total = 0;
  for (const b of BUILDINGS) total += owned(b);
  return {
    zone: S.zone, owned: S.owned,
    ships: Math.min(10, S.zones - 1 + Math.floor(Math.log2(total + 1))),
    hint: state === 'play' && S.taps < 5 ? 'Tap to mine' : null,
    ink: theme.color('ink'), bg: theme.color('bg'), gold: theme.color('gold'), text: theme.color('text')
  };
}

sdk.loop(dt => {
  const now = Date.now();
  let sec = (now - lastNow) / 1000;
  lastNow = now;
  if (!(sec >= 0)) sec = 0;
  if (sec > 30) cameBack(sec); else gain(sec);
  scene.update(dt);
  scene.draw(view());
  uiT += dt; puffT += dt;
  if (uiT >= 0.15 || dirty) { uiT = 0; update(); }
  if (puffT >= 1.2) {
    puffT = 0;
    if (R.ore > 0 && !theme.reducedMotion()) scene.puff('+' + fmt(R.ore * 1.2));
  }
});

function resize() { scene.resize(); scene.draw(view()); }
addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe($('scene'));
theme.onThemeChange(() => scene.draw(view()));

// ---------- boot ----------
recalc();
const awaySec = (Date.now() - S.last) / 1000;
const away = awaySec > 30 && R.ore > 0 ? awayGain(awaySec) : null;
lastNow = Date.now();
resize();
update();
menu(away);
save();
