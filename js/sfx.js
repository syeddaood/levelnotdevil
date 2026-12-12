// Tiny synthesized sound effects (Web Audio, no audio files).
// The context is created on the first sound, which always follows a key press
// or tap, so browsers allow it. Every call is safe to make anywhere: if audio
// is unavailable it silently does nothing.

let ac = null;

function ctx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = ac || new AC();
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

/** Draws the death sound onto any audio context (also used to preview it offline). */
export function renderDeath(a, t0 = a.currentTime) {
  // a falling sawtooth "wah" ...
  const o = a.createOscillator(), og = a.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(440, t0);
  o.frequency.exponentialRampToValueAtTime(55, t0 + 0.38);
  og.gain.setValueAtTime(0.11, t0);
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
  o.connect(og); og.connect(a.destination); o.start(t0); o.stop(t0 + 0.45);
  // ... a square an octave down for weight ...
  const s = a.createOscillator(), sg = a.createGain();
  s.type = 'square';
  s.frequency.setValueAtTime(220, t0);
  s.frequency.exponentialRampToValueAtTime(40, t0 + 0.38);
  sg.gain.setValueAtTime(0.06, t0);
  sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
  s.connect(sg); sg.connect(a.destination); s.start(t0); s.stop(t0 + 0.45);
  // ... and a short noise crunch for the shatter.
  const len = Math.floor(a.sampleRate * 0.16), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const n = a.createBufferSource(), ng = a.createGain();
  n.buffer = buf; ng.gain.setValueAtTime(0.09, t0); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
  n.connect(ng); ng.connect(a.destination); n.start(t0);
}

export function sfxDeath() {
  try { const a = ctx(); if (a) renderDeath(a); } catch (e) { /* no audio: stay silent */ }
}
