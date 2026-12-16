// Stunt Wheels drawing. The world is drawn in metres with y up (one transform), and the
// few bits of text are drawn in screen pixels on top.
import { CAR } from './physics.js';

const TAU = Math.PI * 2;

export const PALETTES = [
  { sky: ['#24164f', '#6b4fc0', '#ffae86'], sun: '#ffd84d', far: '#4b3794', mid: '#2e6a68', ground: ['#57332c', '#25141f'], top: '#3ef0c0', topDark: '#1c9f84', dust: '#b98a6a' },
  { sky: ['#33122b', '#b64a3a', '#ffc46b'], sun: '#fff1b0', far: '#7e3438', mid: '#b05f36', ground: ['#a4572f', '#4d2216'], top: '#ffd27a', topDark: '#c98238', dust: '#e0a46a' },
  { sky: ['#04020c', '#120a2e', '#26164f'], sun: '#63def7', far: '#272150', mid: '#3a336b', ground: ['#77738f', '#27243d'], top: '#e3f0f2', topDark: '#9a97b4', dust: '#c9c6dd', stars: true }
];

const CAR_COL = { body: '#ffe07a', dark: '#1a0f2e', stripe: '#ff4a86', cage: '#3a3456', helmet: '#63def7', tyre: '#211a33', rim: '#d8edf1' };

// x-sorted polyline: first index whose x is >= x
function lowerBound(pl, x) {
  let lo = 0, hi = pl.length / 2 - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (pl[m * 2] < x) lo = m + 1; else hi = m; }
  return lo;
}

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const R = { W: 0, H: 0, dpr: 1, cam: { x: 0, y: 0, ppm: 40 }, stars: [] };

  R.resize = () => {
    R.dpr = Math.min(2, window.devicePixelRatio || 1);
    R.W = canvas.clientWidth; R.H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(R.W * R.dpr)); canvas.height = Math.max(1, Math.round(R.H * R.dpr));
    R.stars = [];
    let s = 12345;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 90; i++) R.stars.push([rnd(), rnd() * 0.7, rnd() < 0.15 ? 2 : 1]);
  };

  R.basePpm = () => Math.max(20, Math.min(70, Math.min(R.W / 13.5, R.H / 11)));
  R.toWorld = (sx, sy) => ({ x: R.cam.x + (sx - R.W / 2) / R.cam.ppm, y: R.cam.y - (sy - R.H * 0.58) / R.cam.ppm });
  R.toScreen = (x, y) => ({ x: R.W / 2 + (x - R.cam.x) * R.cam.ppm, y: R.H * 0.58 - (y - R.cam.y) * R.cam.ppm });
  const worldTf = () => {
    const { ppm } = R.cam, d = R.dpr;
    ctx.setTransform(d * ppm, 0, 0, -d * ppm, d * (R.W / 2 - R.cam.x * ppm), d * (R.H * 0.58 + R.cam.y * ppm));
  };
  const screenTf = () => ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);

  function sky(pal, t) {
    screenTf();
    const { W, H } = R;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.sky[0]); g.addColorStop(0.6, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (pal.stars) {
      ctx.fillStyle = '#e3f0f2';
      for (const [x, y, s] of R.stars) ctx.fillRect(((x * W - R.cam.x * 2) % W + W) % W, y * H, s, s);
      // a blue planet hangs in the sky
      const px = W * 0.78, py = H * 0.2, pr = Math.min(W, H) * 0.08;
      const pg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#9ff0ff'); pg.addColorStop(0.6, '#2f8fd0'); pg.addColorStop(1, '#173a7a');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(62, 240, 192, 0.6)'; ctx.beginPath(); ctx.ellipse(px - pr * 0.2, py + pr * 0.1, pr * 0.35, pr * 0.22, 0.5, 0, TAU); ctx.fill();
    } else {
      const sx = W * 0.75, sy = H * 0.3;
      const r = Math.min(W, H) * 0.09;
      ctx.fillStyle = pal.sun; ctx.globalAlpha = 0.25;
      ctx.beginPath(); ctx.arc(sx, sy, r * 1.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
    }
    // two layers of far hills that move slower than the ground
    layer(pal.far, 0.15, H * 0.52, H * 0.12, 0.004, 1.7);
    layer(pal.mid, 0.35, H * 0.66, H * 0.1, 0.007, 4.1);
  }

  function layer(col, k, base, amp, f, ph) {
    const { W, H } = R;
    const off = R.cam.x * R.cam.ppm * k;
    const yoff = R.cam.y * R.cam.ppm * k * 0.5;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) {
      const u = (x + off);
      const y = base + yoff - amp * (0.6 * Math.sin(u * f + ph) + 0.4 * Math.sin(u * f * 2.3 + ph * 2)) - amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }

  function ground(level, pal) {
    worldTf();
    const ppm = R.cam.ppm;
    const left = R.cam.x - R.W / 2 / ppm - 2, right = R.cam.x + R.W / 2 / ppm + 2;
    const bottom = R.cam.y - (R.H * 0.42) / ppm - 2;
    const top = R.cam.y + (R.H * 0.58) / ppm + 2;
    const grad = ctx.createLinearGradient(0, top, 0, bottom);
    grad.addColorStop(0, pal.ground[0]); grad.addColorStop(1, pal.ground[1]);
    for (const pl of level.ground) {
      const n = pl.length / 2;
      if (pl[0] > right || pl[(n - 1) * 2] < left) continue;
      const a = Math.max(0, lowerBound(pl, left) - 1), b = Math.min(n - 1, lowerBound(pl, right) + 1);
      ctx.beginPath();
      ctx.moveTo(pl[a * 2], Math.min(bottom, pl[a * 2 + 1] - 30));
      for (let i = a; i <= b; i++) ctx.lineTo(pl[i * 2], pl[i * 2 + 1]);
      ctx.lineTo(pl[b * 2], Math.min(bottom, pl[b * 2 + 1] - 30));
      ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
      // the surface: a thick bright edge with a darker lip under it
      ctx.beginPath();
      for (let i = a; i <= b; i++) (i === a ? ctx.moveTo : ctx.lineTo).call(ctx, pl[i * 2], pl[i * 2 + 1] - 0.16);
      ctx.strokeStyle = pal.topDark; ctx.lineWidth = 0.3; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath();
      for (let i = a; i <= b; i++) (i === a ? ctx.moveTo : ctx.lineTo).call(ctx, pl[i * 2], pl[i * 2 + 1] - 0.03);
      ctx.strokeStyle = pal.top; ctx.lineWidth = 0.14; ctx.stroke();
      // little stones in the dirt
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = a; i <= b; i++) {
        const x = pl[i * 2], y = pl[i * 2 + 1];
        const h = Math.sin(x * 12.9898) * 43758.5453 % 1;
        if (h > 0.55) { ctx.beginPath(); ctx.ellipse(x + h, y - 0.7 - h * 1.4, 0.18, 0.11, 0, 0, TAU); ctx.fill(); }
      }
    }
  }

  function loops(world, pal) {
    worldTf();
    for (const L of world.terrain.loops) {
      if (L.cx + L.r < R.cam.x - R.W / R.cam.ppm || L.cx - L.r > R.cam.x + R.W / R.cam.ppm) continue;
      ctx.beginPath(); ctx.arc(L.cx, L.cy, L.r + 0.22, 0, TAU);
      ctx.strokeStyle = pal.ground[1]; ctx.lineWidth = 0.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(L.cx, L.cy, L.r + 0.03, 0, TAU);
      ctx.strokeStyle = pal.top; ctx.lineWidth = 0.14; ctx.stroke();
      // arrows that show the way round
      ctx.fillStyle = pal.top; ctx.globalAlpha = 0.5;
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + 0.5 + k * 0.95;
        const x = L.cx + Math.cos(a) * (L.r - 0.9), y = L.cy + Math.sin(a) * (L.r - 0.9);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0.25, 0); ctx.lineTo(-0.15, 0.18); ctx.lineTo(-0.15, -0.18); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  function coins(level, taken, t) {
    worldTf();
    const left = R.cam.x - R.W / 2 / R.cam.ppm - 1, right = R.cam.x + R.W / 2 / R.cam.ppm + 1;
    level.coins.forEach(([x, y], i) => {
      if (taken[i] || x < left || x > right) return;
      const sq = Math.abs(Math.cos(t * 3 + x * 0.7));
      ctx.save(); ctx.translate(x, y + Math.sin(t * 2 + x) * 0.06); ctx.scale(Math.max(0.15, sq), 1);
      ctx.fillStyle = '#b07a12'; ctx.beginPath(); ctx.arc(0, 0, 0.34, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.arc(0, 0, 0.28, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(-0.05, -0.15, 0.1, 0.3);
      ctx.restore();
    });
  }

  function flag(level, gy, t) {
    worldTf();
    const x = level.flag;
    // checkered strip on the ground
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? '#1a0f2e' : '#e3f0f2';
      ctx.fillRect(x - 0.15, gy - 0.3 + k * 0.05, 0.3, 0.05);
    }
    ctx.fillStyle = '#d8edf1'; ctx.fillRect(x - 0.06, gy, 0.12, 3.4);
    ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.arc(x, gy + 3.45, 0.12, 0, TAU); ctx.fill();
    const cols = 6, rows = 4, w = 1.5, h = 0.95;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = i / cols, wave = Math.sin(t * 5 - u * 4) * 0.12 * u;
      ctx.fillStyle = (i + j) % 2 ? '#1a0f2e' : '#e3f0f2';
      ctx.fillRect(x + 0.06 + u * w, gy + 3.3 - (j + 1) * h / rows + wave, w / cols + 0.01, h / rows + 0.01);
    }
  }

  /** The car; pose = { x, y, a, wheels: [{x, y, spin}] }. */
  function car(pose, alpha = 1, ghost = false) {
    worldTf();
    ctx.globalAlpha = alpha;
    const cos = Math.cos(pose.a), sin = Math.sin(pose.a);
    const col = ghost ? { ...CAR_COL, body: '#e3f0f2', stripe: '#63def7', helmet: '#e3f0f2' } : CAR_COL;
    // suspension struts
    ctx.strokeStyle = '#8f8aa8'; ctx.lineWidth = 0.12; ctx.lineCap = 'round';
    CAR.mounts.forEach(([mx, my], i) => {
      const wx = pose.x + mx * cos - my * sin, wy = pose.y + mx * sin + my * cos;
      const wh = pose.wheels[i];
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wh.x, wh.y); ctx.stroke();
    });
    ctx.save();
    ctx.translate(pose.x, pose.y); ctx.rotate(pose.a);
    ctx.lineJoin = 'round';
    // roll cage and driver
    ctx.strokeStyle = col.cage; ctx.lineWidth = 0.09;
    ctx.beginPath(); ctx.moveTo(-0.75, 0.12); ctx.lineTo(-0.62, 0.58); ctx.lineTo(0.3, 0.58); ctx.lineTo(0.48, 0.16); ctx.moveTo(-0.15, 0.58); ctx.lineTo(-0.2, 0.15); ctx.stroke();
    ctx.fillStyle = col.helmet; ctx.strokeStyle = col.dark; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.arc(-0.15, 0.62, 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col.dark; ctx.beginPath(); ctx.arc(-0.15, 0.62, 0.2, -0.5, 0.55); ctx.lineTo(-0.05, 0.62); ctx.fill();
    // body
    ctx.fillStyle = col.body; ctx.strokeStyle = col.dark; ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-1.2, -0.28); ctx.lineTo(1.18, -0.28); ctx.quadraticCurveTo(1.36, -0.25, 1.32, 0.02);
    ctx.lineTo(0.95, 0.12); ctx.lineTo(0.5, 0.2); ctx.lineTo(0.25, 0.22); ctx.lineTo(-0.6, 0.22);
    ctx.lineTo(-0.9, 0.18); ctx.quadraticCurveTo(-1.25, 0.15, -1.24, -0.02); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = col.stripe; ctx.fillRect(-1.15, -0.1, 2.38, 0.09);
    ctx.fillStyle = col.dark; ctx.beginPath(); ctx.arc(0.95, 0.02, 0.05, 0, TAU); ctx.fill();
    ctx.restore();
    // wheels
    for (const wh of pose.wheels) {
      ctx.save(); ctx.translate(wh.x, wh.y); ctx.rotate(wh.spin);
      ctx.fillStyle = col.tyre; ctx.beginPath(); ctx.arc(0, 0, CAR.wheelR, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3d3456'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0, 0, CAR.wheelR - 0.06, 0, TAU); ctx.stroke();
      ctx.fillStyle = ghost ? '#a0d8e8' : col.rim; ctx.beginPath(); ctx.arc(0, 0, 0.22, 0, TAU); ctx.fill();
      ctx.strokeStyle = col.dark; ctx.lineWidth = 0.05;
      for (let k = 0; k < 5; k++) { const a = k * TAU / 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 0.21, Math.sin(a) * 0.21); ctx.stroke(); }
      ctx.fillStyle = col.stripe; ctx.beginPath(); ctx.arc(0, 0, 0.06, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function particles(list) {
    worldTf();
    for (const p of list) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.col;
      if (p.piece) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (0.6 + p.age / p.life), 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  R.ctx = ctx;
  R.screenTf = screenTf;
  R.worldTf = worldTf;
  R.draw = v => {
    if (!R.W || !R.H) return;
    const pal = PALETTES[v.level.world || 0];
    sky(pal, v.t);
    ground(v.level, pal);
    if (v.world) loops(v.world, pal);
    if (v.drawExtra) v.drawExtra(ctx, R);
    coins(v.level, v.taken || [], v.t);
    if (v.flagY != null) flag(v.level, v.flagY, v.t);
    if (v.ghost) car(v.ghost, 0.38, true);
    if (v.car) car(v.car, 1);
    if (v.parts) particles(v.parts);
    screenTf();
  };
  return R;
}
