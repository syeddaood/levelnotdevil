// Pause and resume. A game is paused while the tab is hidden, while its iframe is
// scrolled off screen (the wrapper page tells us), or when the game pauses itself.
// loop() and timer() stop completely while paused: no requestAnimationFrame, no timers.
import { onParent } from './bridge.js';
import { suspend as suspendAudio, resume as resumeAudio } from './audio.js';

const reasons = new Set();
const pauseCbs = new Set(), resumeCbs = new Set(), teardownCbs = new Set();

function set(reason, on) {
  const was = reasons.size > 0;
  if (on) reasons.add(reason); else reasons.delete(reason);
  const is = reasons.size > 0;
  if (is === was) return;
  if (is) { suspendAudio(); for (const cb of [...pauseCbs]) safe(cb); }
  else { resumeAudio(); for (const cb of [...resumeCbs]) safe(cb); }
}

function safe(cb) { try { cb(); } catch (e) { console.error(e); } }

document.addEventListener('visibilitychange', () => set('hidden', document.hidden));
onParent('pause', () => set('offscreen', true));
onParent('resume', () => set('offscreen', false));
addEventListener('pagehide', () => { for (const cb of [...teardownCbs]) safe(cb); });

export const isPaused = () => reasons.size > 0;
/** The game's own pause (a pause menu, a modal). */
export const pause = (reason = 'game') => set(reason, true);
export const resume = (reason = 'game') => set(reason, false);
export const onPause = cb => (pauseCbs.add(cb), () => pauseCbs.delete(cb));
export const onResume = cb => (resumeCbs.add(cb), () => resumeCbs.delete(cb));
/** Runs when the page goes away (navigation, closing the tab): save here. */
export const onTeardown = cb => (teardownCbs.add(cb), () => teardownCbs.delete(cb));

/**
 * Animation loop: fn(dt, time) with dt in seconds (capped at 0.1). Stops while paused
 * and restarts on resume without a jump in time. Returns stop().
 */
export function loop(fn) {
  let id = 0, last = 0, stopped = false;
  const frame = t => {
    id = 0;
    if (stopped || isPaused()) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    try { fn(dt, t / 1000); } catch (e) { console.error(e); }
    if (!stopped && !isPaused()) id = requestAnimationFrame(frame);
  };
  const start = () => { if (!stopped && !id && !isPaused()) { last = 0; id = requestAnimationFrame(frame); } };
  const halt = () => { if (id) cancelAnimationFrame(id); id = 0; };
  const offP = onPause(halt), offR = onResume(start);
  start();
  return () => { stopped = true; halt(); offP(); offR(); };
}

/**
 * A timer that does not run while paused. `repeat` makes it an interval.
 * Returns cancel().
 */
export function timer(fn, ms, { repeat = false } = {}) {
  let id = 0, remaining = ms, startedAt = 0, done = false;
  const run = () => {
    id = 0;
    safe(fn);
    if (repeat && !done) { remaining = ms; arm(); } else done = true;
  };
  const arm = () => { if (done || id || isPaused()) return; startedAt = performance.now(); id = setTimeout(run, remaining); };
  const hold = () => { if (!id) return; clearTimeout(id); id = 0; remaining = Math.max(0, remaining - (performance.now() - startedAt)); };
  const offP = onPause(hold), offR = onResume(arm);
  arm();
  return () => { done = true; hold(); offP(); offR(); };
}
