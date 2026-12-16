// Shared screens inside a game: game over, simple menus, toasts.
import { readyGames } from './catalog.js';

/** Build an element: el('button', { class: 'gm-btn', onclick: fn }, 'Play'). */
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c instanceof Node ? c : String(c));
  return n;
}

let openPanel = null;

/**
 * A modal panel over the game. Focus moves into it and back out when it closes.
 * `buttons`: [{ label, primary, onClick, close = true }]. Escape runs `onEscape` if given.
 * Returns close().
 */
export function panel({ title, body = [], buttons = [], onEscape = null, guard = 0, root = document.querySelector('.gm-root') || document.body }) {
  closePanel();
  const prev = document.activeElement;
  // guard: ignore button presses for this many ms (a key still held from play must not press them)
  const opened = performance.now();
  const id = 'gm-panel-' + Math.random().toString(36).slice(2, 8);
  const btns = buttons.map(b => el('button', {
    type: 'button',
    class: 'gm-btn' + (b.primary ? ' gm-btn-primary' : '') + (b.quiet ? ' gm-btn-quiet' : ''),
    onclick: () => { if (performance.now() - opened < guard) return; if (b.close !== false) close(); b.onClick && b.onClick(); }
  }, b.label));
  const box = el('div', { class: 'gm-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
    el('h2', { id }, title), ...body, btns.length ? el('div', { class: 'gm-row' }, btns) : null);
  const overlay = el('div', { class: 'gm-overlay' }, box);
  const key = e => {
    if (e.key === 'Escape' && onEscape) { e.preventDefault(); close(); onEscape(); }
    if (e.key === 'Tab') { // keep focus inside the panel
      const f = [...box.querySelectorAll('button, a[href], input, select, [tabindex]:not([tabindex="-1"])')];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  overlay.addEventListener('keydown', key);
  root.append(overlay);
  // Only move focus when the game already has it: a frame may not grab focus on its own.
  if (document.hasFocus()) (box.querySelector('.gm-btn-primary') || btns[0] || box).focus({ preventScroll: true });
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    overlay.remove();
    if (openPanel === close) openPanel = null;
    if (document.hasFocus() && prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
  }
  openPanel = close;
  return close;
}

export function closePanel() { if (openPanel) openPanel(); }
export const isPanelOpen = () => !!openPanel;

/** Up to three other games, for the "try these next" links. */
export function suggestions(slug, n = 3) {
  const others = readyGames().filter(g => g.slug !== slug);
  // a stable but varied pick: rotate by the day
  const k = new Date().getDate() % Math.max(1, others.length);
  return [...others.slice(k), ...others.slice(0, k)].slice(0, n);
}

/**
 * The game-over screen.
 *   result: what sdk.over() returned
 *   stats:  [[label, value], ...]
 *   extra:  more buttons, e.g. [{ label: 'Share', onClick }]
 */
export function gameOver(sdk, { title = 'Game over', scoreLabel = 'Score', score, result = null, stats = [], won = false, onAgain, extra = [] }) {
  const body = [];
  if (result && result.isBest && result.entries && result.entries.length > 1) body.push(el('span', { class: 'gm-tag' }, 'New best'));
  else if (result && result.rank && result.rank <= 3 && result.entries && result.entries.length > 3) body.push(el('span', { class: 'gm-tag' }, `#${result.rank} on this device`));
  if (score != null) body.push(el('p', {}, scoreLabel), el('div', { class: 'gm-score' }, String(score)));
  const allStats = [...stats];
  if (result && result.best != null && !won) allStats.push(['Best', result.best]);
  if (allStats.length) body.push(el('dl', { class: 'gm-stats' }, allStats.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v))))));
  if (result && result.profile) {
    const p = result.profile;
    body.push(el('div', { class: 'gm-xp' },
      el('span', {}, `+${result.xp} XP · Level ${p.level}${p.leveledUp ? ' (level up!)' : ''}`),
      el('div', { class: 'gm-xp-bar', role: 'progressbar', 'aria-label': 'Progress to the next level', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(p.progress * 100) },
        el('span', { style: { width: Math.round(p.progress * 100) + '%' } }))));
  }
  const more = suggestions(sdk.slug);
  if (more.length) {
    body.push(el('div', { class: 'gm-more' }, el('h3', {}, 'Try next'),
      more.map(g => el('a', { href: `/games/${g.slug}/`, target: '_top' }, g.name))));
  }
  const close = panel({
    title,
    body,
    guard: 400,
    buttons: [{ label: 'Play again', primary: true, onClick: onAgain }, ...extra]
  });
  // a natural break: the hook for a break ad (it does nothing yet)
  sdk.breakAd('game_over');
  return close;
}

/** A short message at the top of the game. */
export function toast(text, root = document.querySelector('.gm-root') || document.body) {
  const t = el('div', { class: 'gm-toast', role: 'status' }, text);
  root.append(t);
  setTimeout(() => t.remove(), 2300);
}
