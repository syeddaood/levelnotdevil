// Sound for every game: off by default, one mute switch remembered across games.
// Effects are small WebAudio synth sounds, so there are no audio files to download.
import { read, write, onChange } from './storage.js';

const NS = 'settings';
const DEFAULTS = { muted: true };

export const isMuted = () => read(NS, DEFAULTS).muted !== false;

export function setMuted(muted) {
  write(NS, { ...read(NS, DEFAULTS), muted: !!muted });
  if (muted) suspend();
}

export const onMuteChange = cb => onChange(NS, () => cb(isMuted()));

let ctx = null, master = null, suspendedByLifecycle = false;

function audio() {
  if (isMuted()) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && !suspendedByLifecycle) ctx.resume().catch(() => {});
  return ctx;
}

/** One tone. `slide` glides the pitch to that frequency. */
export function tone(freq, { dur = 0.12, type = 'square', vol = 0.5, slide = null, delay = 0 } = {}) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

const PRESETS = {
  tap: [[660, { dur: 0.05, type: 'triangle', vol: 0.3 }]],
  move: [[330, { dur: 0.04, type: 'triangle', vol: 0.2 }]],
  place: [[220, { dur: 0.08, type: 'square', vol: 0.25, slide: 160 }]],
  pop: [[520, { dur: 0.09, type: 'sine', vol: 0.4, slide: 900 }]],
  clear: [[523, { dur: 0.08 }], [659, { dur: 0.08, delay: 0.07 }], [784, { dur: 0.14, delay: 0.14 }]],
  coin: [[988, { dur: 0.06, type: 'square', vol: 0.3 }], [1319, { dur: 0.12, delay: 0.06, type: 'square', vol: 0.3 }]],
  win: [[523, { dur: 0.1 }], [659, { dur: 0.1, delay: 0.1 }], [784, { dur: 0.1, delay: 0.2 }], [1047, { dur: 0.3, delay: 0.3 }]],
  lose: [[392, { dur: 0.15, type: 'sawtooth', vol: 0.3 }], [311, { dur: 0.15, delay: 0.15, type: 'sawtooth', vol: 0.3 }], [233, { dur: 0.3, delay: 0.3, type: 'sawtooth', vol: 0.3 }]],
  error: [[140, { dur: 0.12, type: 'sawtooth', vol: 0.25 }]],
  level: [[440, { dur: 0.08 }], [554, { dur: 0.08, delay: 0.08 }], [659, { dur: 0.08, delay: 0.16 }], [880, { dur: 0.2, delay: 0.24 }]]
};

/** Play a named effect (tap, move, place, pop, clear, coin, win, lose, error, level). */
export function play(name, { pitch = 1 } = {}) {
  const p = PRESETS[name];
  if (!p || isMuted()) return;
  for (const [f, o] of p) tone(f * pitch, { ...o, slide: o.slide ? o.slide * pitch : null });
}

/** Used by the lifecycle: silence everything while the game is paused. */
export function suspend() {
  suspendedByLifecycle = true;
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
}

export function resume() {
  suspendedByLifecycle = false;
  if (ctx && ctx.state === 'suspended' && !isMuted()) ctx.resume().catch(() => {});
}

export const now = () => (ctx ? ctx.currentTime : 0);
