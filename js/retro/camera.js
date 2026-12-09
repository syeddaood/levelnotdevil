// Camera for two-axis stages (wider than 40 and taller than 22 tiles, see Engine.twoAxis).
// Shared by the game (js/retro/play.js) and the stage checker (scripts/stage-layout-checks.mjs),
// so "the landing is on screen" means the same thing in both.
// One-screen, wide-only and vertical-only stages keep their own camera in play.js.
//
// A calm platformer camera: it holds still while the player moves inside a box around the
// middle of the screen, and only follows once they leave it.
//  - sideways: a band DEAD_X wide either side of the centre, no lean, so turning around
//    never moves the view;
//  - up/down: the view is pinned to the last floor the player stood on, so jumping doesn't
//    move it. It follows when they land more than a tile higher or lower, rise more than DEAD_UP above that
//    floor, or drop more than DEAD_DOWN below it (then it looks ahead down the fall).

export const VIEW_W = 640, VIEW_H = 360;   // what the canvas shows, in art px (play.js ART_W / ART_H)

const DEAD_X = 40;        // px either side of the centre the player can move without the view moving
const DEAD_UP = 72;       // px above the last floor before the view follows (a full jump is ~56)
const DEAD_DOWN = 24;     // px below the last floor before the view follows a drop
const FALL_LEAD = 0.25;   // while falling below the last floor, look ahead by vy * this many seconds...
const FALL_MAX = 120;     // ...up to this many art px (top fall speed is 540 px/s)
const EASE_X = 5, EASE_Y = 4;   // per-second easing toward the target
const ROW = 0.55;         // the floor line sits this far down the screen
const STEP = 20;          // landing less than this many px above/below the last floor (one tile step) doesn't move the view

function clampX(S, x) { return Math.max(0, Math.min(S.cols * 16 - VIEW_W, x)); }
function clampY(S, y) { return Math.max(0, Math.min(S.rows * 16 - VIEW_H, y)); }

/** Where the camera sits when the player is standing still at their current spot (top-left, art px).
 * Used for the first frame of a stage and of every respawn. */
export function camTarget2(S) {
  const p = S.p;
  return { x: Math.round(clampX(S, p.x + p.w / 2 - VIEW_W / 2)), y: Math.round(clampY(S, p.y - VIEW_H * ROW)) };
}

/** A fresh camera for engine state S, at rest on the player. */
export function camStart2(S) {
  const t = camTarget2(S), p = S.p;
  return { S, x: t.x, y: t.y, fx: t.x, fy: t.y, focusX: p.x + p.w / 2, floorY: p.y };
}

/** One frame of camera follow. Mutates and returns cam (cam.x / cam.y are the rounded view). */
export function camFollow2(cam, S, dt) {
  if (cam.S !== S || cam.focusX === undefined) Object.assign(cam, camStart2(S));
  const p = S.p, px = p.x + p.w / 2;
  // sideways dead zone
  if (px > cam.focusX + DEAD_X) cam.focusX = px - DEAD_X;
  else if (px < cam.focusX - DEAD_X) cam.focusX = px + DEAD_X;
  // up/down: pinned to the last floor
  const down = (S.g || 1) > 0;
  if (p.grounded) { if (Math.abs(p.y - cam.floorY) > STEP) cam.floorY = p.y; }
  else if (p.y < cam.floorY - DEAD_UP) cam.floorY = p.y + DEAD_UP;
  else if (p.y > cam.floorY + DEAD_DOWN) cam.floorY = p.y - DEAD_DOWN;
  const falling = !p.grounded && down && p.vy > 0 && p.y >= cam.floorY + DEAD_DOWN;   // a real drop, not a hop down a step
  const lead = falling ? Math.min(FALL_MAX, p.vy * FALL_LEAD) : 0;
  const tx = clampX(S, cam.focusX - VIEW_W / 2), ty = clampY(S, cam.floorY - VIEW_H * ROW + lead);
  cam.fx += (tx - cam.fx) * Math.min(1, dt * EASE_X);
  cam.fy += (ty - cam.fy) * Math.min(1, dt * EASE_Y);
  cam.x = Math.round(cam.fx); cam.y = Math.round(cam.fy);
  return cam;
}
