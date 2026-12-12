// The character: a smooth, side-on runner with a scarf, drawn as rounded strokes
// from a small pose rig (hip, shoulder, two-part arms and legs).
//
// Drawing only. The engine's contact shape (js/retro/engine.js, FRAMES) is
// unchanged, so stage solutions and deaths behave exactly as before.
//
// The pose comes from an entity's own motion: run cycle from its x position (so
// it is deterministic and the twin, the shadow and the ghost animate the same
// way), air poses from its vertical speed, a short squash on landing.

const R = d => d * Math.PI / 180;
const mk = (bob, lean, nl, fl, na, fa, sd) => ({ bob, lean, nl, fl, na, fa, sd });
const RUN_SPEED = 150, JUMP_V = 410, STRIDE = 45;   // engine art px (PHYS.run, PHYS.jumpV); one run cycle per STRIDE px

function runPose(ph) {
  const f = 2 * Math.PI * ph;
  const leg = p => { const th = R(42) * Math.sin(p); return [th, th - R(12) - R(62) * Math.max(0, Math.cos(p + 0.5))]; };
  const arm = p => { const u = -R(48) * Math.sin(p); return [u, u + R(85)]; };
  return mk(-3 * Math.cos(2 * f), R(13), leg(f), leg(f + Math.PI), arm(f), arm(f + Math.PI), [-1, 0]);
}
const RISE = mk(-4, R(10), [R(75), R(-10)], [R(-20), R(-35)], [R(160), R(175)], [R(100), R(140)], [-0.75, 0.65]);
const APEX = mk(-6, R(6), [R(70), R(-40)], [R(35), R(-70)], [R(120), R(150)], [R(-110), R(-140)], [-1, 0]);
const FALL = mk(-4, R(-2), [R(22), R(-8)], [R(-18), R(-30)], [R(135), R(160)], [R(-135), R(-160)], [-0.55, -0.85]);
const LAND = mk(11, R(18), [R(55), R(-40)], [R(30), R(-65)], [R(-40), R(20)], [R(40), R(95)], [-0.9, 0.4]);
const idlePose = t => mk(1.2 * Math.sin(t * 2.4), 0, [R(4), 0], [R(-6), R(-4)], [R(-6), R(8)], [R(8), R(16)], [-0.25, 1]);

const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : a + (b - a) * t;
function mix(a, b, t) { t = Math.max(0, Math.min(1, t)); const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; }

/** The pose an entity's motion asks for. e: { x, vx, vy, grounded } in engine units; up = -1 when gravity is flipped. */
function targetPose(e, time, up = 1) {
  if (!e) return idlePose(time);
  if (e.phase != null) return runPose(e.phase);
  if (!e.grounded) {
    const vy = (e.vy || 0) * up, lim = JUMP_V * 0.34;
    if (vy < -lim) return RISE;
    if (vy > lim) return FALL;
    const u = (vy + lim) / (2 * lim);
    return u < 0.5 ? mix(RISE, APEX, u * 2) : mix(APEX, FALL, (u - 0.5) * 2);
  }
  const sp = Math.abs(e.vx || 0) / RUN_SPEED;
  return mix(idlePose(time), runPose(((e.x || 0) * (e.face < 0 ? -1 : 1)) / STRIDE), Math.min(1, sp * 1.6));
}

// per-entity smoothing (and the landing squash), keyed by the entity object itself
const memo = new WeakMap();
export function poseOf(e, time, up = 1) {
  const tp = targetPose(e, time, up);
  if (!e || typeof e !== 'object' || e.phase != null) return tp;
  let m = memo.get(e);
  if (!m || time - m.t > 0.25 || time < m.t) { m = { pose: tp, t: time, grounded: !!e.grounded, land: 0 }; memo.set(e, m); return tp; }
  const dt = time - m.t; m.t = time;
  if (e.grounded && !m.grounded) m.land = 0.13;
  m.grounded = !!e.grounded; m.land = Math.max(0, m.land - dt);
  let p = mix(m.pose, tp, 1 - Math.exp(-dt * 26));
  if (e.grounded) { p.nl = tp.nl; p.fl = tp.fl; p.na = tp.na; p.fa = tp.fa; }   // limbs follow the run cycle exactly: no lag in the stride
  m.pose = p;
  return m.land > 0 ? mix(p, LAND, m.land / 0.13) : p;
}

function limb(g, x, y, a1, l1, a2, l2, w, col, foot) {
  const kx = x + l1 * Math.sin(a1), ky = y + l1 * Math.cos(a1), ex = kx + l2 * Math.sin(a2), ey = ky + l2 * Math.cos(a2);
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(ex, ey);
  if (foot) g.lineTo(ex + w * 0.75 * Math.cos(a2) + w * 0.2, ey - w * 0.45 * Math.sin(a2));
  g.stroke();
}

export const CHAR_COLORS = { body: '#FFFFFF', far: '#A8A1D6', line: '#CCC7EB', scarf: '#FF4D6D', eye: '#120E2B' };
/** One flat colour (the twin, the shadow): far limbs and scarf are the same colour, slightly see-through. */
export function tintColors(c) { return { body: c, far: c, line: c, scarf: c, eye: 'rgba(0,0,0,0.55)', flat: true }; }

/**
 * Draws the character. (cx, feetY) is the middle of the feet in canvas px, `size`
 * the height of the 16-cell sprite box, face = 1 right / -1 left, flipV = on the ceiling.
 */
export function drawRunner(g, cx, feetY, size, pose, wave, face = 1, col = CHAR_COLORS, flipV = false) {
  const s = size / 108, p = pose;
  g.save();
  g.translate(cx, feetY); g.scale(s * (face < 0 ? -1 : 1), flipV ? -s : s);
  const hipy = -44 + p.bob, sx = 30 * Math.sin(p.lean), sy = hipy - 30 * Math.cos(p.lean), hdx = sx + 15 * Math.sin(p.lean) + 2, hdy = sy - 17;
  const a0 = g.globalAlpha;
  if (col.flat) g.globalAlpha = a0 * 0.7;
  limb(g, sx - 1, sy + 3, p.fa[0], 15, p.fa[1], 14, 8, col.far, false);
  limb(g, -1, hipy, p.fl[0], 22, p.fl[1], 22, 10, col.far, true);
  let dx = p.sd[0], dy = p.sd[1]; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
  g.strokeStyle = col.scarf; g.lineCap = 'round';
  let px = sx - 5, py = sy - 3;
  for (let i = 1; i <= 8; i++) {
    const t = i / 8, wv = 5 * Math.sin(wave - t * 5) * t, x = sx - 5 + t * 34 * dx - wv * dy, y = sy - 3 + t * 34 * dy + wv * dx;
    g.lineWidth = 11 * (1 - 0.55 * t); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y;
  }
  g.globalAlpha = a0;
  g.strokeStyle = col.body; g.lineWidth = 25; g.beginPath(); g.moveTo(0, hipy - 4); g.lineTo(sx, sy + 4); g.stroke();
  g.fillStyle = col.body; g.beginPath(); g.arc(hdx, hdy, 15.5, 0, 6.2832); g.fill();
  if (!col.flat) { g.strokeStyle = col.scarf; g.lineWidth = 6; g.beginPath(); g.moveTo(sx - 9, sy - 4); g.lineTo(sx + 9, sy - 1); g.stroke(); }
  g.fillStyle = col.eye; g.beginPath(); g.arc(hdx + 7.5, hdy - 1.5, 2.6, 0, 6.2832); g.fill();
  limb(g, 1, hipy, p.nl[0], 22, p.nl[1], 22, 10.5, col.body, true);
  if (!col.flat) limb(g, sx + 1, sy + 3, p.na[0], 15, p.na[1], 14, 11, col.line, false);
  limb(g, sx + 1, sy + 3, p.na[0], 15, p.na[1], 14, 8, col.body, false);
  g.restore();
}

/** The character as a 16x16 cell mask (standing, side-on): what the death shatter breaks apart and reassembles. */
export const SHATTER_FRAME = [
  '.......XXX......', '......XXXXX.....', '......XXXXX.....', '......XXXXX.....',
  '.......XXX......', '....XXXXXXX.....', '...XX.XXXX......', '......XXXX......',
  '......XXXXX.....', '......XXXX.X....', '......XXXX......', '......XXXX......',
  '......XX.XX.....', '......XX.XX.....', '......XX.XX.....', '......XXX.XXX...'];

/** A standing character as an inline SVG string (the "you are here" marker on the level map). */
export function runnerSvg() {
  return '<svg viewBox="0 0 16 16" aria-hidden="true">'
    + '<g fill="none" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M8.6 9.6 L9.1 12.6 L9 15.2 L10.2 15.2" stroke="#A8A1D6" stroke-width="1.5"/>'
    + '<path d="M9.4 5.6 L9.9 7.7 L10.5 9.6" stroke="#A8A1D6" stroke-width="1.2"/>'
    + '<path d="M7.2 4.9 L6.6 7.2 L6.2 8.6" stroke="#FF4D6D" stroke-width="1.3"/>'
    + '<path d="M8 9 L8 5.6" stroke="#FFFFFF" stroke-width="3.7"/>'
    + '<path d="M7.8 9.6 L8.1 12.6 L7.8 15.2 L9 15.2" stroke="#FFFFFF" stroke-width="1.6"/>'
    + '<path d="M6.8 4.7 L9.4 5" stroke="#FF4D6D" stroke-width="0.9"/>'
    + '<path d="M8.2 5.6 L7.9 7.7 L8.3 9.6" stroke="#FFFFFF" stroke-width="1.2"/>'
    + '</g><circle cx="8.4" cy="2.5" r="2.3" fill="#FFFFFF"/><circle cx="9.5" cy="2.3" r="0.4" fill="#120E2B"/></svg>';
}
