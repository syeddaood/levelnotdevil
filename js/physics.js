// AABB collision helper + the per-frame player physics & trap interactions.

import { W, H, G, JUMP, SPEED, PW, PH } from './config.js';
import { meta, player, world, keys } from './state.js';
import { die } from './effects.js';

export function rectsHit(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function activeSolids() {
  return world.solids.filter(s => !(s.fake && s.fallen));
}

export function updatePlayer(onMoverActivate) {
  // --- horizontal: accelerate toward input, apply friction otherwise ---
  const ACC = 0.55, FRIC = 0.78;
  let dir = 0;
  if (keys['ArrowLeft'] || keys['a']) { dir = -1; player.face = -1; }
  if (keys['ArrowRight'] || keys['d']) { dir = 1; player.face = 1; }
  if (dir !== 0) {
    player.vx += dir * ACC;
    player.vx = Math.max(-SPEED, Math.min(SPEED, player.vx));
  } else {
    player.vx *= FRIC;
    if (Math.abs(player.vx) < 0.1) player.vx = 0;
  }

  // --- jump: coyote time + input buffering + variable height ---
  player.coyote = player.onGround ? 7 : Math.max(0, player.coyote - 1);
  const wantJump = keys['ArrowUp'] || keys['w'] || keys[' '];
  player.jumpBuf = (wantJump && !player.jumpHeld) ? 7 : Math.max(0, player.jumpBuf - 1);
  player.jumpHeld = wantJump;
  if (player.jumpBuf > 0 && player.coyote > 0) {
    player.vy = JUMP; player.onGround = false; player.coyote = 0; player.jumpBuf = 0;
  }
  if (!wantJump && player.vy < -3) player.vy = -3;
  player.vy += G; if (player.vy > 14) player.vy = 14;

  // walk-cycle clock
  if (player.onGround && Math.abs(player.vx) > 0.4) player.animT += Math.abs(player.vx);
  else if (Math.abs(player.vx) <= 0.4) player.animT = 0;

  // --- moving platforms ---
  world.movers.forEach(m => {
    if (m.activated) {
      const arrived = (m.mdir < 0 && m.x <= m.moving.to) || (m.mdir > 0 && m.x >= m.moving.to);
      if (!arrived) m.x += m.mdir * 1.6;
    }
  });
  world.solids.forEach(s => {
    if (!s.osc || (s.fake && s.fallen)) return;
    s.x += s.ovx;
    if (s.x <= s.osc.min) { s.x = s.osc.min; s.ovx = Math.abs(s.ovx); }
    if (s.x >= s.osc.max) { s.x = s.osc.max; s.ovx = -Math.abs(s.ovx); }
  });

  // --- collapsing floors ---
  world.solids.forEach(f => {
    if (!f.fake || f.fallen) return;
    const standing = player.onGround &&
      player.x + PW > f.x && player.x < f.x + f.w &&
      Math.abs((player.y + PH) - f.y) < 4;
    if (standing) { f.t += 16; if (f.t > f.delay) { f.fallen = true; meta.shake = 8; } }
  });

  // --- horizontal move + collide ---
  player.x += player.vx;
  activeSolids().forEach(s => {
    if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, s)) {
      if (player.vx > 0) player.x = s.x - PW;
      else if (player.vx < 0) player.x = s.x + s.w;
    }
  });
  player.x = Math.max(0, Math.min(W - PW, player.x));

  // --- vertical move + collide ---
  player.y += player.vy;
  let grounded = false, standOn = null;
  activeSolids().forEach(s => {
    if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, s)) {
      if (player.vy > 0) { player.y = s.y - PH; player.vy = 0; grounded = true; standOn = s; }
      else if (player.vy < 0) { player.y = s.y + s.h; player.vy = 0.5; }
    }
  });
  player.onGround = grounded;
  if (standOn && standOn.osc) player.x += standOn.ovx;
  if (standOn && standOn.moving) {
    if (!standOn.activated) { standOn.activated = true; onMoverActivate(); }
    const arrived = (standOn.mdir < 0 && standOn.x <= standOn.moving.to) ||
      (standOn.mdir > 0 && standOn.x >= standOn.moving.to);
    if (!arrived) player.x += standOn.mdir * 1.6;
  }

  if (player.y > H + 60) { die(); return; }

  // --- spikes (proximity-armed) ---
  world.spikes.forEach(sp => {
    const near = Math.abs((player.x + PW / 2) - (sp.x + sp.w / 2)) < sp.radius &&
      Math.abs((player.y + PH) - sp.y) < 90;
    if (!sp.up && near) sp.up = true;
    if (sp.up && sp.rise < 26) sp.rise += 2.4;
    if (sp.rise > 6) {
      const box = { x: sp.x, y: sp.y - sp.rise, w: sp.w, h: sp.rise };
      if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, box)) die();
    }
  });

  // --- crushers (proximity-armed) ---
  world.crushers.forEach(c => {
    const near = Math.abs((player.x + PW / 2) - (c.x + c.w / 2)) < c.radius &&
      player.y + PH > c.y + c.h && player.y < c.floorY + 30;
    if (!c.drop && near) c.drop = true;
    if (c.drop) {
      c.vy += 1.3; c.y += c.vy;
      const floor = c.floorY - c.h;
      if (c.y > floor) { c.y = floor; if (c.vy > 3) meta.shake = 10; c.vy = 0; }
    }
    if (rectsHit({ x: player.x, y: player.y, w: PW, h: PH }, c) && c.vy > 2) die();
  });
}
