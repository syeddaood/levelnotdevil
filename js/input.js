// Keyboard + touch button wiring. Populates the shared `keys` map.

import { keys, meta } from './state.js';
import { isMapOpen, moveSelect, moveRow, switchWorld, enterSelected, showMap } from './map.js';
import { toggleDebugOverlay, isDevBuild } from './debug.js';
import { gotoLevel, resetPlayer } from './world.js';
import { LEVELS } from './levels.js';
import { isIntroActive, skipIntro } from './intro.js';
import { isTitleOpen, moveTitleSelect, activateSelected, titleBack } from './titleScreen.js';
import { isBuilderOpen, builderKey } from './retro/builder.js';
import { isPaused, pauseKey, openPause, canPause, exitToTitle } from './pause.js';

export function initInput() {
  addEventListener('keydown', e => {
    if (isIntroActive()) { e.preventDefault(); skipIntro(); return; }
    if (isBuilderOpen()) { builderKey(e); return; }
    if (isPaused()) { pauseKey(e); return; }

    if (isTitleOpen()) {
      if (e.key === 'Escape') { e.preventDefault(); titleBack(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'a' || e.key === 'A' || e.key === 'w' || e.key === 'W') {
        e.preventDefault(); moveTitleSelect(-1); return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'd' || e.key === 'D' || e.key === 's' || e.key === 'S') {
        e.preventDefault(); moveTitleSelect(1); return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        // a focused link, checkbox or settings button handles its own key
        if (e.target.closest?.('a, input, button:not(.title-item)')) return;
        e.preventDefault(); activateSelected(); return;
      }
      return;
    }

    // Debug tools (Section C): dev builds only, gated in debug.js.
    if (!isMapOpen() && meta.state !== 'map' && isDevBuild()) {
      if (e.key === '`') { e.preventDefault(); toggleDebugOverlay(); return; }
      if (e.key === ']') { e.preventDefault(); gotoLevel(Math.min(LEVELS.length - 1, meta.levelIndex + 1)); return; }
      if (e.key === '[') { e.preventDefault(); gotoLevel(Math.max(0, meta.levelIndex - 1)); return; }
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); meta.checkpoint = null; resetPlayer(); return; }
    }

    if (isMapOpen()) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault(); moveSelect(-1); return;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault(); moveSelect(1); return;
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault(); moveRow(-1); return;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault(); moveRow(1); return;
      }
      if (e.key === 'Tab') {
        e.preventDefault(); switchWorld(e.shiftKey ? -1 : 1); return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault(); enterSelected(); return;
      }
      if (e.key === 'Escape') { e.preventDefault(); exitToTitle(); return; }
      return;
    }

    keys[e.key] = true;
    if (e.key === ' ') e.preventDefault();
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      e.preventDefault(); keys[e.key] = false;
      if (canPause()) openPause();
      return;
    }
    if ((e.key === 'm' || e.key === 'M') && !meta.custom && canPause()) {
      e.preventDefault();
      showMap(meta.levelIndex);
      return;
    }
  });
  addEventListener('keyup', e => { keys[e.key] = false; });
  // A click or tap on the game skips the intro too (a phone has no keys to press).
  document.getElementById('wrap')?.addEventListener('pointerdown', e => {
    if (!isIntroActive()) return;
    e.preventDefault(); skipIntro();
    // The same tap's click would land on the title screen that just appeared under the finger: drop it.
    const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); };
    addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', swallow, { capture: true }), 700);
  });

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
    openPause();
  });
  document.getElementById('gy-menu-btn')?.addEventListener('click', e => { e.preventDefault(); exitToTitle(); });
}
