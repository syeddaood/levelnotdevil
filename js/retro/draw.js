// Draws a retro stage: minimal pixel art for the level (each world's three ground colours and the
// tones mixed between them), then the
// game's own door (drawDoor), player sprite, death shatter, particles and
// title card on top.
//
// The level is drawn straight onto the 960x540 game canvas at 1.5 px per art
// pixel (24px tiles). Static ground is cached once per stage at that same
// scale and copied 1:1 each frame, so a frame costs a few hundred draw calls.
//
// Camouflage rule: idle traps are drawn exactly like plain ground (or not at
// all) until they fire. scripts/retro-check.mjs proves every stage is winnable;
// design/retro/prototype.html?camo=1 proves the camouflage pixel-for-pixel.

import { W, H, SPRITE } from '../config.js';
import { meta, player, world } from '../state.js';
import { ctx } from '../ui.js';
import { FRAME_A, FRAME_B } from '../sprite.js';
import { drawDoor, drawDoorShutters, drawTitleCard } from '../render.js';
import { activeFragmentColor } from '../cosmetics.js';
import { R, K, ART_W, ART_H, spriteGeom, doorPortal } from './play.js';
import { Engine as E } from './engine.js';

const T = E.T;
const SC = K;                                     // game px per art px (1.5)
let g = null;                                     // the context being drawn into (game canvas or terrain cache)

// An art pixel is 1.5 screen pixels, so a shape that starts on an odd art pixel starts halfway into
// a screen pixel, and two neighbouring shapes overlap with a see-through seam. Between snapOn() and
// snapOff(), px() fills rectangles snapped to whole screen pixels so neighbours meet exactly.
let M = null;
function snapOn() { M = g.getTransform(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); }
function snapOff() { g.restore(); M = null; }
function px(x, y, w, h) {
  const x0 = Math.round(M.a * x + M.e), y0 = Math.round(M.d * y + M.f);
  g.fillRect(x0, y0, Math.round(M.a * (x + w) + M.e) - x0, Math.round(M.d * (y + h) + M.f) - y0);
}

let pal = null;
// Each world gives three ground colours (fill, shade, edge). The tones between them are mixed here,
// so every world keeps its own colours and only the way edges are drawn is shared.
const mix = (a, b, t) => {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const palCache = new WeakMap();
function palette(th) {
  let p = palCache.get(th);
  if (p && p.fill === th['terrain/fill'] && p.edge === th['terrain/edge'] && p.hazard === th['actor/hazard']) return p;
  const sky = th['bg/sky'], fill = th['terrain/fill'], shade = th['terrain/shade'], edge = th['terrain/edge'], hazard = th['actor/hazard'];
  p = {
    sky, far: th['bg/far'], fill, shade, edge,
    hazard, goal: th['actor/goal'], pickup: th['actor/pickup'], text: th['ui/text'], muted: th['ui/muted'],
    cap: mix(edge, fill, 0.08), cap2: mix(edge, fill, 0.32),          // the lit top of the ground: two rows
    capDim: mix(edge, fill, 0.5), cap2Dim: mix(edge, fill, 0.66),     // the same, down in a narrow pit
    lip: mix(shade, sky, 0.3),                                        // shadow under the cap
    lit: mix(fill, edge, 0.32), litFar: mix(fill, edge, 0.16),        // edges: walls facing the light (left); walls facing away and undersides
    hi: mix(fill, edge, 0.07), low: mix(fill, shade, 0.5),            // the ground darkens with depth: hi, fill, low
    mark: mix(fill, shade, 0.55), deep: mix(shade, sky, 0.25),        // stone marks
    hazardDark: mix(hazard, sky, 0.3), hazardBase: mix(hazard, sky, 0.5), hazardLit: mix(hazard, th['ui/text'], 0.3),
    jetHot: mix(hazard, th['ui/text'], 0.65), jetGlow: mix(hazard, sky, 0.6),  // the jet trap: hot core, dark fringe
    portalInHole: mix(mix(sky, '#000000', 0.45), th['actor/goal'], 0.14), portalInGlow: mix(th['actor/goal'], sky, 0.62),      // portals: the dark inside, the fringe
    portalOutHole: mix(mix(sky, '#000000', 0.45), th['ui/muted'], 0.1), portalOutGlow: mix(th['ui/muted'], sky, 0.6),
    sand: mix(fill, edge, 0.3), sandLit: mix(edge, fill, 0.35), sandDark: mix(fill, shade, 0.3),                         // quicksand
    cloud: mix(th['ui/muted'], th['ui/text'], 0.12), cloudLit: mix(th['ui/muted'], th['ui/text'], 0.55), cloudDark: mix(th['ui/muted'], sky, 0.38),   // the storm cloud
    goalLit: mix(th['actor/goal'], th['ui/text'], 0.45), goalDim: mix(th['actor/goal'], sky, 0.45)                        // buttons
  };
  palCache.set(th, p);
  return p;
}

const hash = (c, r) => { let h = (c * 374761393 + r * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; };

// ---- art primitives (art px; the surface is pre-scaled) ---------------------

// What a ground tile needs to know about its surroundings. `at(c, r)` says whether a cell is ground.
//   t, b, l, r: that side is open air      d: ground tiles above it (0, 1, or 2 for "2 or more")
//   pit: its top is the floor of a pit at most PIT tiles wide
const PIT = 5;
function pitFloor(at, c, r) {      // (c, r) is ground with air above: is it the floor of a narrow pit?
  let a = 1, b = 1;
  while (a <= PIT && !at(c - a, r - 1)) a++;
  while (b <= PIT && !at(c + b, r - 1)) b++;
  return a + b - 1 <= PIT;
}
function around(at, c, r) {
  const t = !at(c, r - 1), pit = t && pitFloor(at, c, r);
  // a pit floor is already deep in the ground, so it and the tile under it skip the lighter top bands
  const d = t ? (pit ? 2 : 0) : (!at(c, r - 2) ? (pitFloor(at, c, r - 1) ? 2 : 1) : 2);
  return { t, b: !at(c, r + 1), l: !at(c - 1, r), r: !at(c + 1, r), d, pit };
}

// One 16x16 ground tile. Light comes from the top left:
//   top open    -> a two-row lit cap, then a one-row shadow under it
//   left open   -> a lighter wall edge        right or bottom open -> a fainter edge
//   outer corners lose one pixel, so blocks are not sharp rectangles
//   the body darkens in bands with depth below the surface, with a few stone marks
function tile(x, y, c, r, n) {
  snapOn();
  const P = pal, d = n.d || 0;
  const tl = n.t && n.l, tr = n.t && n.r, bl = n.b && n.l, br = n.b && n.r;
  const band = pd => pd < 12 ? P.hi : pd < 30 ? P.fill : P.low;
  if (d >= 2 && !bl && !br) { g.fillStyle = P.low; px(x, y, T, T); }
  else for (let j = 0; j < T; j++) {
    const x0 = (j === 0 && tl) || (j === T - 1 && bl) ? 1 : 0, x1 = T - ((j === 0 && tr) || (j === T - 1 && br) ? 1 : 0);
    g.fillStyle = band(d * T + j); px(x + x0, y + j, x1 - x0, 1);
  }
  // the line between two bands is ragged: the upper band reaches 0 to 2 px further down, two columns at a time
  for (const [at, up] of [[12, P.hi], [30, P.fill]]) {
    const j = at - d * T; if (j < 0 || j >= T) continue;
    g.fillStyle = up;
    for (let i = 0; i < T; i += 2) { const k = hash((c * T + i) >> 1, at) % 3; if (k) px(x + i, y + j, 2, Math.min(k, T - j)); }
  }
  const h = hash(c, r);
  if (h % 4 === 0) {                                        // a stone mark, a step darker than the ground around it
    const mx = 3 + (h >>> 3) % 9, my = 6 + (h >>> 7) % 7, pd = d * T + my;
    g.fillStyle = pd < 28 ? P.mark : P.deep;
    px(x + mx, y + my, 3, 1); px(x + mx + 1, y + my + 1, 2, 1);
  } else if (h % 9 === 1) {
    const mx = 2 + (h >>> 5) % 11, my = 7 + (h >>> 9) % 7, pd = d * T + my;
    g.fillStyle = pd < 28 ? P.mark : P.deep;
    px(x + mx, y + my, 2, 1);
  }
  if (n.l) { g.fillStyle = P.lit; px(x, y + (n.t ? 2 : 0), 1, T - (n.t ? 2 : 0) - (bl ? 1 : 0)); }
  if (n.r) { g.fillStyle = P.litFar; px(x + T - 1, y + (n.t ? 2 : 0), 1, T - (n.t ? 2 : 0) - (br ? 1 : 0)); }
  if (n.b) { g.fillStyle = P.litFar; px(x + (n.l ? 1 : 0), y + T - 1, T - (n.l ? 1 : 0) - (n.r ? 1 : 0), 1); }
  if (n.t) {
    const c1 = n.pit ? P.capDim : P.cap, c2 = n.pit ? P.cap2Dim : P.cap2;
    g.fillStyle = c1; px(x + (tl ? 1 : 0), y, T - (tl ? 1 : 0) - (tr ? 1 : 0), 1);
    g.fillStyle = c2; px(x, y + 1, T, 1);
    if (tl) { g.fillStyle = c1; px(x, y + 1, 1, 1); }
    g.fillStyle = P.lip; px(x + (n.l ? 1 : 0), y + 2, T - (n.l ? 1 : 0) - (n.r ? 1 : 0), 1);
  }
  snapOff();
}

// The same shape as before; the far half of each spike is a shade darker
// and the base row darker still, so spikes look planted in the ground.
function spike(x, y, dir, rise = 1) {
  snapOn();
  const d = Math.round(7 * rise);
  for (let k = 0; k < 2; k++) for (let i = 0; i < d; i++) {
    const w = i + 1, off2 = k * 8 + Math.floor((8 - w) / 2), a = Math.ceil(w / 2);
    for (let part = 0; part < 2; part++) {
      const o = part ? a : 0, len = part ? w - a : a; if (!len) continue;
      g.fillStyle = part ? pal.hazardDark : pal.hazard;
      if (dir === 'up') px(x + off2 + o, y + T - d + i, len, 1);
      else if (dir === 'down') px(x + off2 + o, y + d - 1 - i, len, 1);
      else if (dir === 'left') px(x + T - d + i, y + off2 + o, 1, len);
      else px(x + d - 1 - i, y + off2 + o, 1, len);
    }
  }
  if (rise >= 1) { g.fillStyle = pal.hazardBase; if (dir === 'up') px(x, y + T - 1, T, 1); else if (dir === 'down') px(x, y, T, 1); }
  snapOff();
}

function saw(cx, cy, rad, ang) {
  snapOn();
  g.fillStyle = pal.hazard;
  for (let yy = -rad - 2; yy <= rad + 2; yy++) for (let xx = -rad - 2; xx <= rad + 2; xx++) {
    const d = Math.hypot(xx + 0.5, yy + 0.5), a = Math.atan2(yy, xx) + ang;
    const tooth = (Math.cos(a * 8) > 0.2) ? 2 : 0;
    if (d <= rad + tooth && d > 2.2) px(Math.round(cx) + xx, Math.round(cy) + yy, 1, 1);
  }
  snapOff();
}

// The jet trap (fire, steam, lightning: one shape in each world's hazard colour).
// The slabs drawn in the hazard colour are exactly the ones the engine kills with (flamePixels):
// a column that narrows to its tip and sways. Inside them a hot core fades out toward the tip.
// The thin dark fringe, the tip and the sparks are only light and do not kill.
function flame(S, t) {
  const { c, r, w, h } = t.cells, d = t.def.dir, x0 = c * T, y0 = r * T, Wd = w * T, Hd = h * T;
  const vert = d === 'up' || d === 'down', len = vert ? Hd : Wd;
  // a rectangle given from the mouth: u px along the jet, v px across it (0 = the centre line)
  const L = (u, v, ul, vl) => {
    if (d === 'up') px(x0 + 8 + v, y0 + Hd - u - ul, vl, ul); else if (d === 'down') px(x0 + 8 + v, y0 + u, vl, ul);
    else if (d === 'right') px(x0 + u, y0 + 8 + v, ul, vl); else px(x0 + Wd - u - ul, y0 + 8 + v, ul, vl);
  };
  const k = t.rise || 0, blink = Math.floor(S.time * 20) % 2;
  snapOn();
  if (t.def.nozzle) {
    g.fillStyle = pal.cap; L(0, -7, 1, 14);                        // base plate
    g.fillStyle = pal.cap; L(1, -5, 3, 7);                         // collar, lit side
    g.fillStyle = pal.cap2; L(1, 2, 3, 3);                         // collar, far side
    g.fillStyle = k > 0 ? pal.jetHot : (t.warn && blink) ? pal.hazard : pal.lip; L(3, -3, 1, 6);   // the mouth
    if (t.warn && k <= 0) {                                        // about to fire: a pilot light flickers over the mouth
      g.fillStyle = pal.jetGlow; L(4, -2, 2, 4);
      g.fillStyle = blink ? pal.hazard : pal.jetHot; L(4, -1, 2 + blink, 2);
    }
  }
  if (k <= 0) { snapOff(); return; }
  const slabs = E.flamePixels(S, t, []);
  const across = q => vert ? q.w : q.h;
  // one slab, narrowed by `inset` px on each side (a negative inset widens it)
  const slab = (q, inset) => vert ? px(q.x + inset, q.y, q.w - 2 * inset, q.h) : px(q.x, q.y + inset, q.w, q.h - 2 * inset);
  g.fillStyle = pal.jetGlow; for (const q of slabs) slab(q, -1);
  const tip = slabs[slabs.length - 1];
  if (tip && k >= 1) {                                             // the tip tapers to a point past the last slab
    const cx = vert ? tip.x + tip.w / 2 : tip.y + tip.h / 2, far = d === 'up' ? tip.y : d === 'down' ? tip.y + tip.h : d === 'left' ? tip.x : tip.x + tip.w;
    const sgn = (d === 'up' || d === 'left') ? -1 : 1, fl = Math.floor(S.time * 12) % 2;
    for (const [o, wd] of [[0, 2], [2, 1 + fl]]) {
      if (vert) px(cx - wd / 2, sgn < 0 ? far - o - 2 : far + o, wd, 2); else px(sgn < 0 ? far - o - 2 : far + o, cx - wd / 2, 2, wd);
    }
  }
  g.fillStyle = pal.hazard; for (const q of slabs) slab(q, 0);
  g.fillStyle = pal.jetHot; for (const q of slabs) if (across(q) >= 5) slab(q, 2);
  g.fillStyle = pal.text; for (const q of slabs) if (across(q) >= 7) slab(q, 3);
  if (k >= 1) for (let n = 0; n < 3; n++) {                        // sparks drift off the upper half
    const hn = hash(c * 7 + n, r), ph = (S.time * (1.3 + (hn % 5) / 10) + (hn % 97) / 97) % 1;
    const u = len * (0.45 + 0.7 * ph), v = ((hn >>> 4) % 2 ? 1 : -1) * (3 + ph * (2 + (hn >>> 6) % 4));
    g.fillStyle = ph < 0.5 ? pal.hazard : pal.jetGlow; L(Math.round(u), Math.round(v), 1, 1);
  }
  snapOff();
}

function shard(S, cx, cy) {
  g.fillStyle = pal.pickup; const b = Math.floor(S.time * 3) % 2;
  for (let i = 0; i < 5; i++) g.fillRect(cx - i, cy - 5 + i + b, i * 2 + 1, 1);
  for (let i = 0; i < 4; i++) g.fillRect(cx - 3 + i, cy + i + b, 7 - i * 2, 1);
  g.fillStyle = pal.text; g.fillRect(cx - 1, cy - 2 + b, 1, 1);
}

function pad(t) {
  const x = Math.round(t.pos.x) - 7, y = Math.round(t.pos.y);
  g.fillStyle = pal.edge; g.fillRect(x + 2, y - 2, 10, 2); g.fillRect(x + 4, y - 4, 6, 1); g.fillRect(x + 2, y - 3, 1, 1); g.fillRect(x + 11, y - 3, 1, 1);
  g.fillStyle = pal.text; g.fillRect(x, y - 6, 14, 2);
  if (t.def.mimic && t.state !== 'idle') { g.fillStyle = pal.hazard; for (let i = 0; i < 4; i++) g.fillRect(x + 1 + i * 4, y - 10, 2, 4); }
}

// The rocket. Every pixel the engine kills with (rocketPixels) is drawn, shaded by where it sits on
// the rocket: a hot pointed nose, a lit top, a pale band, a shaded belly, dark fins and a nozzle. The flame,
// the smoke behind it and the burst when it breaks are only light and do not kill.
// The map is the rocket pointing left, the same 16x8 shape as the engine's.
const ROCKET_TONES = [
  '............hbb.',
  '......hhhhhhbbb.',
  '...nbbwwbbbbbbs.',
  'nnnnbbwwbbbbbbsd',
  'nnnnbbwwbbbbbbsd',
  '...nsswwsssssss.',
  '......ssssssddd.',
  '............ddd.'
];
function rocket(S, t) {
  const dir = ['left', 'right', 'down', 'up'].includes(t.def.dir) ? t.def.dir : 'left', side = dir === 'left' || dir === 'right';
  const tone = { n: pal.jetHot, h: pal.hazardLit, b: pal.hazard, w: pal.jetHot, s: pal.hazardDark, d: pal.hazardBase };
  const x0 = Math.round(t.pos.x - (side ? 8 : 4)), y0 = Math.round(t.pos.y - (side ? 4 : 8));
  snapOn();
  for (const q of E.rocketPixels(t, [])) for (let i = 0; i < q.w; i++) {
    const lx = q.x + i - x0, ly = q.y - y0;                       // where this pixel is on the rocket as drawn...
    const sx = dir === 'left' ? lx : dir === 'right' ? 15 - lx : dir === 'down' ? 15 - ly : ly, sy = side ? ly : lx;   // ...and on the left-pointing map
    g.fillStyle = tone[(ROCKET_TONES[sy] || '')[sx]] || pal.hazard;
    px(q.x + i, q.y, 1, 1);
  }
  if (t.state === 'active' && !t.gone) {
    // behind the tail: u px back from it, v px across from the centre line; nothing is drawn further back than the rocket has flown
    const back = (u, v, len, wid) => {
      if (u + len > (t.dist || 0)) return;
      if (dir === 'left') px(x0 + 16 + u, y0 + 4 + v, len, wid); else if (dir === 'right') px(x0 - u - len, y0 + 4 + v, len, wid);
      else if (dir === 'down') px(x0 + 4 + v, y0 - u - len, wid, len); else px(x0 + 4 + v, y0 + 16 + u, wid, len);
    };
    const f = Math.floor(S.time * 20) % 3;
    g.fillStyle = pal.jetGlow; back(4 + f, -1, 2, 2);                        // the flame: glow at its end,
    g.fillStyle = pal.hazard; back(0, -2, 2, 4); back(2, -1, 2 + f, 2);      // a flickering body,
    g.fillStyle = pal.jetHot; back(0, -1, 2 + (f === 1 ? 1 : 0), 2);         // and a hot core
    const drift = (S.time * 30) % 5;
    for (let i = 0; i < 4; i++) {                                            // smoke thinning out behind
      g.fillStyle = i < 2 ? pal.jetGlow : pal.far;
      const sz = i < 2 ? 2 : 1; back(Math.round(9 + i * 5 + drift), (i % 2 ? 0 : -2) + (i > 1 ? 1 : 0), sz, sz);
    }
  }
  if (t.gone && t.boomT != null && S.time - t.boomT < 0.3) {                 // it bursts: a flash, shards flying out, a ring of smoke
    const k = (S.time - t.boomT) / 0.3, cx = Math.round(t.pos.x), cy = Math.round(t.pos.y);
    g.fillStyle = pal.jetGlow;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = 5 + 11 * k; px(cx + Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r), 1, 1); }
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.4, r = 3 + 15 * k, sz = k < 0.6 ? 2 : 1;
      g.fillStyle = i % 2 ? pal.hazard : pal.hazardDark;
      px(cx + Math.round(Math.cos(a) * r) - 1, cy + Math.round(Math.sin(a) * r * 0.8) - 1, sz, sz);
    }
    const core = Math.round(5 * (1 - k));                                    // the flash: a diamond that shrinks
    g.fillStyle = k < 0.25 ? pal.text : pal.jetHot;
    for (let dy = -core; dy <= core; dy++) { const half = core - Math.abs(dy); px(cx - half, cy + dy, half * 2 + 1, 1); }
  }
  snapOff();
}

// A portal: an oval gateway the size of the area that warps you (12 x 26 art px, standing on p).
// The way in is the world's goal colour: lights run round its rim and motes spiral into a bright
// core. The way out is the same shape in the muted colour, with its motes drifting outward.
// Both flash for a moment when something comes through.
function portalRing(S, p, exit, flash) {
  const cx = Math.round(p.x), cy = Math.round(p.y) - 13, RX = 6.4, RY = 12.9;
  const col = exit ? pal.muted : pal.goal, hi = exit ? pal.edge : pal.text;
  const hole = exit ? pal.portalOutHole : pal.portalInHole, glow = exit ? pal.portalOutGlow : pal.portalInGlow;
  const spin = S.time * (exit ? -0.7 : 0.7);
  snapOn();
  for (let y = -14; y < 14; y++) for (let x = -8; x < 8; x++) {
    const dx = x + 0.5, dy = y + 0.5, e = (rx, ry) => (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
    if (e(RX + 1, RY + 1) > 1 || y >= 13) continue;                           // nothing below the line it stands on
    if (e(RX, RY) > 1) g.fillStyle = glow;                                    // a faint fringe outside the rim
    else if (e(RX - 2, RY - 2) > 1) {                                         // the rim, two px thick, with three lights running round it
      const turn = Math.atan2(dy / RY, dx / RX) / (Math.PI * 2) + 1;
      g.fillStyle = flash || ((turn * 3 + spin) % 1 + 1) % 1 < 0.3 ? hi : col;
    } else g.fillStyle = flash ? glow : hole;
    px(cx + x, cy + y, 1, 1);
  }
  for (let i = 0; i < 7; i++) {                                               // motes: spiralling in, or drifting out
    const ph = (S.time * 0.55 + i / 7) % 1, rho = exit ? ph : 1 - ph, th = i * 2.4 + (exit ? -1 : 1) * ph * 4.5;
    g.fillStyle = rho > 0.55 ? col : (exit ? pal.portalOutGlow : pal.portalInGlow);
    px(cx + Math.floor(Math.cos(th) * rho * (RX - 2.6)), cy + Math.floor(Math.sin(th) * rho * (RY - 2.6)), 1, 1);
  }
  if (!exit) { g.fillStyle = Math.floor(S.time * 6) % 2 ? hi : col; px(cx - 1, cy - 1, 2, 2); }   // the core
  snapOff();
}

// the swap-block set that isn't solid right now: a dashed outline in the edge colour
function swapGhost(t) {
  const { x, y, w, h } = t.box; snapOn(); g.fillStyle = pal.edge;
  for (let i = 0; i < w; i += 4) { px(x + i, y, Math.min(2, w - i), 1); px(x + i, y + h - 1, Math.min(2, w - i), 1); }
  for (let j = 0; j < h; j += 4) { px(x, y + j, 1, Math.min(2, h - j)); px(x + w - 1, y + j, 1, Math.min(2, h - j)); }
  snapOff();
}

// ---- twenty more traps ---------------------------------------------------------------
// Each hazard is drawn from the same pixels the engine kills with; glows, marks, chains and
// smoke are only light and do not kill.

// A saw with a lit side, a dark side, a hub and bright teeth (the bouncing saw and the crawler).
function saw2(cx, cy, rad, ang) {
  snapOn(); const X = Math.round(cx), Y = Math.round(cy);
  for (const q of E.sawPixels(cx, cy, rad, ang, [])) for (let i = 0; i < q.w; i++) {
    const dx = q.x + i - X + 0.5, dy = q.y - Y + 0.5, d = Math.hypot(dx, dy);
    g.fillStyle = d > rad ? pal.jetHot : d < 3.6 ? pal.hazardBase : dx + dy < -rad * 0.45 ? pal.hazardLit : dx + dy > rad * 0.6 ? pal.hazardDark : pal.hazard;
    px(q.x + i, q.y, 1, 1);
  }
  snapOff();
}

function pendulum(S, t) {
  snapOn();
  const ux = Math.sin(t.ang), uy = Math.cos(t.ang), X = Math.round(t.pos.x), Y = Math.round(t.pos.y);
  g.fillStyle = pal.cap2; px(t.pivot.x - 4, t.pivot.y, 8, 2); g.fillStyle = pal.lip; px(t.pivot.x - 2, t.pivot.y + 2, 4, 2);     // the bracket
  for (let s = 5, i = 0; s < t.len + 2; s += 4, i++) { g.fillStyle = i % 2 ? pal.muted : pal.edge; px(Math.round(t.pivot.x + ux * s) - 1, Math.round(t.pivot.y + uy * s) - 1, 2, 2); }   // the chain
  for (const q of E.bladePixels(t)) for (let i = 0; i < q.w; i++) {
    const dx = q.x + i - X + 0.5, dy = q.y - Y + 0.5, rim = Math.hypot(dx, dy), back = Math.hypot(dx + ux * 7, dy + uy * 7);
    g.fillStyle = rim > 8.6 ? pal.jetHot : back < 11 ? pal.hazardDark : pal.hazard;        // a bright cutting edge, a dark back
    px(q.x + i, q.y, 1, 1);
  }
  snapOff();
}

function firebar(S, t) {
  snapOn();
  const X = Math.round(t.pos.x), Y = Math.round(t.pos.y), n = t.def.len || 5, fl = Math.floor(S.time * 14) % 2;
  const at = i => [Math.round(t.pos.x + Math.cos(t.ang) * i * 8), Math.round(t.pos.y + Math.sin(t.ang) * i * 8)];
  g.fillStyle = pal.jetGlow; for (let i = 1; i <= n; i++) { const [x, y] = at(i); px(x - 4, y - 2, 8, 4); px(x - 2, y - 4, 4, 8); }
  g.fillStyle = pal.hazard; for (const q of E.firebarPixels(t)) px(q.x, q.y, q.w, q.h);
  for (let i = 1; i <= n; i++) { const [x, y] = at(i); g.fillStyle = (i + fl) % 2 ? pal.jetHot : pal.text; px(x - 1, y - 1, 2, 2); }
  g.fillStyle = pal.cap2; px(X - 3, Y - 3, 6, 6); g.fillStyle = pal.cap; px(X - 3, Y - 3, 6, 1); px(X - 3, Y - 3, 1, 6); g.fillStyle = pal.lip; px(X - 1, Y - 1, 2, 2);   // the hub
  snapOff();
}

function mortar(S, t) {
  snapOn();
  const X = Math.round(t.pos.x), y0 = Math.round(t.pos.y) + 7, kick = t.fireT != null && S.time - t.fireT < 0.1 ? 1 : 0;
  g.fillStyle = pal.cap2; px(X - 7, y0 - 8 + kick, 14, 8 - kick);                           // the pot
  g.fillStyle = pal.cap; px(X - 7, y0 - 8 + kick, 2, 8 - kick); px(X - 8, y0 - 11 + kick, 16, 3);
  g.fillStyle = pal.lip; px(X - 7, y0 - 4, 14, 1); px(X + 5, y0 - 8 + kick, 2, 8 - kick); g.fillStyle = pal.deep; px(X - 5, y0 - 11 + kick, 10, 2);
  g.fillStyle = pal.cap2; px(X - 9, y0 - 1, 18, 1);
  if (kick) { g.fillStyle = pal.jetHot; px(X - 3, y0 - 15, 6, 4); g.fillStyle = pal.jetGlow; px(X - 4, y0 - 18, 8, 3); }
  for (const q of t.shots) {
    const tx = Math.round(q.to.x), ty = Math.round(q.to.y) + 4;
    if (q.boom == null) {
      if (Math.floor(S.time * (5 + 12 * q.k)) % 2) {                                          // the landing mark blinks faster as the bomb comes down
        g.fillStyle = pal.text; px(tx - 7, ty, 3, 1); px(tx - 1, ty, 2, 1); px(tx + 4, ty, 3, 1);
        px(tx - 2, ty - 8, 5, 1); px(tx - 1, ty - 7, 3, 1); px(tx, ty - 6, 1, 1);
      }
      const a = E.shotAt(q), x = Math.round(a.x), y = Math.round(a.y);
      g.fillStyle = pal.hazard; for (const b of E.mortarPixels({ shots: [q] })) px(b.x, b.y, b.w, b.h);
      g.fillStyle = pal.hazardDark; px(x - 1, y + 1, 4, 2); px(x - 2, y + 2, 5, 1);
      g.fillStyle = Math.floor(S.time * 16) % 2 ? pal.jetHot : pal.text; px(x - 2, y - 2, 2, 2);
    } else if (q.boom < 0.12) {
      g.fillStyle = pal.jetHot; for (const b of E.mortarPixels({ shots: [q] })) px(b.x, b.y, b.w, b.h);
      g.fillStyle = pal.text; for (let dy = -7; dy <= 3; dy++) { const half = Math.floor(Math.sqrt(52 - dy * dy)); px(tx - half, ty - 4 + dy, half * 2 + 1, 1); }
    } else {
      const k = (q.boom - 0.12) / 0.33;                                                        // smoke rolling away
      for (let i = 0; i < 7; i++) { const a = Math.PI + i * Math.PI / 6, r = 9 + 12 * k, sz = k < 0.5 ? 3 : 2; g.fillStyle = i % 2 ? pal.jetGlow : pal.far; px(tx + Math.round(Math.cos(a) * r) - 1, ty - 4 + Math.round(Math.sin(a) * r * 0.8), sz, sz); }
    }
  }
  snapOff();
}

function cloud(S, t) {
  snapOn();
  const X = Math.round(t.pos.x), Y = Math.round(t.pos.y), fl = Math.floor(S.time * 18) % 2, charge = t.lock || t.bolt > 0;
  if (t.bolt > 0) {
    const sh = E.boltPixels(t);
    g.fillStyle = pal.jetGlow; for (const q of sh) px(q.x - 1, q.y, q.w + 2, q.h);
    g.fillStyle = pal.jetHot; for (const q of sh) px(q.x, q.y, q.w, q.h);
    g.fillStyle = pal.text; for (const q of sh) px(q.x + 1, q.y, 1, q.h);
    g.fillStyle = pal.jetHot; for (let i = 0; i < 5; i++) px(X - 8 + i * 4 + (fl ? 1 : 0), t.end - 2 - (i % 2) * 2, 1, 1);
  }
  g.fillStyle = pal.cloud;                                                                    // three puffs on a flat-bottomed body
  px(X - 12, Y - 9, 10, 3); px(X - 3, Y - 11, 12, 5); px(X + 8, Y - 8, 8, 2); px(X - 17, Y - 6, 35, 9); px(X - 15, Y + 3, 31, 3);
  px(X - 13, Y - 10, 8, 1); px(X - 2, Y - 12, 10, 1); px(X - 18, Y - 4, 1, 5); px(X + 18, Y - 4, 1, 5);
  g.fillStyle = pal.cloudLit; px(X - 12, Y - 10, 6, 1); px(X - 13, Y - 9, 9, 1); px(X - 2, Y - 12, 9, 1); px(X - 3, Y - 11, 11, 1); px(X + 9, Y - 8, 6, 1); px(X - 17, Y - 6, 5, 1); px(X - 18, Y - 4, 1, 3);
  g.fillStyle = pal.cloudDark; px(X - 16, Y + 2, 33, 1); px(X - 15, Y + 3, 31, 3); px(X + 16, Y - 2, 2, 4);
  g.fillStyle = pal.sky; px(X - 15, Y + 5, 2, 1); px(X + 14, Y + 5, 2, 1); px(X - 5, Y + 5, 3, 1); px(X + 5, Y + 5, 2, 1);                     // a ragged belly
  g.fillStyle = pal.sky; px(X - 9, Y - 3, 4, 4); px(X + 4, Y - 3, 4, 4); px(X - 10, Y - 5, 3, 1); px(X - 8, Y - 4, 3, 1); px(X + 6, Y - 5, 3, 1); px(X + 4, Y - 4, 3, 1);   // angry eyes
  g.fillStyle = charge ? (fl ? pal.jetHot : pal.hazard) : pal.cloudLit; px(X - 8, Y - 2, 2, 2); px(X + 5, Y - 2, 2, 2);
  if (charge) { g.fillStyle = pal.jetHot; px(X - 6 + (fl ? 4 : 0), Y + 4, 2, 1); px(X + 6 - (fl ? 4 : 0), Y + 3, 2, 1); }
  snapOff();
}

function seeker(S, t) {
  snapOn();
  const x0 = Math.round(t.pos.x) - 8, y0 = Math.round(t.pos.y) - 7, on = t.state === 'active' && t.awake, p = S.p;
  for (const q of E.seekerPixels(t)) {
    const j = q.y - y0;
    g.fillStyle = on ? (j < 4 ? pal.hazardLit : j > 10 ? pal.hazardDark : pal.hazard) : (j < 4 ? pal.hazardDark : pal.hazardBase);
    px(q.x, q.y, q.w, q.h);
  }
  if (on) {                                                                                   // its eye is open, and on you
    const lx = Math.sign(Math.round((p.x + p.w / 2 - t.pos.x) / 12)), ly = Math.sign(Math.round((p.y + p.h / 2 - t.pos.y) / 12));
    g.fillStyle = pal.text; px(x0 + 4, y0 + 4, 8, 6); px(x0 + 5, y0 + 3, 6, 8);
    g.fillStyle = pal.sky; px(x0 + 6 + lx * 2, y0 + 5 + ly, 4, 4);
    g.fillStyle = pal.hazard; px(x0 + 7 + lx * 2, y0 + 6 + ly, 2, 2);
  } else { g.fillStyle = pal.sky; px(x0 + 4, y0 + 7, 8, 1); g.fillStyle = pal.hazardDark; px(x0 + 4, y0 + 8, 8, 1); }   // shut while you stand still
  snapOff();
}

// Countdown tiles show nothing: they are plain ground until the moment they are gone.
function countdown(S, t) {
  for (const k of t.cols) {
    if (!k.gone) continue;
    const a = S.time - (k.goneT || 0);
    if (a < 0.25) { snapOn(); g.fillStyle = pal.cap2; for (let i = 0; i < 5; i++) px(k.box.x + 1 + i * 3, k.box.y + 2 + a * (60 + i * 25) + (i % 2) * 3, 2, 2); snapOff(); }
  }
}

function sand(S, t) {
  snapOn();
  const { x, y, w, h } = t.rect;
  g.fillStyle = pal.sand; px(x, y + 1, w, h - 1);
  g.fillStyle = pal.sandDark; px(x, y + Math.round(h * 0.6), w, h - Math.round(h * 0.6));
  for (let i = 0; i < w; i += 2) { const k = hash(i >> 1, 5) % 3; if (k) { g.fillStyle = pal.sand; px(x + i, y + Math.round(h * 0.6), 2, k); } }
  for (let i = 0; i < w; i += 2) {                                                            // the surface ripples
    const up = Math.sin(i * 0.5 + S.time * 3) > 0.3 ? 0 : 1;
    g.fillStyle = pal.sandLit; px(x + i, y + up, 2, 2 - up);
  }
  for (let c = 0; c < w / 4; c++) {                                                           // grains trickle down
    const hh = hash(c, 11), gy = ((hh % 97) / 97 * h + S.time * (5 + hh % 6)) % (h - 4);
    g.fillStyle = (hh >>> 3) % 2 ? pal.sandLit : pal.sandDark; px(x + c * 4 + (hh >>> 5) % 3, y + 3 + Math.floor(gy), 1, 1);
  }
  snapOff();
}

function belt(S, t) {
  snapOn();
  const { x, y, w } = t.rect, v = t.def.speed || 4, show = t.def.show || Math.sign(v) || 1;
  const off = ((S.time * Math.abs(v) * T * show) % 12 + 12) % 12;
  g.fillStyle = pal.deep; px(x, y, w, 8);
  g.fillStyle = pal.cap; px(x, y, w, 1);
  g.fillStyle = pal.lip; px(x, y + 7, w, 1);
  g.fillStyle = pal.sky; for (let i = -12; i < w; i += 4) { const tx = Math.round(x + i + (off % 4)); if (tx >= x && tx + 1 <= x + w) px(tx, y, 1, 1); }   // gaps in the tread
  g.fillStyle = pal.text;
  for (let i = -12; i < w; i += 12) {                                                         // painted arrows ride along
    const ax = Math.round(x + i + off); if (ax < x + 3 || ax + 4 > x + w - 3) continue;
    for (let k = 0; k < 5; k++) { const d = k < 3 ? k : 4 - k; px(ax + (show > 0 ? d : 2 - d), y + 1 + k, 2, 1); }
  }
  g.fillStyle = pal.cap2; px(x, y + 1, 2, 6); px(x + w - 2, y + 1, 2, 6);                     // rollers at each end
  g.fillStyle = pal.cap; px(x, y + 1, 1, 6); px(x + w - 2, y + 1, 1, 6);
  snapOff();
}

function shy(S, t) {
  const b = t.box, ex = Math.round(b.x + b.w / 2), ey = Math.round(b.y + Math.min(b.h / 2, 8)), look = S.p.x + S.p.w / 2 < ex ? -1 : 1;
  if (t.solid) {
    drawBlock(S, b, t.cells, 0);
    snapOn(); g.fillStyle = pal.text; px(ex - 6, ey - 3, 4, 5); px(ex + 2, ey - 3, 4, 5);      // it watches you while your back is turned
    g.fillStyle = pal.sky; px(ex - 5 + look, ey - 2, 2, 3); px(ex + 3 + look, ey - 2, 2, 3); snapOff();
  } else {
    swapGhost(t);
    snapOn(); g.fillStyle = pal.edge; px(ex - 6, ey, 4, 1); px(ex + 2, ey, 4, 1); snapOff();   // and hides when you look
  }
}

const BUBBLE = (() => {                       // a soft cushion 24 x 16: its outline, drawn once
  const on = (x, y) => Math.abs((x - 11.5) / 12) ** 3 + Math.abs((y - 7.5) / 8) ** 3 <= 1, rim = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) if (on(x, y) && !(on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1))) rim.push([x, y]);
  return { rim, shine: [[4, 4], [5, 3], [6, 3], [7, 2], [4, 5], [3, 6]], low: [[18, 12], [19, 11], [20, 10], [17, 13], [16, 13]] };
})();
function bubble(S, t) {
  snapOn();
  if (t.mode === 'gone') {
    const a = t.popAt ? S.time - t.popAt.time : 9;
    if (a < 0.25) { g.fillStyle = pal.text; for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5, r = 9 + a * 70; px(t.popAt.x + 12 + Math.round(Math.cos(an) * r), t.popAt.y + 8 + Math.round(Math.sin(an) * r * 0.75), i % 2 ? 2 : 1, i % 2 ? 2 : 1); } }
    snapOff(); return;
  }
  const warn = t.mode === 'pop', fl = Math.floor(S.time * 22) % 2, x = Math.round(t.box.x) + (warn && fl ? 1 : 0), y = Math.round(t.box.y);
  g.fillStyle = warn && fl ? pal.jetHot : pal.text; for (const [i, j] of BUBBLE.rim) px(x + i, y + j, 1, 1);
  g.fillStyle = pal.text; for (const [i, j] of BUBBLE.shine) px(x + i, y + j, 1, 1);
  g.fillStyle = pal.muted; for (const [i, j] of BUBBLE.low) px(x + i, y + j, 1, 1);
  snapOff();
}

// The slam gate: a heavy shutter with a row of teeth along its bottom edge. Only the part that has
// come down out of the ceiling is drawn.
function gate(S, t) {
  const top = t.cells.r * T, bot = Math.round(t.box.y + t.box.h); if (bot <= top) return;
  snapOn();
  const x = t.box.x, w = t.box.w, by = Math.round(t.box.y), h = t.box.h;
  const clip = (cx, cy, cw, ch) => { const y0 = Math.max(cy, top), y1 = Math.min(cy + ch, bot); if (y1 > y0) px(cx, y0, cw, y1 - y0); };
  g.fillStyle = pal.low; clip(x, by, w, h - 4);
  g.fillStyle = pal.cap2; clip(x, by, 2, h - 4); g.fillStyle = pal.cap; clip(x, by, 1, h - 4);                 // lit edge
  g.fillStyle = pal.deep; clip(x + w - 2, by, 2, h - 4); clip(x + w / 2 - 1, by, 2, h - 4);                    // far edge and the seam down the middle
  for (let j = h - 14; j > 0; j -= 16) {                                                                       // a band of rivets on every plate
    g.fillStyle = pal.lip; clip(x + 2, by + j + 3, w - 4, 1);
    g.fillStyle = pal.cap; clip(x + 4, by + j, 2, 2); clip(x + w - 6, by + j, 2, 2);
  }
  for (let i = 0; i < w; i += 8) for (let k = 0; k < 4; k++) { g.fillStyle = k ? pal.cap2 : pal.cap; clip(x + i + k, by + h - 4 + k, 8 - 2 * k, 1); }   // the teeth
  g.fillStyle = pal.text; for (let i = 2; i < w - 5; i += 6) { clip(x + i, by + h - 8, 3, 1); clip(x + i + 1, by + h - 7, 3, 1); clip(x + i + 2, by + h - 6, 3, 1); }   // warning stripes
  snapOff();
}

function liarFlag(S, t) {
  const x = t.at[0] * T + 6, y = (t.at[1] + 1) * T + Math.round(t.drop || 0);                 // once touched it goes down, with its floor if that falls
  g.fillStyle = pal.muted; g.fillRect(x, y - 18, 1, 18);
  if (t.state === 'idle') { g.fillRect(x + 1, y - 18, 7, 5); return; }                        // until you touch it: a checkpoint flag, pixel for pixel
  g.fillStyle = S.time - t.t0 < 0.15 ? pal.text : pal.hazard; g.fillRect(x + 1, y - 18, 7, 5);
  g.fillStyle = pal.sky; g.fillRect(x + 2, y - 17, 2, 2); g.fillRect(x + 5, y - 17, 2, 2); g.fillRect(x + 3, y - 14, 1, 1); g.fillRect(x + 5, y - 14, 1, 1);
}

const KEY = ['.XXXX........', 'XX..XX.......', 'X....XXXXXXXX', 'X....XXXXXXXX', 'XX..XX..XX.XX', '.XXXX...XX.XX'];
function key(S, t) {
  if (t.got) return;
  const bob = Math.floor(S.time * 3) % 2, tre = t.hop && t.hop.spring > 0 ? ((Math.floor(S.time * 60) % 2) ? 1 : -1) : 0;
  const x = Math.round(t.box.x) + tre, y = Math.round(t.box.y) + 2 + bob;
  snapOn(); g.fillStyle = pal.pickup;
  KEY.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') px(x + i, y + j, 1, 1); }));
  g.fillStyle = pal.text; px(x + 1, y, 3, 1); px(x, y + 1, 1, 2); px(x + 5, y + 2, 8, 1);
  snapOff();
}

function button(S, t) {
  const x = Math.round(t.box.x) - 2, y = Math.round(t.box.y) + 5;
  snapOn();
  g.fillStyle = pal.cap2; px(x, y - 1, 16, 1); g.fillStyle = pal.cap; px(x, y - 1, 3, 1);
  if (t.state === 'idle') {
    g.fillStyle = pal.goal; px(x + 3, y - 5, 10, 4); px(x + 2, y - 4, 12, 3);
    g.fillStyle = pal.goalLit; px(x + 4, y - 5, 8, 1); px(x + 3, y - 4, 2, 1);
    g.fillStyle = pal.goalDim; px(x + 2, y - 2, 12, 1);
  } else { g.fillStyle = pal.goalDim; px(x + 2, y - 2, 12, 1); }
  snapOff();
}

function well(S, t) {
  snapOn();
  const X = Math.round(t.pos.x), Y = Math.round(t.pos.y), R0 = t.reach;
  g.fillStyle = pal.muted;                                                                    // a dashed ring marks how far it reaches
  for (let i = 0; i < 48; i++) if (i % 2) { const a = i * Math.PI / 24 + S.time * 0.3; px(X + Math.round(Math.cos(a) * R0), Y + Math.round(Math.sin(a) * R0), 1, 1); }
  for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 12; i++) {                            // three arms of dust wind into the core
    const rho = (i + 1 - (S.time * 3) % 1) / 12, a = arm * Math.PI * 2 / 3 - S.time * 1.6 + rho * 4.2, r = 7 + rho * (R0 * 0.72);
    g.fillStyle = rho < 0.3 ? pal.jetHot : rho < 0.6 ? pal.hazard : pal.jetGlow;
    const sz = rho < 0.45 ? 2 : 1; px(X + Math.round(Math.cos(a) * r), Y + Math.round(Math.sin(a) * r), sz, sz);
  }
  g.fillStyle = pal.jetGlow; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - S.time * 5; px(X + Math.round(Math.cos(a) * 8), Y + Math.round(Math.sin(a) * 8), 1, 1); }
  g.fillStyle = pal.hazard; for (const q of E.wellPixels(t)) px(q.x, q.y, q.w, q.h);          // the core kills
  g.fillStyle = pal.hazardBase; px(X - 2, Y - 3, 5, 7); px(X - 3, Y - 2, 7, 5);
  g.fillStyle = Math.floor(S.time * 10) % 2 ? pal.jetHot : pal.hazardLit; px(X, Y, 1, 1);
  snapOff();
}

function drawNew(S, t) {
  switch (t.kind) {
    case 'pendulum': pendulum(S, t); break;
    case 'firebar': firebar(S, t); break;
    case 'bouncer': saw2(t.pos.x, t.pos.y, t.rad, -S.time * 10); break;
    case 'crawler': {                                                                          // a rail round the block, and the saw riding it
      const b = t.track; snapOn(); g.fillStyle = pal.deep;
      px(b.x, b.y, b.w, 1); px(b.x, b.y + b.h - 1, b.w, 1); px(b.x, b.y, 1, b.h); px(b.x + b.w - 1, b.y, 1, b.h); snapOff();
      saw2(t.pos.x, t.pos.y, t.rad, -S.time * 12 * (t.def.dir || 1)); break;
    }
    case 'mortar': mortar(S, t); break;
    case 'cloud': cloud(S, t); break;
    case 'seeker': seeker(S, t); break;
    case 'countdown': countdown(S, t); break;
    case 'sand': sand(S, t); break;
    case 'belt': belt(S, t); break;
    case 'shy': shy(S, t); break;
    case 'bubble': bubble(S, t); break;
    case 'gate': gate(S, t); break;
    case 'liarFlag': liarFlag(S, t); break;
    case 'key': key(S, t); break;
    case 'button': button(S, t); break;
    case 'well': well(S, t); break;
  }
}

/** Quicksand is drawn again over the character, so the part of you that has sunk is hidden. */
function sandFront(S, camX, camY) {
  if (!S.traps.some(t => t.kind === 'sand')) return;
  g = ctx; g.save(); g.setTransform(SC * VIEW.s, 0, 0, SC * VIEW.s, VIEW.x, VIEW.y); g.translate(-camX, -camY);
  for (const t of S.traps) if (t.kind === 'sand') sand(S, t);
  g.restore();
}

/** The door's padlock while a key is still out (game px, over the door). */
function doorLock(S, portal, th) {
  if (!portal || !S.traps.some(t => t.kind === 'key' && !t.got)) return;
  const shake = S.lockT != null && S.time - S.lockT < 0.25 ? ((Math.floor(S.time * 40) % 2) ? 2 : -2) : 0;
  const cx = Math.round(portal.x + portal.w / 2) + shake, cy = Math.round(portal.y + portal.h / 2) + 2, u = 1.5;
  const f = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(cx + x * u), Math.round(cy + y * u), Math.round(w * u), Math.round(h * u)); };
  f(th['ui/muted'], -10, -3, 20, 2); f(th['ui/muted'], -10, 3, 20, 2);                         // two bars across the door
  f(th['ui/text'], -3, -8, 1.4, 5); f(th['ui/text'], 1.6, -8, 1.4, 5); f(th['ui/text'], -3, -9, 6, 1.4);   // the shackle
  f(th['actor/pickup'], -5, -4, 10, 8); f(th['ui/text'], -5, -4, 10, 1); f(th['bg/sky'], -1, -2, 2, 2); f(th['bg/sky'], -0.5, 0, 1, 2.4);
}

let darkK = 0;
/** Blackout zone: everything goes dark except a small circle round you (blocky, like the rest). */
function blackout(S, camX, camY, th) {
  darkK += ((S.fx && S.fx.dark ? 1 : 0) - darkK) * 0.14; if (darkK < 0.02) { darkK = 0; return; }
  const cx = (S.p.x + S.p.w / 2 - camX) * K, cy = (S.p.y + S.p.h / 2 - camY) * K, B = 6;
  const r = 78 + (1 - darkK) * 900, col = mix(th['bg/sky'], '#000000', 0.8);
  const ring = (rad, alpha) => {
    ctx.globalAlpha = alpha; ctx.fillStyle = col;
    for (let y = 0; y < H; y += B) {
      const dy = y + B / 2 - cy;
      if (Math.abs(dy) >= rad) { ctx.fillRect(0, y, W, B); continue; }
      const half = Math.sqrt(rad * rad - dy * dy), x0 = Math.floor((cx - half) / B) * B, x1 = Math.ceil((cx + half) / B) * B;
      if (x0 > 0) ctx.fillRect(0, y, x0, B); if (x1 < W) ctx.fillRect(x1, y, W - x1, B);
    }
  };
  ctx.save(); ring(r, 1); ring(r * 0.78, 0.55); ring(r * 0.6, 0.3); ctx.restore();
}

function solidSetIdle(S) {
  const set = new Uint8Array(S.grid);
  for (const t of S.traps) {
    if (t.kind === 'mover' && t.state !== 'active') { const { c, r, w, h } = t.cells; for (let j = Math.max(0, r); j < Math.min(S.rows, r + h); j++) for (let i = c; i < c + w; i++) set[j * S.cols + i] = 1; }
    if (t.kind === 'collapse') for (const k of t.cols) if (!k.falling) for (let j = k.r; j < Math.min(S.rows, k.r + k.h); j++) set[j * S.cols + k.c] = 1;
    if (t.kind === 'countdown') for (const k of t.cols) if (!k.gone) for (let j = k.r; j < Math.min(S.rows, k.r + k.h); j++) set[j * S.cols + k.c] = 1;
  }
  return set;
}

// ---- terrain cache ----------------------------------------------------------
// The ground is drawn once per stage into its own canvas. Each frame only the
// tiles whose idle/solid state changed (a trap just fired, or reset) and their
// neighbours are redrawn, instead of thousands of fillRects every frame.
let cache = null;   // { S, canvas, cg, set }
// Ground below the last row repeats the last row, and everything outside the stage counts as ground.
const groundAt = (S, set) => (cc, rr) => (cc < 0 || cc >= S.cols || rr < 0) ? 1 : set[Math.min(rr, S.rows - 1) * S.cols + cc];
function cacheTile(S, set, c, r) {
  const at = groundAt(S, set);
  const x = c * T, y = r * T;
  cache.cg.clearRect(x, y, T, T);
  if (!at(c, r)) return;
  const saveG = g; g = cache.cg;
  tile(x, y, c, r, around(at, c, r));
  g = saveG;
}
function terrain(S) {
  const set = solidSetIdle(S);
  if (!cache || cache.S !== S || cache.pal !== pal) {
    const canvas = (cache && cache.canvas) || document.createElement('canvas');
    canvas.width = Math.ceil(S.cols * T * SC); canvas.height = Math.ceil((S.rows + 1) * T * SC);
    const cg = canvas.getContext('2d'); cg.imageSmoothingEnabled = false; cg.setTransform(SC, 0, 0, SC, 0, 0);
    cache = { S, canvas, cg, set, pal };
    for (let r = 0; r <= S.rows; r++) for (let c = 0; c < S.cols; c++) cacheTile(S, set, c, r);
    return;
  }
  const old = cache.set; cache.set = set;
  // A tile's look depends on its four neighbours, the two tiles above it (depth) and, for a pit
  // floor and the tile under it, the air row above the floor up to PIT tiles to each side:
  // redraw everything a change can reach.
  const dirty = new Set();
  const mark = (cc, rr) => { if (cc >= 0 && cc < S.cols && rr >= 0 && rr <= S.rows) dirty.add(rr * S.cols + cc); };
  for (let i = 0; i < set.length; i++) if (set[i] !== old[i]) {
    const c = i % S.cols, r = (i / S.cols) | 0;
    mark(c, r); mark(c - 1, r); mark(c + 1, r); mark(c, r - 1); mark(c, r + 2);
    for (let k = -PIT; k <= PIT; k++) { mark(c + k, r + 1); mark(c + k, r + 2); }
    if (r === S.rows - 1) { mark(c - 1, S.rows); mark(c + 1, S.rows); }   // the extended bottom row follows the last row
  }
  for (const i of dirty) cacheTile(S, set, i % S.cols, (i / S.cols) | 0);
}

function drawBlock(S, box, cells, springing, set) {
  const { c, r, w, h } = cells; const ox = box.x - c * T, oy = box.y - r * T;
  const inBlock = (cc, rr) => cc >= c && cc < c + w && rr >= r && rr < r + h;
  // a block shaking in place still looks joined to the ground around it; a block on the move stands alone
  const ground = springing ? groundAt(S, set) : null;
  const at = springing ? (cc, rr) => inBlock(cc, rr) || ground(cc, rr) : inBlock;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (r + j >= S.rows + 2) continue;
    tile(Math.round((c + i) * T + ox), Math.round((r + j) * T + oy), c + i, r + j, around(at, c + i, r + j));
  }
}

// ---- the level, into the offscreen surface ------------------------------------

// Where the level is drawn on the canvas: the game uses the whole canvas at 1:1;
// the stage builder draws a smaller view between its toolbars.
const VIEW = { s: 1, x: 0, y: 0, w: ART_W, h: ART_H };

function drawArt(S, camX, camY) {
  g = ctx;
  g.save(); g.setTransform(SC * VIEW.s, 0, 0, SC * VIEW.s, VIEW.x, VIEW.y);
  if (VIEW.s !== 1) { g.beginPath(); g.rect(0, 0, VIEW.w, VIEW.h); g.clip(); }
  const shx = meta.shake > 0.5 ? Math.round((Math.random() - 0.5) * meta.shake / 6) : 0, shy = meta.shake > 0.5 ? Math.round((Math.random() - 0.5) * meta.shake / 6) : 0;
  g.translate(-camX + shx, -camY + shy);
  const c0 = Math.max(0, Math.floor(camX / T) - 1), c1 = Math.min(S.cols - 1, Math.ceil((camX + VIEW.w) / T) + 1);
  const r0 = Math.max(0, Math.floor(camY / T) - 1), r1 = Math.min(S.rows - 1, Math.ceil((camY + VIEW.h) / T) + 1);

  // sky, stars and a far ridge of tombstones
  g.fillStyle = pal.sky; g.fillRect(camX - 8, camY - 8, VIEW.w + 16, VIEW.h + 16);
  g.fillStyle = pal.far;
  for (let c = c0; c <= c1; c++) {
    const h = hash(c, 7);
    for (let rr = r0; rr <= r1; rr += 10) { const hh = hash(c, rr); if (hh % 9 === 0) g.fillRect(c * T + (hh >>> 4) % 16, rr * T + (hh >>> 9) % 160, 1, 1); }
    const ridge = camY + VIEW.h - 155 + Math.round(Math.sin(c * 0.35) * 6 + Math.sin(c * 0.11) * 10);
    g.fillRect(c * T, ridge, T, VIEW.h - (ridge - camY) + 8);
    if (h % 7 === 0) { g.fillRect(c * T + 5, ridge - 7, 6, 7); g.fillRect(c * T + 6, ridge - 8, 4, 1); }
    if (h % 11 === 0) { g.fillRect(c * T + 7, ridge - 10, 2, 10); g.fillRect(c * T + 4, ridge - 7, 8, 2); }
  }

  for (const t of S.traps) if (t.kind === 'sawPath' && t.def.half) saw(t.pos.x, t.pos.y, t.rad, -S.time * 14);
  // static ground (and idle traps disguised as ground) from the cache
  terrain(S);
  const set = cache.set;
  g.save(); g.setTransform(VIEW.s, 0, 0, VIEW.s, VIEW.x, VIEW.y);
  const sx = Math.round((camX - shx) * SC), sy = Math.round((camY - shy) * SC);
  const sw = Math.min(Math.round(VIEW.w * SC), cache.canvas.width - Math.max(0, sx)), sh = Math.min(Math.round(VIEW.h * SC), cache.canvas.height - Math.max(0, sy));
  if (sw > 0 && sh > 0) g.drawImage(cache.canvas, Math.max(0, sx), Math.max(0, sy), sw, sh, Math.max(0, -sx), Math.max(0, -sy), sw, sh);   // 1:1 copy
  g.restore();

  for (const t of S.traps) {
    if (t.kind === 'mover' && t.state === 'active' && !t.gone) drawBlock(S, t.box, t.cells, 0);
    if (t.kind === 'collapse') for (const k of t.cols) if (k.falling && !k.gone && k.shake <= 0) drawBlock(S, k.box, { c: k.c, r: k.r, w: 1, h: k.h }, 0);
    if (t.kind === 'hblock' && t.revealed) drawBlock(S, t.box, t.cells, 0);
    if (t.kind === 'swap') { if (E.swapSolid(S, t)) drawBlock(S, t.box, t.cells, 0); else swapGhost(t); }
  }
  for (const t of S.traps) {   // the spring moment: ground shakes in place before it moves
    const o = (Math.floor(S.time * 60) % 2) ? 1 : -1;
    if (t.kind === 'mover' && t.state === 'spring') drawBlock(S, { x: t.box.x + o, y: t.box.y, w: t.box.w, h: t.box.h }, t.cells, 1, set);
    if (t.kind === 'collapse') for (const k of t.cols) if (k.falling && k.shake > 0) drawBlock(S, { x: k.box.x + o, y: k.box.y, w: T, h: k.box.h }, { c: k.c, r: k.r, w: 1, h: k.h }, 1, set);
  }

  // spikes under ground that hasn't moved yet (a crumbling floor, a sliding block) stay hidden until it does
  const covered = (x, y) => {
    const cx = x + T / 2, cy = y + T / 2, c = Math.floor(cx / T), r = Math.floor(cy / T);
    if (c >= 0 && c < S.cols && r >= 0 && r < S.rows && set[r * S.cols + c]) return true;
    const inBox = b => cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h;
    for (const t of S.traps) {
      if (t.kind === 'mover' && t.state === 'active' && !t.gone && inBox(t.box)) return true;
      if (t.kind === 'collapse') for (const k of t.cols) if (k.falling && !k.gone && inBox(k.box)) return true;
    }
    return false;
  };
  for (const s of S.spikes) { const x = Math.round(s.c * T + s.ox), y = Math.round(s.r * T + s.oy); if (!covered(x, y)) spike(x, y, s.dir); }
  for (const t of S.traps) {
    if (t.kind === 'popup' && t.def.style !== 'flame') {
      const rise = E.popupRise(t);   // the same rise the engine kills with
      if (rise > 0) { const { c, r, w, h } = t.cells; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) spike(Math.round((c + i) * T + (t.ox || 0)), Math.round((r + j) * T + (t.oy || 0)), t.def.dir, rise); }
    }
    if (t.kind === 'saw') {
      if (t.state === 'spring') { g.fillStyle = pal.hazard; g.fillRect(Math.round(t.home.x) - 4, Math.round(t.home.y) + 6, 8, 1); }
      if (t.state === 'active' && !t.gone) saw(t.pos.x, t.pos.y, Math.max(1, Math.round(t.rad * t.emerge)), t.def.drop && !t.landed ? 0 : -S.time * 14 * (t.def.dir || 0));
    }
    if (t.kind === 'sawPath' && !t.def.half) saw(t.pos.x, t.pos.y, t.rad, -S.time * 14);
    if (t.kind === 'rocket') rocket(S, t);
    if (t.kind === 'popup' && t.def.style === 'flame') flame(S, t);
    if (t.kind === 'shard' && !t.got) shard(S, Math.round(t.box.x + 4 + (t.hop && t.hop.spring > 0 ? ((Math.floor(S.time * 60) % 2) ? 1 : -1) : 0)), Math.round(t.box.y + 5));
    if (t.kind === 'pad') pad(t);
    if (t.kind === 'portal') { portalRing(S, t.a, false, t.cool > 0); portalRing(S, t.b, true, t.cool > 0); }
    drawNew(S, t);
  }
  for (const cp of (S.def.checkpoints || [])) {
    const x = cp[0] * T + 6, y = (cp[1] + 1) * T;
    const got = S.checkpoint && (S.def.vertical ? S.checkpoint[1] <= cp[1] : S.checkpoint[0] >= cp[0]);
    g.fillStyle = pal.muted; g.fillRect(x, y - 18, 1, 18);
    g.fillStyle = got ? pal.goal : pal.muted; g.fillRect(x + 1, y - 18, 7, 5);
  }
  for (const t of S.traps) if (t.kind === 'wall' && t.state === 'active' && t.x > camX - 8) {
    const x = Math.round(t.x); g.fillStyle = pal.hazard; g.fillRect(camX - 8, 0, x - camX + 8, (S.rows + 1) * T);
    for (let r = 0; r <= S.rows; r++) spike(x, r * T, 'right');
    g.fillStyle = pal.text; for (let y = 0; y < (S.rows + 1) * T; y += 4) g.fillRect(x - 3 + ((Math.floor(y / 4 + S.time * 6) % 2) ? 0 : 1), y, 1, 3);
  }
  for (const t of S.traps) if (t.kind === 'lava' && t.y < S.rows * T) {
    const y = Math.round(t.y); g.fillStyle = pal.hazard; g.fillRect(camX - 8, y + 2, VIEW.w + 16, S.rows * T - y + 16);
    g.fillStyle = pal.text; for (let x = Math.floor(camX / 4) * 4; x < camX + VIEW.w; x += 4) g.fillRect(x, y + ((Math.floor(x / 4 + S.time * 6) % 2) ? 0 : 1), 3, 1);
  }
  g.restore();
}

// ---- sprite (the game's own character, 16x16 cells, 1 tile tall) ------------

function drawSpriteAt(geo, face, frame, alpha = 1, color = SPRITE) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const s = geo.cell;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const fx = face < 0 ? 15 - x : x, fy = geo.flipV ? 15 - y : y;
    if (frame[fy][fx] === 'X') ctx.fillRect(Math.round(geo.x + x * s), Math.round(geo.y + y * s), Math.ceil(s), Math.ceil(s));
  }
  ctx.restore();
}
// the engine decides the frame (it also uses it for pixel-exact hazard contact)
function pickFrame(p) { return p.frame === 'A' ? FRAME_A : FRAME_B; }

// ---- main entry ---------------------------------------------------------------

export function drawRetro() {
  const ghost = R.ghost; const S = ghost ? ghost.S : R.S; if (!S) return;
  const th = world.theme; pal = palette(th);
  const camX = R.camX, camY = R.camY;

  drawArt(S, camX, camY);

  ctx.save();
  ctx.translate(-camX * K, -camY * K);
  const t = performance.now() / 1000;

  // fake doors: the same door art; when one bites, teeth snap over it
  for (const tr of S.traps) if (tr.kind === 'fakeDoor') {
    const fp = doorPortal((tr.at[0] + 0.5) * T, (tr.at[1] + 1) * T, false);
    drawDoor(fp, th);
    if (tr.state !== 'idle') {
      ctx.fillStyle = th['actor/hazard'];
      for (let i = 0; i < 4; i++) { ctx.fillRect(fp.x + 4 + i * 6, fp.y + 5, 3, 7); ctx.fillRect(fp.x + 4 + i * 6, fp.y + fp.h - 12, 3, 7); }
    }
  }
  const portal = ghost ? doorPortal(S.door.x, S.door.y, S.door.ceil) : world.portal;
  const closing = !ghost && portal && portal.closing && !portal.gone;
  if (portal && !portal.gone) drawDoor(portal, th, { skipPanels: closing, cosmetic: true, t });
  if (portal && !portal.gone) doorLock(S, portal, th);
  // the twin: your sprite in the muted colour, facing the other way
  for (const tr of S.traps) if (tr.kind === 'twin') drawSpriteAt(spriteGeom(tr.body, S.g), tr.body.face, pickFrame(tr.body), 1, th['ui/muted']);
  // lag zone: a faint echo of you where your keys still are
  if (S.fx && S.fx.lag && S.hist && !S.dead) for (const [lag, a] of [[S.fx.lag, 0.4], [S.fx.lag / 2, 0.22]]) { const e = S.hist[Math.max(0, S.hist.length - 1 - Math.round(lag / E.DT))]; if (e) drawSpriteAt(spriteGeom({ x: e[0], y: e[1], w: E.PW, h: E.PH }, S.g), e[2], e[3] === 'A' ? FRAME_A : FRAME_B, a); }

  // the shadow: your own sprite in the hazard colour, flickering in during its spring moment
  for (const tr of S.traps) if (tr.kind === 'shadow' && tr.pos && !tr.gone && (tr.state === 'active' || Math.floor(S.time * 30) % 2)) {
    drawSpriteAt(spriteGeom(tr.pos, S.g), tr.pos.face, pickFrame(tr.pos), tr.state === 'active' ? 1 : 0.5, th['actor/hazard']);
  }

  // the player (or the "Show me" ghost)
  if (ghost) drawSpriteAt(spriteGeom(S.p, S.g), S.p.face, pickFrame(S.p), 0.55);
  else if (((meta.state === 'play' || meta.state === 'next' || meta.state === 'door_close') && !S.dead || meta.state === 'impact') && !player.hidden) {
    let p = S.p, face = S.p.face;
    if (meta.state === 'door_close' && portal) {
      // step into the middle of the gate (and onto its floor), then stand still while the shutters close
      const k = Math.min(1, (portal.enterT ?? 12) / 12), e = k * k * (3 - 2 * k);
      const tx = S.door.x - S.p.w / 2, ty = S.door.ceil ? S.door.y : S.door.y - S.p.h;
      if (Math.abs(tx - S.p.x) > 0.5) face = tx > S.p.x ? 1 : -1;
      p = { ...S.p, x: S.p.x + (tx - S.p.x) * e, y: S.p.y + (ty - S.p.y) * e, grounded: true, vx: k < 1 ? 60 : 0 };
    }
    drawSpriteAt(spriteGeom(p, S.g), face, pickFrame(p));
  }

  if (closing) drawDoorShutters(portal, th);
  ctx.restore(); sandFront(S, camX, camY); ctx.save(); ctx.translate(-camX * K, -camY * K);

  // death shatter chunks (effects.js) and particles
  ctx.fillStyle = activeFragmentColor() || th['actor/player'];
  world.chunks.forEach(c => {
    const s = c.cell || 1.5;
    c.cells.forEach(cell => ctx.fillRect(Math.round(c.x + cell[0] * s), Math.round(c.y + cell[1] * s), Math.ceil(s), Math.ceil(s)));
  });
  player.particles.forEach(p => {
    ctx.globalAlpha = Math.min(p.a, 1);
    ctx.fillStyle = p.color || activeFragmentColor() || th['actor/player'];
    ctx.fillRect(p.x, p.y, p.s, p.s);
  });
  ctx.globalAlpha = 1;

  // rule 6 (cause of death): flash what killed you during the impact freeze
  if (meta.state === 'impact' && meta.deathCause) {
    const c = meta.deathCause, a = Math.max(0, 1 - meta.impactT / 18);
    ctx.save(); ctx.globalAlpha = 0.5 * a; ctx.fillStyle = th['actor/hazard'];
    if (c.r != null) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 1.4, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(c.x - 4, c.y - 4, c.w + 8, c.h + 8);
    ctx.globalAlpha = a; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
    if (c.r == null) ctx.strokeRect(c.x - 3, c.y - 3, c.w + 6, c.h + 6);
    ctx.restore();
  }
  ctx.restore();

  // entering an invisible rule zone (mirror, gravity, ...) flashes the frame: the spring moment for rules
  if (R.flash > 0) {
    ctx.fillStyle = th['terrain/edge'];
    ctx.fillRect(0, 0, W, 3); ctx.fillRect(0, H - 3, W, 3); ctx.fillRect(0, 0, 3, H); ctx.fillRect(W - 3, 0, 3, H);
  }
  blackout(S, camX, camY, th);
  if (ghost) {
    ctx.save(); ctx.font = 'bold 14px "Silkscreen", "Courier New", monospace'; ctx.fillStyle = th['ui/text']; ctx.textAlign = 'center';
    ctx.fillText('SHOW ME · WATCH THE GHOST', W / 2, H - 24); ctx.restore();
  }
  drawTitleCard(th);
}

// ---- stage builder preview ------------------------------------------------------

/** Draws stage S as the player will see it before anything fires (hidden traps look
 * like plain ground), scaled by `view.s` and placed at (view.x, view.y) on the canvas,
 * showing view.w x view.h art px from (camX, camY). Leaves ctx in that view's
 * coordinates (game px from the stage origin) for the builder's overlays. */
export function drawStagePreview(S, camX, camY, view) {
  pal = palette(world.theme);
  Object.assign(VIEW, view);
  drawArt(S, camX, camY);
  Object.assign(VIEW, { s: 1, x: 0, y: 0, w: ART_W, h: ART_H });
  ctx.setTransform(view.s, 0, 0, view.s, view.x, view.y);
  ctx.beginPath(); ctx.rect(0, 0, view.w * K, view.h * K); ctx.clip();
  ctx.translate(-camX * K, -camY * K);
  for (const tr of S.traps) if (tr.kind === 'fakeDoor') drawDoor(doorPortal((tr.at[0] + 0.5) * T, (tr.at[1] + 1) * T, false), world.theme);
  drawDoor(doorPortal(S.door.x, S.door.y, false), world.theme, { cosmetic: true, t: performance.now() / 1000 });
  drawSpriteAt(spriteGeom(S.p, 1), 1, FRAME_B);
}

// ---- intro / title scenes ---------------------------------------------------------

/** Draws a small retro scene (an engine state S that no shell stage owns) on the
 * whole canvas exactly as a stage looks: tiles, background, the door and the
 * character at S.p. Used by the intro cutscene and the title screen. */
export function drawScene(S, opts = {}) {
  const th = world.theme; pal = palette(th);
  const camX = opts.camX || 0, camY = opts.camY || 0;
  const shake = meta.shake; meta.shake = opts.shake || 0;
  drawArt(S, camX, camY);
  meta.shake = shake;
  ctx.save();
  ctx.translate(-camX * K, -camY * K);
  if (!opts.noDoor) drawDoor(doorPortal(S.door.x, S.door.y, false), th, { cosmetic: true, t: performance.now() / 1000 });
  if (!opts.hidePlayer) {
    const walking = Math.abs(S.p.vx) > 20 && S.p.grounded;
    const frame = !S.p.grounded ? FRAME_A : walking ? ((Math.floor(S.time * 8) % 2) ? FRAME_A : FRAME_B) : FRAME_B;
    drawSpriteAt(spriteGeom(S.p, 1), S.p.face, frame);
  }
  ctx.restore();
}

/** The character alone, at game-px (x = centre, y = feet), retro size. */
export function drawCharacter(x, y, face = 1, walking = false, t = 0) {
  const frame = walking ? ((Math.floor(t * 8) % 2) ? FRAME_A : FRAME_B) : FRAME_B;
  drawSpriteAt({ x: x - 8 * 1.5, y: y - 16 * 1.5, cell: 1.5 }, face, frame);
}

/** A strip of ground tiles in game px (for the logo's floor), same look as the stages. */
export function drawGroundStrip(c2d, x, y, w, h, th) {
  const saveG = g; g = c2d; pal = palette(th);
  c2d.save(); c2d.translate(x, y); c2d.scale(K, K);
  c2d.beginPath(); c2d.rect(0, 0, w / K, h / K); c2d.clip();
  const cols = Math.ceil(w / (T * K)), rows = Math.max(1, Math.round(h / (T * K)));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    tile(c * T, r * T, c, r, { t: r === 0, b: false, l: c === 0, r: c === cols - 1, d: Math.min(r, 2), pit: false });
  c2d.restore(); g = saveG;
}
