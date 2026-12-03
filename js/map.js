// Level select — the Graveyard (Figma "Level select v3 · Graveyard"). Every
// stage is a gravestone: Door A's 5 stages are the front row, Door B's 5 are
// a smaller back row, and the Hell Gate is a crypt on the back terrace. No
// buttons anywhere: click/tap a grave to select it, click the selected grave
// (or press SPACE) to rise into the stage. Keys: left/right choose a grave,
// up/down change row (front -> back -> crypt), TAB switches graveyard.

import { LEVELS, levelsInWorld, worldMeta } from './levels.js';
import { getTheme } from './theme.js';
import { meta } from './state.js';
import { gotoLevel } from './world.js';
import {
  isUnlocked, isCleared, shardsFor, totalShards, isVoidUnlocked,
  SHARDS_TO_UNLOCK_VOID, formatBest, totalDeaths
} from './progress.js';
import { noteLeavingLevel, exportStageStats } from './stageStats.js';

const WORLD_IDS = ['dusk', 'ember', 'toxic', 'frost', 'void'];
const WORLD_LABELS = { dusk: 'DUSK', ember: 'EMBER', toxic: 'TOXIC', frost: 'FROST', void: 'VOID' };
const YARD_NAMES = {
  dusk: 'THE CEMETERY OF BAD IDEAS', ember: 'THE BURNING YARD',
  toxic: 'THE SINKING PLOTS', frost: 'THE FROZEN GROUND'
};

// Fixed design-space (1280x720) grave centers, as % of the stage box —
// always 5 columns per row, so these never depend on level count.
const ROW_CENTERS = [
  [13.28, 26.56, 39.84, 53.13, 66.41], // front row (Door A)
  [20.32, 28.91, 37.50, 46.09, 54.69]  // back row (Door B)
];
const CRYPT_CENTER = 77.34;
const PLAYER_OFFSET = -2.97; // player always stands just left of its grave
const ROW_PLAYER_TOP = [76.11, 52.5, 44];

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
let nameEl = null, subEl = null, edgePrevEl = null, edgeNextEl = null;
let cryptEl = null, rowLabelBackEl = null, rowLabelFrontEl = null;
let rowBackEl = null, rowFrontEl = null, voidEl = null, playerEl = null;
let epitaphEl = null, epitaphTitleEl = null, epitaphLineEl = null, epitaphStatsEl = null;

export function getSelected() {
  const worldId = WORLD_IDS[worldIdx];
  if (worldId === 'void') return worldLevels('void')[0] || null;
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
  for (const [cssVar, key] of Object.entries(map)) stageEl.style.setProperty(cssVar, th[key]);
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

function buildGrave(worldId, r, c, lvl, isCurrent) {
  const el = document.createElement('div');
  el.className = 'gy-grave';
  el.dataset.col = String(c);
  el.dataset.shape = graveShape(worldId, r, c);

  const unlocked = isUnlocked(lvl.i);
  const cleared = unlocked && isCleared(lvl.i);
  el.classList.toggle('is-locked', !unlocked);
  el.classList.toggle('is-cleared', cleared);
  el.classList.toggle('is-open', unlocked && !cleared);
  el.classList.toggle('is-current', isCurrent);

  el.insertAdjacentHTML('beforeend', `
    <div class="gy-grave-mound"></div>
    <div class="gy-grave-stone"></div>
    <div class="gy-grave-crossbar"></div>
    <div class="gy-grave-moss"></div><div class="gy-grave-moss"></div>
    <div class="gy-grave-ooze"></div>
    <div class="gy-grave-snowcap"></div>
    <div class="gy-grave-icicle"></div><div class="gy-grave-icicle"></div>
    <div class="gy-grave-crack"></div>
  `);
  const num = document.createElement('span');
  num.className = 'gy-grave-number';
  num.textContent = unlocked ? lvl.num : '?';
  el.appendChild(num);

  if (cleared) {
    el.insertAdjacentHTML('beforeend', `
      <div class="gy-grave-candle"></div>
      <div class="gy-grave-flame"></div>
      <div class="gy-grave-halo"></div>
    `);
    const shards = shardsFor(lvl.i);
    for (let i = 0; i < shards; i++) {
      const gem = document.createElement('span');
      gem.className = 'gy-grave-gem';
      el.appendChild(gem);
    }
  }
  if (isCurrent) {
    el.insertAdjacentHTML('beforeend', '<div class="gy-grave-glow"></div>');
    for (let i = 0; i < 5; i++) {
      const w = document.createElement('span');
      w.className = 'gy-grave-wisp';
      el.appendChild(w);
    }
  }

  if (unlocked) {
    el.addEventListener('click', () => {
      if (row === r && col === c) { enterSelected(); }
      else { row = r; col = clampCol(worldId, r, c); renderGraveyard(); }
    });
  }
  return el;
}

function buildEpitaph(lvl, cx, r) {
  epitaphEl.hidden = false;
  epitaphEl.dataset.row = String(r);
  epitaphEl.style.left = cx + '%';
  epitaphTitleEl.textContent = `${lvl.num} · ${lvl.title}`;
  epitaphLineEl.textContent = epitaphFor(lvl);
  const shards = shardsFor(lvl.i);
  const gems = [0, 1, 2].map(i => `<span class="${i < shards ? 'gy-gem-full' : 'gy-gem-empty'}">${i < shards ? '◆' : '◇'}</span>`).join(' ');
  epitaphStatsEl.innerHTML = `${gems} best ${formatBest(lvl.i)}`;
}

function renderGraveyard() {
  if (!isMapOpen()) return;
  const worldId = WORLD_IDS[worldIdx];
  applyPalette(worldId);
  renderStars(worldId);
  renderParticles(worldId);
  moonEl.classList.toggle('is-crescent', worldId === 'void');

  const wm = worldMeta(worldId) || {};
  nameEl.textContent = worldId === 'void' ? '?' : (wm.name || worldId).toUpperCase();
  const prevId = neighbourWorld(-1), nextId = neighbourWorld(1);
  edgePrevEl.textContent = '◀ ' + WORLD_LABELS[prevId];
  edgeNextEl.textContent = WORLD_LABELS[nextId] + ' ▶';
  edgePrevEl.setAttribute('aria-label', 'Go to the ' + WORLD_LABELS[prevId] + ' graveyard');
  edgeNextEl.setAttribute('aria-label', 'Go to the ' + WORLD_LABELS[nextId] + ' graveyard');

  if (worldId === 'void') {
    subEl.textContent = `NOTHING IS BURIED HERE YET · ${SHARDS_TO_UNLOCK_VOID} SHARDS TO RISE`;
    voidEl.hidden = false;
    cryptEl.hidden = true;
    rowLabelBackEl.hidden = rowLabelFrontEl.hidden = true;
    rowBackEl.innerHTML = ''; rowFrontEl.innerHTML = '';
    playerEl.hidden = true;
    epitaphEl.hidden = true;
    return;
  }
  voidEl.hidden = true;
  cryptEl.hidden = false;
  rowLabelBackEl.hidden = rowLabelFrontEl.hidden = false;
  subEl.textContent = `${YARD_NAMES[worldId] || ''} · ${totalDeaths()} DEATHS · ${totalShards()} / ${SHARDS_TO_UNLOCK_VOID} SHARDS`;

  const groups = worldGroups(worldId);
  const levels = worldLevels(worldId);

  const cryptGroup = groups[2];
  const cryptLvl = cryptGroup ? levels[cryptGroup.start] : null;
  if (cryptLvl) {
    const unlocked = isUnlocked(cryptLvl.i);
    const cleared = unlocked && isCleared(cryptLvl.i);
    const isCurrent = row === 2;
    cryptEl.classList.toggle('is-locked', !unlocked);
    cryptEl.classList.toggle('is-cleared', cleared);
    cryptEl.classList.toggle('is-current', isCurrent);
    cryptEl.style.cursor = unlocked ? 'pointer' : 'default';
    cryptEl.onclick = unlocked
      ? () => { if (row === 2) enterSelected(); else { row = 2; col = 0; renderGraveyard(); } }
      : null;
  }

  rowLabelBackEl.textContent = groups[1] ? groups[1].label : '';
  rowLabelFrontEl.textContent = groups[0] ? groups[0].label : '';

  rowBackEl.innerHTML = '';
  rowFrontEl.innerHTML = '';
  for (let c = 0; c < 5; c++) {
    const lvlBack = levelAt(worldId, 1, c);
    if (lvlBack) rowBackEl.appendChild(buildGrave(worldId, 1, c, lvlBack, row === 1 && col === c));
    const lvlFront = levelAt(worldId, 0, c);
    if (lvlFront) rowFrontEl.appendChild(buildGrave(worldId, 0, c, lvlFront, row === 0 && col === c));
  }

  const sel = row === 2 ? cryptLvl : levelAt(worldId, row, col);
  if (sel) {
    const cx = row === 2 ? CRYPT_CENTER : (ROW_CENTERS[row][col] ?? ROW_CENTERS[0][0]);
    playerEl.hidden = false;
    playerEl.style.left = (cx + PLAYER_OFFSET) + '%';
    playerEl.style.top = ROW_PLAYER_TOP[row] + '%';
    buildEpitaph(sel, cx, row);
  } else {
    playerEl.hidden = true;
    epitaphEl.hidden = true;
  }
}

/** The nearest world in direction `dir` (+1 / -1) that can be opened (skips a locked Void). */
function neighbourWorld(dir) {
  let i = worldIdx;
  for (let tries = 0; tries < WORLD_IDS.length; tries++) {
    i = (i + dir + WORLD_IDS.length) % WORLD_IDS.length;
    if (worldUnlocked(WORLD_IDS[i])) return WORLD_IDS[i];
  }
  return WORLD_IDS[worldIdx];
}

function selectWorld(i) {
  if (!worldUnlocked(WORLD_IDS[i])) return;
  worldIdx = i;
  const worldId = WORLD_IDS[i];
  row = 0;
  col = worldId === 'void' ? 0 : clampCol(worldId, 0, 0);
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
      col = Math.max(0, pos - (groups[r] ? groups[r].start : 0));
    }
  }
  renderGraveyard();
}

export function hideMap() {
  if (!screenEl) return;
  screenEl.hidden = true;
  screenEl.setAttribute('aria-hidden', 'true');
  document.getElementById('wrap')?.classList.remove('on-map');
}

export function enterSelected() {
  const lvl = getSelected();
  if (!lvl || !isUnlocked(lvl.i)) return;
  hideMap();
  gotoLevel(lvl.i);
}

export function moveSelect(dir) {
  const worldId = WORLD_IDS[worldIdx];
  if (worldId === 'void') return;
  col = clampCol(worldId, row, col + dir);
  renderGraveyard();
}

export function moveRow(dir) {
  const worldId = WORLD_IDS[worldIdx];
  if (worldId === 'void') return;
  const maxRow = maxAccessibleRow(worldId);
  const newRow = Math.max(0, Math.min(maxRow, row + dir));
  if (newRow === row) return;
  row = newRow;
  col = clampCol(worldId, row, col);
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
  edgePrevEl = document.getElementById('gy-edge-prev');
  edgeNextEl = document.getElementById('gy-edge-next');
  // click / tap the world names at the top corners to switch graveyard (Tab still works too)
  edgePrevEl?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); switchWorld(-1); });
  edgeNextEl?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); switchWorld(1); });
  cryptEl = document.getElementById('gy-crypt');
  rowLabelBackEl = document.getElementById('gy-row-label-back');
  rowLabelFrontEl = document.getElementById('gy-row-label-front');
  rowBackEl = document.getElementById('gy-row-back');
  rowFrontEl = document.getElementById('gy-row-front');
  voidEl = document.getElementById('gy-void');
  playerEl = document.getElementById('gy-player');
  epitaphEl = document.getElementById('gy-epitaph');
  epitaphTitleEl = document.getElementById('gy-epitaph-title');
  epitaphLineEl = document.getElementById('gy-epitaph-line');
  epitaphStatsEl = document.getElementById('gy-epitaph-stats');
}
