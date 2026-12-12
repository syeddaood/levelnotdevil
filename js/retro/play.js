// Runs the retro engine inside the game shell.
//
// The shell (main.js, world.js, effects.js, map, progress, hints, daily, HUD)
// stays exactly as it was. This module is the bridge:
//   - retroLoad()   builds the stage for meta.levelIndex (called by world.js resetPlayer)
//   - retroUpdate() steps the engine from the shared `keys` and reports deaths / wins
//   - it keeps the shell's `player`, `world.camera`, `world.portal`, `world.shards`
//     in game coordinates so the existing death shatter, door shutters, trail
//     particles, scroll HUD and save system keep working unchanged.
//
// Units: the engine works in 16px art tiles; the game canvas is 24px per tile, so K = 1.5.

import { Engine as E } from './engine.js';
import { camTarget2, camStart2, camFollow2 } from './camera.js';
import { RETRO_LEVELS } from './levels.js';
import { SOLUTIONS } from './solutions.js';
import { meta, player, world, keys } from '../state.js';
import { getTheme } from '../theme.js';
import { worldMeta } from '../levels.js';
import { PW, PH } from '../config.js';
import { sfxDeath, sfxJump } from '../sfx.js';

export const K = 1.5;                 // art px -> game px
export const ART_W = 640, ART_H = 360; // what the 960x540 canvas shows, in art px
export const SPRITE_CELL = 1.5;       // one sprite grid cell, in game px (sprite = 16 cells = 1 tile)

export const R = { S: null, def: null, acc: 0, camX: 0, camY: 0, ghost: null, flash: 0, events: [] };

export function retroStage(i) { return RETRO_LEVELS[i]; }

/** Daily challenge: is stage i still proven winnable with this twist? ("faster"
 * changes jump distances, so the recorded winning run must still win at 1.25x speed.
 * Mirrored controls and biting shards are always fair; see moveShardsOffRoute.) */
export function retroTwistOk(i, twistId) {
  const d = RETRO_LEVELS[i]; const sol = d && SOLUTIONS[d.id];
  if (!sol) return false;
  if (twistId !== 'faster') return true;
  return E.runScript(JSON.parse(JSON.stringify(d)), sol.solution, 40, false, { speed: 1.25 }).won;
}
export function hasRetroSolution(i) { if (meta.custom) return false; const d = RETRO_LEVELS[i]; return !!(d && SOLUTIONS[d.id]); }

function dailyOpts() {
  const id = meta.daily && meta.daily.twistId;
  return { mirror: id === 'mirrored', speed: id === 'faster' ? 1.25 : 0, shardsBite: id === 'onehit-shards' };
}

/** Build the stage at meta.levelIndex (respawning at meta.checkpoint if set). */
export function retroLoad() {
  // meta.custom: a stage from the stage builder (js/retro/builder.js) instead of a story stage
  const base = meta.custom ? meta.custom.def : RETRO_LEVELS[meta.levelIndex];
  const cp = meta.checkpoint && meta.checkpoint.cell ? meta.checkpoint.cell : null;
  // deep copy so the engine's runtime fields never leak into the shared level data
  const def = JSON.parse(JSON.stringify(base)); def._spawn = cp; def._doors = cp ? meta.checkpoint.doors : null;
  const opts = meta.custom ? {} : dailyOpts();
  if (opts.shardsBite) moveShardsOffRoute(def);
  R.def = def; R.S = E.build(def, opts); R.acc = 0; R.ghost = null; R.flash = 0; R.autoplay = null;

  const worldId = base.id === '?' ? 'void' : base.world;
  const wm = worldMeta(worldId) || {};
  world.retro = true;
  world.worldId = worldId;
  world.theme = getTheme(worldId);
  world.fx = wm.fx || null;
  world.ice = false;                    // ice is a rule zone inside the engine now
  world.bounds = { w: base.cols * E.T * K, h: base.rows * E.T * K };
  world.cameraMode = base.vertical ? 'v' : E.twoAxis(base) ? '2d' : (base.cols > 40 ? 'h' : null);
  world.shards = R.S.traps.filter(t => t.kind === 'shard').map(t => ({ taken: false, id: t.id, ref: t }));
  world.portal = null; world.fakePortals = []; world.chunks = []; world.props = [];
  world.trapRuntime = null; world.trapRuntimes = [];
  world.spawn = spawnGame(R.S);
  R.camX = camTargetX(); R.camY = camTargetY();
  syncShell();
}

/** Daily "shards bite": shards normally sit on the winning route, so move each one to
 * the nearest free cell the recorded winning run never touches, and keep the move
 * only if that run still wins with biting shards. The stage stays fair. */
function moveShardsOffRoute(def) {
  const sol = SOLUTIONS[def.id]; if (!sol) return;
  const run = E.runScript(JSON.parse(JSON.stringify(def)), sol.solution);
  const boxes = run.trail.map(([x, y]) => ({ x, y, w: E.PW, h: E.PH }));
  const probe = E.build(JSON.parse(JSON.stringify(def)));
  const offsets = [[0, -1], [0, -2], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, -3], [-2, 0], [2, 0]];
  for (const t of def.traps) {
    if (t.kind !== 'shard') continue;
    for (const [dx, dy] of offsets) {
      const c = t.at[0] + dx, r = t.at[1] + dy;
      if (E.solidAt(probe, c, r)) continue;
      const b = { x: c * E.T + 4, y: r * E.T + 3, w: 8, h: 10 };
      if (boxes.some(p => E.ov(p, b))) continue;
      t.at = [c, r]; break;
    }
  }
  const check = E.runScript(JSON.parse(JSON.stringify(def)), sol.solution, 30, false, { shardsBite: true });
  if (!check.won) def.traps = def.traps.filter(t => t.kind !== 'shard');   // last resort: no shards this run
}

// ---- coordinates ------------------------------------------------------------

function spawnGame(S) {
  const p = S.p; const cx = (p.x + p.w / 2) * K, by = (p.y + p.h) * K;
  return { x: cx - PW / 2, y: by - PH };  // shell convention: top-left of the shell's player box
}
/** Where the sprite is drawn (top-left, game px) for a player at engine position p. */
export function spriteGeom(p = R.S.p, g = R.S.g) {
  const cx = (p.x + p.w / 2) * K;
  const top = g < 0 ? p.y * K : (p.y + p.h) * K - 16 * SPRITE_CELL;
  return { x: cx - 8 * SPRITE_CELL, y: top, cell: SPRITE_CELL, flipV: g < 0 };
}
/** Sprite geometry at the respawn point (checkpoint or start): where the shatter reassembles. */
export function spawnSpriteGeom() {
  const S = R.S; if (!S) return null;
  const cell = (meta.checkpoint && meta.checkpoint.cell) || R.def.player;
  const cx = (cell[0] * E.T + E.T / 2) * K, by = (cell[1] + 1) * E.T * K;
  return { x: cx - 8 * SPRITE_CELL, y: by - 16 * SPRITE_CELL, cell: SPRITE_CELL };
}
// two-axis stages use js/retro/camera.js; everything else keeps the camera it always had
function camTargetX() { const S = R.S; if (E.twoAxis(S.def)) return camTarget2(S).x; return Math.max(0, Math.min(S.cols * E.T - ART_W, Math.round(S.p.x - ART_W * 0.42))); }
function camTargetY() { const S = R.S; if (E.twoAxis(S.def)) return camTarget2(S).y; return Math.max(0, Math.min(S.rows * E.T - ART_H, Math.round(S.p.y - ART_H * 0.55))); }

/** Door as a shell "portal" object in game px (what drawDoor / the shutter animation expect). */
export const DOOR_PX = { w: 30, h: 36 };   // a little bigger than the 24px sprite (fake doors use the same size)
export function doorPortal(x, y, ceil) {
  const { w, h } = DOOR_PX;
  return ceil ? { x: x * K - w / 2, y: y * K + h, w, h, side: 'bottom', hue: 0 }
              : { x: x * K - w / 2, y: y * K - h, w, h, hue: 0 };
}

function syncShell() {
  const S = R.S, p = S.p;
  const cx = (p.x + p.w / 2) * K, by = (p.y + p.h) * K;
  player.x = cx - PW / 2; player.y = by - PH;
  player.vx = p.vx * K / 60; player.vy = p.vy * K / 60;
  player.onGround = p.grounded; player.face = p.face;
  if (Math.abs(p.vx) > 5 && p.grounded) player.animT++;
  world.grav = S.g;
  world.camera = { x: R.camX * K, y: R.camY * K };
  // keep the shell's portal in step with a running / climbing door
  const pt = doorPortal(S.door.x, S.door.y, S.door.ceil);
  if (!world.portal) world.portal = pt;
  else if (!world.portal.closing) Object.assign(world.portal, { x: pt.x, y: pt.y, side: pt.side });
}

// ---- input ------------------------------------------------------------------

function liveInput() {
  if (player.locked) return { l: false, r: false, j: false };
  return {
    l: !!(keys.ArrowLeft || keys.a || keys.A),
    r: !!(keys.ArrowRight || keys.d || keys.D),
    j: !!(keys.ArrowUp || keys.w || keys.W || keys[' '])
  };
}

// ---- per-frame update (meta.state === 'play') ----------------------------------

/** Steps the engine for `dt` seconds. Calls cb.die(cause) / cb.win() / cb.msg(text). */
export function retroUpdate(dt, cb) {
  const S = R.S; if (!S) return;
  R.acc += dt;
  while (R.acc >= E.DT) {
    R.acc -= E.DT;
    E.step(S, R.autoplay ? R.autoplay.next() : liveInput());
    if (R.autoplay) R.autoplay.observe();
    for (const ev of S.events) {
      if (ev.type === 'shard') {
        const s = world.shards.find(s => s.id === ev.id); if (s) s.taken = true;
        cb.shard && cb.shard();
      }
      if (ev.type === 'jump' && !R.autoplay) sfxJump();
      if (ev.type === 'checkpoint' && S.checkpoint) {
        const c = S.checkpoint; meta.checkpoint = { cell: c, doors: S.checkpointDoors, x: (c[0] + 0.5) * E.T * K - PW / 2, y: (c[1] + 1) * E.T * K - PH };
        cb.msg && cb.msg('CHECKPOINT', 800);
      }
      if (ev.type === 'rule' || ev.type === 'flip') R.flash = 0.15;
      if (ev.type === 'zap' || ev.type === 'boom') R.flash = 0.06;      // lightning, a mortar blast
      if (ev.type === 'locked') cb.msg && cb.msg('LOCKED. FIND THE KEY.', 900);
      if (ev.type === 'warp') {
        R.flash = 0.1;
        const t = S.traps.find(t => t.id === ev.id);
        if (t && t.kind === 'doorWarp') cb.msg && cb.msg('HA! ALMOST.', 900);
      }
    }
    if (S.dead) { R.acc = 0; if (!R.autoplay) sfxDeath(); cb.die(causeRect(S)); break; }
    if (S.won) { R.acc = 0; cb.win(); break; }
  }
  R.flash = Math.max(0, R.flash - dt);
  followCamera(dt);
  syncShell();
}

function followCamera(dt) {
  if (E.twoAxis(R.S.def)) { R.cam2 = camFollow2(R.cam2 || {}, R.S, dt); R.camX = R.cam2.x; R.camY = R.cam2.y; return; }
  R.camX += (camTargetX() - R.camX) * Math.min(1, dt * 8); R.camX = Math.round(R.camX);
  R.camY += (camTargetY() - R.camY) * Math.min(1, dt * 6); R.camY = Math.round(R.camY);
}

/** What killed the player, as a game-px rect/circle for the shell's death flash. */
function causeRect(S) {
  const k = S.killer; if (!k) return null;
  const t = S.traps.find(t => t.id === k.by);
  let b = null;
  if (t && t.box) b = t.box; else if (t && t.rect) b = t.rect;
  else if (t && t.pos) return { x: t.pos.x * K, y: t.pos.y * K, r: (t.rad || 8) * K };
  else if (t && t.at) b = { x: t.at[0] * E.T, y: (t.at[1] - 1) * E.T, w: E.T, h: E.T * 2 };
  if (!b) { const p = S.p; b = { x: p.x - 2, y: p.y - 2, w: p.w + 4, h: p.h + 4 }; }
  return { x: b.x * K, y: b.y * K, w: b.w * K, h: b.h * K };
}

// ---- "Show me": replays the recorded winning run as a ghost -------------------

export function retroStartShowMe() {
  if (meta.custom) return false;
  const base = RETRO_LEVELS[meta.levelIndex]; const sol = SOLUTIONS[base.id];
  if (!sol) return false;
  const def = JSON.parse(JSON.stringify(base));
  const S = E.build(def);
  R.ghost = { S, sp: E.scriptPlayer(S, sol.solution), acc: 0, endT: 0 };
  player.hidden = true; player.locked = true;
  return true;
}

/** Advances the ghost; returns false when the replay is over. */
export function retroTickShowMe(dt) {
  const gh = R.ghost; if (!gh) return false;
  gh.acc += dt;
  while (gh.acc >= E.DT) {
    gh.acc -= E.DT;
    if (gh.S.won || gh.S.dead) { gh.endT += E.DT; if (gh.endT > 0.8) { stopShowMe(); return false; } continue; }
    E.step(gh.S, gh.sp.next()); gh.sp.observe();
    if (gh.S.time > (E.twoAxis(gh.S.def) ? 90 : 40)) { stopShowMe(); return false; }
  }
  const S = gh.S;
  if (E.twoAxis(S.def)) { gh.cam = camFollow2(gh.cam || Object.assign(camStart2(S), { fx: R.camX, fy: R.camY }), S, dt); R.camX = gh.cam.x; R.camY = gh.cam.y; }   // the replay glides from where the view was
  else {
    R.camX += (Math.max(0, Math.min(S.cols * E.T - ART_W, S.p.x - ART_W * 0.42)) - R.camX) * Math.min(1, dt * 8);
    R.camY += (Math.max(0, Math.min(S.rows * E.T - ART_H, S.p.y - ART_H * 0.55)) - R.camY) * Math.min(1, dt * 6);
  }
  world.camera = { x: R.camX * K, y: R.camY * K };
  return true;
}

export function stopShowMe() {
  R.ghost = null; player.hidden = false; player.locked = false;
  if (R.S) { R.cam2 = null; R.camX = camTargetX(); R.camY = camTargetY(); syncShell(); }
}

/** For tests: drive the live stage with any input script (see engine scriptPlayer). */
export function retroAutoplayScript(script) { if (!R.S) return false; R.autoplay = E.scriptPlayer(R.S, script); return true; }

/** For tests / Playwright: drive the live stage with its recorded winning run. */
export function retroAutoplay() {
  const base = RETRO_LEVELS[meta.levelIndex]; const sol = SOLUTIONS[base.id];
  if (!sol || !R.S) return false;
  const sp = E.scriptPlayer(R.S, sol.solution);
  R.autoplay = sp;
  return true;
}
