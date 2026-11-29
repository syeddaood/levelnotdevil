// Keyboard + touch button wiring. Populates the shared `keys` map.

import { keys, meta } from './state.js';
import { isMapOpen, moveSelect, switchWorld, enterSelected, showMap } from './map.js';

export function initInput() {
  addEventListener('keydown', e => {
    if (isMapOpen()) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'a' || e.key === 'A') {
        e.preventDefault(); moveSelect(-1); return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'd' || e.key === 'D') {
        e.preventDefault(); moveSelect(1); return;
      }
      if (e.key === 'Tab') {
        e.preventDefault(); switchWorld(e.shiftKey ? -1 : 1); return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault(); enterSelected(); return;
      }
      return;
    }

    keys[e.key] = true;
    if (e.key === ' ') e.preventDefault();
    if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      showMap(meta.bonusId ? 'bonus' : meta.levelIndex);
      return;
    }
  });
  addEventListener('keyup', e => { keys[e.key] = false; });

  const bindBtn = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    const on = ev => { ev.preventDefault(); keys[key] = true; };
    const off = ev => { ev.preventDefault(); keys[key] = false; };
    el.addEventListener('touchstart', on); el.addEventListener('touchend', off);
    el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', on); el.addEventListener('mouseup', off);
  };
  bindBtn('bl', 'ArrowLeft'); bindBtn('br', 'ArrowRight'); bindBtn('bj', 'ArrowUp');

  document.getElementById('map-back')?.addEventListener('click', e => {
    e.preventDefault();
    showMap(meta.bonusId ? 'bonus' : meta.levelIndex);
  });
}
