// World map / level select — world tabs (Dusk/Ember/Toxic/Frost/Void) over a
// winding dotted path of up to 11 level nodes, each tab drawn in its own
// world's palette. Keys: arrows choose, SPACE plays, TAB switches world.

import { W, H } from './config.js';
import { LEVELS, BONUS_LEVELS, levelsInWorld, worldMeta } from './levels.js';
import { getTheme } from './theme.js';
import { meta } from './state.js';
import { gotoLevel, gotoBonusLevel } from './world.js';
import {
  isUnlocked, isCleared, shardsFor, totalShards, isVoidUnlocked, SHARDS_TO_UNLOCK_VOID,
  isWorldCleared, isBonusCleared, bonusShardsFor, formatBest
} from './progress.js';

const WORLD_IDS = ['dusk', 'ember', 'toxic', 'frost', 'void', 'bonus'];

function worldLevels(worldId) {
  return worldId === 'bonus' ? BONUS_LEVELS : levelsInWorld(worldId);
}

/** Tab subtitle, e.g. "LEVELS 1-11" / "132 SHARDS" / "2 STAGES" (see the
 * "Level select / Dusk" Figma frame's World tabs group). */
function tabSubtitle(worldId) {
  if (worldId === 'void') return `${SHARDS_TO_UNLOCK_VOID} SHARDS`;
  const levels = worldLevels(worldId);
  if (!levels.length) return '';
  if (worldId === 'bonus') return `${levels.length} STAGES`;
  return `LEVELS ${levels[0].i + 1}-${levels[levels.length - 1].i + 1}`;
}

function worldUnlocked(worldId) {
  if (worldId === 'void') return isVoidUnlocked();
  if (worldId === 'bonus') return isWorldCleared('dusk');
  return true;
}

/** A few lvl.* lookups differ for bonus stages (keyed by id, not a LEVELS index). */
function lvlUnlocked(lvl) { return lvl.bonus ? true : isUnlocked(lvl.i); }
function lvlCleared(lvl) { return lvl.bonus ? isBonusCleared(lvl.id) : isCleared(lvl.i); }
function lvlShards(lvl) { return lvl.bonus ? bonusShardsFor(lvl.id) : shardsFor(lvl.i); }
function lvlKey(lvl) { return lvl.bonus ? lvl.id : lvl.i; }

/** Snake path positions inside the board. */
function nodePositions(count) {
  const pts = [];
  const cols = count <= 1 ? 1 : Math.min(7, count);
  const rows = Math.ceil(count / cols);
  const padX = 70;
  const padY = 60;
  const usableW = W - padX * 2;
  const usableH = 320;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const colInRow = i % cols;
    const goingRight = row % 2 === 0;
    const col = goingRight ? colInRow : (cols - 1 - colInRow);
    const x = count <= 1 ? W / 2 : padX + (col + 0.5) * (usableW / cols);
    const y = padY + (row + 0.5) * (usableH / Math.max(1, rows)) + Math.sin(i * 0.7) * 8;
    pts.push({ x, y, i });
  }
  return pts;
}

let worldIdx = 0;
let selected = 0;
let root = null, tabsEl = null, pathEl = null, glowEl = null, nodesEl = null, cursorEl = null, hintEl = null;
let bestEl = null, shardsEl = null, nameEl = null;

export function getSelected() {
  const levels = worldLevels(WORLD_IDS[worldIdx]);
  return levels[selected] || null;
}

export function isMapOpen() {
  return !!root && !root.hidden;
}

function clampSelect(worldId, i) {
  const levels = worldLevels(worldId);
  if (!levels.length) return 0;
  let max = 0;
  for (let k = 0; k < levels.length; k++) {
    if (lvlUnlocked(levels[k])) max = k; else break;
  }
  return Math.max(0, Math.min(max, i, levels.length - 1));
}

function pathD(pts) {
  if (!pts.length) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + (i % 2 ? 18 : -18);
    d += ` Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  return d;
}

function renderTabs() {
  tabsEl.innerHTML = '';
  WORLD_IDS.forEach((id, i) => {
    const wm = worldMeta(id) || {};
    const th = getTheme(id);
    const unlocked = worldUnlocked(id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-tab' + (i === worldIdx ? ' is-active' : '') + (unlocked ? '' : ' is-locked');
    btn.style.setProperty('--tab-bg', th['ui/panel']);
    btn.style.setProperty('--tab-edge', th['terrain/edge']);
    btn.style.setProperty('--tab-text', th['ui/text']);
    btn.style.setProperty('--tab-muted', th['ui/muted']);
    const label = document.createElement('span');
    label.className = 'map-tab-name';
    label.textContent = id === 'void' ? (unlocked ? '? VOID' : `? ${totalShards()}/${SHARDS_TO_UNLOCK_VOID}`)
      : id === 'bonus' ? 'BONUS' : `${i + 1} ${wm.name || id}`;
    btn.appendChild(label);
    const sub = document.createElement('span');
    sub.className = 'map-tab-sub';
    sub.textContent = unlocked ? tabSubtitle(id) : '';
    btn.appendChild(sub);
    btn.disabled = !unlocked;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(i === worldIdx));
    if (unlocked) {
      btn.addEventListener('click', () => { selectWorld(i); });
    }
    tabsEl.appendChild(btn);
  });
}

function renderNodes() {
  const worldId = WORLD_IDS[worldIdx];
  const levels = worldLevels(worldId);
  const th = getTheme(worldId === 'bonus' ? 'dusk' : worldId);
  root.style.setProperty('--world-sky', th['bg/sky']);
  root.style.setProperty('--world-far', th['bg/far']);
  root.style.setProperty('--world-edge', th['terrain/edge']);
  root.style.setProperty('--world-text', th['ui/text']);
  root.style.setProperty('--world-muted', th['ui/muted']);
  root.style.setProperty('--world-goal', th['actor/goal']);
  root.style.setProperty('--world-hazard', th['actor/hazard']);
  root.style.setProperty('--world-pickup', th['actor/pickup']);

  const pts = nodePositions(levels.length);
  const d = pathD(pts);
  pathEl.setAttribute('d', d);
  glowEl.setAttribute('d', d);
  nodesEl.innerHTML = '';
  pts.forEach(p => {
    const lvl = levels[p.i];
    const unlocked = lvlUnlocked(lvl);
    const cleared = lvlCleared(lvl);
    const isCurrent = lvl.bonus ? meta.bonusId === lvl.id : (!meta.bonusId && lvl.i === meta.levelIndex);
    const isBoss = !!lvl.boss;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-node'
      + (unlocked ? ' is-open' : ' is-locked')
      + (cleared ? ' is-cleared' : '')
      + (p.i === selected ? ' is-selected' : '')
      + (isCurrent ? ' is-current' : '')
      + (isBoss ? ' is-boss' : '');
    btn.style.left = ((p.x / W) * 100) + '%';
    btn.style.top = ((p.y / H) * 100) + '%';
    btn.dataset.i = String(p.i);
    btn.setAttribute('aria-label', `Level ${lvl.num}${unlocked ? '' : ' locked'}`);
    btn.disabled = !unlocked;

    const face = document.createElement('span');
    face.className = 'map-node-face';
    if (isBoss) face.innerHTML = '<span class="map-boss-mark">!</span>';
    else if (lvl.bonus) face.textContent = lvl.num.replace('-', '');
    else face.textContent = lvl.secret ? '?' : String(lvl.num.split('-')[1] || lvl.i + 1);
    btn.appendChild(face);

    if (cleared) {
      const dot = document.createElement('span');
      dot.className = 'map-node-shards';
      dot.textContent = `${lvlShards(lvl)}/3`;
      btn.appendChild(dot);
    }
    if (isCurrent) {
      const mark = document.createElement('span');
      mark.className = 'map-node-arrow';
      mark.textContent = '▼';
      btn.appendChild(mark);
    }

    if (unlocked) {
      btn.addEventListener('click', () => { selected = p.i; syncSelection(); enterSelected(); });
      btn.addEventListener('mouseenter', () => { selected = p.i; syncSelection(); });
    }
    nodesEl.appendChild(btn);
  });
  syncSelection();
}

function syncSelection() {
  const worldId = WORLD_IDS[worldIdx];
  selected = clampSelect(worldId, selected);
  const levels = worldLevels(worldId);
  const pts = nodePositions(levels.length);
  const p = pts[selected];
  if (cursorEl && p) {
    cursorEl.style.left = ((p.x / W) * 100) + '%';
    cursorEl.style.top = ((p.y / H) * 100) + '%';
    cursorEl.style.marginTop = '-36px';
    cursorEl.hidden = false;
  }
  if (hintEl && p) {
    hintEl.style.left = ((p.x / W) * 100) + '%';
    hintEl.style.top = ((p.y / H) * 100) + '%';
    hintEl.style.marginTop = '28px';
    hintEl.hidden = false;
  }
  nodesEl.querySelectorAll('.map-node').forEach(n => {
    n.classList.toggle('is-selected', +n.dataset.i === selected);
  });
  const lvl = levels[selected];
  if (lvl) {
    if (nameEl) nameEl.textContent = `${lvl.num} · ${lvl.title}`;
    if (shardsEl) shardsEl.textContent = `${lvlShards(lvl)}/3 shards`;
    if (bestEl) bestEl.textContent = 'BEST ' + formatBest();
  }
}

function selectWorld(i) {
  if (!worldUnlocked(WORLD_IDS[i])) return;
  worldIdx = i;
  selected = clampSelect(WORLD_IDS[i], 0);
  renderTabs();
  renderNodes();
}

export function showMap(preferGlobalIndex) {
  if (!root) return;
  meta.state = 'map';
  root.hidden = false;
  root.setAttribute('aria-hidden', 'false');
  document.getElementById('wrap')?.classList.add('on-map');

  if (preferGlobalIndex === 'bonus') {
    worldIdx = WORLD_IDS.indexOf('bonus');
    selected = clampSelect('bonus', 0);
  } else {
    const target = preferGlobalIndex != null ? preferGlobalIndex : meta.levelIndex;
    const lvl = LEVELS[target];
    if (lvl) {
      worldIdx = Math.max(0, WORLD_IDS.indexOf(lvl.world));
      const levels = worldLevels(lvl.world);
      const pos = levels.findIndex(l => l.i === target);
      selected = pos >= 0 ? pos : 0;
    }
  }
  renderTabs();
  renderNodes();
}

export function hideMap() {
  if (!root) return;
  root.hidden = true;
  root.setAttribute('aria-hidden', 'true');
  document.getElementById('wrap')?.classList.remove('on-map');
}

export function enterSelected() {
  const lvl = getSelected();
  if (!lvl || !lvlUnlocked(lvl)) return;
  hideMap();
  if (lvl.bonus) gotoBonusLevel(lvl.id);
  else gotoLevel(lvl.i);
}

export function moveSelect(dir) {
  selected = clampSelect(WORLD_IDS[worldIdx], selected + dir);
  syncSelection();
}

export function switchWorld(dir) {
  let i = worldIdx;
  for (let tries = 0; tries < WORLD_IDS.length; tries++) {
    i = (i + dir + WORLD_IDS.length) % WORLD_IDS.length;
    if (worldUnlocked(WORLD_IDS[i])) { selectWorld(i); return; }
  }
}

export function refreshMap() {
  if (isMapOpen()) { renderTabs(); renderNodes(); }
}

export function initMap() {
  root = document.getElementById('map-screen');
  tabsEl = document.getElementById('map-tabs');
  pathEl = document.getElementById('map-path-line');
  glowEl = document.getElementById('map-path-glow');
  nodesEl = document.getElementById('map-nodes');
  cursorEl = document.getElementById('map-cursor');
  hintEl = document.getElementById('map-hint');
  bestEl = document.getElementById('map-best');
  shardsEl = document.getElementById('map-shards');
  nameEl = document.getElementById('map-level-name');

  document.getElementById('map-to-game')?.addEventListener('click', enterSelected);

  showMap(0);
}
