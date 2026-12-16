// Messages between a game (inside its iframe) and the page around it.
// Only same-origin messages from the parent window are accepted.

const inFrame = window.parent && window.parent !== window;
const handlers = new Map();

addEventListener('message', e => {
  if (!inFrame || e.source !== window.parent || e.origin !== location.origin) return;
  const m = e.data;
  if (!m || m.type !== 'gm' || typeof m.cmd !== 'string') return;
  for (const cb of handlers.get(m.cmd) || []) { try { cb(m.data); } catch (err) { console.error(err); } }
});

/** Listen for a command from the wrapper page: theme, mute, restart, pause, resume. */
export function onParent(cmd, cb) {
  if (!handlers.has(cmd)) handlers.set(cmd, new Set());
  handlers.get(cmd).add(cb);
  return () => handlers.get(cmd).delete(cb);
}

/** Tell the wrapper page something: ready, analytics, breakAd. */
export function toParent(evt, data = null) {
  if (!inFrame) return;
  try { window.parent.postMessage({ type: 'gm', evt, data }, location.origin); } catch { /* ignore */ }
}

export const embedded = inFrame;
