// Title screen (brief: "Logo, intro and title screen"). Returning players
// land here directly (the intro only plays once). DOM menu + footer, same
// architecture as the world map (map.js) — a dedicated own canvas draws the
// shrunk logo, a lightly parallaxed background, an idle player and the
// glowing exit door, reusing the same render.js/logo.js drawing code the
// rest of the game already uses so it recolors for free per world palette.

import { W, H, PW, PH } from './config.js';
import { meta, player, world } from './state.js';
import { getTheme } from './theme.js';
import { drawLogo, LOGO_SMALL } from './logo.js';
import { Engine as E } from './retro/engine.js';
import { drawScene } from './retro/draw.js';
import { gotoLevel } from './world.js';
import { showMap } from './map.js';
import {
  continueIndex, totalDeaths, totalShards, resetProgress, SHARDS_TO_UNLOCK_VOID,
  areHintsEnabled, setHintsEnabled, noHintsAchievement
} from './progress.js';
import { cosmeticRowState, cycleCosmetic } from './cosmetics.js';
import { startDailyChallenge, hasPlayedToday, dailyStreak } from './daily.js';
import { ctx } from './ui.js';
import { openBuilder } from './retro/builder.js';

const ITEMS = ['play', 'levels', 'settings', 'daily', 'build', 'games'];
const COSMETIC_CATEGORIES = ['fragment', 'doorGlow', 'trail'];

let root, menuEl, deathsEl, shardsEl, settingsPanel, toastEl, noHintsEl, hintsToggleEl, cosmeticRows, dailyBtn, dailyStreakEl;
let selected = 0;
let open = false;
let sceneT = 0;
let toastTimer = 0;

export function isTitleOpen() {
  return open;
}

function th() {
  return world.theme || getTheme('dusk');
}

function syncSelection() {
  menuEl?.querySelectorAll('.title-item').forEach((btn, i) => btn.classList.toggle('is-selected', i === selected));
}

function refreshFooter() {
  if (deathsEl) deathsEl.textContent = `TOTAL DEATHS ${totalDeaths()}`;
  if (shardsEl) shardsEl.textContent = `SHARDS ${totalShards()} / ${SHARDS_TO_UNLOCK_VOID}`;
  if (noHintsEl) noHintsEl.hidden = !noHintsAchievement();
  const streak = dailyStreak();
  if (dailyStreakEl) {
    dailyStreakEl.hidden = streak <= 0;
    dailyStreakEl.textContent = `DAILY STREAK ${streak}`;
  }
  if (dailyBtn) dailyBtn.textContent = hasPlayedToday() ? 'DAILY (DONE)' : 'DAILY';
}

/** Brief 2.4 cosmetics: each row's value label + a "(+N LOCKED)" teaser for
 * options still out of reach, refreshed whenever Settings opens or a pick
 * changes (shard/clear totals only move forward, so this never needs to
 * un-grey anything mid-session beyond what cycleCosmetic already handles). */
function refreshCosmeticsUI() {
  COSMETIC_CATEGORIES.forEach(cat => {
    const row = cosmeticRows?.[cat];
    if (!row) return;
    const { label, lockedCount } = cosmeticRowState(cat);
    row.value.textContent = label + (lockedCount > 0 ? ` (+${lockedCount} LOCKED)` : '');
  });
}

function openSettings() {
  if (settingsPanel) settingsPanel.hidden = false;
  if (hintsToggleEl) hintsToggleEl.checked = !areHintsEnabled(); // checkbox = "pure mode ON" = hints OFF
  refreshCosmeticsUI();
}

function closeSettings() {
  if (settingsPanel?.contains(document.activeElement)) {
    menuEl?.querySelector('[data-action="settings"]')?.focus({ preventScroll: true });
  }
  if (settingsPanel) settingsPanel.hidden = true;
}

function isSettingsOpen() {
  return !!settingsPanel && !settingsPanel.hidden;
}

function showToast(text, ms) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.hidden = false;
  toastTimer = ms;
}

function doResetProgress() {
  if (!window.confirm('Reset ALL progress? This clears every unlocked level, cleared level, shard and death count — and the intro will play again next time.')) return;
  resetProgress();
  closeSettings();
  refreshFooter();
  refreshCosmeticsUI();
  showToast('PROGRESS RESET.', 1800);
}

/** Clicking into real play (or the level-select map) takes over the whole
 * browser viewport instead of sitting in the small embedded box, so the
 * homepage copy/footer get out of the way for an immersive session. The
 * resize event (main.js already listens for it) makes fit() recompute the
 * canvas/overlay sizing for the new (cover, not contain) fullscreen rules —
 * dispatched rather than imported directly, to avoid a circular import with
 * main.js. */
function enterFullscreenShell() {
  document.getElementById('shell')?.classList.add('fullscreen-game');
  window.dispatchEvent(new Event('resize'));
}

export function activateSelected() {
  if (!open) return;
  if (isSettingsOpen()) return;
  const action = ITEMS[selected];
  if (action === 'play') { enterFullscreenShell(); hideTitleScreen(); gotoLevel(continueIndex()); }
  else if (action === 'levels') { enterFullscreenShell(); hideTitleScreen(); showMap(continueIndex()); }
  else if (action === 'settings') { openSettings(); }
  else if (action === 'daily') { enterFullscreenShell(); hideTitleScreen(); startDailyChallenge(); }
  else if (action === 'build') { hideTitleScreen(); openBuilder(); }
  else if (action === 'games') { location.href = '/games/'; }
}

export function moveTitleSelect(dir) {
  if (!open || isSettingsOpen()) return;
  selected = (selected + dir + ITEMS.length) % ITEMS.length;
  syncSelection();
}

export function titleBack() {
  if (isSettingsOpen()) { closeSettings(); return true; }
  return false;
}

export function showTitleScreen() {
  open = true;
  selected = 0;
  sceneT = 0;
  meta.state = 'title';
  world.theme = getTheme('dusk');
  world.worldId = 'dusk';
  document.getElementById('wrap')?.classList.add('on-title');
  if (root) {
    root.hidden = false;
    root.setAttribute('aria-hidden', 'false');
    const t = th();
    root.style.setProperty('--world-sky', t['bg/sky']);
    root.style.setProperty('--world-far', t['bg/far']);
    root.style.setProperty('--world-edge', t['terrain/edge']);
    root.style.setProperty('--world-text', t['ui/text']);
    root.style.setProperty('--world-muted', t['ui/muted']);
    root.style.setProperty('--world-goal', t['actor/goal']);
    root.style.setProperty('--world-hazard', t['actor/hazard']);
    root.style.setProperty('--world-pickup', t['actor/pickup']);
  }
  closeSettings();
  if (toastEl) toastEl.hidden = true;
  syncSelection();
  refreshFooter();

  player.dead = false;
  player.hidden = false;
  player.onGround = true;
  player.vx = 0;
  player.vy = 0;
  player.face = 1;
  player.animT = 0;
}

/** Also used when a single stage starts straight from a link (shared #play= or dev ?stage=). */
export function hideTitleScreen() {
  open = false;
  if (root) {
    root.hidden = true;
    root.setAttribute('aria-hidden', 'true');
  }
  document.getElementById('wrap')?.classList.remove('on-title');
}

// The title backdrop is a tiny retro stage (same tiles, door and character as
// the real stages), drawn by the game's own renderer, with the logo on top.
const TITLE_STAGE = {
  id: 'title', title: '', world: 'dusk', cols: 40, rows: 22,
  solids: [[0, 15, 39, 21]], holes: [], spikes: [], checkpoints: [], traps: [],
  player: [8, 14], goal: [30, 14]
};
let titleS = null;

function drawTitleScene(dt) {
  sceneT += dt;
  if (toastTimer > 0) { toastTimer -= dt * 1000; if (toastTimer <= 0 && toastEl) toastEl.hidden = true; }
  if (!titleS) titleS = E.build(JSON.parse(JSON.stringify(TITLE_STAGE)));
  titleS.time = sceneT;
  // a little idle life: he glances left and right now and then
  titleS.p.face = Math.floor(sceneT / 2.6) % 3 === 2 ? -1 : 1;
  drawScene(titleS);
  drawLogo(ctx, th(), { x: LOGO_SMALL.x, y: LOGO_SMALL.y, scale: LOGO_SMALL.scale, showGround: false, showTagline: false, doorGlow: 0.5 + 0.5 * Math.sin(sceneT * 2.2) });
}

export function updateTitleScreen(dt) {
  if (!open) return;
  drawTitleScene(dt);
}

export function initTitleScreen() {
  root = document.getElementById('title-screen');
  menuEl = document.getElementById('title-menu');
  deathsEl = document.getElementById('title-deaths');
  shardsEl = document.getElementById('title-shards');
  settingsPanel = document.getElementById('title-settings');
  toastEl = document.getElementById('title-toast');
  noHintsEl = document.getElementById('title-no-hints');
  dailyStreakEl = document.getElementById('title-daily-streak');
  dailyBtn = document.getElementById('title-daily-btn');
  hintsToggleEl = document.getElementById('title-settings-hints');

  menuEl?.querySelectorAll('.title-item').forEach((btn, i) => {
    btn.addEventListener('click', () => { selected = i; syncSelection(); activateSelected(); });
    btn.addEventListener('mouseenter', () => { selected = i; syncSelection(); });
    btn.addEventListener('focus', () => { selected = i; syncSelection(); });
  });
  document.getElementById('title-settings-reset')?.addEventListener('click', doResetProgress);
  document.getElementById('title-settings-back')?.addEventListener('click', closeSettings);
  hintsToggleEl?.addEventListener('change', () => setHintsEnabled(!hintsToggleEl.checked));

  cosmeticRows = {};
  document.querySelectorAll('.title-cosmetic-row').forEach(row => {
    const cat = row.dataset.cosmetic;
    cosmeticRows[cat] = { el: row, value: row.querySelector('.title-cosmetic-value') };
    row.querySelector('.title-cosmetic-prev')?.addEventListener('click', () => { cycleCosmetic(cat, -1); refreshCosmeticsUI(); });
    row.querySelector('.title-cosmetic-next')?.addEventListener('click', () => { cycleCosmetic(cat, 1); refreshCosmeticsUI(); });
  });
}
