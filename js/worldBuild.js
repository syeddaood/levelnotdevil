// Shared object-construction helpers used by both the level loader
// (world.js) and the per-level trap implementations (traps.js). Kept in
// its own module so the two can share this code without an import cycle
// (world.js builds traps via traps.js; traps.js never imports world.js).

import { world } from './state.js';
import { SPIKE_H, TRAP_NEAR } from './config.js';
import { tileRect } from './tileUtil.js';

export function addSolid(x, y, w, h, extra) {
  const s = {
    x, y, w, h,
    floor: 'solid',
    boost: null, kick: 0, squash: 0,
    hidden: false, decoy: false, active: true,
    revealT: 0, delay: null,
    vanishNear: false, vanishT: 0, vanishing: false, vanished: false,
    startPad: false,
    ...extra
  };
  world.solids.push(s);
  return s;
}

/** Removes a solid previously added with addSolid (and any mover/crumble refs to it). */
export function removeSolid(s) {
  let i = world.solids.indexOf(s);
  if (i >= 0) world.solids.splice(i, 1);
  i = world.movers.indexOf(s);
  if (i >= 0) world.movers.splice(i, 1);
  i = (world.crumbleTiles || []).indexOf(s);
  if (i >= 0) world.crumbleTiles.splice(i, 1);
}

export function addSpikeRect(x, y, w, h, extra) {
  const sp = {
    x, y, w, h,
    ceil: false,
    invisible: false, visible: true, armed: true,
    revealAfter: 0, radius: TRAP_NEAR, phase: false,
    rise: h, popping: false,
    ...extra
  };
  world.spikes.push(sp);
  return sp;
}

export function addSpikeRow(c0, c1, row, ceil) {
  const r = tileRect(c0, c1, row, row); // r.y === row*TILE, r.h === TILE (unused here)
  return addSpikeRect(r.x, r.y, r.w, SPIKE_H, { ceil: !!ceil });
}

export function addOrb(x, y, r, extra) {
  const o = {
    x, y, r,
    axis: 'x', min: x, max: x, speed: 0, dir: 1,
    invisible: false, visible: true, armed: true,
    revealAfter: 0, radius: TRAP_NEAR, phase: false,
    ...extra
  };
  world.orbs.push(o);
  return o;
}

/** A hidden/"ghost" solid block that only becomes solid once armed. */
export function addGhostBlock(x, y, w, h, extra) {
  return addSolid(x, y, w, h, { hidden: true, active: false, ...extra });
}
