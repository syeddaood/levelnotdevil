// Shared tile<->pixel conversion helpers for the new tile-grid level data.
// Design data is authored in tile units on a 40x22.5 grid (see
// js/data/levelsData.js); TILE is the in-game pixel size of one tile
// (24px — see config.js for why).

import { TILE, SCALE } from './config.js';

/** [c0, c1] inclusive column (or row) range -> {pos, size} in game px. */
export function span(a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return { pos: lo * TILE, size: (hi - lo + 1) * TILE };
}

/** A [c0, c1, rTop, rBottom] block/plat/ceil/crumble/spike range -> px rect. */
export function tileRect(c0, c1, r0, r1) {
  const cs = span(c0, c1), rs = span(r0, r1);
  return { x: cs.pos, y: rs.pos, w: cs.size, h: rs.size };
}

/** A single [c, r] tile coordinate -> top-left px point. */
export function tilePoint(c, r) {
  return { x: c * TILE, y: r * TILE };
}

/** A design-space [x, y, w, h] rect already in tile units (traps' `zone`) -> px rect. */
export function tileZone(zone) {
  if (!zone) return null;
  const [c, r, w, h] = zone;
  return { x: c * TILE, y: r * TILE, w: w * TILE, h: h * TILE };
}

/** A design-space [x, y] point in tile units -> px point. */
export function tileXY(pt) {
  if (!pt) return null;
  return { x: pt[0] * TILE, y: pt[1] * TILE };
}

/** orbs/ghostOrbs entry [x, y, diameterSourcePx] -> {x, y, r} in game px. */
export function tileOrb([x, y, sizePx]) {
  return { x: x * TILE, y: y * TILE, r: (sizePx * SCALE) / 2 };
}

/** A `props`/`ghosts` entry [component, variant, x, y, rotation?, w?, h?] (tile
 * units) -> {x, y, w, h, rotation} in game px. w/h default to the component's
 * own size (looked up by the caller) when the entry doesn't carry them (only
 * resizable rule zones do). */
export function tileProp([, , x, y, rotation, w, h]) {
  return {
    x: x * TILE, y: y * TILE,
    w: w != null ? w * TILE : null,
    h: h != null ? h * TILE : null,
    rotation: rotation || 0
  };
}

/** Axis-aligned overlap test shared by physics and the trap-safety helpers.
 * Lives here (not physics.js) so modules on either side of that import can
 * both use it without an import cycle. */
export function rectsHit(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Shrinks a rect toward its center by `pct` on each axis — used to give a
 * hazard's DEATH check a slightly smaller box than its drawn art (the fair-
 * feel rule: hazard hitboxes ~20% smaller than what's on screen), without
 * touching the stored rect the renderer reads for the art itself. */
export function shrinkRect(r, pct) {
  const dw = r.w * pct, dh = r.h * pct;
  return { x: r.x + dw / 2, y: r.y + dh / 2, w: r.w - dw, h: r.h - dh };
}
