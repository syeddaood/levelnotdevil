// Builds a level: fixed geometry + one seeded trap combination from its pool.
// Also owns level reset / switching.

import { VARIANTS, PH, mulberry32 } from './config.js';
import { LEVELS } from './levels.js';
import { meta, player, world, hooks } from './state.js';
import { showMsg, hideMsg, syncHud } from './ui.js';

export function buildLevel(i, v) {
  const L = LEVELS[i];
  const rand = mulberry32(i * 5077 + v * 131 + 7);
  const pick = arr => arr[Math.floor(rand() * arr.length)];

  world.solids = L.platforms.map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h }));

  // Runaway platform (bolts once stood on) - maybe.
  world.movers = [];
  const mv = L.pool.mover;
  const moverOn = rand() < mv.chance;
  if (moverOn) {
    const m = world.solids[mv.plat];
    m.moving = { to: mv.to }; m.mdir = mv.dir; m.activated = false;
    world.movers.push(m);
  }

  // Collapsing floors: one guaranteed + chance extras.
  const fakeSet = new Set([pick(L.pool.fakePrimary)]);
  L.pool.fakeExtra.forEach(fe => {
    if (fe.plat === mv.plat && moverOn) return;
    if (rand() < fe.chance) fakeSet.add(fe.plat);
  });
  fakeSet.forEach(idx => {
    const s = world.solids[idx];
    s.fake = true; s.fallen = false; s.t = 0;
    s.delay = 210 + Math.round(rand() * 110);
  });

  // Oscillating floor: at most one patrols (never a fake / mover this round).
  const oscPool = (L.pool.osc || []).slice();
  for (let k = oscPool.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [oscPool[k], oscPool[j]] = [oscPool[j], oscPool[k]];
  }
  for (const oc of oscPool) {
    if (fakeSet.has(oc.plat)) continue;
    if (moverOn && oc.plat === mv.plat) continue;
    if (rand() < oc.chance) {
      const s = world.solids[oc.plat];
      s.osc = { min: oc.min, max: oc.max };
      s.ovx = oc.speed * (rand() < 0.5 ? 1 : -1);
      break;
    }
  }

  // Spikes: arm 2, never on a collapsing floor, never near the spawn.
  const spots = L.pool.spikes.filter(s => !fakeSet.has(s.plat) &&
    !(Math.abs((s.x + s.w / 2) - L.start.x) < 170 && Math.abs(s.y - L.start.y) < 60));
  const shuffled = spots.slice();
  for (let k = shuffled.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [shuffled[k], shuffled[j]] = [shuffled[j], shuffled[k]];
  }
  world.spikes = shuffled.slice(0, Math.min(2, shuffled.length)).map(s => ({
    x: s.x, y: s.y, w: s.w,
    radius: 80 + Math.round(rand() * 40), up: false, rise: 0 }));

  // Crusher: exactly one pool position, proximity-armed.
  const c = pick(L.pool.crushers);
  world.crushers = [{
    x: c.x, y: c.y, w: c.w, h: c.h, floorY: c.floorY,
    radius: 100 + Math.round(rand() * 40), drop: false, vy: 0 }];

  world.portal = { x: L.portal.x, y: L.portal.y, w: 44, h: 60, hue: 0 };
  world.trollLeft = 1;
  syncHud();
}

export function resetPlayer() {
  const st = LEVELS[meta.levelIndex].start;
  player.x = st.x; player.y = st.y - PH; player.vx = 0; player.vy = 0;
  player.dead = false; player.particles = []; player.animT = 0;
  player.coyote = 0; player.jumpBuf = 0;
  meta.state = 'play'; world.chunks = []; meta.hintShown = false;
  buildLevel(meta.levelIndex, meta.variant);
}

export function gotoLevel(i) {
  if (i < 0 || i >= LEVELS.length) return;
  meta.levelIndex = i;
  meta.variant = Math.floor(Math.random() * VARIANTS);
  meta.vanishT = 0;
  resetPlayer();
  showMsg('LEVEL ' + (i + 1), 900);
}

// Late-bind so effects.js can trigger a reset without an import cycle.
hooks.resetPlayer = resetPlayer;
hooks.hideMsg = hideMsg;
