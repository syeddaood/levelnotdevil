// Level select — the Graveyard. Every stage is a gravestone: each world shows
// DOOR 1's five stages, DOOR 2's five, then the HELL GATE crypt. The scenery
// (sky, moon, fence, fog) is decoration behind a responsive layout: world tabs,
// the yard of graves, and a card for the chosen stage with a PLAY button.
//
// Click/tap a grave to choose it, click it again (or PLAY, or SPACE) to start.
// Keys: arrows move through the stages in order (right from 1-5 goes to 2-1,
// up/down jump between doors), TAB switches graveyard, ESC back to the menu.
// Locked graves show a padlock and say what opens them.

import { LEVELS, levelsInWorld, prevStage, worldMeta } from './levels.js';
import { getTheme } from './theme.js';
import { meta } from './state.js';
import { gotoLevel } from './world.js';
import {
  isUnlocked, isCleared, shardsFor, totalShards, isVoidUnlocked,
  SHARDS_TO_UNLOCK_VOID, formatBest, totalDeaths
} from './progress.js';
import { noteLeavingLevel, exportStageStats } from './stageStats.js';
import { runnerSvg } from './character.js';

const WORLD_IDS = ['dusk', 'ember', 'toxic', 'frost', 'dawn', 'mirage', 'echo', 'storm', 'foundry', 'clockwork', 'marsh', 'cavern', 'labyrinth', 'carnival', 'orchard', 'harbor', 'museum', 'library', 'void'];
const WORLD_LABELS = { dusk: 'DUSK', ember: 'EMBER', toxic: 'TOXIC', frost: 'FROST', dawn: 'DAWN', mirage: 'MIRAGE', echo: 'ECHO', storm: 'STORM', foundry: 'FOUNDRY', clockwork: 'CLOCKWORK', marsh: 'MARSH', cavern: 'CAVERN', labyrinth: 'LABYRINTH', carnival: 'CARNIVAL', orchard: 'ORCHARD', harbor: 'HARBOR', museum: 'MUSEUM', library: 'LIBRARY', void: 'VOID' };
const YARD_NAMES = {
  dusk: 'THE CEMETERY OF BAD IDEAS', ember: 'THE BURNING YARD',
  toxic: 'THE SINKING PLOTS', frost: 'THE FROZEN GROUND',
  dawn: 'THE EARLY GRAVES', mirage: 'THE SHALLOW GRAVES',
  echo: 'THE HOLLOW GRAVES', storm: 'THE SOAKED GRAVES', foundry: 'THE MOLTEN GRAVES', clockwork: 'THE WOUND-UP GRAVES', marsh: 'THE SUNKEN GRAVES', cavern: 'THE DEEPEST GRAVES', labyrinth: 'THE LOST GRAVES', carnival: 'THE RIGGED GRAVES', orchard: 'THE FALLEN GRAVES', harbor: 'THE DROWNED GRAVES', museum: 'THE FRAMED GRAVES', library: 'THE QUIET GRAVES'
};

function worldLevels(worldId) { return levelsInWorld(worldId); }

/** Clusters consecutive levels sharing the same `door` value into labeled
 * groups ("DOOR 1 · THE FLOOR" / "DOOR 2 · THE DOOR" / "HELL GATE") — always
 * 3 groups (front row, back row, crypt) for every non-void world. */
function doorGroups(levels) {
  const groups = [];
  levels.forEach((lvl, i) => {
    const key = lvl.door || '';
    const label = key === 'hell_gate' ? 'HELL GATE' : key;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.end = i;
    else groups.push({ key, label, start: i, end: i });
  });
  return groups.filter(g => g.label);
}

function worldGroups(worldId) { return doorGroups(worldLevels(worldId)); }

function rowLevels(worldId, r) {
  const levels = worldLevels(worldId);
  const g = worldGroups(worldId)[r];
  if (!g) return [];
  return levels.slice(g.start, g.end + 1);
}

function levelAt(worldId, r, c) { return rowLevels(worldId, r)[c] || null; }

function rowAccessible(worldId, r) {
  const levels = worldLevels(worldId);
  const g = worldGroups(worldId)[r];
  if (!g) return false;
  return isUnlocked(levels[g.start].i);
}

function maxAccessibleRow(worldId) {
  const groups = worldGroups(worldId);
  let max = 0;
  for (let r = 0; r < groups.length; r++) { if (rowAccessible(worldId, r)) max = r; else break; }
  return max;
}

function clampCol(worldId, r, c) {
  const levels = rowLevels(worldId, r);
  if (!levels.length) return 0;
  let max = 0;
  for (let k = 0; k < levels.length; k++) { if (isUnlocked(levels[k].i)) max = k; else break; }
  return Math.max(0, Math.min(max, c, levels.length - 1));
}

function worldUnlocked(worldId) {
  if (worldId === 'void') return isVoidUnlocked();
  return true;
}

/** "DOOR 1" -> "dusk" alternates headstone/cross starting with a headstone
 * in the front row and a cross in the back row; every other world has one
 * grave shape of its own. */
function graveShape(worldId, row, col) {
  if (worldId === 'dusk') {
    const base = row === 1 ? 1 : 0;
    return (col + base) % 2 === 0 ? 'headstone' : 'cross';
  }
  if (worldId === 'ember') return 'slab';
  if (worldId === 'toxic') return 'tilted';
  if (worldId === 'frost') return 'capped';
  return 'headstone';
}

function epitaphFor(lvl) {
  const stats = exportStageStats()[lvl.num] || {};
  const attempts = stats.attempts || 0;
  if (!attempts) return 'nobody has died here. yet.';
  return `here lies attempt #${attempts}. ${lvl.hint || ''}`.trim();
}

let worldIdx = 0, row = 0, col = 0;

let screenEl = null, stageEl = null, starsEl = null, particlesEl = null, moonEl = null;
let nameEl = null, subEl = null, totalsEl = null, tabListEl = null, yardEl = null;
let cardEl = null, cardKickerEl = null, cardTitleEl = null, cardLineEl = null, cardStatsEl = null, playEl = null;
let noticeTimer = 0;

export function getSelected() {
  const worldId = WORLD_IDS[worldIdx];
  if (worldId === 'void') return isVoidUnlocked() ? (worldLevels('void')[0] || null) : null;
  return levelAt(worldId, row, col);
}

export function isMapOpen() {
  return !!screenEl && !screenEl.hidden;
}

function seedRng(key) {
  let seed = 0;
  for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

function applyPalette(worldId) {
  const th = getTheme(worldId);
  const map = {
    '--world-sky': 'bg/sky', '--world-far': 'bg/far', '--world-near': 'bg/near', '--world-star': 'bg/star',
    '--world-fill': 'terrain/fill', '--world-shade': 'terrain/shade', '--world-edge': 'terrain/edge',
    '--world-hazard': 'actor/hazard', '--world-goal': 'actor/goal', '--world-pickup': 'actor/pickup',
    '--world-text': 'ui/text', '--world-muted': 'ui/muted', '--world-panel': 'ui/panel'
  };
  for (const [cssVar, key] of Object.entries(map)) screenEl.style.setProperty(cssVar, th[key]);
}

function renderStars(worldId) {
  starsEl.innerHTML = '';
  const rnd = seedRng('stars-' + worldId);
  for (let i = 0; i < 46; i++) {
    const s = document.createElement('span');
    s.className = 'gy-star';
    s.style.left = (rnd() * 100) + '%';
    s.style.top = (rnd() * 44) + '%';
    s.style.animationDelay = (rnd() * 3).toFixed(2) + 's';
    starsEl.appendChild(s);
  }
}

function renderParticles(worldId) {
  particlesEl.innerHTML = '';
  const fx = (worldMeta(worldId) || {}).fx || 'dust';
  const falling = fx === 'snow';
  const rnd = seedRng('particles-' + worldId);
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('span');
    p.className = 'gy-particle ' + (falling ? 'is-falling' : 'is-rising');
    const size = (falling ? 3 : 2) + rnd() * 2;
    p.style.width = size + 'px';
    p.style.height = size + 'px';
    p.style.left = (rnd() * 100) + '%';
    p.style.top = (40 + rnd() * 55) + '%';
    p.style.animationDuration = (3 + rnd() * 4).toFixed(2) + 's';
    p.style.animationDelay = (rnd() * 4).toFixed(2) + 's';
    particlesEl.appendChild(p);
  }
}

// ---- small builders ------------------------------------------------------------

function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

const LOCK_SVG = '<svg class="gy-lock" viewBox="0 0 10 12" aria-hidden="true"><path d="M2 5V3a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="1" y="5" width="8" height="7" fill="currentColor"/></svg>';

/** The game's own character (16x16), as crisp SVG rects, for "you are here". */
let spriteSvg = null;
function playerSprite() {
  if (!spriteSvg) spriteSvg = runnerSvg();
  const el = h('span', 'gy-me');
  el.innerHTML = spriteSvg;
  return el;
}

function pips(n) {
  const el = h('span', 'gy-pips');
  el.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i++) el.appendChild(h('span', i < n ? 'gy-pip is-got' : 'gy-pip'));
  return el;
}

function stageState(lvl) {
  const unlocked = isUnlocked(lvl.i);
  return { unlocked, cleared: unlocked && isCleared(lvl.i), shards: unlocked ? shardsFor(lvl.i) : 0 };
}

/** What a locked stage needs: the stage before it in story order. */
function unlockHint(lvl) {
  const prev = LEVELS[prevStage(lvl.i)];
  if (lvl.secret || lvl.world === 'void') return `Collect ${SHARDS_TO_UNLOCK_VOID} shards to open it.`;
  return prev ? `Clear ${prev.num} · ${prev.title} to open it.` : 'Locked.';
}

function buildGrave(worldId, r, c, lvl) {
  const st = stageState(lvl);
  const selected = row === r && col === c;
  const next = st.unlocked && !st.cleared;
  const el = h('button', 'gy-grave');
  el.type = 'button';
  el.dataset.shape = graveShape(worldId, r, c);
  el.dataset.row = String(r); el.dataset.col = String(c);
  el.classList.toggle('is-locked', !st.unlocked);
  el.classList.toggle('is-cleared', st.cleared);
  el.classList.toggle('is-next', next);
  el.classList.toggle('is-selected', selected);
  el.setAttribute('aria-label', `Stage ${lvl.num}, ${lvl.title}` + (!st.unlocked ? ', locked' : st.cleared ? `, cleared, ${st.shards} of 3 shards` : ', not cleared yet'));
  if (selected) el.setAttribute('aria-current', 'true');

  const stone = h('span', 'gy-stone');
  stone.appendChild(h('span', 'gy-num', lvl.num));
  if (!st.unlocked) stone.insertAdjacentHTML('beforeend', LOCK_SVG);
  if (next) stone.appendChild(h('span', 'gy-new', 'NEW'));
  el.appendChild(stone);
  if (st.cleared) el.appendChild(h('span', 'gy-candle'));
  if (st.unlocked) el.appendChild(pips(st.shards));
  if (selected) el.appendChild(playerSprite());

  el.addEventListener('click', e => {
    e.preventDefault();
    if (!st.unlocked) { notice(lvl); return; }
    if (selected) enterSelected();
    else { row = r; col = c; renderGraveyard(); }
  });
  return el;
}

function buildDoorRow(worldId, r, group) {
  const levels = rowLevels(worldId, r);
  const cleared = levels.filter(l => isCleared(l.i)).length;
  const sec = h('section', 'gy-door');
  sec.dataset.row = String(r);
  const label = h('h2', 'gy-door-label');
  label.appendChild(h('span', 'gy-door-name', group ? group.label : ''));
  label.appendChild(h('span', 'gy-door-count', `${cleared}/${levels.length}`));
  sec.appendChild(label);
  const graves = h('div', 'gy-graves');
  levels.forEach((lvl, c) => graves.appendChild(buildGrave(worldId, r, c, lvl)));
  sec.appendChild(graves);
  return sec;
}

function buildCrypt(worldId, lvl) {
  const st = stageState(lvl);
  const selected = row === 2;
  const el = h('button', 'gy-crypt');
  el.type = 'button';
  el.classList.toggle('is-locked', !st.unlocked);
  el.classList.toggle('is-cleared', st.cleared);
  el.classList.toggle('is-next', st.unlocked && !st.cleared);
  el.classList.toggle('is-selected', selected);
  el.setAttribute('aria-label', `Hell Gate, stage ${lvl.num}, ${lvl.title}` + (!st.unlocked ? ', locked' : st.cleared ? ', cleared' : ''));
  if (selected) el.setAttribute('aria-current', 'true');
  el.appendChild(h('span', 'gy-crypt-roof'));
  const body = h('span', 'gy-crypt-body');
  body.appendChild(h('span', 'gy-crypt-label', 'HELL GATE'));
  const door = h('span', 'gy-crypt-door');
  if (!st.unlocked) door.insertAdjacentHTML('beforeend', LOCK_SVG);
  body.appendChild(door);
  body.appendChild(h('span', 'gy-num', lvl.num));
  el.appendChild(body);
  if (st.unlocked) el.appendChild(pips(st.shards));
  if (st.unlocked && !st.cleared) el.appendChild(h('span', 'gy-new', 'BOSS'));
  if (selected) el.appendChild(playerSprite());
  el.addEventListener('click', e => {
    e.preventDefault();
    if (!st.unlocked) { notice(lvl); return; }
    if (selected) enterSelected(); else { row = 2; col = 0; renderGraveyard(); }
  });
  return el;
}

function buildVoid() {
  const lvl = worldLevels('void')[0];
  const wrap = h('div', 'gy-void');
  const ob = h('button', 'gy-obelisk' + (row === 0 ? ' is-selected' : ''));
  ob.type = 'button';
  ob.setAttribute('aria-label', 'The secret stage');
  ob.appendChild(h('span', 'gy-obelisk-q', '?'));
  if (lvl && stageState(lvl).unlocked) ob.appendChild(playerSprite());
  ob.addEventListener('click', e => { e.preventDefault(); enterSelected(); });
  wrap.appendChild(ob);
  wrap.appendChild(h('p', 'gy-void-epitaph', 'here lies nothing. yet.'));
  return wrap;
}

function buildTabs(worldId) {
  tabListEl.replaceChildren(...WORLD_IDS.map((id, i) => {
    const open = worldUnlocked(id);
    const b = h('button', 'gy-tab' + (id === worldId ? ' is-on' : '') + (open ? '' : ' is-locked'));
    b.type = 'button';
    if (id === worldId) b.setAttribute('aria-current', 'page');
    const levels = worldLevels(id);
    const done = levels.filter(l => isCleared(l.i)).length;
    b.appendChild(h('span', 'gy-tab-name', id === 'void' ? '?' : WORLD_LABELS[id]));
    if (id === 'void' && !open) {
      b.insertAdjacentHTML('afterbegin', LOCK_SVG);
      b.appendChild(h('span', 'gy-tab-count', `${totalShards()}/${SHARDS_TO_UNLOCK_VOID}◆`));
      b.setAttribute('aria-label', `Secret graveyard, locked: ${totalShards()} of ${SHARDS_TO_UNLOCK_VOID} shards`);
    } else {
      b.appendChild(h('span', 'gy-tab-count', `${done}/${levels.length}`));
      b.setAttribute('aria-label', `${WORLD_LABELS[id]} graveyard, ${done} of ${levels.length} cleared`);
    }
    b.style.setProperty('--tab-accent', getTheme(id)['actor/goal']);
    b.addEventListener('click', e => {
      e.preventDefault();
      if (!open) { showNotice('THE SECRET GRAVEYARD', `Collect ${SHARDS_TO_UNLOCK_VOID} shards to open it. You have ${totalShards()}.`); return; }
      if (i !== worldIdx) selectWorld(i);
    });
    return b;
  }));
  const list = tabListEl.getBoundingClientRect(), on = tabListEl.querySelector('.is-on').getBoundingClientRect();
  tabListEl.scrollLeft += on.left + on.width / 2 - (list.left + list.width / 2);   // small screens: the row scrolls
}

// ---- the stage card ---------------------------------------------------------------

function fillCard(lvl, kicker) {
  clearTimeout(noticeTimer);
  cardEl.classList.remove('is-notice');
  if (!lvl) { cardEl.hidden = true; return; }
  cardEl.hidden = false;
  const st = stageState(lvl);
  cardKickerEl.textContent = kicker;
  cardTitleEl.textContent = `${lvl.num} · ${lvl.title}`;
  cardLineEl.textContent = st.unlocked ? epitaphFor(lvl) : unlockHint(lvl);
  const stats = exportStageStats()[lvl.num] || {};
  const rows = [['SHARDS', null], ['BEST', formatBest(lvl.i)], ['DEATHS', String(stats.deaths || 0)]];
  cardStatsEl.replaceChildren(...rows.map(([k, v]) => {
    const d = h('div', 'gy-stat');
    d.appendChild(h('dt', '', k));
    const dd = h('dd', '');
    if (v == null) dd.appendChild(pips(st.shards)); else dd.textContent = v;
    d.appendChild(dd);
    return d;
  }));
  playEl.disabled = !st.unlocked;
  playEl.textContent = !st.unlocked ? 'LOCKED' : st.cleared ? '▶ PLAY AGAIN' : '▶ PLAY';
}

function selectedKicker(worldId) {
  const groups = worldGroups(worldId);
  if (row === 2) return 'HELL GATE · THE LAST STAGE OF ' + WORLD_LABELS[worldId];
  const g = groups[row];
  return `${g ? g.label : ''} · STAGE ${col + 1} OF ${rowLevels(worldId, row).length}`;
}

/** Briefly explains why something can't be chosen, then shows the chosen stage again. */
function showNotice(title, line) {
  cardEl.hidden = false;
  cardEl.classList.add('is-notice');
  cardKickerEl.textContent = 'LOCKED';
  cardTitleEl.textContent = title;
  cardLineEl.textContent = line;
  cardStatsEl.replaceChildren();
  playEl.disabled = true; playEl.textContent = 'LOCKED';
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => renderGraveyard(), 1800);
}
function notice(lvl) {
  showNotice(`${lvl.num} · ${lvl.title}`, unlockHint(lvl));
  const el = yardEl.querySelector(lvl.door === 'hell_gate' ? '.gy-crypt' : `.gy-grave[aria-label^="Stage ${lvl.num},"]`);
  if (el) { el.classList.remove('is-denied'); void el.offsetWidth; el.classList.add('is-denied'); }
}

// ---- render ------------------------------------------------------------------------

function renderGraveyard() {
  if (!isMapOpen()) return;
  const worldId = WORLD_IDS[worldIdx];
  applyPalette(worldId);
  renderStars(worldId);
  renderParticles(worldId);
  moonEl.classList.toggle('is-crescent', worldId === 'void');
  stageEl.dataset.world = worldId;

  const wm = worldMeta(worldId) || {};
  nameEl.textContent = worldId === 'void' ? '?' : (wm.name || worldId).toUpperCase();
  totalsEl.innerHTML = '';
  totalsEl.append(h('span', 'gy-total-deaths', `☠ ${totalDeaths()}`), h('span', 'gy-total-shards', `◆ ${totalShards()}/${SHARDS_TO_UNLOCK_VOID}`));
  totalsEl.setAttribute('aria-label', `${totalDeaths()} deaths, ${totalShards()} of ${SHARDS_TO_UNLOCK_VOID} shards`);
  buildTabs(worldId);

  if (worldId === 'void') {
    subEl.textContent = 'THE SECRET GRAVEYARD';
    yardEl.dataset.mode = 'void';
    yardEl.replaceChildren(buildVoid());
    fillCard(worldLevels('void')[0], 'SECRET STAGE');
    return;
  }
  subEl.textContent = YARD_NAMES[worldId] || '';
  yardEl.dataset.mode = 'yard';

  const groups = worldGroups(worldId);
  const levels = worldLevels(worldId);
  const rows = h('div', 'gy-doors');
  rows.appendChild(buildDoorRow(worldId, 0, groups[0]));
  rows.appendChild(buildDoorRow(worldId, 1, groups[1]));
  const kids = [rows];
  const cryptLvl = groups[2] ? levels[groups[2].start] : null;
  if (cryptLvl) kids.push(buildCrypt(worldId, cryptLvl));
  yardEl.replaceChildren(...kids);

  const sel = row === 2 ? cryptLvl : levelAt(worldId, row, col);
  fillCard(sel, selectedKicker(worldId));
}

/** Last stage you can pick in a world: the furthest unlocked one, in story order. */
function lastOpenSpot(worldId) {
  const groups = worldGroups(worldId);
  let spot = { row: 0, col: 0 };
  for (let r = 0; r < groups.length; r++) {
    const lv = rowLevels(worldId, r);
    for (let c = 0; c < lv.length; c++) if (isUnlocked(lv[c].i)) spot = { row: r, col: r === 2 ? 0 : c };
  }
  return spot;
}

function selectWorld(i) {
  if (!worldUnlocked(WORLD_IDS[i])) return;
  worldIdx = i;
  const worldId = WORLD_IDS[i];
  if (worldId === 'void') { row = 0; col = 0; }
  else ({ row, col } = lastOpenSpot(worldId));
  if (stageEl) {
    stageEl.classList.remove('is-switching');
    void stageEl.offsetWidth;
    stageEl.classList.add('is-switching');
  }
  renderGraveyard();
}

export function showMap(preferGlobalIndex) {
  if (!screenEl) return;
  noteLeavingLevel(); // opening the map mid-play, without clearing, counts as a quit
  meta.state = 'map';
  screenEl.hidden = false;
  screenEl.setAttribute('aria-hidden', 'false');
  document.getElementById('wrap')?.classList.add('on-map');
  window.dispatchEvent(new Event('resize'));   // fit() picks the portrait or landscape layout

  const target = preferGlobalIndex != null ? preferGlobalIndex : meta.levelIndex;
  const lvl = LEVELS[target];
  if (lvl) {
    worldIdx = Math.max(0, WORLD_IDS.indexOf(lvl.world));
    if (lvl.world === 'void') { row = 0; col = 0; }
    else {
      const groups = worldGroups(lvl.world);
      const levels = worldLevels(lvl.world);
      const pos = levels.findIndex(l => l.i === target);
      let r = groups.findIndex(g => pos >= g.start && pos <= g.end);
      if (r < 0) r = 0;
      row = r;
      col = r === 2 ? 0 : Math.max(0, pos - (groups[r] ? groups[r].start : 0));
      if (!isUnlocked(target)) ({ row, col } = lastOpenSpot(lvl.world));
    }
  }
  renderGraveyard();
}

export function hideMap() {
  if (!screenEl) return;
  clearTimeout(noticeTimer);
  screenEl.hidden = true;
  screenEl.setAttribute('aria-hidden', 'true');
  document.getElementById('wrap')?.classList.remove('on-map');
}

export function enterSelected() {
  const lvl = getSelected();
  if (!lvl) return;
  if (!isUnlocked(lvl.i)) { notice(lvl); return; }
  hideMap();
  gotoLevel(lvl.i);
}

/** Left / right: through the stages in story order (1-5 -> 2-1 -> ... -> Hell Gate). */
export function moveSelect(dir) {
  const worldId = WORLD_IDS[worldIdx];
  if (worldId === 'void') return;
  const order = [];
  worldGroups(worldId).forEach((g, r) => rowLevels(worldId, r).forEach((l, c) => order.push({ r, c: r === 2 ? 0 : c, l })));
  const at = order.findIndex(o => o.r === row && o.c === col);
  const next = order[at + dir];
  if (!next) return;
  if (!isUnlocked(next.l.i)) { notice(next.l); return; }
  row = next.r; col = next.c;
  renderGraveyard();
}

/** Up / down: to the same column of the door above / below (or the Hell Gate after Door 2). */
export function moveRow(dir) {
  const worldId = WORLD_IDS[worldIdx];
  if (worldId === 'void') return;
  const groups = worldGroups(worldId);
  const r = row + dir;
  if (r < 0 || r >= groups.length) return;
  const levels = rowLevels(worldId, r);
  const c = r === 2 ? 0 : Math.min(col, levels.length - 1);
  const target = levels[c];
  if (!target) return;
  if (!isUnlocked(target.i)) {
    // the column may still be closed while the start of that door is open
    if (r !== 2 && isUnlocked(levels[0].i)) { row = r; col = clampCol(worldId, r, c); renderGraveyard(); return; }
    notice(target); return;
  }
  row = r; col = c;
  renderGraveyard();
}

export function switchWorld(dir) {
  let i = worldIdx;
  for (let tries = 0; tries < WORLD_IDS.length; tries++) {
    i = (i + dir + WORLD_IDS.length) % WORLD_IDS.length;
    if (worldUnlocked(WORLD_IDS[i])) { selectWorld(i); return; }
  }
}

export function refreshMap() {
  if (isMapOpen()) renderGraveyard();
}

export function initMap() {
  screenEl = document.getElementById('map-screen');
  stageEl = document.getElementById('gy-stage');
  starsEl = document.getElementById('gy-stars');
  particlesEl = document.getElementById('gy-particles');
  moonEl = document.getElementById('gy-moon');
  nameEl = document.getElementById('gy-world-name');
  subEl = document.getElementById('gy-world-sub');
  totalsEl = document.getElementById('gy-totals');
  tabListEl = document.getElementById('gy-tab-list');
  yardEl = document.getElementById('gy-yard');
  cardEl = document.getElementById('gy-card');
  cardKickerEl = document.getElementById('gy-card-kicker');
  cardTitleEl = document.getElementById('gy-card-title');
  cardLineEl = document.getElementById('gy-card-line');
  cardStatsEl = document.getElementById('gy-card-stats');
  playEl = document.getElementById('gy-play');
  document.getElementById('gy-edge-prev')?.addEventListener('click', e => { e.preventDefault(); switchWorld(-1); });
  document.getElementById('gy-edge-next')?.addEventListener('click', e => { e.preventDefault(); switchWorld(1); });
  playEl?.addEventListener('click', e => { e.preventDefault(); enterSelected(); });
  initParallax();
}

/** Scenery shifts a few pixels with the pointer (--px/--py, -1 to 1) so the 2.5D
 * graveyard has depth. Not on touch screens, not with reduced motion. */
function initParallax() {
  if (!screenEl || !stageEl) return;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let raf = 0, nx = 0, ny = 0;
  const apply = () => {
    raf = 0;
    stageEl.style.setProperty('--px', nx.toFixed(3));
    stageEl.style.setProperty('--py', ny.toFixed(3));
  };
  screenEl.addEventListener('pointermove', e => {
    if (reduce.matches || e.pointerType === 'touch') return;
    const r = screenEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
    if (!raf) raf = requestAnimationFrame(apply);
  });
  screenEl.addEventListener('pointerleave', () => { nx = 0; ny = 0; if (!raf) raf = requestAnimationFrame(apply); });
}
