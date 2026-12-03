// DOM wiring for the brief 2.2 "Skip stage" / "Show me" buttons — kept
// separate from js/hints.js (the ladder logic + canvas drawing) so hints.js
// never needs to import world.js/recorder.js (world.js already imports
// hints.js for onStageRestart; importing back would cycle).

import { meta } from './state.js';
import { LEVELS } from './levels.js';
import { skipStage } from './world.js';
import { computeTrajectory } from './recorder.js';
import { canSkipStage, canShowMe, startGhostReplay } from './hints.js';
import { noteHintUsed } from './progress.js';
import { hideMsg } from './ui.js';
import { showMap } from './map.js';
import { world } from './state.js';
import { hasRetroSolution, retroStartShowMe } from './retro/play.js';

let root, skipBtn, showMeBtn;
const solutionExists = {}; // num -> true/false, cached for the session

async function hasSolution(num) {
  if (world.retro) return hasRetroSolution(meta.levelIndex);
  if (num in solutionExists) return solutionExists[num];
  try {
    const res = await fetch(`/solutions/${num}.json`, { method: 'HEAD' });
    solutionExists[num] = res.ok;
  } catch {
    solutionExists[num] = false;
  }
  return solutionExists[num];
}

async function onShowMe() {
  const lvl = LEVELS[meta.levelIndex];
  if (!lvl) return;
  if (world.retro) {
    if (!retroStartShowMe()) return;
    noteHintUsed();
    world.chunks = [];
    meta.state = 'showme';
    hideMsg();
    updateDeathScreenUI();
    return;
  }
  const res = await fetch(`/solutions/${lvl.num}.json`).catch(() => null);
  if (!res || !res.ok) return;
  const data = await res.json().catch(() => null);
  if (!data || !Array.isArray(data.frames)) return;
  noteHintUsed();
  const { trail } = computeTrajectory(meta.levelIndex, data.frames);
  if (!trail.length) return;
  startGhostReplay(trail);
  meta.state = 'showme';
  hideMsg();
  updateDeathScreenUI();
}

function onSkip() {
  noteHintUsed();
  const advanced = skipStage();
  if (!advanced) showMap(meta.levelIndex);
  hideMsg();
  updateDeathScreenUI();
}

const DEATH_STATES = new Set(['impact', 'dead_float', 'reassemble']);

/** Call every frame (main.js's loop already runs during these states). */
export function updateDeathScreenUI() {
  if (!root) return;
  const inDeathState = DEATH_STATES.has(meta.state);
  if (!inDeathState) {
    if (!root.hidden) { root.hidden = true; root.setAttribute('aria-hidden', 'true'); }
    return;
  }
  const lvl = LEVELS[meta.levelIndex];
  const skipOk = canSkipStage();
  skipBtn.hidden = !skipOk;
  showMeBtn.hidden = true; // revealed async below once we know a recording exists
  if (lvl && canShowMe()) {
    hasSolution(lvl.num).then(ok => { showMeBtn.hidden = !ok || !DEATH_STATES.has(meta.state); });
  }
  const anyVisible = skipOk;
  root.hidden = !anyVisible && showMeBtn.hidden;
  root.setAttribute('aria-hidden', root.hidden ? 'true' : 'false');
}

export function initDeathScreen() {
  root = document.getElementById('death-screen');
  skipBtn = document.getElementById('death-skip');
  showMeBtn = document.getElementById('death-showme');
  skipBtn?.addEventListener('click', onSkip);
  showMeBtn?.addEventListener('click', onShowMe);
}
