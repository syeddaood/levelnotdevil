// The per-level traps, registered by `trap.type`. A factory gets the full
// level record and its own trap def, and returns either null (purely
// ambient — ghosts/props/geometry already do the work) or
// { update(f), draw(ctx,theme) }. Called from world.js/physics.js/render.js.
//
// Several of the brief's "rule zone" traps (mirror/gravity/forced-jump/
// freeze) and all portal warps are intentionally no-ops here: their whole
// effect is the ambient ANY-zone-prop / ANY-portal-prop handling in
// physics.js, driven by `level.props`, so the same mechanic works whether or
// not a given level also names a dedicated trap for it (see e.g. 4-9, which
// has two Gravity zones but no gravity_zone trap at all).
//
// Rebuilt every time a level (re)loads — see world.js buildLevel() — so no
// trap state ever carries over between attempts (brief rule B5).

import { W, H, TILE, PW, PH, DOOR_W, DOOR_H, G, PAD_BOOST } from './config.js';
import { player, world, meta } from './state.js';
import { rectsHit } from './tileUtil.js';
import { die } from './effects.js';
import { showMsg } from './ui.js';
import { tileRect, tileZone, tileXY, tileOrb, tilePoint } from './tileUtil.js';
import { addSolid, removeSolid, addSpikeRow, addOrb, makePortal } from './worldBuild.js';
import { propAt, springProp } from './props.js';
import { pushPlayerClearOf, spawnSolidSafely, stepSolidToward } from './trapSafety.js';

const REGISTRY = {};

export function registerTrap(type, factory) {
  REGISTRY[type] = factory;
}

export function createTrapFrom(level, def) {
  if (!def) return null;
  const factory = REGISTRY[def.type];
  if (!factory) return null;
  return factory(level, def);
}

export function createTrap(level) {
  return createTrapFrom(level, level.trap);
}

// ------------------------------------------------------------- helpers ----

function pr() {
  return { x: player.x, y: player.y, w: PW, h: PH };
}

/** Reports true exactly once, the first frame the player's hitbox overlaps zonePx. */
function onEnter(zonePx) {
  let inside = false, fired = false;
  return () => {
    const hit = rectsHit(pr(), zonePx);
    const just = hit && !inside && !fired;
    inside = hit;
    if (just) fired = true;
    return just;
  };
}

/** Finds the ambient floor/plat solid spanning zonePx's column range at
 * zonePx's row, and carves a zonePx-wide hole out of it (leaving solids on
 * either side intact). Returns the carved rect. A few levels author the
 * collapsing section as open air — only `props`/`ghosts` describe the tell
 * and its sprung state, with no matching block/plat in the level geometry
 * at all (e.g. 1-3 FAKE PLATFORM's floating platform, 1-4 RUN's 28-tile
 * gap) — so when nothing is found to carve from, synthesize the floor
 * instead of leaving the "trap" as empty air the whole time. Its top row is
 * always zone row + 1 tile (every other trap here already follows that
 * convention: the zone starts one tile above the floor it describes). */
function carveFloor(zonePx) {
  const idx = world.solids.findIndex(s =>
    !s.ceiling && !s.pad && !s.decoy && !s.collapse &&
    s.x <= zonePx.x + 2 && s.x + s.w >= zonePx.x + zonePx.w - 2 &&
    s.y <= zonePx.y + TILE && s.y + s.h >= zonePx.y + TILE);
  if (idx < 0) {
    const y = zonePx.y + TILE;
    // A single tile deep, same as every authored "plats" entry — NOT down
    // to the bottom of the level. 1-3 FAKE PLATFORM's floating deck sits
    // well above the level's own ground floor on purpose: the "low road"
    // underneath it, over the real spikes, needs that headroom to exist as
    // a path at all. A thick synthesized slab would reach down far enough
    // to clip a standing player's head and wall the low road off entirely.
    return { x: zonePx.x, y, w: zonePx.w, h: TILE };
  }
  const s = world.solids[idx];
  removeSolid(s);
  const x0 = zonePx.x, x1 = zonePx.x + zonePx.w;
  if (x0 - s.x > 1) addSolid(s.x, s.y, x0 - s.x, s.h, {});
  if (s.x + s.w - x1 > 1) addSolid(x1, s.y, s.x + s.w - x1, s.h, {});
  return { x: x0, y: s.y, w: x1 - x0, h: s.h };
}

/** Same idea, but one collapse solid per tile column instead of one wide
 * solid — so each tile starts its own stand-on countdown independently
 * (collapsing_run's "keep moving" feel, stop_and_drop's whole-row drop). */
function carveFloorPerTile(zonePx, { delay = 24, mode = 'stand' } = {}) {
  const hole = carveFloor(zonePx);
  if (!hole) return [];
  const n = Math.max(1, Math.round(hole.w / TILE));
  const tiles = [];
  for (let i = 0; i < n; i++) {
    tiles.push(addSolid(hole.x + i * TILE, hole.y, TILE, hole.h, {
      collapse: true, collapseMode: mode, collapseState: 'idle', collapseT: 0, collapseDelay: delay
    }));
  }
  return tiles;
}

/** A trap's own `def.ghosts` list of [component,'State=Active',x,y,rotation]
 * tuples, all on one row, collapsed into a single spike-row spec. */
function spikesFromGhosts(ghosts) {
  const xs = ghosts.map(g => g[2]);
  const c0 = Math.min(...xs), c1 = Math.max(...xs);
  const row = ghosts[0][3];
  const ceil = ghosts[0][4] === 180;
  return { c0, c1, row, ceil };
}

/** A hidden-until-popped spike row (brief: idle tell is 3 dark slits, drawn
 * separately by props.js; this stays invisible until it springs). */
function popSpikesAt(c0, c1, row, ceil) {
  const sp = addSpikeRow(c0, c1, row, ceil);
  Object.assign(sp, { popTrigger: true, popping: false, visible: false, armed: false, rise: 0 });
  return sp;
}

/** The raw (unconverted) `level.props` entry of `component` nearest to tile-x
 * `nearX` — used to pair a trap's `ghosts` end state back to the specific
 * prop instance it started from (e.g. which of two slabs is "the first"). */
function nearestLevelProp(level, component, nearX) {
  const list = (level.props || []).filter(p => p[0] === component);
  if (!list.length) return null;
  return list.reduce((a, b) => Math.abs(b[2] - nearX) < Math.abs(a[2] - nearX) ? b : a);
}

/** Smoothly relocates the exit door from its current spot to `def.params.to`
 * once the player enters `def.zone`, then leaves it there as the real exit —
 * shared by runaway_door (new shape)/climbing_door/runaway_door_back. */
function glideDoorTo(def, onArrive) {
  const [tc, trow] = def.params.to;
  const target = makePortal(tc, trow, {});
  const enter = onEnter(tileZone(def.zone));
  let moving = false, arrived = false;
  def._state = 'idle (tell)';
  return {
    update(f) {
      if (!world.portal) return;
      if (!moving) {
        if (enter()) { moving = true; def._state = 'moving'; showMsg('IT MOVES?!', 800); }
        return;
      }
      if (arrived) return;
      const dx = target.x - world.portal.x, dy = target.y - world.portal.y;
      const dist = Math.hypot(dx, dy);
      const step = 2.6 * f;
      if (dist <= step || dist === 0) {
        world.portal.x = target.x; world.portal.y = target.y; world.portal.side = target.side;
        arrived = true;
        def._state = 'arrived (now the exit)';
        meta.shake = Math.max(meta.shake, 5);
        if (onArrive) onArrive();
      } else {
        world.portal.x += (dx / dist) * step;
        world.portal.y += (dy / dist) * step;
      }
    }
  };
}

const SLAB_W = 3 * TILE, SLAB_H = 2 * TILE; // trap-components.json slab: 96x64 src px

/** falling_slab / delayed_slab: one or two slabs drop from their idle `props`
 * position to their `ghosts` rest position when the player enters the zone;
 * the second (if any) can wait `delaySeconds` longer. Shared because both
 * are the same mechanic with a different timing. */
function fallingSlabFactory(delaySeconds) {
  return (level, def) => {
    const zone = tileZone(def.zone);
    const bodies = (def.ghosts || []).map(g => {
      const startProp = nearestLevelProp(level, 'slab', g[2]);
      const sx = (startProp ? startProp[2] : g[2]) * TILE;
      const sy = (startProp ? startProp[3] : g[3] - 10) * TILE;
      return { x: sx, y: sy, gx: g[2] * TILE, gy: g[3] * TILE, vy: 0, falling: false, landed: false, triggerAt: 0 };
    });
    const enter = onEnter(zone);
    const delayF = Math.round((delaySeconds || 0) * 60);
    let t = 0, triggered = false;
    def._state = 'idle (tell)';
    return {
      update(f) {
        t += f;
        if (!triggered && enter()) {
          triggered = true;
          if (bodies[0]) bodies[0].falling = true;
          if (bodies[1]) bodies[1].triggerAt = t + delayF;
          meta.shake = Math.max(meta.shake, 4);
        }
        bodies.forEach((b, i) => {
          if (b.landed) return;
          if (!b.falling) {
            if (triggered && i > 0 && t >= b.triggerAt) b.falling = true;
            return;
          }
          b.vy += G * f;
          b.y += b.vy * f;
          const box = { x: b.x, y: b.y, w: SLAB_W, h: SLAB_H };
          if (rectsHit(pr(), box)) die(box);
          if (b.y >= b.gy) {
            b.landed = true;
            spawnSolidSafely(b.x, b.gy, SLAB_W, SLAB_H, {});
            meta.shake = Math.max(meta.shake, 8);
          }
        });
        if (bodies.every(b => b.landed)) def._state = 'landed (all)';
        else if (bodies.some(b => b.falling)) def._state = `falling (${bodies.filter(b => b.falling && !b.landed).length})`;
      },
      draw(ctx, th) {
        bodies.forEach(b => {
          if (b.landed || !b.falling) return;
          ctx.fillStyle = th['actor/hazard'];
          ctx.fillRect(b.x, b.y, SLAB_W, SLAB_H);
        });
      }
    };
  };
}

// ----------------------------------------------------- Door 1 · The Floor --
// fakeFloor family: looks like ordinary ground (props.js draws the hairline
// crack tell); carveFloor() swaps in a collapse-on-stand solid underneath.

function fakeFloorTrap(delay) {
  return (level, def) => {
    const zone = tileZone(def.zone);
    const hole = carveFloor(zone);
    let solid = null;
    if (hole) {
      solid = addSolid(hole.x, hole.y, hole.w, hole.h, {
        collapse: true, collapseMode: 'stand', collapseState: 'idle', collapseT: 0, collapseDelay: delay
      });
    }
    (def.ghostSpikes || []).forEach(([c0, c1, row]) => addSpikeRow(c0, c1, row, false));
    def._state = solid ? 'tile: idle' : 'static (no matching floor found!)';
    if (!solid) return null;
    return { update() { def._state = 'tile: ' + solid.collapseState; } };
  };
}
registerTrap('fake_floor', fakeFloorTrap(14));
registerTrap('fake_landing', fakeFloorTrap(14));
registerTrap('fake_platform', fakeFloorTrap(14));

registerTrap('collapsing_run', (level, def) => {
  const zone = tileZone(def.zone);
  const delay = Math.round(((def.params && def.params.dropDelay) || 0.3) * 60);
  const tiles = carveFloorPerTile(zone, { delay, mode: 'stand' });
  def._state = tiles.length ? `${tiles.length} tiles: idle` : 'static (no matching floor found!)';
  if (!tiles.length) return null;
  return {
    update() {
      const fallen = tiles.filter(t => t.collapseState === 'fallen').length;
      const warn = tiles.filter(t => t.collapseState === 'warn').length;
      def._state = `${tiles.length} tiles: ${fallen} fallen, ${warn} warning`;
    }
  };
});

registerTrap('stop_and_drop', (level, def) => {
  const zone = tileZone(def.zone);
  const limit = ((def.params && def.params.stillSeconds) || 1) * 60;
  let stillT = 0, dropped = false;
  def._state = 'idle';
  return {
    update(f) {
      if (dropped) return;
      const inZone = rectsHit(pr(), zone);
      const still = inZone && player.onGround && Math.abs(player.vx) < 0.2;
      if (still) {
        stillT += f;
        if (stillT > limit) { dropped = true; def._state = 'DROPPED'; carveFloorPerTile(zone, { delay: 10, mode: 'stand' }); }
        else def._state = `standing still ${(stillT / 60).toFixed(1)}s/${(limit / 60).toFixed(1)}s`;
      } else {
        stillT = 0;
        def._state = 'idle';
      }
    },
    draw(ctx, th) {
      if (dropped || stillT < limit * 0.4) return;
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, (stillT / limit) * 0.5);
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
      ctx.restore();
    }
  };
});

// ------------------------------------------------------------ Door 2 · The Door --

registerTrap('runaway_door', (level, def) => {
  if (def.params && def.params.to) return glideDoorTo(def, () => springProp('runawayDoor', def.params.to[0], def.params.to[1]));
  // Hell Gate reuse (old shape): one close approach relocates the door once;
  // the second approach is the real thing.
  const g = tileXY(def.ghostGoal);
  const ox = Math.max(0, (TILE - DOOR_W) / 2);
  world.trollPos = { x: g.x + ox, y: g.y - DOOR_H, side: 'top' };
  world.trollLeft = 1;
  def._state = 'armed (1 troll left)';
  return null;
});

registerTrap('climbing_door', (level, def) =>
  glideDoorTo(def, () => springProp('runawayDoor', def.params.to[0], def.params.to[1])));

registerTrap('runaway_door_back', (level, def) =>
  glideDoorTo(def, () => springProp('runawayDoor', def.params.to[0], def.params.to[1])));

registerTrap('fake_door', (level, def) => { def._state = 'static (decoy bites on contact)'; return null; }); // ambient `props` (fakeDoor) already builds world.fakePortals

registerTrap('door_drop', (level, def) => {
  const [lc, lrow] = def.params.landsAt;
  const zone = tileZone(def.zone);
  const target = makePortal(lc, lrow, {});
  const enter = onEnter(zone);
  const state = { y: zone.y, vy: 0, falling: false, landed: false };
  def._state = 'no door yet';
  return {
    update(f) {
      if (state.landed) return;
      if (!state.falling) {
        if (enter()) { state.falling = true; def._state = 'falling'; meta.shake = Math.max(meta.shake, 4); }
        return;
      }
      state.vy += G * f;
      state.y += state.vy * f;
      const box = { x: target.x, y: state.y, w: target.w, h: target.h };
      if (rectsHit(pr(), box)) die(box);
      if (state.y >= target.y) {
        state.landed = true;
        world.portal = target;
        def._state = 'landed (now the exit)';
        meta.shake = Math.max(meta.shake, 8);
      }
    },
    draw(ctx, th) {
      if (state.landed || !state.falling) return;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = th['actor/goal'];
      ctx.fillRect(target.x, state.y, target.w, target.h);
      ctx.restore();
    }
  };
});

// ------------------------------------------------------------- Door 3 · Pop-up --

registerTrap('popup_spikes', (level, def) => {
  const zone = tileZone(def.zone);
  const { c0, c1, row, ceil } = def.ghostSpikes
    ? { c0: def.ghostSpikes[0][0], c1: def.ghostSpikes[0][1], row: def.ghostSpikes[0][2], ceil: false }
    : spikesFromGhosts(def.ghosts);
  const sp = popSpikesAt(c0, c1, row, ceil);
  const enter = onEnter(zone);
  def._state = 'idle (hidden)';
  return { update() { if (enter() && !sp.popping) { sp.popping = true; def._state = 'SPRUNG'; } } };
});

registerTrap('popup_landing', (level, def) => {
  const { c0, c1, row, ceil } = spikesFromGhosts(def.ghosts);
  const sp = popSpikesAt(c0, c1, row, ceil);
  const enter = onEnter(tileZone(def.zone));
  def._state = 'idle (hidden)';
  return { update() { if (enter() && !sp.popping) { sp.popping = true; def._state = 'SPRUNG'; } } };
});

registerTrap('popup_ceiling', (level, def) => {
  const { c0, c1, row, ceil } = spikesFromGhosts(def.ghosts);
  const sp = popSpikesAt(c0, c1, row, ceil);
  const enter = onEnter(tileZone(def.zone));
  def._state = 'idle (hidden)';
  return { update() { if (enter() && !sp.popping) { sp.popping = true; def._state = 'SPRUNG'; } } };
});

registerTrap('popup_chase', (level, def) => {
  const { c0, c1, row } = spikesFromGhosts(def.ghosts);
  const sps = [];
  for (let c = c0; c <= c1; c++) sps.push(popSpikesAt(c, c, row, false));
  const triggered = new Set();
  def._state = 'idle (hidden)';
  return {
    update() {
      const playerCol = Math.floor((player.x + PW / 2) / TILE);
      sps.forEach((sp, i) => {
        const col = c0 + i;
        if (!triggered.has(i) && col <= playerCol - 1) { triggered.add(i); sp.popping = true; }
      });
      if (triggered.size) def._state = `chasing (${triggered.size}/${sps.length} up)`;
    }
  };
});

registerTrap('popup_reverse', (level, def) => {
  const zone = tileZone(def.zone);
  const { c0, c1, row } = spikesFromGhosts(def.ghosts);
  const sp = popSpikesAt(c0, c1, row, false);
  const enter = onEnter(zone);
  const floorSpike = world.spikes.find(s => !s.popTrigger && !s.pulse && !s.ceil);
  def._state = 'idle (floor spikes visible)';
  return {
    update() {
      if (enter() && !sp.popping) { sp.popping = true; if (floorSpike) floorSpike.armed = false; def._state = 'SWAPPED (ceiling up, floor sinking)'; }
      if (floorSpike && !floorSpike.armed) floorSpike.rise = Math.max(0, floorSpike.rise - 3);
    }
  };
});

// --------------------------------------------------------- Door 4 · From Above --

registerTrap('falling_slab', fallingSlabFactory(0));
registerTrap('delayed_slab', (level, def) => fallingSlabFactory((def.params && def.params.secondDelay) || 0.8)(level, def));

registerTrap('spike_ball_drop', (level, def) => {
  const g = def.ghosts[0];
  const startProp = nearestLevelProp(level, 'spikeBall', g[2]);
  const r = 15; // trap-components.json spikeBall: 40x40 src px, scaled
  const sx = (startProp ? startProp[2] : g[2]) * TILE + r;
  const sy = (startProp ? startProp[3] : g[3]) * TILE + r;
  const ball = addOrb(sx, sy, r, {
    invisible: true, phase: false, radius: 0, revealAfter: 999999, visible: false, armed: false, vy: 0, falling: false
  });
  const lowShard = world.shards.reduce((a, b) => (b.y > a.y ? b : a), world.shards[0]);
  def._state = 'idle (hanging, shard not taken)';
  if (lowShard) {
    lowShard.onTake = () => {
      ball.visible = true; ball.armed = true; ball.falling = true;
      def._state = 'DROPPING';
      if (startProp) springProp('spikeBall', startProp[2], startProp[3]);
    };
  }
  return {
    update(f) {
      if (!ball.falling) return;
      ball.vy += G * f;
      ball.y += ball.vy * f;
      if (ball.y > H + 60) { ball.falling = false; def._state = 'off-screen'; }
    }
  };
});

registerTrap('flame_jets', (level, def) => {
  const period = ((def.params && def.params.interval) || 1.5) * 60;
  const pts = (level.props || []).filter(p => p[0] === 'flameJet').map(p => ({ x: p[2] * TILE + TILE / 2, y: p[3] * TILE }));
  if (!pts.length) return null;
  const ceilY = Math.min(...pts.map(p => p.y)) - TILE * 3;
  const beats = pts.map((_, i) => i * period);
  beats[beats.length - 1] -= period / 2; // the last one fires half a beat early
  const jets = pts.map((p, i) => ({ x: p.x, topY: ceilY, botY: p.y, r: TILE * 0.3, beat: beats[i] }));
  let t = 0;
  const loop = period * pts.length;
  def._state = 'cycling (ambient timer)';
  return {
    update(f) {
      t += f;
      const cyc = t % loop;
      jets.forEach(j => {
        let d = cyc - j.beat;
        if (d < 0) d += loop;
        let ext = 0;
        if (d < 10) ext = d / 10;
        else if (d < 22) ext = 1;
        else if (d < 32) ext = 1 - (d - 22) / 10;
        j.ext = Math.max(0, Math.min(1, ext));
        if (j.ext > 0.05) {
          const rect = { x: j.x - j.r, y: j.topY, w: j.r * 2, h: (j.botY - j.topY) * j.ext };
          if (rectsHit(pr(), rect)) die(rect);
        }
      });
    },
    draw(ctx, th) {
      jets.forEach(j => {
        if (!j.ext) return;
        ctx.fillStyle = th['actor/hazard'];
        ctx.fillRect(j.x - j.r * 0.6, j.topY, j.r * 1.2, (j.botY - j.topY) * j.ext);
      });
    }
  };
});

registerTrap('rising_floor', (level, def) => {
  const [c0, c1, r0, r1] = def.ghostBlocks[0];
  const rect = tileRect(c0, c1, r0, r1);
  const zone = tileZone(def.zone);
  const enter = onEnter(zone);
  const rate = TILE / 70;
  let floor = null, rising = false;
  def._state = 'idle';
  return {
    update(f) {
      if (!rising) {
        if (enter()) {
          rising = true;
          floor = spawnSolidSafely(rect.x, rect.y + rect.h - 4, rect.w, 4, {});
          def._state = 'rising';
          meta.shake = Math.max(meta.shake, 3);
        }
        return;
      }
      if (floor.y <= rect.y) { def._state = 'risen (sealed)'; return; }
      const dy = Math.min(rate * f, floor.y - rect.y);
      const prevY = floor.y;
      floor.y -= dy;
      floor.h += dy;
      const riding = player.onGround && player.x + PW > floor.x && player.x < floor.x + floor.w &&
        Math.abs((player.y + PH) - prevY) < 5;
      if (riding) player.y -= dy;
      pushPlayerClearOf(floor, { exclude: floor });
    }
  };
});

// ----------------------------------------------------------- Door 5 · Springs --

registerTrap('dropping_spikes', (level, def) => {
  const zone = tileZone(def.zone);
  const rows = (level.spikesDown || []).map(([c0, c1, row]) =>
    world.spikes.find(sp => sp.ceil && Math.abs(sp.y - row * TILE) < 2 && Math.abs(sp.x - Math.min(c0, c1) * TILE) < 2));
  const dropPer = TILE * 2;
  const cap = zone.y + zone.h + TILE * 6;
  def._state = 'armed (bounce the pad)';
  world.pads.forEach(p => {
    p.onBounce = () => {
      rows.forEach(sp => { if (sp && sp.y + dropPer <= cap) sp.y += dropPer; });
      def._state = 'DROPPED 2 tiles';
      meta.shake = Math.max(meta.shake, 4);
    };
  });
  return null;
});

registerTrap('sideways_pad', (level, def) => {
  const pad = world.pads[1];
  if (pad) { pad.kick = 6.5; pad.boost = pad.boost * 0.7; }
  def._state = 'static (kicks sideways on bounce)';
  return null;
});

registerTrap('runaway_pad', (level, def) => {
  const zone = tileZone(def.zone);
  const pad = world.pads.find(p => Math.abs(p.x - zone.x) < TILE * 2 && Math.abs(p.y - (zone.y + zone.h)) < TILE * 3) || world.pads[1];
  if (!pad) return null;
  const targetX = pad.x - TILE * 3;
  let sliding = false;
  def._state = 'idle';
  pad.onBounce = () => { sliding = true; def._state = 'sliding away'; };
  return {
    update(f) {
      if (!sliding) return;
      pad.x = Math.max(targetX, pad.x - 1.6 * f);
      if (pad.x <= targetX) def._state = 'stopped';
    }
  };
});

registerTrap('mimic_pad', (level, def) => {
  const propEntry = (level.props || []).find(p => p[0] === 'mimicPad');
  const [x, y] = propEntry ? [propEntry[2], propEntry[3]] : [def.zone[0] + def.zone[2] / 2, def.zone[1] + def.zone[3]];
  const pad = addSolid(x * TILE, y * TILE - 2, TILE, TILE * 0.3 + 2, { pad: true, boost: PAD_BOOST, kick: 0, mimic: true });
  // world.pads is a separate draw-list the render loop pulls bounce pads
  // from (world.solids skips anything pad:true, expecting it there) — a pad
  // built straight from addSolid like this one needs adding to both, same
  // as buildPads() does for ordinary pads, or it bites invisibly.
  world.pads.push(pad);
  def._state = 'static (bites on contact)';
  return null;
});

registerTrap('forced_bounce', (level, def) => { def._state = 'ambient (Forced-jump zone under ceiling spikes)'; return null; }); // + ordinary floor/ceiling-spikes geometry

// ------------------------------------------------------------- Door 6 · Warps --

registerTrap('warp_exit_spike', (level, def) => { def._state = 'ambient portal (spike waits past exit)'; return null; });
registerTrap('warp_momentum', (level, def) => { def._state = 'ambient portal (preserves velocity)'; return null; });
registerTrap('warp_loop', (level, def) => { def._state = 'ambient portal (loops to start)'; return null; });

registerTrap('warp_bad', (level, def) => {
  ((def.params && def.params.pairs) || []).forEach(([inStr, outStr]) => {
    const inM = /in@([\d.]+),\s*([\d.]+)/.exec(inStr);
    const outM = /out@([\d.]+),\s*([\d.]+)/.exec(outStr);
    if (!inM || !outM) return;
    const inP = propAt('portal', parseFloat(inM[1]), parseFloat(inM[2]));
    const outP = propAt('portal', parseFloat(outM[1]), parseFloat(outM[2]));
    if (inP && outP) inP.pairTo = outP;
  });
  def._state = 'static (Bad out drops you in acid)';
  return null;
});

registerTrap('door_warp', (level, def) => {
  const [gc, grow] = def.ghostGoal;
  let warped = false;
  def._state = 'armed (door sends you back)';
  if (world.portal) {
    world.portal.onEnter = () => {
      if (warped) return false;
      warped = true;
      const np = makePortal(gc, grow, {});
      player.x = np.x + np.w / 2 - PW / 2;
      player.y = np.y + np.h - PH - 2;
      Object.assign(world.portal, np);
      def._state = 'warped (real exit revealed)';
      meta.shake = Math.max(meta.shake, 8);
      showMsg('RIGHT BACK AT YOU', 1000);
      return true;
    };
  }
  return null;
});

// ---------------------------------------------------------- Door 7 · Controls --
// Mirror/Freeze rule-zone traps are ambient-only (physics.js, from level.props).

registerTrap('mirror_zone', (level, def) => { def._state = 'ambient (swaps left/right in zone)'; return null; });
registerTrap('mirror_edge', (level, def) => { def._state = 'ambient (mirror zone, see physics.js)'; return null; });
registerTrap('mirror_ice', (level, def) => { def._state = 'ambient (mirror zone on ice)'; return null; });
registerTrap('freeze_ice', (level, def) => { def._state = 'ambient (freeze zone on ice)'; return null; });

registerTrap('forced_jump', (level, def) => {
  // Ambient Forced-jump zone covers the bouncing; this adds the late-section
  // surprise — a ceiling drop right where the rhythm would otherwise clear it.
  def._state = 'ambient bounce (no late ceiling in this level)';
  if (!def.ghostBlocks) return null;
  const [c0, c1, r0, r1] = def.ghostBlocks[0];
  const rect = tileRect(c0, c1, r0, r1);
  const enter = onEnter(tileZone(def.zone));
  let dropped = false;
  def._state = 'idle (ceiling armed)';
  return {
    update() {
      if (dropped || !enter()) return;
      dropped = true;
      spawnSolidSafely(rect.x, rect.y, rect.w, Math.max(4, rect.h), { ceiling: true });
      def._state = 'DROPPED';
      meta.shake = Math.max(meta.shake, 5);
    }
  };
});

// ----------------------------------------------------------- Door 8 · Gravity --
// Gravity rule-zone traps are ambient-only too (see physics.js).

registerTrap('gravity_zone', (level, def) => { def._state = 'ambient (flips world.grav on enter)'; return null; });
registerTrap('gravity_midair', (level, def) => { def._state = 'ambient (floating gravity zone)'; return null; });
registerTrap('ceiling_exit', (level, def) => { def._state = 'static (goalKind: flipped)'; return null; });

registerTrap('icicle_flip', (level, def) => {
  const { c0, c1, row, ceil } = spikesFromGhosts(def.ghosts);
  const sp = popSpikesAt(c0, c1, row, ceil);
  const enter = onEnter(tileZone(def.zone));
  def._state = 'idle (hidden)';
  return { update() { if (enter() && !sp.popping) { sp.popping = true; def._state = 'SPRUNG (new floor)'; } } };
});

registerTrap('gravity_timer', (level, def) => {
  const period = ((def.params && def.params.interval) || 2) * 60;
  let t = 0;
  def._state = `grav=+1 (flips every ${((period / 60)).toFixed(1)}s)`;
  return {
    update(f) {
      t += f;
      if (t >= period) {
        t -= period;
        world.grav *= -1;
        player.vy = -player.vy;
        meta.shake = Math.max(meta.shake, 5);
      }
      def._state = `grav=${world.grav > 0 ? '+1' : '-1'} (next flip in ${((period - t) / 60).toFixed(1)}s)`;
    }
  };
});

// ---------------------------------------------------------------- Secret --

registerTrap('gravity_flip', (level, def) => {
  const zone = tileZone(def.zone);
  def._state = 'grav=-1 (upside down)';
  return {
    update() {
      const inZone = rectsHit(pr(), zone);
      world.grav = inZone ? 1 : -1;
      def._state = `grav=${world.grav > 0 ? '+1' : '-1'}${inZone ? ' (in flip zone)' : ''}`;
    }
  };
});

// -------------------------------------------------- Hell Gates (reused ids) --

registerTrap('falling_ceiling', (level, def) => {
  const zone = tileZone(def.zone);
  const slab = tileRect(...def.ghostBlocks[0]);
  const state = { phase: 'idle', t: 0, y: zone.y, vy: 0 };
  const enter = onEnter(zone);
  def._state = 'idle';
  return {
    update(f) {
      if (state.phase === 'idle') {
        if (enter()) { state.phase = 'warn'; state.t = 0; def._state = 'warn (wobbling)'; meta.shake = Math.max(meta.shake, 3); }
        return;
      }
      if (state.phase === 'warn') {
        state.t += f;
        if (state.t > 20) { state.phase = 'falling'; def._state = 'falling'; }
        return;
      }
      if (state.phase === 'falling') {
        state.vy += G * f;
        state.y += state.vy * f;
        const box = { x: slab.x, y: state.y, w: slab.w, h: slab.h };
        if (rectsHit(pr(), box)) die(box);
        if (state.y >= slab.y) {
          state.phase = 'rested';
          spawnSolidSafely(slab.x, slab.y, slab.w, slab.h, {});
          def._state = 'rested (landed)';
          meta.shake = Math.max(meta.shake, 8);
        }
      }
    },
    draw(ctx, th) {
      if (state.phase === 'idle' || state.phase === 'rested') return;
      const wob = state.phase === 'warn' ? (Math.random() - 0.5) * 4 : 0;
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(slab.x + wob, state.y, slab.w, slab.h);
    }
  };
});

registerTrap('sliding_wall', (level, def) => {
  const start = tileZone(def.zone);
  const dest = tileRect(...def.ghostBlocks[0]);
  const pillar = addSolid(start.x, start.y, start.w, start.h, {});
  let triggered = false;
  def._state = 'idle';
  return {
    update(f) {
      if (!triggered) {
        const near = player.x + PW > start.x - TILE * 1.5 &&
          player.y < start.y + start.h && player.y + PH > start.y;
        if (near) { triggered = true; def._state = 'sliding'; showMsg('IT MOVES?!', 800); }
        return;
      }
      if (pillar.x < dest.x) stepSolidToward(pillar, dest.x, pillar.y, 2.2 * f);
      else def._state = 'arrived (blocking)';
    }
  };
});

registerTrap('rising_lava_global', (level, def) => {
  const pool = world.pools[0];
  if (!pool) return null;
  const p = def.params || {};
  const rate = TILE / ((p.secondsPerTile || 1.5) * 60);
  if (meta.checkpoint) {
    pool.y = (meta.checkpoint.row + (p.resetRowsBelowCheckpoint || 8)) * TILE;
    pool.h = world.bounds.h - pool.y;
  }
  let started = false;
  def._state = 'rising (reset to checkpoint+8 on respawn)';
  return {
    update(f) {
      if (!started) {
        if (!player.onGround) started = true;
        else return;
      }
      pool.y = Math.max(0, pool.y - rate * f);
      pool.h = world.bounds.h - pool.y;
      def._state = `rising, y=${Math.round(pool.y)}`;
    }
  };
});

registerTrap('false_step', (level, def) => {
  const zone = tileZone(def.zone);
  const plat = world.solids.find(s =>
    !s.ceiling && !s.pad &&
    s.x < zone.x + zone.w && s.x + s.w > zone.x &&
    s.y > zone.y && s.y < zone.y + zone.h + TILE);
  if (plat) plat.decoy = true;
  def._state = plat ? 'static (looks solid, falls through)' : 'static (no matching platform found!)';
  return null;
});

registerTrap('wall_flames', (level, def) => {
  const wallX = tileXY([def.arrow[0], def.arrow[1]]).x;
  const period = 100;
  const jets = def.ghostOrbs.map((g, i) => {
    const o = tileOrb(g);
    return { y: o.y, r: o.r, reach: wallX - o.x, phase: i * 35, ext: 0 };
  });
  let t = 0;
  def._state = 'cycling (ambient timer)';
  return {
    update(f) {
      t += f;
      jets.forEach(j => {
        const cyc = (t + j.phase) % period;
        if (cyc < 10) j.ext = cyc / 10;
        else if (cyc < 25) j.ext = 1;
        else if (cyc < 35) j.ext = 1 - (cyc - 25) / 10;
        else j.ext = 0;
        if (j.ext > 0.05) {
          const len = j.reach * j.ext;
          const box = { x: wallX - len, y: j.y - j.r, w: len, h: j.r * 2 };
          if (rectsHit(pr(), box)) die(box);
        }
      });
      def._state = jets.some(j => j.ext > 0.05) ? `firing (${jets.filter(j => j.ext > 0.05).length})` : 'cycling (ambient timer)';
    },
    draw(ctx, th) {
      jets.forEach(j => {
        if (!j.ext) return;
        const len = j.reach * j.ext;
        ctx.fillStyle = th['actor/hazard'];
        ctx.fillRect(wallX - len, j.y - j.r * 0.6, len, j.r * 1.2);
      });
    }
  };
});

registerTrap('freefall_elevator', (level, def) => {
  const plat = world.movers[0];
  if (!plat) return null;
  const min = plat.osc.min, max = plat.osc.max;
  plat.osc = null;
  const slow = 1.0, fast = 6;
  let phase = 'rising';
  def._state = 'rising (slow)';
  return {
    update(f) {
      const prevY = plat.y;
      const riding = player.onGround &&
        player.x + PW > plat.x && player.x < plat.x + plat.w &&
        Math.abs((player.y + PH) - plat.y) < 5;
      if (phase === 'rising') {
        plat.y = Math.max(min, plat.y - slow * f);
        if (plat.y <= min) phase = 'falling';
      } else {
        plat.y = Math.min(max, plat.y + fast * f);
        if (plat.y >= max) phase = 'rising';
      }
      if (riding) player.y += plat.y - prevY;
      def._state = phase === 'rising' ? 'rising (slow)' : 'FALLING (fast)';
    }
  };
});

registerTrap('spiked_ceiling_drop', (level, def) => {
  const zone = tileZone(def.zone);
  const ceil = world.solids.find(s => s.ceiling);
  const hangers = world.spikes.filter(sp => sp.ceil);
  const enter = onEnter(zone);
  let dropped = false;
  def._state = 'idle';
  return {
    update() {
      if (dropped || !enter()) return;
      dropped = true;
      if (ceil) ceil.h += TILE * 2;
      hangers.forEach(sp => { sp.y += TILE * 2; });
      def._state = 'DROPPED 2 tiles';
      meta.shake = Math.max(meta.shake, 6);
    }
  };
});

// --------------------------------------------------- Part 3: new trap types --
// Ten new Level-Devil-style mechanics, same architecture as everything above
// (one idea per trap, a visible tell, always a way through, resets on every
// rebuild since nothing here is stored outside this factory's own closure).
// None of these appear in any of the 45 proven-solvable levels — each is
// proven instead in its own small demo level (js/data/trapDemoLevels.js).

// Door-1-style bait: coins sit in the open; taking the LAST one of the group
// pops a hidden spike row right under where you were just standing. The tell
// IS the coin cluster itself — after one death you know "a row of coins =
// move the instant you grab the last one."
registerTrap('coin_bait', (level, def) => {
  const pts = (def.params && def.params.coins) || [];
  const armDelay = ((def.params && def.params.armDelaySeconds) != null ? def.params.armDelaySeconds : 0.25) * 60;
  const coins = pts.map(([c, row]) => {
    const p = tilePoint(c, row);
    return { x: p.x, y: p.y, taken: false, bob: Math.random() * 6.28 };
  });
  const { c0, c1, row, ceil } = spikesFromGhosts(def.ghosts);
  const sp = popSpikesAt(c0, c1, row, ceil);
  let armed = false, armT = 0;
  def._state = `idle (0/${coins.length} taken)`;
  return {
    update(f) {
      if (sp.popping) return;
      if (armed) {
        // Rule A4's reaction window: the spike doesn't pop the instant the
        // last coin is grabbed — there's a short, fixed delay so whatever
        // forward momentum you already had can carry you clear.
        armT += f;
        if (armT >= armDelay) { sp.popping = true; def._state = 'SPRUNG (all coins taken)'; }
        return;
      }
      coins.forEach(c => {
        if (c.taken) return;
        c.bob += 0.09 * f;
        const cx = c.x + TILE * 0.3, cy = c.y + Math.sin(c.bob) * 3 + TILE * 0.3;
        const dx = (player.x + PW / 2) - cx, dy = (player.y + PH / 2) - cy;
        if (dx * dx + dy * dy < (TILE * 0.4) * (TILE * 0.4)) c.taken = true;
      });
      const left = coins.filter(c => !c.taken).length;
      if (coins.length && left === 0) { armed = true; def._state = 'ARMED (spike rising soon)'; }
      else def._state = `idle (${coins.length - left}/${coins.length} taken)`;
    },
    draw(ctx, th) {
      coins.forEach(c => {
        if (c.taken) return;
        ctx.fillStyle = th['actor/pickup'];
        ctx.beginPath();
        ctx.arc(c.x + TILE * 0.3, c.y + Math.sin(c.bob) * 3 + TILE * 0.3, TILE * 0.22, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  };
});

// A parked saw blade that, once you cross its trigger zone, chases your x
// position along a fixed track — always slower than the player's top speed,
// so holding away from it always outruns it (rule A2). Visible at rest the
// whole time, so there's no surprise about where it waits.
registerTrap('chasing_saw', (level, def) => {
  const zone = tileZone(def.zone);
  const p = def.params || {};
  const r = TILE * 0.42;
  const minX = (p.minX != null ? p.minX : 0) * TILE;
  const maxX = (p.maxX != null ? p.maxX : 39) * TILE;
  const y = (p.row != null ? p.row : 18) * TILE - r * 2;
  const speed = p.speed || 2.0; // px/frame — kept below SPEED (3.4) so it's always escapable
  const saw = { x: minX, y, spin: 0 };
  const enter = onEnter(zone);
  let chasing = false;
  def._state = 'idle (parked)';
  return {
    update(f) {
      saw.spin += 0.25 * f;
      if (!chasing) {
        if (enter()) { chasing = true; def._state = 'CHASING'; }
        return;
      }
      const targetX = Math.max(minX, Math.min(maxX, player.x + PW / 2 - r));
      const dx = targetX - saw.x;
      saw.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * f);
      const box = { x: saw.x, y: saw.y, w: r * 2, h: r * 2 };
      if (rectsHit(pr(), box)) die(box);
    },
    draw(ctx, th) {
      ctx.save();
      ctx.translate(saw.x + r, saw.y + r);
      ctx.rotate(saw.spin);
      ctx.fillStyle = th['actor/hazard'];
      ctx.beginPath();
      const teeth = 8;
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (Math.PI * 2 * i) / (teeth * 2);
        const rad = i % 2 === 0 ? r : r * 0.68;
        ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };
});

// A turret that periodically fires a shot curving (capped turn rate) toward
// wherever the player currently is. Shot speed is kept below the player's
// top speed, so running away always beats it (rule A2); the turret body is
// always visible as its own tell.
registerTrap('homing_shot', (level, def) => {
  const origin = tileXY(def.origin || [def.zone[0], def.zone[1]]);
  const p = def.params || {};
  const period = (p.interval || 2.2) * 60;
  const speed = p.speed || 2.6; // px/frame — kept below SPEED (3.4)
  const turnRate = p.turnRate || 0.05;
  const r = TILE * 0.22;
  let t = 0, shot = null;
  def._state = 'idle (turret)';
  return {
    update(f) {
      t += f;
      if (!shot && t >= period) {
        t = 0;
        const ang = Math.atan2((player.y + PH / 2) - origin.y, (player.x + PW / 2) - origin.x);
        shot = { x: origin.x, y: origin.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed };
        def._state = 'FIRED';
      }
      if (!shot) return;
      const ang = Math.atan2(shot.vy, shot.vx);
      const toPlayer = Math.atan2((player.y + PH / 2) - shot.y, (player.x + PW / 2) - shot.x);
      let diff = toPlayer - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-turnRate * f, Math.min(turnRate * f, diff));
      const newAng = ang + turn;
      shot.vx = Math.cos(newAng) * speed;
      shot.vy = Math.sin(newAng) * speed;
      shot.x += shot.vx * f;
      shot.y += shot.vy * f;
      const box = { x: shot.x - r, y: shot.y - r, w: r * 2, h: r * 2 };
      if (rectsHit(pr(), box)) die(box);
      if (shot.x < -40 || shot.x > W + 40 || shot.y < -40 || shot.y > H + 40) { shot = null; def._state = 'idle (reloading)'; }
    },
    draw(ctx, th) {
      ctx.fillStyle = th['ui/muted'];
      ctx.fillRect(origin.x - TILE * 0.3, origin.y - TILE * 0.3, TILE * 0.6, TILE * 0.6);
      if (!shot) return;
      ctx.fillStyle = th['actor/hazard'];
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
});

// A pickup that grants automatic upward thrust for a limited, fixed window
// (same every attempt — rule A7), used to glide across a gap. It flickers
// for its last 0.25s before cutting out (rule A4's reaction window) so a
// player paying attention gets a warning, not just a sudden stop.
registerTrap('failing_jetpack', (level, def) => {
  const zone = tileZone(def.zone);
  const p = def.params || {};
  const fuelFrames = (p.fuelSeconds || 1.4) * 60;
  const thrust = p.thrust || 0.9;
  const cx = zone.x + zone.w / 2, cy = zone.y + zone.h / 2;
  let taken = false, active = false, fuel = 0, bob = 0;
  def._state = 'idle (pickup waiting)';
  return {
    update(f) {
      bob += 0.08 * f;
      if (!taken) {
        const dx = (player.x + PW / 2) - cx, dy = (player.y + PH / 2) - cy;
        if (dx * dx + dy * dy < (TILE * 0.5) * (TILE * 0.5)) {
          taken = true; active = true; fuel = fuelFrames;
          def._state = 'ACTIVE (thrusting)';
        }
        return;
      }
      if (!active) return;
      fuel -= f;
      if (fuel <= 0) { active = false; def._state = 'FAILED (out of fuel)'; return; }
      player.vy -= thrust * f;
      if (player.vy < -8) player.vy = -8;
      def._state = `thrusting (${(fuel / 60).toFixed(1)}s left)`;
    },
    draw(ctx, th) {
      if (!taken) {
        const dy = Math.sin(bob) * 3;
        ctx.fillStyle = th['actor/goal'];
        ctx.fillRect(cx - TILE * 0.25, cy - TILE * 0.3 + dy, TILE * 0.5, TILE * 0.6);
        return;
      }
      if (!active) return;
      const warn = fuel < 15 && Math.floor(fuel / 3) % 2 === 0;
      ctx.fillStyle = warn ? th['ui/muted'] : th['actor/goal'];
      ctx.fillRect(player.x + PW / 2 - 4, player.y + PH, 8, 10);
    }
  };
});

// A button that shrinks a separate (optional/bonus) platform a short,
// fair delay after it's pressed — never the main path, so there's always a
// way through even if you never find or trust the button (rule A2).
registerTrap('size_button', (level, def) => {
  const btnZone = tileZone(def.zone);
  const p = def.params || {};
  const platRect = tileRect(...p.platform); // [c0,c1,row,row] tile units
  const survive = p.shrinkTo; // [c0,c1] tile units, the span that survives
  let plat = world.solids.find(s =>
    !s.ceiling && Math.abs(s.y - platRect.y) < 2 && s.x <= platRect.x + 2 && s.x + s.w >= platRect.x + platRect.w - 2);
  const enter = onEnter(btnZone);
  const delay = (p.delaySeconds != null ? p.delaySeconds : 0.25) * 60;
  let armed = false, done = false, t = 0;
  def._state = 'idle (button waiting)';
  return {
    update(f) {
      if (done) return;
      if (!armed) {
        if (enter()) { armed = true; t = 0; def._state = 'ARMED (platform shrinking soon)'; meta.shake = Math.max(meta.shake, 2); }
        return;
      }
      t += f;
      if (t < delay) { def._state = `shrinking in ${((delay - t) / 60).toFixed(2)}s`; return; }
      done = true;
      if (plat) {
        removeSolid(plat);
        const nx0 = survive[0] * TILE, nx1 = survive[1] * TILE;
        if (nx1 > nx0) spawnSolidSafely(nx0, platRect.y, nx1 - nx0, platRect.h, {});
      }
      def._state = 'SHRUNK';
      meta.shake = Math.max(meta.shake, 5);
    },
    draw(ctx, th) {
      ctx.fillStyle = armed ? th['actor/hazard'] : th['actor/pickup'];
      ctx.fillRect(btnZone.x + TILE * 0.15, btnZone.y + btnZone.h - TILE * 0.3, btnZone.w - TILE * 0.3, TILE * 0.25);
    }
  };
});

// Several buttons; only one is correct (always the same one — rule A7).
// Pressing a wrong one pops a hidden spike row; the correct one does
// nothing (it's simply safe). Rule A2 holds trivially: the correct button
// always exists and is always the same.
registerTrap('wrong_button', (level, def) => {
  const p = def.params || {};
  const buttons = (p.buttons || []).map(([c, row], i) => ({ x: c * TILE, y: row * TILE, i, pressed: false }));
  const correctIndex = p.correctIndex || 0;
  const { c0, c1, row, ceil } = spikesFromGhosts(def.ghosts);
  const sp = popSpikesAt(c0, c1, row, ceil);
  let resolved = false;
  def._state = `idle (${buttons.length} buttons)`;
  return {
    update() {
      if (resolved) return;
      buttons.forEach(b => {
        if (b.pressed) return;
        const hit = rectsHit(pr(), { x: b.x, y: b.y - TILE * 0.3, w: TILE, h: TILE * 0.5 });
        if (!hit) return;
        b.pressed = true;
        resolved = true;
        if (b.i === correctIndex) def._state = `button ${b.i} pressed (correct)`;
        else { sp.popping = true; def._state = `button ${b.i} pressed (WRONG — sprung)`; }
      });
    },
    draw(ctx, th) {
      buttons.forEach(b => {
        ctx.fillStyle = b.pressed ? th['ui/muted'] : th['actor/pickup'];
        ctx.fillRect(b.x + TILE * 0.2, b.y - TILE * 0.25, TILE * 0.6, TILE * 0.25);
      });
    }
  };
});

// A translucent mirrored "reflection" of the player, always visible, always
// grounded, walking the mirror image of your own x position across a fixed
// axis. Touching it kills you — jump it the way you'd jump any grounded
// hazard closing in on you (same dodge as popup_chase).
registerTrap('clone_mirror', (level, def) => {
  const p = def.params || {};
  const axisX = (p.axisX != null ? p.axisX : world.bounds.w / TILE / 2) * TILE;
  const groundY = p.groundRow != null ? p.groundRow * TILE - PH : null;
  let box = null;
  def._state = 'ambient (mirrored clone active)';
  return {
    update() {
      const cx = axisX * 2 - (player.x + PW);
      const cy = groundY != null ? groundY : player.y;
      box = { x: cx, y: cy, w: PW, h: PH };
      if (rectsHit(pr(), box)) die(box);
    },
    draw(ctx, th) {
      if (!box) return;
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = th['actor/hazard'];
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.restore();
    }
  };
});

// A run of floor tiles that deterministically cycle solid -> flickering
// (warning) -> gone -> solid, same timeline every attempt (rule A7). The
// flicker itself uses random alpha/jitter for flavor only — never the
// actual solid/gone state, which is a fixed schedule.
registerTrap('glitch_tiles', (level, def) => {
  // Same zone convention as the fakeFloor family: the zone sits one tile
  // above the actual floor row, and carveFloor() finds/removes the ambient
  // blocks-derived solid spanning it — so this drops into any level's
  // existing floor without the level data needing a pre-cut gap.
  const zone = tileZone(def.zone);
  const hole = carveFloor(zone);
  const p = def.params || {};
  const period = (p.interval || 2.0) * 60;
  const warnFrames = (p.warnSeconds != null ? p.warnSeconds : 0.2) * 60;
  const goneFrames = (p.goneSeconds != null ? p.goneSeconds : 0.4) * 60;
  const stagger = !!p.stagger;
  const n = Math.max(1, Math.round(hole.w / TILE));
  const tiles = [];
  for (let i = 0; i < n; i++) {
    const x = hole.x + i * TILE;
    tiles.push({ x, solid: addSolid(x, hole.y, TILE, hole.h, {}), phase: stagger ? Math.round((i * period) / n) : 0, warning: false });
  }
  let t = 0;
  def._state = `cycling (${n} tiles)`;
  return {
    update(f) {
      t += f;
      tiles.forEach(tl => {
        const cyc = (t + tl.phase) % period;
        const goneStart = period - goneFrames;
        const warnStart = goneStart - warnFrames;
        const shouldBeSolid = cyc < goneStart;
        tl.warning = cyc >= warnStart && cyc < goneStart;
        if (shouldBeSolid && !tl.solid) tl.solid = spawnSolidSafely(tl.x, hole.y, TILE, hole.h, {});
        if (!shouldBeSolid && tl.solid) { removeSolid(tl.solid); tl.solid = null; }
      });
      const gone = tiles.filter(tl => !tl.solid).length;
      def._state = gone ? `${gone}/${n} tiles gone` : `cycling (${n} tiles)`;
    },
    draw(ctx, th) {
      tiles.forEach(tl => {
        if (!tl.warning) return;
        ctx.save();
        ctx.globalAlpha = 0.3 + Math.random() * 0.4;
        ctx.fillStyle = th['actor/hazard'];
        ctx.fillRect(tl.x + (Math.random() - 0.5) * 3, hole.y, TILE, hole.h);
        ctx.restore();
      });
    }
  };
});

// Walking off either side of the screen wraps to the other side (the engine
// already has this as an ambient world.wrapX flag — physics.js — this trap
// just turns it on). The payoff hazard is ordinary, always-visible level
// geometry waiting at the wrap-around spot, same as every other ambient
// zone trap in this file (mirror_zone, gravity_zone, etc.).
registerTrap('wall_wrap', (level, def) => {
  world.wrapX = true;
  def._state = 'ambient (edges wrap to the opposite side)';
  return null;
});

// A button that flips gravity once per press — same flip math as
// gravity_timer, just triggered by a zone touch instead of a clock.
registerTrap('gravity_button', (level, def) => {
  const btnZone = tileZone(def.zone);
  const enter = onEnter(btnZone);
  def._state = `grav=${world.grav > 0 ? '+1' : '-1'} (button waiting)`;
  return {
    update() {
      if (!enter()) return;
      world.grav *= -1;
      player.vy = -player.vy;
      meta.shake = Math.max(meta.shake, 5);
      def._state = `grav=${world.grav > 0 ? '+1' : '-1'} (flipped by button)`;
    },
    draw(ctx, th) {
      ctx.fillStyle = th['actor/pickup'];
      ctx.fillRect(btnZone.x + TILE * 0.15, btnZone.y + btnZone.h - TILE * 0.3, btnZone.w - TILE * 0.3, TILE * 0.25);
    }
  };
});
