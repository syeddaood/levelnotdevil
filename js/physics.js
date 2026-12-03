// AABB collision helper + the per-frame player physics & trap interactions.
// Player movement feel is unchanged; only trap AI / hazards are extended here.

import { W, H, G, JUMP, SPEED, PW, PH, TILE, SPIKE_H, TRAP_NEAR, TRAP_FAR_MUL, VANISH_ANIM_FRAMES, DOOR_H, PHYS_FPS } from './config.js';
import { meta, player, world, keys, hooks } from './state.js';
import { die } from './effects.js';
import { rectsHit, shrinkRect } from './tileUtil.js';
import { watchForStuckPlayer } from './trapSafety.js';

export { rectsHit };

// Fair-feel rule: a hazard's death box is ~20% smaller than its drawn art.
const HAZARD_SHRINK = 0.2;

export function activeSolids() {
  const list = world.solids.filter(s => s.active !== false && !s.decoy);
  world.crates.forEach(c => {
    if (c.fallen) return;
    list.push({ x: c.x, y: c.y, w: c.w, h: c.h, crate: c });
  });
  return list;
}

function playerCenter() {
  return { x: player.x + PW / 2, y: player.y + PH / 2 };
}

function distTo(cx, cy, tx, ty) {
  const dx = cx - tx, dy = cy - ty;
  return Math.hypot(dx, dy);
}

/** Feet reach the tile top (tight edge trigger — not a wide approach radius). */
function feetOnTile(s) {
  const footL = player.x;
  const footR = player.x + PW;
  const footY = player.y + PH;
  // Need a couple px onto the tile so the previous pad doesn't false-trigger
  if (footR <= s.x + 2 || footL >= s.x + s.w - 2) return false;
  return footY >= s.y - 1 && footY <= s.y + 10;
}

function triggerVanish(s) {
  s.active = false;       // non-solid immediately
  s.vanishing = true;     // visual slide/fade only
  s.vanishT = 0;
  s.vanished = false;
  meta.shake = Math.max(meta.shake, 4);
}

function advanceVanishAnims() {
  world.solids.forEach(s => {
    if (!s.vanishing) return;
    s.vanishT++;
    if (s.vanishT >= VANISH_ANIM_FRAMES) {
      s.vanishing = false;
      s.vanished = true;
    }
  });
}

/** Trigger vanish when feet reach a tile; collision already gone this frame. */
function updateVanishTiles(standOn) {
  if (player.dead || player.locked) {
    advanceVanishAnims();
    return;
  }

  advanceVanishAnims();

  let lostFooting = false;
  world.solids.forEach(s => {
    if (!s.vanishNear || s.decoy || s.vanished || s.vanishing || s.active === false) return;
    if (!feetOnTile(s)) return;
    triggerVanish(s);
    if (standOn === s) lostFooting = true;
  });

  if (lostFooting) {
    player.onGround = false;
  }
}

function syncTravelGapRect(tg) {
  const tiles = tg.tileSolids;
  const n = tiles.length;
  if (!n) return;
  const pos = Math.max(0, Math.min(n - 1, tg.pos));
  const i0 = Math.floor(pos);
  const i1 = Math.min(n - 1, i0 + 1);
  const f = pos - i0;
  const a = tiles[i0], b = tiles[i1];
  // Only the left edge slides; width stays exactly one tile
  tg.x = a.x + (b.x - a.x) * f;
  tg.y = a.y;
  tg.w = tg.tileW;
  tg.h = tg.tileH;
}

function overlapsGap(s, tg) {
  return s.x < tg.x + tg.w && s.x + s.w > tg.x;
}

function onStartPad() {
  const start = world.solids.find(s => s.startPad);
  if (!start) return false;
  return rectsHit(
    { x: player.x, y: player.y, w: PW, h: PH },
    { x: start.x, y: start.y - 4, w: start.w, h: start.h + 4 }
  );
}

/** Single-tile hole slides continuously from exit end toward the player. */
function updateTravelGap(standOn) {
  const tg = world.travelGap;
  if (!tg || player.dead || player.locked) return;

  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  let dt = tg.lastT ? (now - tg.lastT) / 1000 : 1 / 60;
  tg.lastT = now;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 1 / 60;

  const onStart = onStartPad();
  if (!tg.armed) {
    if (tg.wasOnStart && !onStart) {
      tg.armed = true;
      tg.pos = tg.startAt;
      syncTravelGapRect(tg);
      meta.shake = Math.max(meta.shake, 6);
      if (hooks.showMsg) hooks.showMsg('IT MOVES!', 900);
    }
    tg.wasOnStart = onStart;
    return;
  }

  tg.pos += tg.dir * tg.speed * dt;
  if (tg.pos < 0) tg.pos = 0;
  if (tg.pos > tg.tileSolids.length - 1) tg.pos = tg.tileSolids.length - 1;
  syncTravelGapRect(tg);

  let lostFooting = false;
  tg.tileSolids.forEach((s, i) => {
    const platIdx = tg.tileIdx[i];
    if (tg.safe.has(platIdx)) {
      s.active = true;
      return;
    }
    const open = overlapsGap(s, tg);
    if (open && standOn === s) lostFooting = true;
    s.active = !open;
  });

  if (lostFooting) player.onGround = false;
}

function solidsForCrate(except) {
  const list = world.solids.filter(s => s.active !== false && !s.decoy);
  world.crates.forEach(c => {
    if (c.fallen || c === except) return;
    list.push({ x: c.x, y: c.y, w: c.w, h: c.h, crate: c });
  });
  return list;
}

function resolveCrateX(c) {
  solidsForCrate(c).forEach(s => {
    if (!rectsHit(c, s)) return;
    const cx = c.x + c.w / 2, sx = s.x + s.w / 2;
    if (cx < sx) c.x = s.x - c.w;
    else c.x = s.x + s.w;
    c.vx = 0;
  });
  c.x = Math.max(0, Math.min(W - c.w, c.x));
}

function updateCrates() {
  world.crates.forEach(c => {
    if (c.fallen || c.bolted) return;

    const ridden = player.onGround && !player.dead &&
      player.x + PW > c.x + 2 && player.x < c.x + c.w - 2 &&
      Math.abs((player.y + PH) - c.y) < 5;

    if (c.unstable) {
      if (ridden) {
        c.rideT++;
        if (c.rideT > 10) c.vx = c.slideDir * c.slide;
      } else if (Math.abs(c.vx) < 0.1) {
        c.rideT = Math.max(0, c.rideT - 1);
      }
    }

    if (c.vx) {
      const before = c.x;
      c.x += c.vx;
      resolveCrateX(c);
      const moved = c.x - before;
      if (ridden && moved) player.x += moved;
    }

    c.vy += G;
    if (c.vy > 14) c.vy = 14;
    const prevY = c.y;
    c.y += c.vy;
    let landed = false;
    solidsForCrate(c).forEach(s => {
      if (!rectsHit(c, s)) return;
      if (c.vy >= 0 && prevY + c.h <= s.y + 3) {
        c.y = s.y - c.h; c.vy = 0; landed = true;
      } else if (c.vy < 0 && prevY >= s.y + s.h - 3) {
        c.y = s.y + s.h; c.vy = 0.5;
      }
    });
    if (landed && !ridden && !c.unstable) c.vx *= 0.85;
    if (landed && c.unstable && Math.abs(c.vx) > 0.1) {
      /* keep sliding while unstable until fall */
    } else if (landed && c.unstable && !ridden) {
      c.vx *= 0.92;
    }

    if (c.y > H + 50) c.fallen = true;
  });
}

function fireTurret(t) {
  let vx = 0, vy = 0, bx = t.x + t.w / 2, by = t.y + t.h / 2;
  if (t.aim === 'left') { vx = -t.speed; bx = t.x - 4; }
  else if (t.aim === 'right') { vx = t.speed; bx = t.x + t.w + 4; }
  else if (t.aim === 'up') { vy = -t.speed; by = t.y - 4; }
  else { vy = t.speed; by = t.y + t.h + 4; }
  world.bullets.push({ x: bx, y: by, vx, vy, r: 5, life: 200 });
  t.flash = 6;
}

function triggerTurretBurst(t) {
  t.burstLeft = t.burstCount;
  t.cooldown = 0;
}

function updateTurretsAndBullets() {
  // Hidden platform reveal timers
  world.solids.forEach(s => {
    if (!s.hidden) return;
    if (s.revealT > 0) {
      s.revealT--;
      s.active = true;
      if (s.revealT <= 0) s.active = false;
    }
  });

  // Switches
  world.switches.forEach(sw => {
    if (sw.used && sw.once) return;
    const hit = rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, sw);
    if (hit && !sw.inside) {
      if (sw.burst) {
        sw.turretIds.forEach(id => {
          if (world.turrets[id]) triggerTurretBurst(world.turrets[id]);
        });
      }
      if (sw.revealPlat != null && world.solids[sw.revealPlat]) {
        const p = world.solids[sw.revealPlat];
        p.revealT = sw.revealFrames;
        p.active = true;
      }
      if (sw.once) sw.used = true;
      meta.shake = Math.max(meta.shake, 4);
      if (hooks.showMsg) hooks.showMsg('CLICK!', 500);
    }
    sw.inside = hit;
  });

  // Turret firing
  world.turrets.forEach(t => {
    if (t.flash > 0) t.flash--;
    if (t.burstLeft > 0) {
      if (t.cooldown <= 0) {
        fireTurret(t);
        t.burstLeft--;
        t.cooldown = t.burstGap;
      } else t.cooldown--;
      return;
    }
    if (t.mode === 'manual') return;
    if (t.cooldown <= 0) {
      fireTurret(t);
      t.cooldown = t.period;
    } else t.cooldown--;
  });

  // Bullets
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx; b.y += b.vy; b.life--;
    let dead = b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20;
    if (!dead && b.life < 194) {
      activeSolids().forEach(s => {
        if (s.crate) return;
        if (rectsHit({ x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 }, s)) dead = true;
      });
    }
    if (!dead) {
      const dx = (player.x + PW / 2) - b.x, dy = (player.y + PH / 2) - b.y;
      if (dx * dx + dy * dy < (b.r + 10) * (b.r + 10)) {
        die();
        return true;
      }
    }
    if (dead) world.bullets.splice(i, 1);
  }
  return false;
}

/** Proximity reveal + optional phase re-hide + timed fallback. */
function updateStealth(trap, cx, cy, trapX, trapY) {
  if (!trap.invisible && !trap.phase) {
    // Always-visible traps stay armed
    trap.armed = true; trap.visible = true;
    return;
  }
  const near = trap.radius || TRAP_NEAR;
  const far = near * TRAP_FAR_MUL;
  const d = distTo(cx, cy, trapX, trapY);

  if (!trap.armed) {
    if (d <= near || meta.playT >= trap.revealAfter) {
      trap.armed = true; trap.visible = true;
    }
  } else if (trap.phase && d > far) {
    trap.armed = false; trap.visible = false;
  }
}

function patrol(obj) {
  if (obj.wrapX && obj.axis === 'x') {
    // Loop through the screen seam so the blade can meet you on reappear
    obj.x += obj.dir * obj.speed;
    if (obj.dir > 0 && obj.x > W + obj.r) obj.x = -obj.r;
    if (obj.dir < 0 && obj.x < -obj.r) obj.x = W + obj.r;
    return;
  }
  if (obj.axis === 'y') {
    obj.y += obj.dir * obj.speed;
    if (obj.y <= obj.min) { obj.y = obj.min; obj.dir = 1; }
    if (obj.y >= obj.max) { obj.y = obj.max; obj.dir = -1; }
  } else {
    obj.x += obj.dir * obj.speed;
    if (obj.x <= obj.min) { obj.x = obj.min; obj.dir = 1; }
    if (obj.x >= obj.max) { obj.x = obj.max; obj.dir = -1; }
  }
}

/** Stepping-stone doors: land to reveal the next; last reveals a sinking exit. */
function updateDoorChain(standOn) {
  const chain = world.doorChain;
  if (!chain) return;

  const p = world.portal;
  if (p && p.sinking && !p.gone && !p.closing) {
    p.y += p.sinkSpeed;
    if (p.y >= p.sinkKillY) {
      p.gone = true;
      p.active = false;
      p.hidden = true;
      if (hooks.showMsg) hooks.showMsg('TOO SLOW...', 900);
    }
  }

  if (!standOn || !standOn.stepDoor || standOn.triggered) return;
  const i = standOn.stepIndex;
  const step = chain.steps[i];
  if (!step || step.triggered) return;

  step.triggered = true;
  standOn.triggered = true;
  meta.shake = Math.max(meta.shake, 4);

  if (chain.dropBehind && i > 0) {
    const prev = chain.steps[i - 1];
    if (prev && prev.solid) {
      prev.solid.active = false;
      prev.revealed = false;
    }
  }

  if (i + 1 < chain.steps.length) {
    const next = chain.steps[i + 1];
    next.revealed = true;
    next.solid.active = true;
    if (hooks.showMsg && i === 0) hooks.showMsg('KEEP GOING...', 700);
  } else if (!chain.sinkSpawned && p) {
    chain.sinkSpawned = true;
    p.x = chain.sink.x;
    p.y = chain.sink.y;
    p.hidden = false;
    p.active = true;
    p.gone = false;
    p.sinking = true;
    p.sinkSpeed = chain.sink.speed;
    p.sinkKillY = chain.sink.killY;
    meta.shake = Math.max(meta.shake, 8);
    if (hooks.showMsg) hooks.showMsg('BEHIND YOU!', 1100);
  }
}

/** Exit tile + door slide when the player jumps; stop at `to` or when gate starts closing. */
function syncJumpFleePortal(jf) {
  const p = world.portal;
  if (!p || !jf || !jf.plat) return;
  const ox = jf.portalOx != null ? jf.portalOx : (p.ox || 0);
  const side = p.side || 'top';
  p.x = jf.plat.x + ox;
  p.y = side === 'bottom' ? jf.plat.y + jf.plat.h : jf.plat.y - DOOR_H;
}

function tryArmJumpFlee() {
  const jf = world.jumpFlee;
  if (!jf || jf.done || jf.activated) return;
  if (player.x + PW / 2 < jf.armX) return;
  jf.activated = true;
  meta.shake = Math.max(meta.shake, 5);
  if (hooks.showMsg) hooks.showMsg('IT RUNS!', 900);
}

function updateJumpFlee(standOn) {
  const jf = world.jumpFlee;
  if (!jf || !jf.plat) return;

  // Gate shutter started — lock the exit in place
  if (world.portal && world.portal.closing) {
    jf.done = true;
    syncJumpFleePortal(jf);
    return;
  }

  if (!jf.activated || jf.done) {
    syncJumpFleePortal(jf);
    return;
  }

  const spd = jf.speed;
  const prevX = jf.plat.x;
  let next = jf.plat.x + jf.dir * spd;
  const arrived = (jf.dir < 0 && next <= jf.to) || (jf.dir > 0 && next >= jf.to);
  if (arrived) {
    jf.plat.x = jf.to;
    jf.done = true;
  } else {
    jf.plat.x = next;
  }
  const dx = jf.plat.x - prevX;
  if (standOn === jf.plat && dx) player.x += dx;
  syncJumpFleePortal(jf);
}

export function updatePlayer(onMoverActivate, dt = 1 / PHYS_FPS) {
  // Door-close lock: freeze in place, ignore all controls
  if (player.locked) {
    player.vx = 0;
    player.vy = 0;
    return;
  }

  // Constants are tuned as px/frame @ 60fps. Scale by real elapsed time (seconds)
  // so walk/jump feel the same at 30 / 60 / 120 Hz. Applied once here only.
  const f = Math.max(0, dt) * PHYS_FPS;

  // --- horizontal: accelerate toward input, apply friction otherwise ---
  // Ice (Frost world) and sticky-floor zones (a trap mechanic) are the two
  // explicitly-permitted exceptions to "don't change player physics".
  const speedCap = SPEED * (world.speedMul || 1);
  const ACC = 0.55 * (world.speedMul || 1);
  const FRIC = world.ice ? 0.965 : 0.78;
  let dir = 0;
  if (keys['ArrowLeft'] || keys['a']) { dir = -1; player.face = -1; }
  if (keys['ArrowRight'] || keys['d']) { dir = 1; player.face = 1; }
  if (world.ctrlInvert && dir !== 0) {
    dir = -dir;
    player.face = -player.face;
  }
  if (dir !== 0) {
    player.vx += dir * ACC * f;
    player.vx = Math.max(-speedCap, Math.min(speedCap, player.vx));
  } else {
    player.vx *= Math.pow(FRIC, f);
    if (Math.abs(player.vx) < 0.1) player.vx = 0;
  }
  if (world.windX) player.vx += world.windX * f;

  // --- jump: coyote time + input buffering + variable height ---
  const gSign = world.grav < 0 ? -1 : 1;
  player.coyote = player.onGround ? 7 : Math.max(0, player.coyote - f);
  const wantJump = keys['ArrowUp'] || keys['w'] || keys[' '];
  player.jumpBuf = (wantJump && !player.jumpHeld) ? 7 : Math.max(0, player.jumpBuf - f);
  player.jumpHeld = wantJump;
  if ((player.jumpBuf > 0 && player.coyote > 0) || (world.forcedJumpZone && player.onGround)) {
    player.vy = JUMP * gSign; player.onGround = false; player.coyote = 0; player.jumpBuf = 0;
    player.springArc = false;
    tryArmJumpFlee();
  }
  // Spring: full arc unless you tap jump early to cut it. Normal jumps: release to cut.
  if (player.springArc) {
    const tapped = wantJump && !player.springJumpWas;
    const rising = gSign > 0 ? player.vy < -6 : player.vy > 6;
    if (tapped && rising) {
      player.vy = gSign > 0
        ? Math.min(-7, player.vy * 0.45)
        : Math.max(7, player.vy * 0.45);
      player.springArc = false;
    }
    if (gSign > 0 ? player.vy >= -0.5 : player.vy <= 0.5) player.springArc = false;
  } else if (!wantJump) {
    if (gSign > 0 && player.vy < -3) player.vy = -3;
    if (gSign < 0 && player.vy > 3) player.vy = 3;
  }
  player.springJumpWas = wantJump;
  player.vy += G * gSign * f;
  if (player.vy * gSign > 14) player.vy = 14 * gSign;

  // walk-cycle clock
  if (player.onGround && Math.abs(player.vx) > 0.4) player.animT += Math.abs(player.vx) * f;
  else if (Math.abs(player.vx) <= 0.4) player.animT = 0;

  // --- moving platforms ---
  world.movers.forEach(m => {
    if (m.activated) {
      const arrived = (m.mdir < 0 && m.x <= m.moving.to) || (m.mdir > 0 && m.x >= m.moving.to);
      if (!arrived) m.x += m.mdir * 1.6;
    }
  });
  world.solids.forEach(s => {
    if (!s.osc || s.collapseState === 'fallen') return;
    if (s.osc.axis === 'y') {
      s.y += s.ovx;
      if (s.y <= s.osc.min) { s.y = s.osc.min; s.ovx = Math.abs(s.ovx); }
      if (s.y >= s.osc.max) { s.y = s.osc.max; s.ovx = -Math.abs(s.ovx); }
      return;
    }
    if (s.osc.rhythm && world.rhythm) {
      const period = world.rhythm.period;
      const beats = world.rhythm.beats;
      const beat = Math.floor(meta.playT / period) % beats;
      const frac = (meta.playT % period) / period;
      const safe = s.osc.safeBeat;
      const prevBeat = (safe + beats - 1) % beats;
      // Slide in late on the prior beat, hold through the safe beat, then retreat
      let target = s.osc.away;
      if (beat === safe || (beat === prevBeat && frac > 0.25)) target = s.osc.align;
      const prev = s.x;
      const spd = s.osc.speed;
      if (s.x < target) s.x = Math.min(target, s.x + spd);
      else if (s.x > target) s.x = Math.max(target, s.x - spd);
      if (s.osc.min != null) s.x = Math.max(s.osc.min, s.x);
      if (s.osc.max != null) s.x = Math.min(s.osc.max, s.x);
      s.ovx = s.x - prev;
      return;
    }
    s.x += s.ovx;
    if (s.x <= s.osc.min) { s.x = s.osc.min; s.ovx = Math.abs(s.ovx); }
    if (s.x >= s.osc.max) { s.x = s.osc.max; s.ovx = -Math.abs(s.ovx); }
  });

  // spring squash animation decay
  world.solids.forEach(s => {
    if (s.squash > 0) s.squash--;
  });

  // --- collapsing tiles: 'stand' (falls after being stood on) or 'leave'
  // (falls ~0.4s after the player steps off) — covers fake floors, crumble
  // bridges, melting ice, hot floors, chain reactions, etc.
  world.solids.forEach(s => {
    if (!s.collapse || s.collapseState === 'fallen' || s.collapseMode === 'manual') return;
    const stoodOn = player.onGround &&
      player.x + PW > s.x + 2 && player.x < s.x + s.w - 2 &&
      (gSign > 0
        ? Math.abs((player.y + PH) - s.y) < 4
        : Math.abs(player.y - (s.y + s.h)) < 4);
    if (s.collapseMode === 'leave') {
      if (stoodOn) {
        s.wasStood = true;
        s.collapseState = 'idle';
        s.collapseT = 0;
      } else if (s.wasStood) {
        s.collapseState = 'warn';
        s.collapseT += f;
        if (s.collapseT > s.collapseDelay) {
          s.collapseState = 'fallen';
          s.active = false;
          meta.shake = Math.max(meta.shake, 4);
          if (s.onFall) s.onFall(s);
        }
      }
    } else if (stoodOn) {
      if (s.collapseState === 'idle') { s.collapseState = 'warn'; meta.shake = Math.max(meta.shake, 4); }
      s.collapseT += f;
      if (s.collapseT > s.collapseDelay) {
        s.collapseState = 'fallen';
        s.active = false;
        meta.shake = Math.max(meta.shake, 6);
        if (s.onFall) s.onFall(s);
      }
    }
  });

  // --- horizontal move + collide (push crates when not bolted) ---
  player.x += player.vx * f;
  activeSolids().forEach(s => {
    if (s.pad) return; // thin bounce pads: solid from above only, never block sideways
    if (!rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, s)) return;
    const fromSide = player.y + PH > s.y + 10 && player.y < s.y + s.h - 2;
    if (s.crate && s.crate.bolted && fromSide && Math.abs(player.vx) > 0.4) {
      s.crate.pushTry = (s.crate.pushTry || 0) + 1;
      if (s.crate.pushTry === 25 && hooks.showMsg) hooks.showMsg("IT WON'T BUDGE!", 900);
    }
    if (s.crate && !s.crate.bolted && fromSide && Math.abs(player.vx) > 0.15) {
      const amt = player.vx > 0 ? Math.min(1.9, player.vx) : Math.max(-1.9, player.vx);
      pushCrate(s.crate, amt);
    }
    if (player.vx > 0) player.x = s.x - PW;
    else if (player.vx < 0) player.x = s.x + s.w;
  });
  if (world.wrapX) {
    let wrapped = false;
    if (player.x + PW < 0) { player.x += W; wrapped = true; }
    else if (player.x > W) { player.x -= W; wrapped = true; }
    if (wrapped) {
      activeSolids().forEach(s => {
        if (!rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, s)) return;
        const cx = player.x + PW / 2;
        const sx = s.x + s.w / 2;
        if (cx < sx) player.x = s.x - PW;
        else player.x = s.x + s.w;
      });
    }
  } else {
    player.x = Math.max(0, Math.min(world.bounds.w - PW, player.x));
  }

  // --- vertical move + collide (side-aware so gravity flips don't glue you into floors) ---
  const prevY = player.y;
  player.y += player.vy * f;
  let grounded = false, standOn = null;
  const gs = world.grav < 0 ? -1 : 1;
  activeSolids().forEach(s => {
    if (!rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, s)) return;
    const top = s.y, bot = s.y + s.h;
    const prevBottom = prevY + PH, prevTop = prevY;
    if (gs > 0) {
      // Land on top when crossing downward onto the surface
      if (player.vy >= 0 && prevBottom <= top + 2) {
        player.y = top - PH; player.vy = 0; grounded = true; standOn = s;
        if (s.pad) {
          if (s.mimic) { die(); return; }
          player.vy = s.boost;
          if (s.kick) player.vx = s.kick;
          player.springArc = true;
          player.springJumpWas = wantJump;
          player.onGround = false;
          grounded = false;
          standOn = null;
          s.squash = 10;
          meta.shake = Math.max(meta.shake, 3);
          if (s.onBounce) s.onBounce(s);
        }
      } else if (player.vy < 0 && prevTop >= bot - 2) {
        player.y = bot; player.vy = 0.5;
      }
    } else {
      // Inverted: land on underside when crossing upward onto it
      if (player.vy <= 0 && prevTop >= bot - 2) {
        player.y = bot; player.vy = 0; grounded = true; standOn = s;
        if (s.pad) {
          if (s.mimic) { die(); return; }
          player.vy = Math.abs(s.boost);
          if (s.kick) player.vx = s.kick;
          player.springArc = true;
          player.springJumpWas = wantJump;
          player.onGround = false;
          grounded = false;
          standOn = null;
          s.squash = 10;
          meta.shake = Math.max(meta.shake, 3);
          if (s.onBounce) s.onBounce(s);
        }
      } else if (player.vy > 0 && prevBottom <= top + 2) {
        player.y = top - PH; player.vy = -0.5;
      }
    }
  });
  player.onGround = grounded;
  if (standOn && standOn.osc) {
    if (standOn.osc.axis === 'y') player.y += standOn.ovx;
    else player.x += standOn.ovx;
  }
  if (standOn && standOn.moving) {
    if (!standOn.activated) { standOn.activated = true; onMoverActivate(); }
    const arrived = (standOn.mdir < 0 && standOn.x <= standOn.moving.to) ||
      (standOn.mdir > 0 && standOn.x >= standOn.moving.to);
    if (!arrived) player.x += standOn.mdir * 1.6;
  }

  updateVanishTiles(standOn);

  updateTravelGap(standOn);

  updateJumpFlee(standOn);

  updateDoorChain(standOn);

  updateCrates();

  // --- control invert lines (swap left/right on edge enter) ---
  world.ctrlTriggers.forEach(t => {
    if (t.used) return;
    const hit = rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, t);
    if (hit && !t.inside) {
      world.ctrlInvert = !world.ctrlInvert;
      meta.shake = Math.max(meta.shake, 5);
      if (t.once) t.used = true;
    }
    t.inside = hit;
  });

  // --- gravity flip triggers (after move, on edge enter) ---
  world.gravTriggers.forEach(t => {
    if (t.used) return;
    const hit = rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, t);
    if (t.airOnly && player.onGround) {
      t.inside = false;
      return;
    }
    if (hit && !t.inside) {
      const wasGrounded = player.onGround;
      const doInvert = t.invertVy === true || (t.invertVy === 'air' && !wasGrounded);
      if (t.mode === 'set') world.grav = t.grav;
      else world.grav *= -1;
      world.gravFlips++;
      if (doInvert) player.vy = -player.vy;
      // Peel off the surface you were stuck to so the next frame can fall the new way
      if (wasGrounded) {
        if (world.grav < 0) { player.y -= 6; player.vy = Math.min(player.vy, -2.5); }
        else { player.y += 6; player.vy = Math.max(player.vy, 2.5); }
      } else if (!doInvert) {
        if (world.grav < 0) player.vy = Math.min(player.vy, -1);
        else player.vy = Math.max(player.vy, 1);
      }
      player.onGround = false;
      player.springArc = false;
      meta.shake = Math.max(meta.shake, 6);
      if (t.once) t.used = true;
      if (world.portal && world.portal.needFlips > 0 &&
          world.gravFlips >= world.portal.needFlips && world.portal.hidden) {
        world.portal.hidden = false;
        world.portal.active = true;
        if (hooks.showMsg) hooks.showMsg('A DOOR APPEARED!', 1000);
      }
    }
    t.inside = hit;
  });

  const gNow = world.grav < 0 ? -1 : 1;
  if (gNow > 0 && player.y > world.bounds.h + 60) { die(); return; }
  if (gNow < 0 && player.y < -60) { die(); return; }
  if (player.y > world.bounds.h + 120 || player.y < -120) { die(); return; }

  const { x: cx, y: cy } = playerCenter();

  // --- liquid pools (lava/acid/water): instant death on contact ---
  for (const p of world.pools) {
    if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, shrinkRect(p, HAZARD_SHRINK))) { die(p); break; }
  }

  // --- rule zones (ambient, from level.props): Mirror/Gravity/Forced-jump/
  // Freeze. Several traps' whole effect IS one of these zones (no extra
  // code needed); a few add a specific twist on top (see traps.js). ---
  {
    const prZone = { x: player.x, y: player.y, w: PW, h: PH };
    let anyMirror = false, insideMirror = false;
    let anyGravity = false, insideGravity = false;
    let insideForced = false;
    let anyFreeze = false, insideFreeze = false, freezeZone = null;
    world.props.forEach(p => {
      if (p.component !== 'zone' || p.hidden) return;
      const inside = rectsHit(prZone, p);
      if (p.variant === 'Kind=Mirror') { anyMirror = true; insideMirror = insideMirror || inside; }
      else if (p.variant === 'Kind=Gravity') { anyGravity = true; insideGravity = insideGravity || inside; }
      else if (p.variant === 'Kind=Forced jump') { if (inside) insideForced = true; }
      else if (p.variant === 'Kind=Freeze') { anyFreeze = true; if (inside) { insideFreeze = true; freezeZone = p; } }
    });
    if (anyMirror) world.ctrlInvert = insideMirror;
    if (anyGravity) {
      // Edge-triggered, not "while inside" — so a self-toggling trap
      // (gravity_timer) can flip repeatedly without this fighting it back
      // every frame the player is still inside the same zone.
      if (insideGravity && !world.insideGravityZone) world.grav = -1;
      else if (!insideGravity && world.insideGravityZone) world.grav = 1;
      world.insideGravityZone = insideGravity;
    }
    world.forcedJumpZone = insideForced;
    if (anyFreeze) {
      if (insideFreeze && player.onGround && Math.abs(player.vx) < 0.2) {
        world.freezeStillT += f;
        if (world.freezeStillT > 60) die(freezeZone);
      } else {
        world.freezeStillT = 0;
      }
    }
  }

  // --- portals (ambient, from level.props): entering an "In" teleports to
  // its paired "Out"/"Bad out", keeping velocity (brief: shared mechanic). ---
  world.props.forEach(p => {
    if (p.component !== 'portal' || p.variant !== 'Kind=In' || !p.pairTo) return;
    const inside = rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, p);
    if (inside && !p._inside) {
      const target = p.pairTo;
      player.x = target.x + target.w / 2 - PW / 2;
      player.y = target.y + target.h / 2 - PH / 2;
      meta.shake = Math.max(meta.shake, 4);
    }
    p._inside = inside;
  });

  // --- checkpoints: respawn at the most recently touched flag ---
  world.checkpoints.forEach(c => {
    if (c.touched) return;
    if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, c)) {
      c.touched = true;
      meta.checkpoint = { x: c.x + c.w / 2 - PW / 2, y: c.y + c.h - PH, row: (c.y + c.h) / TILE };
      meta.shake = Math.max(meta.shake, 3);
      if (hooks.showMsg) hooks.showMsg('CHECKPOINT', 700);
    }
  });

  // --- shards: optional pickups, 3 per level, banked on level completion ---
  world.shards.forEach(s => {
    if (s.taken) return;
    const scx = s.x + s.size / 2, scy = s.y + s.size / 2;
    const dx = cx - scx, dy = cy - scy;
    if (dx * dx + dy * dy < (s.size * 0.7) * (s.size * 0.7)) {
      // Daily-challenge "shards bite" twist (js/daily.js): same shards,
      // reversed role — touching one kills instead of collecting it.
      if (world.dailyHazardShards) { die({ x: s.x, y: s.y, w: s.size, h: s.size }); return; }
      s.taken = true;
      if (s.onTake) s.onTake(s);
    }
  });

  if (world.trapRuntime && world.trapRuntime.update) world.trapRuntime.update(f, { cx, cy });
  world.trapRuntimes.forEach(t => { if (t.update) t.update(f, { cx, cy }); });

  // --- coins (bait collectibles; last of a group can arm coinTrigger spikes) ---
  world.coins.forEach(c => {
    if (c.taken) return;
    c.bob += 0.09;
    const cyCoin = c.y + Math.sin(c.bob) * 3.5;
    const dx = cx - c.x, dy = cy - cyCoin;
    if (dx * dx + dy * dy >= (c.r + 12) * (c.r + 12)) return;
    c.taken = true;
    const left = world.coins.some(o => o.group === c.group && !o.taken);
    if (left) return;
    world.spikes.forEach(sp => {
      if (sp.coinTrigger !== c.group) return;
      sp.popping = true;
      sp.visible = true;
    });
  });

  // --- spikes (floor + ceiling) ---
  world.spikes.forEach(sp => {
    if (sp.coinTrigger || sp.popTrigger) {
      if (sp.popping) {
        sp.rise = Math.min(sp.h || SPIKE_H, sp.rise + 4.5 * f);
        sp.visible = true;
        sp.armed = sp.rise > 3;
      }
    } else if (sp.pulse) {
      // Timed arm/disarm cycle: safe -> warn (blink, not lethal) -> armed -> safe.
      // Frame-rate independent (scaled by f) per the new-trap physics requirement.
      sp.pulseT += f;
      const h = sp.h || SPIKE_H;
      const cyc = sp.pulseT % sp.pulse.period;
      const armStart = sp.pulse.period - sp.pulse.armFor;
      const warnStart = armStart - sp.pulse.warnFor;
      if (cyc >= armStart) {
        sp.warn = false;
        sp.rise = Math.min(h, sp.rise + 4.5 * f);
        sp.armed = sp.rise > 3;
      } else if (cyc >= warnStart) {
        sp.warn = true;
        sp.armed = false;
      } else {
        sp.warn = false;
        sp.armed = false;
        sp.rise = Math.max(0, sp.rise - 4.5 * f);
      }
    } else {
      const midY = sp.ceil ? sp.y + sp.h / 2 : sp.y - sp.h / 2;
      updateStealth(sp, cx, cy, sp.x + sp.w / 2, midY);
      if (sp.move && sp.armed) {
        if (sp.move.axis === 'y') {
          sp.y += sp.dir * sp.move.speed;
          if (sp.y <= sp.move.min) { sp.y = sp.move.min; sp.dir = 1; }
          if (sp.y >= sp.move.max) { sp.y = sp.move.max; sp.dir = -1; }
        } else {
          sp.x += sp.dir * sp.move.speed;
          if (sp.x <= sp.move.min) { sp.x = sp.move.min; sp.dir = 1; }
          if (sp.x >= sp.move.max) { sp.x = sp.move.max; sp.dir = -1; }
        }
      }
    }
    if (!sp.armed) return;
    const hh = (sp.coinTrigger || sp.popTrigger) ? sp.rise : (sp.rise != null ? sp.rise : sp.h);
    if (hh < 2) return;
    const box = sp.ceil
      ? { x: sp.x, y: sp.y, w: sp.w, h: hh }
      : { x: sp.x, y: sp.y - hh, w: sp.w, h: hh };
    if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, shrinkRect(box, HAZARD_SHRINK))) die();
  });

  // --- orbs ---
  world.orbs.forEach(o => {
    updateStealth(o, cx, cy, o.x, o.y);
    if (o.armed) patrol(o);
    if (!o.armed) return;
    const dx = cx - o.x, dy = cy - o.y;
    if (dx * dx + dy * dy < (o.r + 8) * (o.r + 8)) die();
  });

  // --- saws ---
  world.saws.forEach(sw => {
    updateStealth(sw, cx, cy, sw.x, sw.y);
    if (sw.armed) {
      patrol(sw);
      sw.angle = (sw.angle || 0) + 0.35;
    }
    if (!sw.armed) return;
    const dx = cx - sw.x, dy = cy - sw.y;
    if (dx * dx + dy * dy < (sw.r + 6) * (sw.r + 6)) die();
  });

  // --- saw spinners: always-visible, fixed position, spins forever; deadly
  // on contact with the disc (circle, 80% of the drawn radius, same "hazard
  // death box is smaller than its art" convention as HAZARD_SHRINK). ---
  world.sawSpinners.forEach(sw => {
    sw.angle += 0.35 * f;
    const hitR = sw.r * 0.8;
    const dx = cx - sw.x, dy = cy - sw.y;
    if (dx * dx + dy * dy < hitR * hitR) die();
  });

  // --- saw runners: always-visible, slides between two end stops on one
  // row at a steady speed, pausing at each end, then reversing; only the
  // top half (above the floor it's half-buried in) is deadly — the slot
  // itself is safe to walk on when the saw isn't there. ---
  world.sawRunners.forEach(sw => {
    sw.angle += 0.35 * f;
    if (sw.pauseT > 0) {
      sw.pauseT = Math.max(0, sw.pauseT - dt);
    } else {
      sw.x += sw.dir * sw.speed * dt;
      if (sw.x <= sw.loX) { sw.x = sw.loX; sw.dir = 1; sw.pauseT = sw.pauseSec; }
      else if (sw.x >= sw.hiX) { sw.x = sw.hiX; sw.dir = -1; sw.pauseT = sw.pauseSec; }
    }
    const hitR = sw.r * 0.8;
    const box = { x: sw.x - hitR, y: sw.y - hitR, w: hitR * 2, h: hitR };
    if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, box)) die();
  });

  // --- pendulum blades: swing from a fixed anchor; always visible (no stealth) ---
  world.pendulums.forEach(p => {
    p.t += p.speed * f;
    const angle = p.maxAngle * Math.sin(p.t);
    p.angle = angle;
    p.bx = p.ax + Math.sin(angle) * p.len;
    p.by = p.ay + Math.cos(angle) * p.len;
    const dx = cx - p.bx, dy = cy - p.by;
    if (dx * dx + dy * dy < (p.r + 6) * (p.r + 6)) die();
  });

  // --- falling ceiling drops: idle -> warn (wobble) -> falling -> cooldown -> idle ---
  world.drops.forEach(d => {
    if (d.state === 'idle') {
      if (Math.abs(cx - d.x) < d.triggerRadius) { d.state = 'warn'; d.timer = 0; }
    } else if (d.state === 'warn') {
      d.timer += f;
      if (d.timer >= d.warnFor) { d.state = 'falling'; d.vy = 0; }
    } else if (d.state === 'falling') {
      d.vy += G * f;
      d.y += d.vy * f;
      const dx = cx - d.x, dy = cy - d.y;
      if (dx * dx + dy * dy < (d.r + 6) * (d.r + 6)) die();
      if (d.y >= d.fallTo || d.y > H + 50) { d.state = 'resetting'; d.timer = 0; }
    } else if (d.state === 'resetting') {
      d.timer += f;
      if (d.timer >= d.cooldown) { d.state = 'idle'; d.y = d.restY; d.vy = 0; }
    }
  });

  watchForStuckPlayer(f);

  if (updateTurretsAndBullets()) return;
}
