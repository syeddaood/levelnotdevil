// Sound, synthesized with Web Audio (no audio files):
//   - a looping chiptune in the menus (title, map, intro, builder) and silence in a stage;
//   - in a stage, music comes from what you do: a note when you jump (they climb a little tune), a jingle when the
//     door closes, and the death sound.
// The audio context is created on the first key press or tap, as browsers require. Everything here is safe to call
// anywhere: if audio is unavailable it silently does nothing. The on/off choice (pause menu, and the corner button)
// is remembered in localStorage.

const KEY = 'til-sound';
let ac = null, master = null, musicBus = null, timer = null, step = 0, nextT = 0;
let on = true, menuMusic = true;   // the loop plays only while menuMusic is true (not in a stage)
try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* private mode: default on */ }

function ctx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ac) {
    ac = new AC();
    master = ac.createGain(); master.gain.value = on ? 1 : 0; master.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
  }
  if (ac.state === 'suspended' && !document.hidden) ac.resume();
  return ac;
}

export function soundOn() { return on; }
export function setSoundOn(v) {
  on = !!v;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ }
  const a = ctx();
  if (a) { master.gain.setTargetAtTime(on ? 1 : 0, a.currentTime, 0.02); if (on) startMusic(); }
}

// ---- death ---------------------------------------------------------------

/** Draws the death sound onto any audio context (also used to preview it offline). */
export function renderDeath(a, t0 = a.currentTime, out = a.destination) {
  const fall = (type, f0, f1, vol) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + 0.38);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.45);
  };
  fall('sawtooth', 440, 55, 0.11);   // a falling "wah"
  fall('square', 220, 40, 0.06);     // an octave down for weight
  const len = Math.floor(a.sampleRate * 0.16), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const n = a.createBufferSource(), g = a.createGain();   // a noise crunch for the shatter
  n.buffer = buf; g.gain.setValueAtTime(0.09, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
  n.connect(g); g.connect(out); n.start(t0);
}

export function sfxDeath() {
  try {
    const a = ctx(); if (!a || !on) return;
    renderDeath(a, a.currentTime, master);
    // duck the music under the death sound
    musicBus.gain.cancelScheduledValues(a.currentTime);
    musicBus.gain.setValueAtTime(0.15, a.currentTime);
    musicBus.gain.linearRampToValueAtTime(0.5, a.currentTime + 0.7);
  } catch (e) { /* no audio: stay silent */ }
}

// ---- music ---------------------------------------------------------------
// 8 bars, eighth notes at 132 BPM, in C major with major chords only: C G F G, then C F G C. Roots are MIDI notes.

const BPM = 132, STEP = 60 / BPM / 2;
const BARS = [[48, 0, 4, 7], [55, 0, 4, 7], [53, 0, 4, 7], [55, 0, 4, 7], [48, 0, 4, 7], [53, 0, 4, 7], [55, 0, 4, 7], [48, 0, 4, 7]];
const LEAD = [12, -1, 7, -1, 9, 7, 4, -1, 12, -1, 16, 12, 9, -1, 7, -1];   // semitones above the root, -1 = rest
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function tone(a, out, type, f, t, dur, vol) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}

/** Schedules one eighth-note step of the tune at time t (also used to preview it offline). */
export function renderMusicStep(a, out, i, t) {
  const bar = Math.floor(i / 8) % BARS.length, s = i % 8, [root, ...ch] = BARS[bar];
  tone(a, out, 'square', hz(root + 12 + ch[s % 3] + (s % 4 === 3 ? 12 : 0)), t, STEP * 1.1, 0.035);   // arpeggio
  if (s % 2 === 0) tone(a, out, 'triangle', hz(root - 12), t, STEP * 1.9, 0.11);                       // bass
  const l = LEAD[(Math.floor(i / 8) % 2) * 8 + s];
  if (l >= 0 && bar >= 2) tone(a, out, 'square', hz(root + 12 + l), t, STEP * 1.6, 0.028);             // lead
  if (s % 4 === 0) {                                                                                   // kick
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.1);
    g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.14);
  }
}

export const MUSIC_STEP = STEP;

function startMusic() {
  if (timer || !ac || !on) return;
  nextT = ac.currentTime + 0.08;
  timer = setInterval(() => {
    if (!on || !menuMusic || ac.state !== 'running') { nextT = Math.max(nextT, ac.currentTime + 0.08); return; }
    if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;   // the tab was asleep: pick up from now
    while (nextT < ac.currentTime + 0.3) { renderMusicStep(ac, musicBus, step++, nextT); nextT += STEP; }
  }, 100);
}

// ---- in a stage: music from what you do ----------------------------------

// C major pentatonic: every jump plays the next note, so a run of jumps makes a bright little tune.
const JUMP_NOTES = [72, 74, 76, 79, 81, 79, 76, 74];
let jumpI = 0;

export function sfxJump() {
  try {
    const a = ctx(); if (!a || !on) return;
    const f = hz(JUMP_NOTES[jumpI++ % JUMP_NOTES.length] + 12), t = a.currentTime;
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.18);
  } catch (e) { /* no audio: stay silent */ }
}

/** The door is closing on you: a stone-on-stone slide that lasts as long as the shutters take (`secs`). */
export function sfxDoorClosing(secs = 0.8) {
  try {
    const a = ctx(); if (!a || !on) return;
    const t = a.currentTime, len = Math.floor(a.sampleRate * secs);
    const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();   // the grind: filtered noise, sweeping down
    n.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + secs);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.06); g.gain.setValueAtTime(0.09, t + secs * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + secs);
    const o = a.createOscillator(), og = a.createGain();                                // the weight: a low tone sinking with it
    o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + secs);
    og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.08, t + 0.05); og.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    o.connect(og); og.connect(master); o.start(t); o.stop(t + secs + 0.02);
  } catch (e) { /* no audio: stay silent */ }
}

/** The door has shut behind you: a low thud, then a rising A minor jingle. */
export function sfxDoorClose() {
  try {
    const a = ctx(); if (!a || !on) return;
    const t = a.currentTime;
    tone(a, master, 'triangle', hz(45), t, 0.25, 0.16);
    [69, 72, 76, 81].forEach((m, i) => { tone(a, master, 'square', hz(m), t + 0.08 + i * 0.09, 0.22, 0.05); tone(a, master, 'triangle', hz(m - 12), t + 0.08 + i * 0.09, 0.3, 0.07); });
    tone(a, master, 'square', hz(81), t + 0.46, 0.5, 0.04);
    jumpI = 0;
  } catch (e) { /* no audio: stay silent */ }
}

/** 'menu' plays the loop; anything else is a stage: silent apart from the sounds above. Cheap: call every frame. */
export function musicFor(track) {
  const want = track === 'menu';
  if (want === menuMusic) return;
  menuMusic = want;
  if (ac && musicBus) { musicBus.gain.cancelScheduledValues(ac.currentTime); musicBus.gain.setTargetAtTime(want ? 0.5 : 0, ac.currentTime, 0.04); }
}

/** The corner button: toggles sound, shows the state, and pulses while the browser is still waiting for a first tap. */
export function initMusic() {
  const b = document.getElementById('music-btn'); if (!b) return;
  const show = () => {
    b.classList.toggle('off', !on); b.classList.toggle('wait', on && (!ac || ac.state !== 'running'));
    b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Music on' : 'Music off'); b.title = on ? 'Music on' : 'Music off';
  };
  b.addEventListener('click', e => { e.stopPropagation(); setSoundOn(!on); show(); });
  b.addEventListener('pointerdown', e => e.stopPropagation());
  setInterval(show, 400);    // the pause menu can change it too
  show();
}

if (typeof window !== 'undefined') {
  const kick = () => { try { if (ctx()) startMusic(); } catch (e) { /* stay silent */ } };
  window.addEventListener('keydown', kick);
  window.addEventListener('pointerdown', kick);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
}
