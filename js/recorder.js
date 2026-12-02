// Dev-only input recorder + replay, for brief section 1.3 ("proof of
// completion: a recorded clear for every stage"). Not imported by main.js —
// load it from the browser console (or a Playwright page) when you want it:
//
//   const rec = await import('/js/recorder.js');
//   rec.startRecording();           // play the level normally from here
//   // ... clear the level ...
//   const recording = rec.stopRecording();
//   copy(JSON.stringify(recording)); // or rec.downloadRecording()
//
// A recording is one frame per physics tick (assumed ~60fps, the game's
// reference rate — see config.js) with which movement keys were held:
//   { level: '1-1', frames: [{l,r,j}, {l,r,j}, ...] }
// Replay (replayRecording) drives the exact same keys object + updatePlayer
// physics.js already uses for real play, at a fixed 1/60s step per frame —
// so it reproduces a recording deterministically regardless of the replay
// machine's actual frame rate.

import { PW, PH } from './config.js';
import { meta, player, world, keys } from './state.js';
import { updatePlayer, rectsHit } from './physics.js';
import { gotoLevel } from './world.js';
import { LEVELS } from './levels.js';

const KEY_L = 'ArrowLeft', KEY_R = 'ArrowRight', KEY_J = 'ArrowUp';

let recording = null; // { level, frames: [] }
let liveKeysBackup = null;
let rafHandle = null;

export function isRecording() {
  return !!recording;
}

// Runs its own rAF loop independent of main.js's — so turning recording on
// from the console needs no change to the shipped game loop. Both loops
// just read the same live `keys` object each real browser frame.
function tick() {
  if (!recording) return;
  recording.frames.push({
    l: !!(keys[KEY_L] || keys['a']),
    r: !!(keys[KEY_R] || keys['d']),
    j: !!(keys[KEY_J] || keys['w'] || keys[' ']),
  });
  rafHandle = requestAnimationFrame(tick);
}

export function startRecording() {
  recording = { level: LEVELS[meta.levelIndex]?.num ?? String(meta.levelIndex), frames: [] };
  if (rafHandle == null) rafHandle = requestAnimationFrame(tick);
}

export function stopRecording() {
  const r = recording;
  recording = null;
  if (rafHandle != null) { cancelAnimationFrame(rafHandle); rafHandle = null; }
  return r;
}

function setKeysFromFrame(frame) {
  keys[KEY_L] = frame.l;
  keys[KEY_R] = frame.r;
  keys[KEY_J] = frame.j;
  keys['a'] = keys['d'] = keys['w'] = keys[' '] = false; // avoid double-counting aliases
}

function atGoal() {
  if (!world.portal) return false;
  return rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, world.portal);
}

/** Loads `levelIndex`, replays `frames` through the real physics loop at a
 * fixed 1/60s step, and reports whether the player reached the door. Mutates
 * live game state (meta/player/world) — only call this in a throwaway page
 * (the Playwright replay harness), never during a real session. */
export function replayRecording(levelIndex, frames) {
  liveKeysBackup = { ...keys };
  Object.keys(keys).forEach(k => { keys[k] = false; });
  gotoLevel(levelIndex);
  meta.state = 'play';

  let reachedGoal = false, diedAtFrame = -1;
  for (let i = 0; i < frames.length; i++) {
    setKeysFromFrame(frames[i]);
    updatePlayer(() => {}, 1 / 60);
    if (player.dead) { diedAtFrame = i; break; }
    if (atGoal()) { reachedGoal = true; break; }
  }

  Object.keys(keys).forEach(k => { keys[k] = false; });
  Object.assign(keys, liveKeysBackup);
  return { reachedGoal, diedAtFrame, framesPlayed: Math.min(frames.length, (diedAtFrame >= 0 ? diedAtFrame + 1 : frames.length)) };
}

/** Like replayRecording, but returns the player's per-frame {x,y} trail
 * instead of just pass/fail — for the "Show Me" ghost-replay UI (hints.js)
 * to animate in real time. Leaves the level reset to its spawn afterward,
 * ready for the real player to take over (does NOT leave it mid-replay). */
export function computeTrajectory(levelIndex, frames) {
  liveKeysBackup = { ...keys };
  Object.keys(keys).forEach(k => { keys[k] = false; });
  gotoLevel(levelIndex);

  const trail = [];
  let reachedGoal = false;
  for (let i = 0; i < frames.length; i++) {
    setKeysFromFrame(frames[i]);
    updatePlayer(() => {}, 1 / 60);
    trail.push({ x: player.x, y: player.y, face: player.face });
    if (player.dead) break;
    if (atGoal()) { reachedGoal = true; break; }
  }
  gotoLevel(levelIndex); // leave it freshly reset for the real player, not mid-replay

  Object.keys(keys).forEach(k => { keys[k] = false; });
  Object.assign(keys, liveKeysBackup);
  return { trail, reachedGoal };
}

export function downloadRecording(rec = recording) {
  if (!rec) return;
  const blob = new Blob([JSON.stringify(rec)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${rec.level}.json`;
  a.click();
}

if (typeof window !== 'undefined') {
  window.__recorder = { startRecording, stopRecording, isRecording, downloadRecording, replayRecording };
}
