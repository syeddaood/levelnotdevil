// Camera for two-axis stages (wider than 40 and taller than 22 tiles, see Engine.twoAxis).
// Shared by the game (js/retro/play.js) and the stage checker (scripts/retro-check.mjs),
// so "the landing is on screen" means the same thing in both.
// One-screen, wide-only and vertical-only stages keep their own camera in play.js.

export const VIEW_W = 640, VIEW_H = 360;   // what the canvas shows, in art px (play.js ART_W / ART_H)

const LEAN = 0.1;         // look this share of the screen ahead of the way you face
const FALL_LEAD = 0.3;    // while falling, look ahead by vy * this many seconds...
const FALL_MAX = 150;     // ...up to this many art px (about 9 tiles; top fall speed is 540 px/s)

/** Where the camera wants to be (top-left, art px) for engine state S. */
export function camTarget2(S) {
  const p = S.p;
  const lean = (p.face || 1) * LEAN * VIEW_W;
  const fall = !p.grounded && p.vy > 0 && (S.g || 1) > 0 ? Math.min(FALL_MAX, p.vy * FALL_LEAD) : 0;
  return {
    x: Math.max(0, Math.min(S.cols * 16 - VIEW_W, Math.round(p.x + p.w / 2 - VIEW_W / 2 + lean))),
    y: Math.max(0, Math.min(S.rows * 16 - VIEW_H, Math.round(p.y - VIEW_H * 0.55 + fall)))
  };
}

/** One frame of camera follow: the same easing play.js uses. Mutates and returns cam. */
export function camFollow2(cam, S, dt) {
  const t = camTarget2(S);
  cam.x = Math.round(cam.x + (t.x - cam.x) * Math.min(1, dt * 8));
  cam.y = Math.round(cam.y + (t.y - cam.y) * Math.min(1, dt * 6));
  return cam;
}
