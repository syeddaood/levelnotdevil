// Pause menu: Esc / P or the HUD's MENU button during a stage.
// RESUME · RESTART STAGE · LEVEL MAP (or EDIT STAGE on a builder test run) · SOUND · MAIN MENU.
// While open the game is frozen (main.js update() returns early) and the last
// frame stays on screen behind the panel.

import { meta, player, world, keys } from './state.js';
import { hideMsg } from './ui.js';
import { resetPlayer } from './world.js';
import { showMap, hideMap } from './map.js';
import { showTitleScreen } from './titleScreen.js';
import { leaveCustomStage } from './retro/builder.js';
import { noteLeavingLevel } from './stageStats.js';
import { soundOn, setSoundOn } from './sfx.js';

// states where there is no stage to pause (menus, or the stage is already ending)
const NO_PAUSE = new Set(['title', 'map', 'intro', 'build', 'door_close', 'next', 'vanish', 'daily_done', 'custom_done']);

let root, list, selected = 0;

export function isPaused() { return !!meta.paused; }
export function canPause() { return !meta.paused && !NO_PAUSE.has(meta.state); }

function items() {
  const c = meta.custom;
  return [
    ['RESUME', resume],
    ['RESTART STAGE', restart],
    c ? (c.mode === 'test' ? ['EDIT STAGE', editStage] : null) : ['LEVEL MAP', toMap],
    [soundLabel(), toggleSound],
    ['MAIN MENU', () => exitToTitle()]
  ].filter(Boolean);
}

function clearKeys() { for (const k of Object.keys(keys)) keys[k] = false; }

export function openPause() {
  if (!canPause()) return;
  if (!root) init();
  meta.paused = true;
  clearKeys();
  selected = 0;
  list.replaceChildren(...items().map(([label, fn], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pause-item'; b.textContent = label;
    b.addEventListener('click', e => { e.preventDefault(); fn(); });
    b.addEventListener('mouseenter', () => { selected = i; sync(); });
    return b;
  }));
  root.hidden = false; root.setAttribute('aria-hidden', 'false');
  sync();
  list.firstChild?.focus({ preventScroll: true });
}

function close() {
  meta.paused = false;
  clearKeys();
  if (root) { root.hidden = true; root.setAttribute('aria-hidden', 'true'); }
}

function sync() { list?.querySelectorAll('.pause-item').forEach((b, i) => b.classList.toggle('is-selected', i === selected)); }

function soundLabel() { return 'SOUND: ' + (soundOn() ? 'ON' : 'OFF'); }
function toggleSound() { setSoundOn(!soundOn()); const b = [...list.children].find(b => b.textContent.startsWith('SOUND:')); if (b) b.textContent = soundLabel(); }
function resume() { close(); }
function restart() { close(); meta.checkpoint = null; resetPlayer(); }
function toMap() { close(); showMap(meta.levelIndex); }
function editStage() { close(); leaveCustomStage(); }

/** Leave whatever is running (a stage or the level map) for the title screen. */
export function exitToTitle() {
  close();
  if (meta.custom) { meta.custom = null; }
  else if (meta.state !== 'map') noteLeavingLevel();   // quitting mid-stage counts as a quit, as the map does
  hideMap();
  hideMsg();
  meta.checkpoint = null;
  player.dead = false; player.hidden = false; player.locked = false; player.particles = [];
  world.chunks = [];
  showTitleScreen();
}

/** Keyboard while the menu is open. Returns true when it used the key. */
export function pauseKey(e) {
  if (!meta.paused) return false;
  const n = list.children.length;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); resume(); return true; }
  if (['ArrowUp', 'w', 'W', 'ArrowLeft', 'a', 'A'].includes(e.key)) { e.preventDefault(); selected = (selected - 1 + n) % n; sync(); list.children[selected].focus({ preventScroll: true }); return true; }
  if (['ArrowDown', 's', 'S', 'ArrowRight', 'd', 'D', 'Tab'].includes(e.key)) { e.preventDefault(); selected = (selected + 1) % n; sync(); list.children[selected].focus({ preventScroll: true }); return true; }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); list.children[selected].click(); return true; }
  e.preventDefault();
  return true;
}

function init() {
  root = document.getElementById('pause-screen');
  list = root.querySelector('.pause-list');
}
