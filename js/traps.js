// The 45 unique per-level traps. One registry entry per `trap.type`; each
// factory gets the full level record and its raw `trap` data, and returns
// either null (purely ambient — nothing extra to run) or
// { update(f), draw(ctx, theme, t) }. Called from world.js/physics.js/render.js.
//
// Filled in world-by-world (brief build order step 6, Dusk first).

import { W, H, TILE, PW, PH, DOOR_W, DOOR_H, G } from './config.js';
import { player, world, meta } from './state.js';
import { rectsHit } from './physics.js';
import { die } from './effects.js';
import { showMsg } from './ui.js';
import { tileRect, tileZone, tileXY, tileOrb } from './tileUtil.js';
import { addSolid, removeSolid, addSpikeRow, addOrb } from './worldBuild.js';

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

/** Returns a tick function that reports true exactly once, the first frame
 * the player's hitbox overlaps zonePx. */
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
 * either side intact). Returns the carved rect, or null if no match. */
function carveFloor(zonePx) {
  const idx = world.solids.findIndex(s =>
    !s.ceiling && !s.pad && !s.decoy && !s.collapse &&
    s.x <= zonePx.x + 2 && s.x + s.w >= zonePx.x + zonePx.w - 2 &&
    s.y <= zonePx.y + TILE && s.y + s.h >= zonePx.y + TILE);
  if (idx < 0) return null;
  const s = world.solids[idx];
  removeSolid(s);
  const x0 = zonePx.x, x1 = zonePx.x + zonePx.w;
  if (x0 - s.x > 1) addSolid(s.x, s.y, x0 - s.x, s.h, {});
  if (s.x + s.w - x1 > 1) addSolid(x1, s.y, s.x + s.w - x1, s.h, {});
  return { x: x0, y: s.y, w: x1 - x0, h: s.h };
}

// ---------------------------------------------------------------- Dusk ----

registerTrap('popup_spikes', (level, def) => {
  const zone = tileZone(def.zone);
  const [c0, c1, row] = def.ghostSpikes[0];
  const sp = addSpikeRow(c0, c1, row, false);
  Object.assign(sp, { popTrigger: true, popping: false, visible: false, armed: false, rise: 0 });
  const enter = onEnter(zone);
  return { update() { if (enter()) sp.popping = true; } };
});

registerTrap('fake_floor', (level, def) => {
  const zone = tileZone(def.zone);
  const hole = carveFloor(zone);
  if (hole) {
    addSolid(hole.x, hole.y, hole.w, hole.h, {
      collapse: true, collapseMode: 'stand', collapseState: 'idle', collapseT: 0, collapseDelay: 14
    });
  }
  (def.ghostSpikes || []).forEach(([c0, c1, row]) => addSpikeRow(c0, c1, row, false));
  return null;
});

registerTrap('runaway_door', (level, def) => {
  const g = tileXY(def.ghostGoal);
  const ox = Math.max(0, (TILE - DOOR_W) / 2);
  world.trollPos = { x: g.x + ox, y: g.y - DOOR_H, side: 'top' };
  world.trollLeft = 1;
  return null;
});

registerTrap('falling_ceiling', (level, def) => {
  const zone = tileZone(def.zone);
  const slab = tileRect(...def.ghostBlocks[0]);
  const state = { phase: 'idle', t: 0, y: zone.y, vy: 0 };
  const enter = onEnter(zone);
  return {
    update(f) {
      if (state.phase === 'idle') {
        if (enter()) { state.phase = 'warn'; state.t = 0; meta.shake = Math.max(meta.shake, 3); }
        return;
      }
      if (state.phase === 'warn') {
        state.t += f;
        if (state.t > 20) state.phase = 'falling';
        return;
      }
      if (state.phase === 'falling') {
        state.vy += G * f;
        state.y += state.vy * f;
        if (rectsHit(pr(), { x: slab.x, y: state.y, w: slab.w, h: slab.h })) die();
        if (state.y >= slab.y) {
          state.phase = 'rested';
          addSolid(slab.x, slab.y, slab.w, slab.h, {});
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

registerTrap('invisible_block', (level, def) => {
  const r = tileRect(...def.ghostBlocks[0]);
  const s = addSolid(r.x, r.y, r.w, r.h, { invisible: true });
  return {
    update() {
      if (!s.invisible) return;
      const overlapsX = player.x + PW > s.x && player.x < s.x + s.w;
      const bonked = overlapsX && player.vy === 0.5 && Math.abs(player.y - (s.y + s.h)) < 2;
      if (bonked) {
        s.invisible = false;
        meta.shake = Math.max(meta.shake, 5);
        showMsg('IT WAS THERE ALL ALONG', 900);
      }
    }
  };
});

registerTrap('fake_door', () => null); // ambient `decoys` field already builds world.fakePortal

registerTrap('collapsing_bridge', (level, def) => {
  const delay = Math.round((def.params && def.params.fallDelay != null ? def.params.fallDelay : 0.4) * 60);
  world.crumbleTiles.forEach(t => { t.collapseDelay = delay; });
  return null;
});

registerTrap('sliding_wall', (level, def) => {
  const start = tileZone(def.zone);
  const dest = tileRect(...def.ghostBlocks[0]);
  const pillar = addSolid(start.x, start.y, start.w, start.h, {});
  let triggered = false;
  return {
    update(f) {
      if (!triggered) {
        const near = player.x + PW > start.x - TILE * 1.5 &&
          player.y < start.y + start.h && player.y + PH > start.y;
        if (near) { triggered = true; showMsg('IT MOVES?!', 800); }
        return;
      }
      if (pillar.x < dest.x) pillar.x = Math.min(dest.x, pillar.x + 2.2 * f);
    }
  };
});

registerTrap('spike_ball_drop', (level, def) => {
  const start = tileOrb(def.ghostOrbs[0]);
  const ball = addOrb(start.x, start.y, start.r, {
    invisible: true, phase: false, radius: 0, revealAfter: 999999, visible: false, armed: false, vy: 0
  });
  const lowShard = world.shards.reduce((a, b) => (b.y > a.y ? b : a), world.shards[0]);
  if (lowShard) {
    lowShard.onTake = () => { ball.visible = true; ball.armed = true; ball.falling = true; };
  }
  return {
    update(f) {
      if (!ball.falling) return;
      ball.vy += G * f;
      ball.y += ball.vy * f;
      if (ball.y > H + 60) ball.falling = false;
    }
  };
});

registerTrap('mirror_zone', (level, def) => {
  const zone = tileZone(def.zone);
  let inside = false;
  return {
    update() { inside = rectsHit(pr(), zone); world.ctrlInvert = inside; },
    draw(ctx, th) {
      if (!inside) return;
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  };
});

registerTrap('crushing_ceiling', (level, def) => {
  const ceil = world.solids.find(s => s.ceiling);
  const rate = ((def.params && def.params.tilesPerSecond) || 1) * TILE / 60;
  let started = false;
  return {
    update(f) {
      if (!ceil) return;
      if (!started) {
        if (Math.abs(player.vx) > 0.3) started = true;
        else return;
      }
      ceil.h += rate * f;
      if (rectsHit(pr(), ceil)) die();
    }
  };
});

// --------------------------------------------------------------- Ember ----

registerTrap('rising_lava', (level, def) => {
  const zone = tileZone(def.zone);
  const rate = TILE / (((def.params && def.params.secondsPerTile) || 2) * 60);
  const pool = world.pools.find(p => p.x < zone.x + zone.w && p.x + p.w > zone.x);
  const minY = zone.y;
  return {
    update(f) {
      if (!pool || pool.y <= minY) return;
      const dy = Math.min(rate * f, pool.y - minY);
      pool.y -= dy;
      pool.h += dy;
    }
  };
});

registerTrap('lava_geyser', (level, def) => {
  const zone = tileZone(def.zone);
  const pool = world.pools.find(p => p.x < zone.x + zone.w && p.x + p.w > zone.x);
  const plat = world.solids.find(s =>
    !s.ceiling && !s.pad && s.x <= zone.x + 2 && s.x + s.w >= zone.x + zone.w - 2 &&
    pool && Math.abs(s.y - pool.y) < TILE * 8 && s.y < pool.y);
  const col = { x: zone.x, y: pool ? pool.y : zone.y + zone.h, w: zone.w, active: false, t: 0 };
  let triggered = false;
  return {
    update(f) {
      if (!plat) return;
      if (!triggered) {
        const landedOn = player.onGround &&
          player.x + PW > plat.x && player.x < plat.x + plat.w &&
          Math.abs((player.y + PH) - plat.y) < 4;
        if (landedOn) { triggered = true; meta.shake = Math.max(meta.shake, 6); }
        return;
      }
      col.active = true;
      col.t += f;
      const top = Math.max(zone.y, col.y - col.t * 6);
      col.top = top;
      if (rectsHit(pr(), { x: col.x, y: top, w: col.w, h: col.y - top })) die();
    },
    draw(ctx, th) {
      if (!col.active) return;
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(col.x, col.top, col.w, col.y - col.top);
    }
  };
});

registerTrap('chain_collapse', (level) => {
  world.crumbleTiles.forEach(t => { t.collapseMode = 'manual'; });
  const firstRange = (level.crumble && level.crumble[0]) || [0, 0, 0];
  const firstX0 = Math.min(firstRange[0], firstRange[1]) * TILE;
  const firstX1 = (Math.max(firstRange[0], firstRange[1]) + 1) * TILE;
  const firstRow = firstRange[2] * TILE;
  let triggered = false, t = 0;
  return {
    update(f) {
      if (!triggered) {
        const on = player.onGround &&
          player.x + PW > firstX0 + 2 && player.x < firstX1 - 2 &&
          Math.abs((player.y + PH) - firstRow) < 4;
        if (on) triggered = true;
        return;
      }
      t += f;
      world.crumbleTiles.forEach((tile, i) => {
        if (tile.collapseState === 'fallen') return;
        const activateAt = i * 7;
        if (t < activateAt) return;
        tile.collapseState = 'warn';
        tile.collapseT = (tile.collapseT || 0) + f;
        if (tile.collapseT > 14) { tile.collapseState = 'fallen'; tile.active = false; meta.shake = Math.max(meta.shake, 3); }
      });
    }
  };
});

registerTrap('shifty_fireball', (level, def) => {
  const zone = tileZone(def.zone);
  const dest = tileOrb(def.ghostOrbs[0]);
  const orb = world.orbs.find(o => o.x > zone.x && o.x < zone.x + zone.w) || world.orbs[Math.floor(world.orbs.length / 2)];
  const startX = orb ? orb.x : dest.x;
  const enter = onEnter(zone);
  let shifted = false;
  return {
    update(f) {
      if (!orb) return;
      if (!shifted && enter()) shifted = true;
      const target = shifted ? dest.x : startX;
      if (orb.x < target) orb.x = Math.min(target, orb.x + 2.4 * f);
      else if (orb.x > target) orb.x = Math.max(target, orb.x - 2.4 * f);
      orb.min = orb.max = orb.x;
    }
  };
});

registerTrap('cool_lava', (level, def) => {
  const zone = tileZone(def.zone);
  const bridge = world.solids.find(s =>
    !s.ceiling && !s.pad && s.x <= zone.x + 2 && s.x + s.w >= zone.x + zone.w - 2 && Math.abs(s.y - zone.y) < TILE * 2);
  let safe = null;
  if (bridge) {
    Object.assign(bridge, {
      collapse: true, collapseMode: 'stand', collapseState: 'idle', collapseT: 0, collapseDelay: 30
    });
    const poolIdx = world.pools.findIndex(p => p.x <= bridge.x + 2 && p.x + p.w >= bridge.x + bridge.w - 2);
    if (poolIdx >= 0) {
      const p = world.pools[poolIdx];
      safe = { x: bridge.x, y: p.y, w: bridge.w, h: p.h };
      const leftW = safe.x - p.x, rightX = safe.x + safe.w, rightW = (p.x + p.w) - rightX;
      world.pools.splice(poolIdx, 1);
      if (leftW > 1) world.pools.push({ x: p.x, y: p.y, w: leftW, h: p.h });
      if (rightW > 1) world.pools.push({ x: rightX, y: p.y, w: rightW, h: p.h });
    }
  }
  return {
    draw(ctx, th) {
      if (!safe) return;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = th['terrain/shade'];
      ctx.fillRect(safe.x, safe.y, safe.w, safe.h);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(safe.x, safe.y, safe.w, safe.h);
      ctx.restore();
    }
  };
});

registerTrap('flame_jets', (level, def) => {
  const period = ((def.params && def.params.interval) || 1.5) * 60;
  const pts = def.ghostOrbs.map(tileOrb);
  const ceilY = Math.min(...pts.map(p => p.y)) - TILE * 3;
  const beats = [0, period, period * 1.5];
  const jets = pts.map((p, i) => ({ x: p.x, topY: ceilY, botY: p.y, r: p.r, beat: beats[i], phase: 0 }));
  let t = 0;
  const loop = period * 3;
  return {
    update(f) {
      t += f;
      const cyc = t % loop;
      jets.forEach(j => {
        let d = cyc - j.beat;
        if (d < 0) d += loop;
        // fire window: extend 0-10f, hold 10-22f, retract 22-32f
        let ext = 0;
        if (d < 10) ext = d / 10;
        else if (d < 22) ext = 1;
        else if (d < 32) ext = 1 - (d - 22) / 10;
        j.ext = Math.max(0, Math.min(1, ext));
        if (j.ext > 0.05) {
          const rect = { x: j.x - j.r, y: j.topY, w: j.r * 2, h: (j.botY - j.topY) * j.ext };
          if (rectsHit(pr(), rect)) die();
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

registerTrap('diving_platform', (level) => {
  const plat = world.movers[0];
  if (!plat) return null;
  const mid = (plat.osc.min + plat.osc.max) / 2;
  const dir = plat.ovx >= 0 ? 1 : -1;
  plat.osc = null; // opt out of the generic continuous oscillator
  let diving = false;
  return {
    update(f) {
      if (!plat.active) return;
      const riding = player.onGround &&
        player.x + PW > plat.x && player.x < plat.x + plat.w &&
        Math.abs((player.y + PH) - plat.y) < 5;
      const prevX = plat.x, prevY = plat.y;
      if (!diving) {
        plat.x += dir * 1.0 * f;
        if ((dir > 0 && plat.x >= mid) || (dir < 0 && plat.x <= mid)) diving = true;
      } else {
        plat.y += 2 * f;
        plat.x += dir * 0.4 * f;
        if (plat.y > H) plat.active = false;
      }
      if (riding) { player.x += plat.x - prevX; player.y += plat.y - prevY; }
    }
  };
});

registerTrap('hot_floor', (level, def) => {
  const zone = tileZone(def.zone);
  const delay = Math.round(((def.params && def.params.delay) || 2) * 60);
  const hole = carveFloor(zone);
  if (hole) {
    addSolid(hole.x, hole.y, hole.w, hole.h, {
      collapse: true, collapseMode: 'stand', collapseState: 'idle', collapseT: 0, collapseDelay: delay,
      onFall(s) { world.pools.push({ x: s.x, y: s.y, w: s.w, h: s.h }); }
    });
  }
  return null;
});

registerTrap('shard_bomb', (level, def) => {
  const blast = tileOrb(def.ghostOrbs[0]);
  const top = world.shards.reduce((a, b) => (b.y < a.y ? b : a), world.shards[0]);
  const plat = world.solids.find(s =>
    !s.ceiling && !s.pad && top && top.x >= s.x - TILE && top.x <= s.x + s.w + TILE &&
    Math.abs(s.y - (top.y + TILE)) < TILE * 4);
  const state = { boomAt: -1 };
  if (top) top.onTake = () => { state.boomAt = meta.playT; if (plat) plat.active = false; die(); };
  return {
    draw(ctx, th, t) {
      if (state.boomAt < 0) return;
      const age = (meta.playT - state.boomAt) / 60;
      if (age > 0.4) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 0.4) * 0.6;
      ctx.fillStyle = th['actor/hazard'];
      ctx.beginPath();
      ctx.arc(blast.x, blast.y, blast.r * (0.4 + age * 1.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      void t;
    }
  };
});

registerTrap('lava_wave', (level, def) => {
  const zone = tileZone(def.zone);
  const waveW = TILE * 4;
  const speed = (W + waveW) / (5 * 60); // full right-to-left sweep in ~5s
  let x = W;
  return {
    update(f) {
      x -= speed * f;
      if (x < -waveW) x = W;
      const rect = { x, y: zone.y, w: waveW, h: zone.h };
      if (rectsHit(pr(), rect)) die();
    },
    draw(ctx, th) {
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(x, zone.y, waveW, zone.h);
    }
  };
});

registerTrap('rising_acid', (level, def) => REGISTRY.rising_lava(level, def));

registerTrap('magma_worm', (level, def) => {
  const zone = tileZone(def.zone);
  const seg = tileOrb(def.ghostOrbs[0]);
  const gaps = world.pools.map(p => ({ x0: p.x, x1: p.x + p.w }));
  const state = { x: seg.x, bursting: false, t: 0 };
  return {
    update(f) {
      const inGap = gaps.find(g => state.x >= g.x0 - seg.r && state.x <= g.x1 + seg.r);
      if (!state.bursting) {
        const target = Math.max(0, Math.min(W, player.x + PW / 2));
        state.x += Math.sign(target - state.x) * Math.min(Math.abs(target - state.x), 1.6 * f);
        if (inGap) { state.bursting = true; state.t = 0; meta.shake = Math.max(meta.shake, 4); }
      } else {
        state.t += f;
        if (rectsHit(pr(), { x: state.x - seg.r, y: zone.y, w: seg.r * 2, h: zone.h })) die();
        if (state.t > 40) state.bursting = false;
      }
    },
    draw(ctx, th) {
      if (!state.bursting) return;
      ctx.fillStyle = th['actor/hazard'];
      ctx.beginPath();
      ctx.arc(state.x, zone.y + zone.h * 0.4, seg.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
});

// --------------------------------------------------------------- Toxic ----

registerTrap('dropping_spikes', (level, def) => {
  const zone = tileZone(def.zone);
  const rows = (level.spikesDown || []).map(([c0, c1, row]) =>
    world.spikes.find(sp => sp.ceil && Math.abs(sp.y - row * TILE) < 2 && Math.abs(sp.x - Math.min(c0, c1) * TILE) < 2));
  const dropPer = TILE * 2;
  const cap = zone.y + zone.h + TILE * 6;
  world.pads.forEach(p => {
    p.onBounce = () => {
      rows.forEach(sp => { if (sp && sp.y + dropPer <= cap) sp.y += dropPer; });
      meta.shake = Math.max(meta.shake, 4);
    };
  });
  return null;
});

registerTrap('sideways_pad', (level, def) => {
  void def;
  const pad = world.pads[1];
  if (pad) { pad.kick = 6.5; pad.boost = pad.boost * 0.7; }
  return null;
});

registerTrap('acid_drips', (level, def) => {
  const period = 110;
  const drips = def.ghostOrbs.map((g, i) => {
    const o = tileOrb(g);
    return { x: o.x, restY: o.y, y: o.y, r: o.r, beat: i === 3 ? period * 0.5 : 0, falling: false, t: 0 };
  });
  const floorY = Math.max(...drips.map(d => d.restY)) + TILE * 9;
  let t = 0;
  return {
    update(f) {
      t += f;
      const cyc = t % period;
      drips.forEach(d => {
        let since = cyc - d.beat;
        if (since < 0) since += period;
        if (since < 3 && !d.falling) { d.falling = true; d.y = d.restY; }
        if (d.falling) {
          d.y += 5 * f;
          if (rectsHit(pr(), { x: d.x - d.r, y: d.y - d.r, w: d.r * 2, h: d.r * 2 })) die();
          if (d.y > floorY) d.falling = false;
        }
      });
    },
    draw(ctx, th) {
      drips.forEach(d => {
        if (!d.falling) return;
        ctx.fillStyle = th['actor/hazard'];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  };
});

registerTrap('runaway_pad', (level, def) => {
  const zone = tileZone(def.zone);
  const pad = world.pads.find(p => Math.abs(p.x - zone.x) < TILE * 2 && Math.abs(p.y - (zone.y + zone.h)) < TILE * 3) || world.pads[1];
  if (!pad) return null;
  const startX = pad.x;
  const targetX = startX - TILE * 3;
  let sliding = false;
  pad.onBounce = () => { sliding = true; };
  return {
    update(f) {
      if (!sliding) return;
      pad.x = Math.max(targetX, pad.x - 1.6 * f);
    }
  };
});

registerTrap('spore_cloud', (level, def) => {
  const c = tileOrb(def.ghostOrbs[0]);
  const growFrames = 60 * 7;
  let t = 0;
  return {
    update(f) {
      t = Math.min(growFrames, t + f);
      const r = c.r * (t / growFrames);
      const dx = (player.x + PW / 2) - c.x, dy = (player.y + PH / 2) - c.y;
      if (dx * dx + dy * dy < r * r) die();
    },
    draw(ctx, th) {
      const r = c.r * (t / growFrames);
      if (r < 2) return;
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = th['actor/hazard'];
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
});

registerTrap('mimic_pad', () => {
  const pad = world.pads[1];
  if (pad) pad.mimic = true;
  return null;
});

registerTrap('lowering_ceiling', (level, def) => {
  void def;
  const ceil = world.solids.find(s => s.ceiling);
  const hangers = world.spikes.filter(sp => sp.ceil);
  const step = TILE;
  world.pads.forEach(p => {
    p.onBounce = () => {
      if (!ceil) return;
      ceil.h += step;
      hangers.forEach(sp => { sp.y += step; });
      meta.shake = Math.max(meta.shake, 5);
    };
  });
  return {
    update() { if (ceil && rectsHit(pr(), ceil)) die(); }
  };
});

registerTrap('sticky_floor_jets', (level, def) => {
  const zone = tileZone(def.zone);
  const mul = (def.params && def.params.speedMultiplier) || 0.5;
  const jets = def.ghostOrbs.map((g, i) => {
    const o = tileOrb(g);
    return { x: o.x, groundY: o.y, r: o.r, phase: i * 40 };
  });
  const period = 100;
  let t = 0;
  return {
    update(f) {
      world.speedMul = rectsHit(pr(), zone) ? mul : 1;
      t += f;
      jets.forEach(j => {
        const cyc = (t + j.phase) % period;
        j.firing = cyc < 35;
        j.ext = j.firing ? Math.min(1, cyc / 10) : 0;
        if (j.firing) {
          const h = TILE * 3 * j.ext;
          if (rectsHit(pr(), { x: j.x - j.r, y: j.groundY - h, w: j.r * 2, h })) die();
        }
      });
    },
    draw(ctx, th) {
      jets.forEach(j => {
        if (!j.firing) return;
        const h = TILE * 3 * j.ext;
        ctx.fillStyle = th['actor/hazard'];
        ctx.fillRect(j.x - j.r * 0.6, j.groundY - h, j.r * 1.2, h);
      });
    }
  };
});

registerTrap('snapping_vine', (level, def) => {
  const zone = tileZone(def.zone);
  const ax = zone.x + zone.w / 2, ay = zone.y;
  const len = zone.h;
  const platW = TILE * 2, platH = TILE * 0.4;
  const state = { t: 0, snapped: false, bx: ax, by: ay + len, riding: false };
  return {
    update(f) {
      if (state.snapped) { state.riding = false; return; }
      state.t += 0.045 * f;
      const angle = 0.9 * Math.sin(state.t);
      const prevBx = state.bx, prevBy = state.by;
      state.bx = ax + Math.sin(angle) * len;
      state.by = ay + Math.cos(angle) * len;

      const platRect = { x: state.bx - platW / 2, y: state.by - platH / 2, w: platW, h: platH };
      if (!state.riding) {
        const grabbing = player.x + PW > platRect.x && player.x < platRect.x + platRect.w &&
          player.y + PH > platRect.y - 4 && player.y + PH < platRect.y + platH + 10 && player.vy >= 0;
        if (grabbing) state.riding = true;
      }
      if (state.riding) {
        if (!(player.x + PW > platRect.x - 10 && player.x < platRect.x + platRect.w + 10)) {
          state.riding = false;
        } else {
          player.x += state.bx - prevBx;
          player.y = platRect.y - PH;
          player.vy = 0;
          player.onGround = true;
        }
      }

      // snaps once it swings back through the middle of its arc
      if (Math.abs(angle) < 0.05 && state.t > 1) state.snapped = true;
    },
    draw(ctx, th) {
      ctx.strokeStyle = th['terrain/edge'];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(state.bx, state.by);
      ctx.stroke();
      if (state.snapped) return;
      ctx.fillStyle = th['terrain/fill'];
      ctx.fillRect(state.bx - platW / 2, state.by - platH / 2, platW, platH);
    }
  };
});

registerTrap('toxic_bloom', (level, def) => {
  const plant = tileOrb((def.ghostOrbs && def.ghostOrbs[0]) || [def.zone[0] + def.zone[2] / 2, def.zone[1] + def.zone[3] / 2, 40]);
  const period = 130;
  let t = 0;
  const spores = [];
  return {
    update(f) {
      t += f;
      if (t >= period) {
        t = 0;
        const lead = 35;
        const tx = player.x + PW / 2 + player.vx * lead;
        const ty = player.y + PH / 2 + player.vy * lead + 0.5 * G * lead * lead;
        spores.push({ x: plant.x, y: plant.y, tx, ty: Math.min(ty, H - 20), t: 0, life: 45 });
      }
      spores.forEach(s => {
        s.t += f;
        const f2 = Math.min(1, s.t / s.life);
        s.cx = s.x + (s.tx - s.x) * f2;
        s.cy = s.y + (s.ty - s.y) * f2;
        if (f2 > 0.5 && rectsHit(pr(), { x: s.cx - 7, y: s.cy - 7, w: 14, h: 14 })) die();
      });
      for (let i = spores.length - 1; i >= 0; i--) if (spores[i].t >= spores[i].life) spores.splice(i, 1);
    },
    draw(ctx, th) {
      ctx.fillStyle = th['actor/hazard'];
      ctx.beginPath();
      ctx.arc(plant.x, plant.y, plant.r, 0, Math.PI * 2);
      ctx.fill();
      spores.forEach(s => {
        if (s.cx == null) return;
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  };
});

// --------------------------------------------------------------- Frost ----

registerTrap('icicle_drop', (level, def) => {
  const zone = tileZone(def.zone);
  const n = 4;
  const icicles = [];
  for (let i = 0; i < n; i++) {
    const x = zone.x + (zone.w * (i + 0.5)) / n;
    icicles.push({ x, restY: zone.y, y: zone.y, r: TILE * 0.3, state: 'idle', t: 0 });
  }
  const floorY = zone.y + zone.h;
  return {
    update(f) {
      icicles.forEach(ic => {
        if (ic.state === 'idle') {
          if (Math.abs((player.x + PW / 2) - ic.x) < TILE * 1.2) { ic.state = 'warn'; ic.t = 0; }
        } else if (ic.state === 'warn') {
          ic.t += f;
          if (ic.t > 16) ic.state = 'falling';
        } else if (ic.state === 'falling') {
          ic.vy = (ic.vy || 0) + G * f;
          ic.y += ic.vy * f;
          if (rectsHit(pr(), { x: ic.x - ic.r, y: ic.y - ic.r, w: ic.r * 2, h: ic.r * 2 })) die();
          if (ic.y > floorY) { ic.state = 'cooldown'; ic.t = 0; }
        } else {
          ic.t += f;
          if (ic.t > 50) { ic.state = 'idle'; ic.y = ic.restY; ic.vy = 0; }
        }
      });
    },
    draw(ctx, th) {
      icicles.forEach(ic => {
        if (ic.state === 'idle' || ic.state === 'cooldown') return;
        const wob = ic.state === 'warn' ? (Math.random() - 0.5) * 2 : 0;
        ctx.fillStyle = th['actor/hazard'];
        ctx.beginPath();
        ctx.moveTo(ic.x - ic.r + wob, ic.y - ic.r);
        ctx.lineTo(ic.x + ic.r + wob, ic.y - ic.r);
        ctx.lineTo(ic.x + wob, ic.y + ic.r);
        ctx.closePath();
        ctx.fill();
      });
    }
  };
});

registerTrap('snow_cornice', (level, def) => {
  const zone = tileZone(def.zone);
  const hole = carveFloor({ x: zone.x, y: zone.y + zone.h, w: zone.w, h: TILE });
  if (hole) {
    addSolid(hole.x, hole.y, hole.w, hole.h, {
      collapse: true, collapseMode: 'stand', collapseState: 'idle', collapseT: 0, collapseDelay: 10
    });
  }
  return null;
});

registerTrap('thin_ice', (level, def) => {
  const zone = tileZone(def.zone);
  const ice = world.solids.find(s =>
    !s.ceiling && !s.pad && s.x <= zone.x + 2 && s.x + s.w >= zone.x + zone.w - 2 &&
    s.y >= zone.y - TILE && s.y <= zone.y + zone.h);
  if (!ice) return null;
  const crackAt = ice.x + TILE * 3;
  Object.assign(ice, { collapse: true, collapseMode: 'manual', collapseState: 'idle', collapseT: 0 });
  let cracking = false;
  return {
    update(f) {
      if (ice.collapseState === 'fallen') return;
      if (!cracking && player.x + PW / 2 > crackAt) cracking = true;
      if (!cracking) return;
      ice.collapseState = 'warn';
      ice.collapseT += f;
      if (ice.collapseT > 20) { ice.collapseState = 'fallen'; ice.active = false; meta.shake = Math.max(meta.shake, 5); }
    }
  };
});

registerTrap('snowball', (level, def) => {
  const start = tileXY(def.arrow ? [def.arrow[0], def.arrow[1]] : [def.ghostOrbs[0][0], def.ghostOrbs[0][1]]);
  const end = tileXY(def.arrow ? [def.arrow[2], def.arrow[3]] : [start.x / TILE - 10, start.y / TILE + 5]);
  const baseR = tileOrb(def.ghostOrbs[0]).r;
  const loop = 220;
  let t = 0;
  const ball = { x: start.x, y: start.y, r: baseR };
  return {
    update(f) {
      t = (t + f) % loop;
      const p = t / loop;
      ball.x = start.x + (end.x - start.x) * p;
      ball.y = start.y + (end.y - start.y) * p;
      ball.r = baseR * (1 + p);
      if (rectsHit(pr(), { x: ball.x - ball.r, y: ball.y - ball.r, w: ball.r * 2, h: ball.r * 2 })) die();
    },
    draw(ctx, th) {
      ctx.fillStyle = th['actor/player'];
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
});

registerTrap('melting_ice', (level, def) => {
  const zone = tileZone(def.zone);
  const delay = Math.round(((def.params && def.params.delay) || 1) * 60);
  world.solids.forEach(s => {
    if (s.ceiling || s.pad) return;
    if (s.x >= zone.x - 2 && s.x + s.w <= zone.x + zone.w + 2 && s.y >= zone.y - TILE && s.y <= zone.y + zone.h) {
      Object.assign(s, { collapse: true, collapseMode: 'stand', collapseState: 'idle', collapseT: 0, collapseDelay: delay });
    }
  });
  return null;
});

registerTrap('wind_gust', (level, def) => {
  const zone = tileZone(def.zone);
  const [x1, , x2] = def.arrow || [1, 0, 0];
  const dir = x2 < x1 ? -1 : 1;
  return {
    update() {
      world.windX = rectsHit(pr(), zone) ? dir * 2.4 : 0;
    }
  };
});

registerTrap('reversing_platform', (level) => {
  const plat = world.movers[0];
  if (!plat) return null;
  const min = plat.osc.min, max = plat.osc.max, mid = (min + max) / 2;
  plat.osc = null;
  let dir = plat.ovx >= 0 ? 1 : -1;
  let speed = 1.0;
  let boosted = false;
  return {
    update(f) {
      const prevX = plat.x;
      const riding = player.onGround &&
        player.x + PW > plat.x && player.x < plat.x + plat.w &&
        Math.abs((player.y + PH) - plat.y) < 5;
      plat.x += dir * speed * f;
      if (dir > 0 && plat.x >= mid) {
        plat.x = mid; dir = -1; speed = boosted ? speed : speed * 1.8; boosted = true;
      } else if (dir < 0 && plat.x <= min) {
        plat.x = min; dir = 1; speed = 1.0; boosted = false;
      }
      if (riding) player.x += plat.x - prevX;
    }
  };
});

registerTrap('fake_wall', (level, def) => {
  const blocks = (level.blocks || []).slice();
  // the two vertical walls are the tallest/narrowest 'blocks' entries
  const wallDefs = blocks.filter(([c0, c1, r0, r1]) => (c1 - c0) <= 2 && (r1 - r0) >= 6);
  const findWall = ([c0, c1, r0, r1]) => world.solids.find(s =>
    Math.abs(s.x - Math.min(c0, c1) * TILE) < 2 && Math.abs(s.y - r0 * TILE) < 2);
  const wall1 = wallDefs[0] && findWall(wallDefs[0]);
  const wall2 = wallDefs[1] && findWall(wallDefs[1]);
  if (wall1) {
    Object.assign(wall1, { collapse: true, collapseMode: 'stand', collapseState: 'idle', collapseT: 0, collapseDelay: 6 });
    (def.ghostSpikes || []).forEach(([c0, c1, row]) => addSpikeRow(c0, c1, row, false));
  }
  if (wall2) wall2.decoy = true; // looks solid, is secretly passable
  return null;
});

registerTrap('avalanche', (level, def) => {
  const zone = tileZone(def.zone);
  const sizes = def.ghostOrbs.map(g => tileOrb(g).r);
  const start = { x: zone.x + zone.w, y: zone.y };
  const end = { x: zone.x, y: zone.y + zone.h };
  const period = 70;
  const clumps = [];
  let t = 0, spawnAt = 0;
  return {
    update(f) {
      t += f;
      if (t >= spawnAt) {
        spawnAt = t + period;
        clumps.push({ p: 0, r: sizes[Math.floor(Math.random() * sizes.length)] });
      }
      for (let i = clumps.length - 1; i >= 0; i--) {
        const c = clumps[i];
        c.p += f / 130;
        c.x = start.x + (end.x - start.x) * c.p;
        c.y = start.y + (end.y - start.y) * c.p;
        if (rectsHit(pr(), { x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 })) die();
        if (c.p >= 1) clumps.splice(i, 1);
      }
    },
    draw(ctx, th) {
      ctx.fillStyle = th['actor/player'];
      clumps.forEach(c => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  };
});

registerTrap('freeze_timer', (level, def) => {
  const zone = tileZone(def.zone);
  const limit = ((def.params && def.params.stillSeconds) || 2) * 60;
  let stillT = 0;
  return {
    update(f) {
      const inZone = rectsHit(pr(), zone);
      const still = inZone && player.onGround && Math.abs(player.vx) < 0.2;
      if (still) {
        stillT += f;
        if (stillT > limit) die();
      } else {
        stillT = 0;
      }
    },
    draw(ctx, th) {
      if (stillT < limit * 0.4) return;
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, (stillT / limit) * 0.5);
      ctx.fillStyle = th['actor/hazard'];
      ctx.fillRect(player.x - 6, player.y - 6, PW + 12, PH + 12);
      ctx.restore();
    }
  };
});

registerTrap('ice_crusher', (level, def) => {
  const left = tileRect(...def.ghostBlocks[0]);
  const right = tileRect(...def.ghostBlocks[1]);
  const leftWall = addSolid(left.x, left.y, left.w, left.h, {});
  const rightWall = addSolid(right.x, right.y, right.w, right.h, {});
  const rate = TILE / 90;
  return {
    update(f) {
      leftWall.w += rate * f;
      rightWall.x -= rate * f;
      rightWall.w += rate * f;
      if (rectsHit(pr(), leftWall) || rectsHit(pr(), rightWall)) die();
    }
  };
});

// ---------------------------------------------------------------- Void ----

registerTrap('gravity_flip', (level, def) => {
  const zone = tileZone(def.zone);
  return {
    update() {
      world.grav = rectsHit(pr(), zone) ? 1 : -1;
    }
  };
});

// --------------------------------------------------------------- Bonus ----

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
  return {
    update(f) {
      if (!started) {
        if (!player.onGround) started = true;
        else return;
      }
      pool.y = Math.max(0, pool.y - rate * f);
      pool.h = world.bounds.h - pool.y;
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
          if (rectsHit(pr(), { x: wallX - len, y: j.y - j.r, w: len, h: j.r * 2 })) die();
        }
      });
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

registerTrap('freefall_elevator', () => {
  const plat = world.movers[0];
  if (!plat) return null;
  const min = plat.osc.min, max = plat.osc.max;
  plat.osc = null;
  const slow = 1.0, fast = 6;
  let phase = 'rising'; // rising (toward top/min) -> falling (fast, toward bottom/max)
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
    }
  };
});

registerTrap('spiked_ceiling_drop', (level, def) => {
  const zone = tileZone(def.zone);
  const ceil = world.solids.find(s => s.ceiling);
  const hangers = world.spikes.filter(sp => sp.ceil);
  const enter = onEnter(zone);
  let dropped = false;
  return {
    update() {
      if (dropped) return;
      if (!enter()) return;
      dropped = true;
      if (ceil) ceil.h += TILE * 2;
      hangers.forEach(sp => { sp.y += TILE * 2; });
      meta.shake = Math.max(meta.shake, 6);
    }
  };
});
