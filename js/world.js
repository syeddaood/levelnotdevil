// Builds a stage from the tile-grid level data (blocks/spikes/pools/pads/
// movers/crumble/checkpoints/shards/props/goal/player) plus that level's
// trap(s). Also owns level reset / goto / advance.

import { TILE, PH, DOOR_W, DOOR_H, PAD_BOOST, SAW_R, mulberry32 } from './config.js';
import { tileRect, tilePoint, tileOrb } from './tileUtil.js';
import { LEVELS, SECRET_INDEX, worldMeta, currentLevel } from './levels.js';
import { meta, player, world, hooks } from './state.js';
import { getTheme } from './theme.js';
import { syncHud } from './ui.js';
import { markCleared, addShards, recordClearResult, markSkipped } from './progress.js';
import { createTrap, createTrapFrom } from './traps.js';
import { addSolid, addSpikeRow, makePortal } from './worldBuild.js';
import { buildProps } from './props.js';
import { recordAttempt, recordClear } from './stageStats.js';
import { onStageRestart } from './hints.js';
import { retroLoad } from './retro/play.js';

function buildBlocks(level) {
  (level.blocks || []).forEach(([c0, c1, r0, r1]) => {
    const r = tileRect(c0, c1, r0, r1);
    addSolid(r.x, r.y, r.w, r.h, {});
  });
  (level.plats || []).forEach(([c0, c1, row]) => {
    const r = tileRect(c0, c1, row, row);
    addSolid(r.x, r.y, r.w, r.h, {});
  });
  (level.ceil || []).forEach(([c0, c1, r0, r1]) => {
    const r = tileRect(c0, c1, r0, r1);
    addSolid(r.x, r.y, r.w, r.h, { ceiling: true });
  });
  (level.ceilPlat || []).forEach(([c0, c1, row]) => {
    const r = tileRect(c0, c1, row, row);
    addSolid(r.x, r.y, r.w, r.h, { ceiling: true });
  });
}

/** Crumble tiles break ~0.4s after the player steps off them, individually. */
function buildCrumble(level) {
  world.crumbleTiles = [];
  (level.crumble || []).forEach(([c0, c1, row]) => {
    const lo = Math.min(c0, c1), hi = Math.max(c0, c1);
    for (let c = lo; c <= hi; c++) {
      const r = tileRect(c, c, row, row);
      const s = addSolid(r.x, r.y, r.w, r.h, {
        collapse: true,
        collapseMode: 'leave',
        collapseState: 'idle', // idle -> warn -> fallen
        collapseT: 0,
        collapseDelay: 24, // ~0.4s @ 60fps
        wasStood: false
      });
      world.crumbleTiles.push(s);
    }
  });
}

function buildPools(level) {
  world.pools = (level.pools || []).map(([c0, c1, rTop]) => {
    const cs = Math.min(c0, c1) * TILE, ce = (Math.max(c0, c1) + 1) * TILE;
    const y = rTop * TILE;
    return { x: cs, y, w: ce - cs, h: world.bounds.h - y };
  });
}

function buildSpikes(level) {
  world.spikes = [];
  (level.spikes || []).forEach(([c0, c1, row]) => addSpikeRow(c0, c1, row, false));
  (level.spikesDown || []).forEach(([c0, c1, row]) => addSpikeRow(c0, c1, row, true));
  if (level.floorSpikes) addSpikeRow(0, 39, 22, false);
}

function buildPads(level) {
  // Top edge sits just ~2px above the ambient floor surface so a normal
  // walk-on (not just a fall from above) reliably crosses into it — pads
  // are excluded from horizontal blocking (see physics.js) so they never
  // feel like a wall, just a launch the moment you reach them.
  world.pads = (level.pads || []).map(([c, row]) => {
    const p = tilePoint(c, row);
    return addSolid(p.x, p.y - 2, TILE, TILE * 0.3 + 2, {
      pad: true, boost: PAD_BOOST, kick: 0, mimic: false
    });
  });
}

/** Ambient continuous-oscillation moving platforms (3 tiles wide). */
function buildMovers(level) {
  world.movers = [];
  (level.moving || []).forEach(m => {
    const w = m.dir === 'v' ? TILE : TILE * 3;
    const h = m.dir === 'v' ? TILE * 3 : TILE;
    const [a, b] = m.t;
    const lo = Math.min(a, b) * TILE, hi = Math.max(a, b) * TILE;
    const start = m.dir === 'v' ? m.r * TILE : m.c * TILE;
    const other = m.dir === 'v' ? m.c * TILE : m.r * TILE;
    const s = addSolid(
      m.dir === 'v' ? other : start,
      m.dir === 'v' ? start : other,
      w, h, {
        rideThrough: true,
        osc: { min: lo, max: hi, axis: m.dir === 'v' ? 'y' : 'x', speed: 1.0 },
        ovx: 0
      }
    );
    s.ovx = (start <= (lo + hi) / 2 ? 1 : -1) * s.osc.speed;
    world.movers.push(s);
  });
}

function buildCheckpoints(level) {
  const raw = level.checkpoints || (level.checkpoint ? [level.checkpoint] : []);
  world.checkpoints = raw.map(([c, row]) => {
    const p = tilePoint(c, row);
    return { x: p.x, y: p.y - TILE * 1.6, w: TILE, h: TILE * 1.6, touched: false };
  });
}

/** Always-visible saw hazards (not hidden traps) — `level.saws`, see
 * grid.fields.saws. A fixed spinner never moves; a ground runner slides
 * between its two end stops, pausing at each end, and is only deadly above
 * the floor surface it's half-buried in (handled in physics.js). */
function buildSaws(level) {
  world.sawSpinners = [];
  world.sawRunners = [];
  (level.saws || []).forEach(s => {
    if (s.kind === 'fixedSpinner') {
      const p = tilePoint(s.col, s.row);
      world.sawSpinners.push({
        x: p.x + TILE / 2, y: p.y + TILE / 2, r: SAW_R,
        mount: s.mount || 'ceiling', angle: 0
      });
    } else if (s.kind === 'groundRunner') {
      const c0 = Math.min(s.track.from, s.track.to);
      const c1 = Math.max(s.track.from, s.track.to);
      const loX = c0 * TILE, hiX = c1 * TILE;
      const startC = s.start != null ? s.start : s.track.from;
      const startX = startC * TILE;
      world.sawRunners.push({
        x: startX, y: s.row * TILE, loX, hiX, r: SAW_R,
        dir: startX <= (loX + hiX) / 2 ? 1 : -1,
        speed: (s.speedTilesPerSec || 3) * TILE, // px/sec
        pauseSec: s.pauseSec != null ? s.pauseSec : 0.3,
        pauseT: 0, angle: 0
      });
    }
  });
}

function buildOrbs(level) {
  world.orbs = (level.orbs || []).map(o => {
    const po = tileOrb(o);
    return {
      x: po.x, y: po.y, r: po.r,
      axis: 'x', min: po.x, max: po.x, speed: 0, dir: 1,
      invisible: false, visible: true, armed: true,
      revealAfter: 0, radius: 0, phase: false
    };
  });
}

/** Any `fakeDoor` prop is an always-on decoy — looks exactly like the real
 * exit, kills on contact — whether or not this level also has a dedicated
 * `fake_door` trap entry (some levels place one purely via `props`). */
function buildFakeDoors(level) {
  world.fakePortals = (level.props || [])
    .filter(([component]) => component === 'fakeDoor')
    .map(([, , x, y]) => ({
      x: x * TILE, y: y * TILE, w: DOOR_W, h: DOOR_H,
      side: 'top', hue: 0, closing: false, shutter: 0, gone: false, inside: false
    }));
}

function buildShards(level) {
  world.shards = (level.pickups || []).map(([x, y]) => ({
    x: x * TILE, y: y * TILE, size: TILE * 0.55, taken: false, bob: Math.random() * 6.28
  }));
}

function placeDoor(level) {
  // goalKind 'none': no door exists yet — the trap (door_drop) creates one
  // at runtime once it lands.
  if (!level.goal) { world.portal = null; return; }
  const [c, row] = level.goal;
  const flipped = !!level.flipped || level.goalKind === 'flipped';
  world.portal = makePortal(c, row, { flipped });
}

function placePlayerSpawn(level) {
  const [c, row] = level.player;
  const spawn = level.flipped
    ? { x: c * TILE, y: row * TILE }
    : { x: c * TILE, y: row * TILE - PH };
  world.spawn = spawn;
}

export function buildLevel(level) {
  world.retro = false;   // legacy builder: only the dev trap demos use it now
  const wm = worldMeta(level.world) || {};
  const cols = level.cols || 40, rows = level.rows || 22.5;

  world.worldId = level.world;
  world.theme = getTheme(level.world);
  world.ice = !!wm.ice;
  world.fx = wm.fx || null;
  world.rng = mulberry32(meta.levelIndex * 7919 + 13);
  world.bounds = { w: cols * TILE, h: rows * TILE };
  world.cameraMode = level.camera === 'horizontal' ? 'h' : level.camera === 'vertical' ? 'v' : null;
  world.camera = { x: 0, y: 0 };

  world.solids = [];
  world.movers = [];
  world.spikes = [];
  world.orbs = [];
  world.saws = [];
  world.sawSpinners = [];
  world.sawRunners = [];
  world.coins = [];
  world.crates = [];
  world.turrets = [];
  world.bullets = [];
  world.switches = [];
  world.crushers = [];
  world.pendulums = [];
  world.drops = [];
  world.gravTriggers = [];
  world.ctrlTriggers = [];
  world.ctrlInvert = false;
  world.grav = level.flipped ? -1 : 1;
  world.gravFlips = 0;
  world.rhythm = null;
  world.wrapX = false;
  world.doorChain = null;
  world.travelGap = null;
  world.jumpFlee = null;
  world.chunks = [];
  world.speedMul = 1;
  world.windX = 0;
  world.dailyHazardShards = false;
  world.forcedJumpZone = false;
  world.freezeStillT = 0;
  world.insideGravityZone = false;
  buildBlocks(level);
  buildCrumble(level);
  buildPools(level);
  buildSpikes(level);
  buildPads(level);
  buildMovers(level);
  buildCheckpoints(level);
  buildOrbs(level);
  buildSaws(level);
  buildProps(level);
  buildFakeDoors(level);
  buildShards(level);
  placeDoor(level);
  placePlayerSpawn(level);

  if (Array.isArray(level.traps)) {
    world.trapRuntime = null;
    world.trapRuntimes = level.traps.map(def => createTrapFrom(level, def)).filter(Boolean);
  } else {
    world.trapRuntime = createTrap(level);
    world.trapRuntimes = [];
  }

  // Daily-challenge twist (js/daily.js): re-applied after every rebuild —
  // including every respawn — since the resets just above would otherwise
  // wipe it the moment the player dies mid-run. Hooked rather than imported
  // directly to avoid a world.js <-> daily.js cycle (daily.js calls
  // gotoLevel/buildLevel to start a run).
  if (hooks.applyDailyTwist) hooks.applyDailyTwist();

  syncHud();
}

export function resetPlayer() {
  player.vx = 0; player.vy = 0;
  player.dead = false; player.particles = []; player.animT = 0;
  player.coyote = 0; player.jumpBuf = 0;
  player.springArc = false; player.springJumpWas = false;
  player.locked = false; player.hidden = false;
  meta.state = 'play'; world.chunks = []; meta.hintShown = false;
  meta.playT = 0;
  meta.titleT = 1;
  retroLoad();          // all 45 stages run on the retro engine (js/retro/)
  syncHud();
  onStageRestart();
}

function leaveMap() {
  document.getElementById('wrap')?.classList.remove('on-map');
  const map = document.getElementById('map-screen');
  if (map) {
    map.hidden = true;
    map.setAttribute('aria-hidden', 'true');
  }
}

export function gotoLevel(i) {
  if (i < 0 || i >= LEVELS.length) return;
  meta.levelIndex = i;
  meta.checkpoint = null;
  meta.vanishT = 0;
  leaveMap();
  resetPlayer();
  meta.deathsThisAttempt = 0;
  const level = LEVELS[i];
  recordAttempt(level.num, (level.traps || []).map(t => t.type));
}

if (typeof window !== 'undefined') {
  window.gotoLevel = gotoLevel;
}

/** Dev-only: loads an arbitrary one-off level object that isn't part of
 * LEVELS (js/data/trapDemoLevels.js's Part 3 trap demos) — same reset as
 * resetPlayer(), minus the real-level bookkeeping (checkpoints, stageStats,
 * personal bests) that doesn't apply to a level with no save-file slot. */
export function loadDemoLevel(level) {
  meta.checkpoint = null;
  buildLevel(level);
  player.x = world.spawn.x; player.y = world.spawn.y;
  player.vx = 0; player.vy = 0;
  player.dead = false; player.particles = []; player.animT = 0;
  player.coyote = 0; player.jumpBuf = 0;
  player.springArc = false; player.springJumpWas = false;
  player.locked = false; player.hidden = false;
  meta.state = 'play'; world.chunks = []; meta.hintShown = false;
  meta.playT = 0;
  meta.titleT = 0;
}

if (typeof window !== 'undefined') {
  window.loadDemoLevel = loadDemoLevel;
}

export function advanceStage() {
  const i = meta.levelIndex;
  const shardsHere = (world.shards || []).filter(s => s.taken).length;
  addShards(i, shardsHere);
  markCleared(i);
  const timeMs = Math.round(meta.playT * (1000 / 60));
  recordClear(LEVELS[i].num, timeMs);
  const best = recordClearResult(i, timeMs, meta.deathsThisAttempt || 0);
  const outcome = { best };
  if (i === SECRET_INDEX) { outcome.result = 'win'; return outcome; }
  if (i < LEVELS.length - 1 && i + 1 !== SECRET_INDEX) {
    meta.levelIndex = i + 1;
    meta.checkpoint = null;
    outcome.result = 'level';
    return outcome;
  }
  outcome.result = 'win';
  return outcome;
}

/** Brief 2.2 "Skip stage" (10 deaths this session): unlocks the next level
 * without counting this as a real clear — no shards banked, no personal
 * best, no stageStats "clear" event. Returns false if there's nothing to
 * advance to (last level / secret), so the caller can fall back to the map. */
export function skipStage() {
  const i = meta.levelIndex;
  markSkipped(i);
  if (i === SECRET_INDEX || i >= LEVELS.length - 1 || i + 1 === SECRET_INDEX) return false;
  gotoLevel(i + 1);
  return true;
}
