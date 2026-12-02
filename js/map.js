// World map / level select — world tabs (Dusk/Ember/Toxic/Frost/Void) over a
// single dotted row of up to 11 level nodes, grouped under "DOOR 1 · <name>"
// / "DOOR 2 · <name>" / "HELL GATE" labels (see the "Level select / Dusk"
// Figma frame). Each tab is drawn in its own world's palette. Keys: arrows
// choose, SPACE plays, TAB switches world.

import { W, H } from './config.js';
import { LEVELS, levelsInWorld, worldMeta } from './levels.js';
import { getTheme } from './theme.js';
import { meta } from './state.js';
import { gotoLevel } from './world.js';
import {
  isUnlocked, isCleared, isSkipped, shardsFor, totalShards, isVoidUnlocked, SHARDS_TO_UNLOCK_VOID, formatBest
} from './progress.js';
import { noteLeavingLevel } from './stageStats.js';

const WORLD_IDS = ['dusk', 'ember', 'toxic', 'frost', 'void'];

function worldLevels(worldId) {
  return levelsInWorld(worldId);
}

/** Tab subtitle, e.g. "LEVELS 1-11" / "132 SHARDS". */
function tabSubtitle(worldId) {
  if (worldId === 'void') return `${SHARDS_TO_UNLOCK_VOID} SHARDS`;
  const levels = worldLevels(worldId);
  if (!levels.length) return '';
  return `LEVELS ${levels[0].i + 1}-${levels[levels.length - 1].i + 1}`;
}

function worldUnlocked(worldId) {
  if (worldId === 'void') return isVoidUnlocked();
  return true;
}

function lvlUnlocked(lvl) { return isUnlocked(lvl.i); }
function lvlCleared(lvl) { return isCleared(lvl.i); }
function lvlSkipped(lvl) { return isSkipped(lvl.i); }
function lvlShards(lvl) { return shardsFor(lvl.i); }

/** Clusters consecutive levels sharing the same `door` value into labeled
 * groups ("DOOR 1 · THE FLOOR" / "DOOR 2 · THE DOOR" / "HELL GATE"), so the
 * row can show a caption over each 5/5/1 cluster without hardcoding counts. */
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

/** One row of nodes, left to right, with a gentle wave for visual interest. */
function nodePositions(count) {
  const pts = [];
  if (count <= 1) { pts.push({ x: W / 2, y: H * 0.5, i: 0 }); return pts; }
  const padX = 80;
  const usableW = W - padX * 2;
  for (let i = 0; i < count; i++) {
    const x = padX + (i / (count - 1)) * usableW;
    const y = H * 0.5 + Math.sin(i * 0.9) * 16;
    pts.push({ x, y, i });
  }
  return pts;
}

let worldIdx = 0;
let selected = 0;
let root = null, tabsEl = null, pathEl = null, glowEl = null, nodesEl = null, groupsEl = null, cursorEl = null, hintEl = null;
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
    const my = (a.y + b.y) / 2 + (i % 2 ? 14 : -14);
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
      : `${i + 1} ${wm.name || id}`;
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

function renderGroups(levels, pts) {
  if (!groupsEl) return;
  groupsEl.innerHTML = '';
  doorGroups(levels).forEach(g => {
    const a = pts[g.start], b = pts[g.end];
    if (!a || !b) return;
    const cx = (a.x + b.x) / 2;
    const span = document.createElement('span');
    span.className = 'map-group-label' + (g.key === 'hell_gate' ? ' is-hell' : '');
    span.textContent = g.label;
    span.style.left = ((cx / W) * 100) + '%';
    groupsEl.appendChild(span);
  });
}

function renderNodes() {
  const worldId = WORLD_IDS[worldIdx];
  const levels = worldLevels(worldId);
  const th = getTheme(worldId);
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
  renderGroups(levels, pts);
  nodesEl.innerHTML = '';
  pts.forEach(p => {
    const lvl = levels[p.i];
    const unlocked = lvlUnlocked(lvl);
    const cleared = lvlCleared(lvl);
    const skipped = lvlSkipped(lvl);
    const isCurrent = lvl.i === meta.levelIndex;
    const isBoss = !!lvl.boss;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-node'
      + (unlocked ? ' is-open' : ' is-locked')
      + (cleared ? ' is-cleared' : '')
      + (skipped ? ' is-skipped' : '')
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
    if (bestEl) bestEl.textContent = 'BEST ' + formatBest(lvl.i);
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
  noteLeavingLevel(); // opening the map mid-play, without clearing, counts as a quit
  meta.state = 'map';
  root.hidden = false;
  root.setAttribute('aria-hidden', 'false');
  document.getElementById('wrap')?.classList.add('on-map');

  const target = preferGlobalIndex != null ? preferGlobalIndex : meta.levelIndex;
  const lvl = LEVELS[target];
  if (lvl) {
    worldIdx = Math.max(0, WORLD_IDS.indexOf(lvl.world));
    const levels = worldLevels(lvl.world);
    const pos = levels.findIndex(l => l.i === target);
    selected = pos >= 0 ? pos : 0;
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
  gotoLevel(lvl.i);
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
  groupsEl = document.getElementById('map-groups');
  cursorEl = document.getElementById('map-cursor');
  hintEl = document.getElementById('map-hint');
  bestEl = document.getElementById('map-best');
  shardsEl = document.getElementById('map-shards');
  nameEl = document.getElementById('map-level-name');

  document.getElementById('map-to-game')?.addEventListener('click', enterSelected);
}
