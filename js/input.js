// Keyboard + touch button wiring. Populates the shared `keys` map.

import { keys, meta } from './state.js';
import { gotoLevel } from './world.js';
import { isMapOpen, moveSelect, enterSelected, showMap } from './map.js';
import { isUnlocked } from './progress.js';

export function initInput() {
  addEventListener('keydown', e => {
    if (isMapOpen()) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault(); moveSelect(-1); return;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault(); moveSelect(1); return;
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault(); enterSelected(); return;
      }
      if (e.key >= '1' && e.key <= '9') {
        const i = +e.key - 1;
        if (isUnlocked(i)) {
          e.preventDefault();
          showMap(i);
          enterSelected();
        }
        return;
      }
      return;
    }

    keys[e.key] = true;
    if (e.key === ' ') e.preventDefault();
    if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      showMap(meta.levelIndex);
      return;
    }
    // 1–9 jump to that level; 0 = level 10 (dev shortcut)
    if (e.key >= '1' && e.key <= '9') gotoLevel(+e.key - 1);
    if (e.key === '0') gotoLevel(9);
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

  document.querySelectorAll('.lbtn').forEach(b => {
    b.addEventListener('click', e => {
      e.preventDefault();
      gotoLevel(+b.dataset.l);
      b.blur();
    });
  });

  document.getElementById('map-back')?.addEventListener('click', e => {
    e.preventDefault();
    showMap(meta.levelIndex);
  });
}
