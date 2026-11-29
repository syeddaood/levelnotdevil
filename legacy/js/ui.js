// Thin wrapper around the DOM elements (HUD, level buttons, message banner).

import { INK } from './config.js';
import { meta, world } from './state.js';

export const el = {
  cv: document.getElementById('cv'),
  msg: document.getElementById('msg'),
  deaths: document.getElementById('deaths'),
  lvl: document.getElementById('lvl')
};
export const ctx = el.cv.getContext('2d');

export function showMsg(text, ms, color) {
  el.msg.textContent = text;
  el.msg.style.color = color || (world.theme && world.theme.ink) || INK;
  el.msg.style.opacity = 1;
  meta.msgTimer = ms || 1200;
}

export function hideMsg() {
  el.msg.style.opacity = 0;
  meta.msgTimer = 0;
}

export function syncHud() {
  el.deaths.textContent = meta.deaths;
  el.lvl.textContent = (meta.levelIndex + 1) + '-' + (meta.stageIndex + 1);
  document.querySelectorAll('.lbtn').forEach(b =>
    b.classList.toggle('active', +b.dataset.l === meta.levelIndex));
}
