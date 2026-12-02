// Shared helpers enforcing the brief's "player must never get stuck" rules.
// Any trap that makes a solid appear or move should go through here instead
// of mutating world.solids directly, so the guarantee lives in one place:
//   - before a solid appears/moves, check whether it would overlap the player
//   - push the player out along the shortest direction if possible
//   - if nothing is possible, the player dies from being crushed
//   - a solid can never be left overlapping the player
//
// (Horizontal/vertical collision order, and re-checking the ground the same
// frame a tile disappears, already hold structurally in physics.js: movers
// and collapse-state changes run before that frame's collide pass, and the
// vertical resolve is a swept prev->next check, not a same-frame-only test.
// At this game's tile/speed scale — solids move a few px/frame, the player's
// hitbox is ~23px — nothing here can tunnel through a thin solid in one step,
// so this module focuses on the actual risk: traps materializing or shoving
// geometry into the player's current position.)

import { player, world, meta } from './state.js';
import { PW, PH } from './config.js';
import { rectsHit } from './tileUtil.js';
import { addSolid } from './worldBuild.js';
import { die } from './effects.js';

function playerRect() {
  return { x: player.x, y: player.y, w: PW, h: PH };
}

/** Minimum-translation push (smallest of the 4 axis-aligned escapes) that
 * clears `a` of `b`. Both already overlapping is assumed by the caller. */
function minTranslation(a, b) {
  const pushRight = (b.x + b.w) - a.x;
  const pushLeft = (a.x + a.w) - b.x;
  const pushDown = (b.y + b.h) - a.y;
  const pushUp = (a.y + a.h) - b.y;
  const candidates = [
    { dx: pushRight, dy: 0, mag: pushRight },
    { dx: -pushLeft, dy: 0, mag: pushLeft },
    { dx: 0, dy: pushDown, mag: pushDown },
    { dx: 0, dy: -pushUp, mag: pushUp }
  ];
  candidates.sort((p, q) => p.mag - q.mag);
  return candidates[0];
}

function isBlocked(rect, exclude) {
  if (rect.x < 0 || rect.x + rect.w > world.bounds.w) return true;
  if (rect.y < 0 || rect.y + rect.h > world.bounds.h) return true;
  for (const s of world.solids) {
    if (s === exclude || s.active === false || s.decoy || s.pad) continue;
    if (rectsHit(rect, s)) return true;
  }
  return false;
}

/** Resolves an overlap between the player and `rect` (typically a trap's own
 * solid, passed as `exclude` so the push target isn't tested against itself):
 * push the player clear if there's room, otherwise crush them. Returns
 * 'clear' (no overlap to begin with), 'pushed' or 'crushed'. */
export function pushPlayerClearOf(rect, { exclude, allowCrush = true } = {}) {
  const pr = playerRect();
  if (!rectsHit(pr, rect)) return 'clear';
  const mtv = minTranslation(pr, rect);
  const trial = { x: pr.x + mtv.dx, y: pr.y + mtv.dy, w: PW, h: PH };
  if (!isBlocked(trial, exclude)) {
    player.x = trial.x;
    player.y = trial.y;
    if (mtv.dy !== 0) player.onGround = false; // let gravity re-settle, don't leave onGround stale
    return 'pushed';
  }
  if (allowCrush) { die(); return 'crushed'; }
  return 'stuck';
}

/** Adds a new solid (sliding wall arriving, slab coming to rest, a rising
 * floor's leading edge, ...) and immediately guarantees it isn't left
 * overlapping the player. */
export function spawnSolidSafely(x, y, w, h, extra) {
  const solid = addSolid(x, y, w, h, extra);
  pushPlayerClearOf(solid, { exclude: solid });
  return solid;
}

/** Moves an existing solid by at most `maxStep` px toward (targetX, targetY)
 * this call — carrying a rider standing on it along for the ride — then
 * resolves any resulting overlap against the player. Returns true once the
 * solid has arrived. */
export function stepSolidToward(solid, targetX, targetY, maxStep) {
  const dx0 = targetX - solid.x, dy0 = targetY - solid.y;
  const dist = Math.hypot(dx0, dy0);
  const prevX = solid.x, prevY = solid.y;
  if (dist <= maxStep || dist === 0) {
    solid.x = targetX; solid.y = targetY;
  } else {
    solid.x += (dx0 / dist) * maxStep;
    solid.y += (dy0 / dist) * maxStep;
  }
  const movedX = solid.x - prevX, movedY = solid.y - prevY;

  const riding = player.onGround &&
    player.x + PW > prevX && player.x < prevX + solid.w &&
    Math.abs((player.y + PH) - prevY) < 5;
  if (riding) { player.x += movedX; player.y += movedY; }

  pushPlayerClearOf(solid, { exclude: solid });
  return solid.x === targetX && solid.y === targetY;
}

// --- safety net (rule B6): if the player is ever found overlapping a solid
// for longer than ~0.25s — every legitimate path above resolves same-frame,
// so this only fires if some trap bypassed it — push them free, or failing
// that respawn at the last checkpoint and log which trap/level caused it.
const STUCK_LIMIT = 15; // ~0.25s at 60fps, in physics "f" units
let stuckFor = 0;

export function watchForStuckPlayer(f) {
  if (player.dead || player.locked) { stuckFor = 0; return; }
  const pr = playerRect();
  const culprit = world.solids.find(s => s.active !== false && !s.decoy && !s.pad && rectsHit(pr, s));
  if (!culprit) { stuckFor = 0; return; }

  stuckFor += f;
  if (stuckFor < STUCK_LIMIT) return;

  const result = pushPlayerClearOf(culprit, { exclude: culprit, allowCrush: false });
  if (result !== 'pushed') {
    console.warn('[trap-safety] player stuck in a solid — respawning at checkpoint', {
      level: meta.levelIndex, solid: { x: culprit.x, y: culprit.y, w: culprit.w, h: culprit.h }
    });
    const cp = meta.checkpoint || world.spawn;
    player.x = cp.x; player.y = cp.y; player.vx = 0; player.vy = 0;
  }
  stuckFor = 0;
}
