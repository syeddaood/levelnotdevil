// Background music: two short chiptune loops made in the browser with the Web Audio API (no audio files).
//   'menu'  the title screen, the map, the intro and the builder: slow and soft
//   'play'  in a stage: quicker, with a pulse
// Browsers refuse to make sound until the player has touched the page, so the music starts on the first tap, click or
// key press (and straight away if the browser allows it). A button in the corner mutes it; the choice is remembered. It pauses while the tab is hidden.

const KEY = 'til-music-muted';
const VOLUME = 0.16;
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

// Each track: bpm, one chord per bar (root + intervals), and what the voices play. 16 steps (sixteenths) per bar.
const TRACKS = {
  menu: {
    bpm: 84,
    bars: [[57, [0, 3, 7]], [53, [0, 4, 7]], [48, [0, 4, 7]], [55, [0, 4, 7]]],   // A minor, F, C, G
    lead: [[0, 76, 7], [8, 79, 7], [16, 72, 7], [24, 76, 7], [32, 79, 7], [40, 76, 7], [48, 74, 7], [56, 71, 7]],   // [step in the 64-step loop, note, steps long]
    arp: [0, 1, 2, 1, 0, 1, 2, 1],                 // eighths over the chord, up an octave
    bass: [0, 8], hat: [], snare: [],
  },
  play: {
    bpm: 132,
    bars: [[50, [0, 3, 7]], [46, [0, 4, 7]], [53, [0, 4, 7]], [48, [0, 4, 7]]],   // D minor, B-flat, F, C
    lead: [[0, 74, 2], [3, 77, 2], [6, 81, 2], [10, 77, 2], [16, 70, 2], [19, 74, 2], [22, 77, 2], [26, 74, 2], [32, 72, 2], [35, 77, 2], [38, 81, 2], [42, 77, 2], [48, 79, 2], [51, 76, 2], [54, 72, 2], [58, 76, 2]],
    arp: [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1],   // sixteenths, quiet
    bass: [0, 2, 4, 6, 8, 10, 12, 14], hat: [2, 6, 10, 14], snare: [4, 12],
  },
};

let ctx = null, master = null, noiseBuf = null, timer = null;
let want = 'menu', playing = null, step = 0, nextT = 0, started = false;
let muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();

function setup() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain(); master.gain.value = muted ? 0 : VOLUME;
  master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}

function tone(freq, t, dur, type, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, vol, hp) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
}

function playStep(tr, i, t, sixteenth) {
  const bar = Math.floor(i / 16) % tr.bars.length, k = i % 16, [root, chord] = tr.bars[bar], menu = tr === TRACKS.menu;
  for (const [at, note, len] of tr.lead) if (at === i) tone(midi(note), t, sixteenth * len, 'square', menu ? 0.28 : 0.5);
  const per = menu ? 2 : 1;                                       // the arpeggio: eighths in the menu, sixteenths in a stage
  if (k % per === 0) tone(midi(root + chord[tr.arp[(k / per) % tr.arp.length]] + 12), t, sixteenth * per * 1.6, menu ? 'triangle' : 'square', menu ? 0.4 : 0.16);
  if (tr.bass.includes(k)) tone(midi(root - 12 + (!menu && k % 4 === 2 ? 12 : 0)), t, sixteenth * (menu ? 7 : 1.8), 'triangle', 0.7);
  if (tr.hat.includes(k)) noise(t, 0.04, 0.25, 7000);
  if (tr.snare.includes(k)) noise(t, 0.1, 0.35, 1800);
}

function pump() {
  if (!ctx || ctx.state !== 'running') return;
  if (playing !== want) { playing = want; step = 0; nextT = ctx.currentTime + 0.05; }
  const tr = TRACKS[playing], sixteenth = 60 / tr.bpm / 4;
  while (nextT < ctx.currentTime + 0.2) { playStep(tr, step, nextT, sixteenth); step = (step + 1) % 64; nextT += sixteenth; }
}

function begin() {
  if (!setup()) return;
  const go = () => { if (!timer) timer = setInterval(pump, 40); pump(); };
  if (ctx.state === 'running') go(); else ctx.resume().then(go).catch(() => {});
}

/** Which loop should be playing: 'menu' or 'play'. Cheap; call every frame. */
export function musicFor(track) { want = track; }

export function isMuted() { return muted; }
export function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* private mode */ }
  if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.05);
  const b = document.getElementById('music-btn');
  if (b) { b.classList.toggle('off', muted); b.setAttribute('aria-pressed', String(!muted)); b.setAttribute('aria-label', muted ? 'Music off' : 'Music on'); b.title = muted ? 'Music off' : 'Music on'; }
  if (!muted) begin(); else document.getElementById('music-btn')?.classList.remove('wait');
}

export function initMusic() {
  setMuted(muted);                                            // sync the button
  document.getElementById('music-btn')?.addEventListener('click', e => { e.stopPropagation(); setMuted(!muted); });
  // Browsers keep a page silent until the player touches it, so the first click, tap or key press starts the sound. The
  // listeners stay until the sound really is running (a first try can fail, e.g. on iOS), and the button pulses while it waits.
  const EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'click', 'keydown', 'touchend'];
  const wait = on => document.getElementById('music-btn')?.classList.toggle('wait', on && !muted);
  const done = () => { for (const e of EVENTS) removeEventListener(e, first, true); wait(false); };
  const first = e => {
    if (e?.target?.id === 'music-btn') return;                    // pressing the button is its own choice
    started = true; if (muted) return;
    begin();
    if (ctx) setTimeout(() => { if (ctx.state === 'running') done(); }, 250);
  };
  for (const e of EVENTS) addEventListener(e, first, true);
  // if the browser allows sound without a touch (a returning visitor), start now; otherwise wait for one
  if (!muted) {
    try { setup(); if (ctx.state === 'running') { started = true; begin(); done(); } else wait(true); } catch { /* wait for a touch */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (started && !muted) ctx.resume();
  });
}
