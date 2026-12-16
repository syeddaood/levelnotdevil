// Stunt Wheels physics: a car body and two wheels on springs, on terrain made of line
// segments. World units are metres, y points up. Pure code (no DOM), so it can be tested
// on its own. step() advances one fixed tick; the game calls it at 120 Hz, and each tick
// runs a few substeps for stiff springs.

export const TICK = 1 / 120;
const SUB = 4;
const CELL = 2;

// The car, in the body's own frame (x forward, y up)
export const CAR = {
  mass: 1, inertia: 0.55,
  wheelMass: 0.15, wheelR: 0.42,
  mounts: [[-0.85, -0.25], [0.88, -0.25]],
  rest: 0.45, maxComp: 0.3, maxExt: 0.22,
  // hull points: [x, y, radius, crash?]
  hull: [
    [-1.18, -0.32, 0.06, false], [1.2, -0.32, 0.06, false], [1.32, 0.02, 0.06, false],
    [-1.22, 0.06, 0.06, false], [0.0, -0.36, 0.06, false],
    [-0.62, 0.56, 0.07, true], [0.3, 0.56, 0.07, true], [-0.15, 0.82, 0.2, true]
  ]
};

/** Car numbers from the garage levels (0..5 each). */
export function carStats(up = {}) {
  const e = up.engine || 0, t = up.tyres || 0, s = up.susp || 0, a = up.air || 0;
  return {
    torque: 2.3 * (1 + 0.14 * e),
    vmax: 21 * (1 + 0.07 * e),
    mu: 1.0 + 0.12 * t,
    ks: 95 * (1 + 0.12 * s),
    cs: 5.5 * (1 + 0.25 * s),
    air: 9 * (1 + 0.15 * a),
    airMax: 6 * (1 + 0.08 * a)
  };
}

/** Turn a level's shapes into segments in a grid of cells along x. */
export function buildTerrain(level) {
  const segs = [];
  const add = (x1, y1, x2, y2, gate) => segs.push({ x1, y1, x2, y2, gate, stamp: 0 });
  for (const pl of level.ground) {
    for (let i = 0; i + 3 < pl.length; i += 2) add(pl[i], pl[i + 1], pl[i + 2], pl[i + 3], null);
  }
  const loops = (level.loops || []).map((L, li) => {
    const cx = L.x, cy = L.y + L.r, n = 56;
    const pts = [];
    for (let k = 0; k <= n; k++) {
      const a = -Math.PI / 2 + k / n * Math.PI * 2;
      pts.push(cx + Math.cos(a) * L.r, cy + Math.sin(a) * L.r);
    }
    for (let k = 0; k < n; k++) {
      const side = k < n / 2 ? 'R' : 'L';
      add(pts[k * 2], pts[k * 2 + 1], pts[k * 2 + 2], pts[k * 2 + 3], { loop: li, side });
    }
    return { cx, cy, r: L.r, pts };
  });
  let minX = Infinity, maxX = -Infinity, minY = Infinity;
  for (const s of segs) { minX = Math.min(minX, s.x1, s.x2); maxX = Math.max(maxX, s.x1, s.x2); minY = Math.min(minY, s.y1, s.y2); }
  const x0 = Math.floor(minX / CELL) - 1;
  const cells = [];
  for (const s of segs) {
    const a = Math.floor((Math.min(s.x1, s.x2) - 1) / CELL) - x0, b = Math.floor((Math.max(s.x1, s.x2) + 1) / CELL) - x0;
    for (let c = a; c <= b; c++) (cells[c] || (cells[c] = [])).push(s);
  }
  return { segs, cells, x0, loops, minX, maxX, minY };
}

export function makeWorld(level, up) {
  const terrain = buildTerrain(level);
  const st = carStats(up);
  const g = level.gravity || 20;
  const sx = level.start, sy = groundY(terrain, sx) + 1.35;
  const car = {
    x: sx, y: sy, a: 0, vx: 0, vy: 0, w: 0,
    wheels: CAR.mounts.map(([mx, my]) => ({ x: sx + mx, y: sy + my - CAR.rest, vx: 0, vy: 0, w: 0, spin: 0, ground: false, slip: 0 })),
    air: 0, crashed: false, airSpin: 0
  };
  return { level, terrain, st, g, car, phase: terrain.loops.map(() => 0), stamp: 1, t: 0, landed: 0 };
}

/** Height of the highest non-loop ground under x (for spawning). */
export function groundY(terrain, x) {
  let best = -Infinity;
  for (const s of terrain.segs) {
    if (s.gate) continue;
    const lo = Math.min(s.x1, s.x2), hi = Math.max(s.x1, s.x2);
    if (x < lo || x > hi || hi === lo) continue;
    const y = s.y1 + (s.y2 - s.y1) * (x - s.x1) / (s.x2 - s.x1);
    if (y > best) best = y;
  }
  return best === -Infinity ? 0 : best;
}

function active(w, s) {
  if (!s.gate) return true;
  const ph = w.phase[s.gate.loop];
  return s.gate.side === 'R' ? ph === 0 : ph === 1;
}

// Calls fn(seg, qx, qy, d) for every active segment closer than r to (x, y)
function near(w, x, y, r, fn) {
  const T = w.terrain;
  const stamp = ++w.stamp;
  const a = Math.floor((x - r) / CELL) - T.x0, b = Math.floor((x + r) / CELL) - T.x0;
  for (let c = a; c <= b; c++) {
    const list = T.cells[c];
    if (!list) continue;
    for (const s of list) {
      if (s.stamp === stamp) continue;
      s.stamp = stamp;
      if (!active(w, s)) continue;
      const ex = s.x2 - s.x1, ey = s.y2 - s.y1;
      const L2 = ex * ex + ey * ey;
      let u = L2 > 0 ? ((x - s.x1) * ex + (y - s.y1) * ey) / L2 : 0;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const qx = s.x1 + ex * u, qy = s.y1 + ey * u;
      const d = Math.hypot(x - qx, y - qy);
      if (d < r) fn(s, qx, qy, d);
    }
  }
}

/**
 * One fixed tick. input: { gas, brake }. Returns events: { coins: [], crash, landed }.
 */
export function step(w, input) {
  const c = w.car, st = w.st;
  const dt = TICK / SUB;
  const ev = { crash: false, land: 0, flip: 0 };
  // loop gates: the far side of a loop only counts once the car has gone over the top
  w.terrain.loops.forEach((L, i) => {
    if (w.phase[i] === 0 && c.y > L.cy + L.r * 0.25 && c.x < L.cx && Math.abs(c.x - L.cx) < L.r) w.phase[i] = 1;
    else if (w.phase[i] === 1 && (c.x > L.cx + L.r + 1.5 || c.x < L.cx - L.r - 3)) w.phase[i] = 0;
  });
  const wasAir = c.air;
  for (let sub = 0; sub < SUB; sub++) {
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    let fx = 0, fy = -CAR.mass * w.g, tq = 0;
    const ax = sin, ay = -cos; // body down
    for (let i = 0; i < 2; i++) {
      const wh = c.wheels[i], [lx, ly] = CAR.mounts[i];
      const rx = lx * cos - ly * sin, ry = lx * sin + ly * cos;
      const mx = c.x + rx, my = c.y + ry;
      const dx = wh.x - mx, dy = wh.y - my;
      const along = dx * ax + dy * ay, lat = dx * cos + dy * sin;
      const mvx = c.vx - c.w * ry, mvy = c.vy + c.w * rx;
      const rvx = wh.vx - mvx, rvy = wh.vy - mvy;
      const va = rvx * ax + rvy * ay, vl = rvx * cos + rvy * sin;
      let fa = -st.ks * (along - CAR.rest) - st.cs * va;
      const lo = CAR.rest - CAR.maxComp, hi = CAR.rest + CAR.maxExt;
      if (along < lo) fa += 2500 * (lo - along) - 30 * Math.min(0, va);
      if (along > hi) fa -= 2500 * (along - hi) + 30 * Math.max(0, va);
      const fl = -3200 * lat - 45 * vl;
      const wfx = fa * ax + fl * cos, wfy = fa * ay + fl * sin;
      wh.vx += wfx / CAR.wheelMass * dt;
      wh.vy += (wfy / CAR.wheelMass - w.g) * dt;
      fx -= wfx; fy -= wfy;
      tq += rx * -wfy - ry * -wfx;
    }
    c.vx += fx / CAR.mass * dt;
    c.vy += fy / CAR.mass * dt;
    c.w += tq / CAR.inertia * dt;

    // motor and brakes
    const Iw = 0.5 * CAR.wheelMass * CAR.wheelR * CAR.wheelR;
    const vf = c.vx * cos + c.vy * sin;
    let react = 0;
    for (const wh of c.wheels) {
      const s = -wh.w; // forward spin
      const sMax = st.vmax / CAR.wheelR;
      if (input.gas) {
        const t = st.torque * Math.max(0, 1 - s / sMax);
        wh.w -= t / Iw * dt; react += t;
      } else if (input.brake) {
        if (vf > 0.8) {
          const d = Math.min(Math.abs(wh.w), 3.2 / Iw * dt);
          wh.w -= Math.sign(wh.w) * d;
        } else {
          const t = st.torque * 0.7 * Math.max(0, 1 - (-s) / (9 / CAR.wheelR));
          wh.w += t / Iw * dt; react -= t;
        }
      } else wh.w *= 1 - 0.3 * dt;
    }
    if (!c.air) c.w += react * 0.15 / CAR.inertia * dt;
    else {
      // air control: gas tips the nose up, brake tips it down
      const dir = (input.gas ? 1 : 0) - (input.brake ? 1 : 0);
      if (dir && dir * c.w < st.airMax) c.w += dir * st.air * dt;
    }
    c.w *= 1 - 0.15 * dt;

    // move
    c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt;
    for (const wh of c.wheels) { wh.x += wh.vx * dt; wh.y += wh.vy * dt; wh.spin += wh.w * dt; }

    // wheels against the ground
    let touching = 0;
    for (const wh of c.wheels) {
      wh.ground = false;
      near(w, wh.x, wh.y, CAR.wheelR, (s, qx, qy, d) => {
        if (d < 1e-6) return;
        const nx = (wh.x - qx) / d, ny = (wh.y - qy) / d, pen = CAR.wheelR - d;
        wh.x += nx * pen; wh.y += ny * pen;
        let vn = wh.vx * nx + wh.vy * ny, jn = 0;
        if (vn < 0) {
          if (vn < -6) ev.land = Math.max(ev.land, -vn);
          jn = -vn * 1.05 * CAR.wheelMass;
          wh.vx -= nx * vn * 1.05; wh.vy -= ny * vn * 1.05;
        }
        jn += pen * 0.02; // resting contact still grips
        const tx = ny, ty = -nx;
        const r = CAR.wheelR;
        const vt = (wh.vx + wh.w * r * ny) * tx + (wh.vy - wh.w * r * nx) * ty;
        let jt = -vt * CAR.wheelMass / 3;
        const lim = st.mu * jn;
        wh.slip = Math.abs(jt) > lim ? Math.min(1, Math.abs(vt) / 6) : 0;
        if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
        wh.vx += tx * jt / CAR.wheelMass; wh.vy += ty * jt / CAR.wheelMass;
        wh.w += r * jt / Iw;
        wh.ground = true;
      });
      if (wh.ground) touching++;
    }
    // the body's hull: bumpers and floor slide, the roof and the driver's head crash
    const cos2 = Math.cos(c.a), sin2 = Math.sin(c.a);
    for (const [lx, ly, pr, crash] of CAR.hull) {
      const rx0 = lx * cos2 - ly * sin2, ry0 = lx * sin2 + ly * cos2;
      near(w, c.x + rx0, c.y + ry0, pr, (s, qx, qy, d) => {
        if (crash) { ev.crash = true; return; }
        if (d < 1e-6) return;
        const px = c.x + rx0, py = c.y + ry0;
        const nx = (px - qx) / d, ny = (py - qy) / d, pen = pr - d;
        c.x += nx * pen; c.y += ny * pen;
        const vpx = c.vx - c.w * ry0, vpy = c.vy + c.w * rx0;
        const vn = vpx * nx + vpy * ny;
        if (vn >= 0) return;
        const rn = rx0 * ny - ry0 * nx;
        const j = -1.1 * vn / (1 / CAR.mass + rn * rn / CAR.inertia);
        c.vx += nx * j / CAR.mass; c.vy += ny * j / CAR.mass; c.w += rn * j / CAR.inertia;
        const tx = ny, ty = -nx;
        const vt = vpx * tx + vpy * ty, rt = rx0 * ty - ry0 * tx;
        let jt = -vt / (1 / CAR.mass + rt * rt / CAR.inertia);
        const lim = 0.5 * j;
        if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
        c.vx += tx * jt / CAR.mass; c.vy += ty * jt / CAR.mass; c.w += rt * jt / CAR.inertia;
      });
    }
    if (touching) c.air = 0; else c.air++;
  }
  // flips: count full turns made in one jump
  if (c.air > SUB * 6) {
    c.airSpin += c.w * TICK;
  } else if (c.air === 0) {
    if (wasAir > SUB * 20) {
      const turns = Math.floor(Math.abs(c.airSpin) / (Math.PI * 2) + 0.15);
      if (turns > 0) ev.flip = turns * Math.sign(c.airSpin);
    }
    c.airSpin = 0;
  }
  w.t += TICK;
  if (ev.crash) c.crashed = true;
  return ev;
}

export const speedOf = c => Math.hypot(c.vx, c.vy);
