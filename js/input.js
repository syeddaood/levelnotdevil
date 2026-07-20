// Keyboard + touch button wiring. Populates the shared `keys` map.

import { keys } from './state.js';
import { gotoLevel } from './world.js';

export function initInput() {
  addEventListener('keydown', e => {
    keys[e.key] = true;
    if (e.key === ' ') e.preventDefault();
    if (e.key >= '1' && e.key <= '3') gotoLevel(+e.key - 1);
  });
  addEventListener('keyup', e => { keys[e.key] = false; });

  const bindBtn = (id, key) => {
    const el = document.getElementById(id);
    const on = e => { e.preventDefault(); keys[key] = true; };
    const off = e => { e.preventDefault(); keys[key] = false; };
    el.addEventListener('touchstart', on); el.addEventListener('touchend', off);
    el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', on); el.addEventListener('mouseup', off);
  };
  bindBtn('bl', 'ArrowLeft'); bindBtn('br', 'ArrowRight'); bindBtn('bj', 'ArrowUp');

  document.querySelectorAll('.lbtn').forEach(b => {
    b.addEventListener('click', e => { e.preventDefault(); gotoLevel(+b.dataset.l); b.blur(); });
  });
}
