// One input layer for touch, mouse, pen and keyboard.
// attach() only affects the element you give it: touch-action is turned off on that
// element alone, and keys are only taken while the game's document has focus.

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'action', Enter: 'action',
  Escape: 'back', KeyP: 'pause',
  KeyZ: 'undo', Backspace: 'undo',
  KeyR: 'restart', KeyX: 'rotate', KeyC: 'hold'
};

/** The game-level name for a keyboard event (left, right, up, down, action, back, pause, undo, restart, rotate, hold), or null. */
export const keyName = e => KEYMAP[e.code] || null;

/**
 * Pointer gestures on `el`. Handlers get points in the element's CSS pixels:
 *   onTap(p)               a press and release without much movement
 *   onDragStart(p) / onDragMove(p) / onDragEnd(p)
 *   onSwipe(dir, p)        'left' | 'right' | 'up' | 'down', a quick flick
 * Return true from onDragStart to claim the drag (and skip tap/swipe for it).
 */
export function attach(el, h = {}, { swipeMin = 28, tapMax = 10 } = {}) {
  el.style.touchAction = 'none';
  el.style.userSelect = 'none';
  el.style.webkitUserSelect = 'none';
  el.style.webkitTouchCallout = 'none';
  const active = new Map();
  const pt = e => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId, type: e.pointerType, w: r.width, h: r.height };
  };
  const down = e => {
    if (e.button !== undefined && e.button > 0) return;
    const p = pt(e);
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const claimed = h.onDragStart ? !!h.onDragStart(p) : false;
    active.set(e.pointerId, { x0: p.x, y0: p.y, t0: performance.now(), moved: 0, claimed });
  };
  const move = e => {
    const a = active.get(e.pointerId);
    if (!a) { if (h.onHover && e.pointerType === 'mouse') h.onHover(pt(e)); return; }
    const p = pt(e);
    a.moved = Math.max(a.moved, Math.hypot(p.x - a.x0, p.y - a.y0));
    if (h.onDragMove) h.onDragMove(p);
  };
  const up = e => {
    const a = active.get(e.pointerId);
    if (!a) return;
    active.delete(e.pointerId);
    const p = pt(e);
    if (h.onDragEnd) h.onDragEnd(p, e.type === 'pointercancel');
    if (a.claimed || e.type === 'pointercancel') return;
    const dx = p.x - a.x0, dy = p.y - a.y0, dt = performance.now() - a.t0;
    if (a.moved <= tapMax && dt < 500) { h.onTap && h.onTap(p); return; }
    if (h.onSwipe && Math.max(Math.abs(dx), Math.abs(dy)) >= swipeMin && dt < 700) {
      h.onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), p);
    }
  };
  const noMenu = e => e.preventDefault();
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', noMenu);
  return () => {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    el.removeEventListener('contextmenu', noMenu);
  };
}

/**
 * Keyboard: onKey(name, event) for mapped keys, onRaw(event) for everything (letters for word games).
 * Arrow keys and space only stop scrolling inside the game, never on the page around it.
 * Keys typed into form fields are ignored.
 */
export function keys({ onKey, onKeyUp, onRaw } = {}) {
  const isField = t => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  const dn = e => {
    // a panel (or the game itself) already handled this key
    if (e.defaultPrevented) return;
    if (isField(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (onRaw && onRaw(e) === true) { e.preventDefault(); return; }
    const name = keyName(e);
    if (!name) return;
    // buttons handle their own Enter and Space
    if ((name === 'action') && e.target && e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    if (onKey) onKey(name, e);
  };
  const upH = e => { const name = keyName(e); if (name && onKeyUp) onKeyUp(name, e); };
  document.addEventListener('keydown', dn);
  document.addEventListener('keyup', upH);
  return () => { document.removeEventListener('keydown', dn); document.removeEventListener('keyup', upH); };
}
