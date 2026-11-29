// Thin wrapper around the DOM elements (HUD, level buttons, message banner).

import { meta, player, world } from './state.js';
import { currentLevel } from './levels.js';
import { shardsFor, bonusShardsFor } from './progress.js';

export const el = {
  cv: document.getElementById('cv'),
  msg: document.getElementById('msg'),
  deaths: document.getElementById('deaths'),
  lvl: document.getElementById('lvl'),
  shards: document.getElementById('shards'),
  hud: document.getElementById('hud'),
  heightReadout: document.getElementById('height-readout'),
  progress: document.getElementById('hud-progress'),
  progressSegs: document.querySelectorAll('#hud-progress .hud-progress-seg'),
  heightMeter: document.getElementById('height-meter'),
  heightMeterFill: document.getElementById('height-meter-fill')
};
export const ctx = el.cv.getContext('2d');

export function showMsg(text, ms, color) {
  el.msg.textContent = text;
  el.msg.style.color = color || (world.theme && world.theme['ui/text']) || '#fff';
  el.msg.style.opacity = 1;
  meta.msgTimer = ms || 1200;
}

export function hideMsg() {
  el.msg.style.opacity = 0;
  meta.msgTimer = 0;
}

export function syncHud() {
  const lvl = currentLevel(meta);
  if (!lvl) return;
  el.deaths.textContent = meta.deaths;
  el.lvl.textContent = lvl.secret ? '?' : lvl.num;
  if (el.shards) {
    const taken = (world.shards || []).filter(s => s.taken).length;
    const banked = meta.bonusId ? bonusShardsFor(meta.bonusId) : shardsFor(meta.levelIndex);
    el.shards.textContent = Math.max(taken, banked) + '/3';
  }
  if (el.hud) {
    el.hud.classList.toggle('hud-secret', !!lvl.secret);
    el.hud.classList.toggle('hud-vertical', world.cameraMode === 'v');
    const th = world.theme;
    if (th) {
      el.hud.style.setProperty('--hud-panel', th['ui/panel']);
      el.hud.style.setProperty('--hud-edge', th['terrain/edge']);
      el.hud.style.setProperty('--hud-text', th['ui/text']);
      el.hud.style.setProperty('--hud-hazard', th['actor/hazard']);
      el.hud.style.setProperty('--hud-pickup', th['actor/pickup']);
    }
  }
  if (el.progress) el.progress.classList.toggle('is-on', world.cameraMode === 'h');
  if (el.heightMeter) el.heightMeter.classList.toggle('is-on', world.cameraMode === 'v');
}

/** Per-frame bonus-stage HUD bits: the 4-screen progress bar and the height meter/readout. */
export function updateBonusHud() {
  if (world.cameraMode === 'h' && el.progressSegs.length) {
    const screenW = 960; // same screen size every level is authored at
    el.progressSegs.forEach((seg, i) => {
      const fill = Math.max(0, Math.min(1, (player.x - i * screenW) / screenW));
      seg.style.setProperty('--fill', (fill * 100) + '%');
    });
  } else if (world.cameraMode === 'v') {
    const climbed = Math.max(0, Math.min(1, 1 - player.y / world.bounds.h));
    if (el.heightReadout) el.heightReadout.textContent = Math.round(climbed * 100) + '%';
    if (el.heightMeterFill) el.heightMeterFill.style.setProperty('--fill', (climbed * 100) + '%');
  }
}
