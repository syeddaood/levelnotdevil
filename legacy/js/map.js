// World map / level select — winding path of nodes (Level Devil layout, unique look).

import { LEVELS } from './levels.js';
import { meta } from './state.js';
import { gotoLevel } from './world.js';
import { isUnlocked, isCleared, formatBest, unlockAll } from './progress.js';

const N = () => LEVELS.length;

/** Snake path positions inside a 960×540 artboard. */
export function nodePositions(count) {
  const pts = [];
  const cols = 7;
  const rows = Math.ceil(count / cols);
  const padX = 56;
  const padY = 70;
  const usableW = 960 - padX * 2;
  const usableH = 380;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const colInRow = i % cols;
    const goingRight = row % 2 === 0;
    const col = goingRight ? colInRow : (cols - 1 - colInRow);
    const x = padX + (col + 0.5) * (usableW / cols);
    const y = padY + (row + 0.5) * (usableH / Math.max(1, rows)) + Math.sin(i * 0.7) * 8;
    pts.push({ x, y, i });
  }
  return pts;
}

let selected = 0;
let root = null;
let pathEl = null;
let nodesEl = null;
let cursorEl = null;
let hintEl = null;
let bestEl = null;
let muteOn = false;

export function getSelected() {
  return selected;
}

export function isMapOpen() {
  return !!root && !root.hidden;
}

function clampSelect(i) {
  const max = Math.min(progressUnlockedMax(), N() - 1);
  return Math.max(0, Math.min(max, i));
}

function progressUnlockedMax() {
  // Walk forward while unlocked (contiguous from progress module)
  let m = 0;
  for (let i = 0; i < N(); i++) {
    if (isUnlocked(i)) m = i;
    else break;
  }
  return m;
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

function renderNodes() {
  const pts = nodePositions(N());
  const glow = document.getElementById('map-path-glow');
  const d = pathD(pts);
  if (pathEl) pathEl.setAttribute('d', d);
  if (glow) glow.setAttribute('d', d);
  nodesEl.innerHTML = '';
  pts.forEach(p => {
    const unlocked = isUnlocked(p.i);
    const cleared = isCleared(p.i);
    const isBoss = p.i === N() - 1;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-node'
      + (unlocked ? ' is-open' : ' is-locked')
      + (cleared ? ' is-cleared' : '')
      + (p.i === selected ? ' is-selected' : '')
      + (isBoss ? ' is-boss' : '');
    btn.style.left = ((p.x / 960) * 100) + '%';
    btn.style.top = ((p.y / 540) * 100) + '%';
    btn.dataset.i = String(p.i);
    btn.setAttribute('aria-label', `Level ${p.i + 1}${unlocked ? '' : ' locked'}`);
    btn.disabled = !unlocked;

    const face = document.createElement('span');
    face.className = 'map-node-face';
    if (isBoss) {
      face.innerHTML = '<span class="map-boss-mark">?</span>';
    } else {
      face.textContent = String(p.i + 1);
    }
    btn.appendChild(face);

    if (unlocked) {
      btn.addEventListener('click', () => {
        selected = p.i;
        syncSelection();
        enterSelected();
      });
      btn.addEventListener('mouseenter', () => {
        selected = p.i;
        syncSelection();
      });
    }
    nodesEl.appendChild(btn);
  });
  syncSelection();
}

function syncSelection() {
  selected = clampSelect(selected);
  const pts = nodePositions(N());
  const p = pts[selected];
  if (cursorEl && p) {
    cursorEl.style.left = ((p.x / 960) * 100) + '%';
    cursorEl.style.top = ((p.y / 540) * 100) + '%';
    cursorEl.style.marginTop = '-36px';
    cursorEl.hidden = false;
  }
  if (hintEl && p) {
    hintEl.style.left = ((p.x / 960) * 100) + '%';
    hintEl.style.top = ((p.y / 540) * 100) + '%';
    hintEl.style.marginTop = '28px';
    hintEl.hidden = false;
  }
  nodesEl.querySelectorAll('.map-node').forEach(n => {
    n.classList.toggle('is-selected', +n.dataset.i === selected);
  });
  const name = LEVELS[selected]?.name || '';
  const label = root.querySelector('.map-level-name');
  if (label) label.textContent = `${selected + 1} · ${name}`;
}

export function showMap(preferIndex) {
  if (!root) return;
  meta.state = 'map';
  root.hidden = false;
  root.setAttribute('aria-hidden', 'false');
  document.getElementById('wrap')?.classList.add('on-map');
  if (preferIndex != null && isUnlocked(preferIndex)) selected = preferIndex;
  else selected = clampSelect(meta.levelIndex);
  renderNodes();
  if (bestEl) bestEl.textContent = 'Best ' + formatBest();
}

export function hideMap() {
  if (!root) return;
  root.hidden = true;
  root.setAttribute('aria-hidden', 'true');
  document.getElementById('wrap')?.classList.remove('on-map');
}

export function enterSelected() {
  if (!isUnlocked(selected)) return;
  hideMap();
  gotoLevel(selected);
}

export function moveSelect(dir) {
  selected = clampSelect(selected + dir);
  syncSelection();
}

export function refreshMap() {
  if (isMapOpen()) renderNodes();
}

export function initMap() {
  root = document.getElementById('map-screen');
  pathEl = document.getElementById('map-path-line');
  nodesEl = document.getElementById('map-nodes');
  cursorEl = document.getElementById('map-cursor');
  hintEl = document.getElementById('map-hint');
  bestEl = document.getElementById('map-best');

  // Playtest: all map nodes selectable (locked look was blocking jumps)
  unlockAll();

  document.getElementById('map-mute')?.addEventListener('click', () => {
    muteOn = !muteOn;
    document.getElementById('map-mute')?.classList.toggle('is-off', muteOn);
  });

  document.getElementById('map-to-game')?.addEventListener('click', enterSelected);

  showMap(0);
}
