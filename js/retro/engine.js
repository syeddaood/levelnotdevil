// The Impossible Levels — retro gameplay core (every stage).
// Pure simulation, no DOM: physics, collision, every trap type, gravity, rule zones.
// Units: 16px art tiles (the game draws them at 24px). Fixed step 1/120 s.
// Used by js/retro/play.js in the game, and headless by scripts/retro-check.mjs.

const T = 16;
const PHYS = {
  run: 150,        // px/s   (~9.4 tiles/s)
  accG: 1900, decG: 2600, accA: 1300,
  grav: 1500, jumpV: 410, cut: 0.42, maxFall: 540,
  coyote: 0.1, buffer: 0.12
};
const PW = 10, PH = 14;          // player hitbox (the game sprite is drawn 16x16 over it, bottom-centred)
const SPRING = 0.12;             // trap "spring moment": shake + click, then it moves
const DT = 1 / 120;

const ov = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const R = (x, y, w, h) => ({ x, y, w, h });
const tr = (c, r, w, h) => R(c * T, r * T, w * T, h * T);

function build(def, opts) {
  const cols = def.cols, rows = def.rows;
  const grid = new Uint8Array(cols * rows);
  const set = (c0, r0, c1, r1, v) => {
    for (let r = Math.max(0, r0); r <= Math.min(rows - 1, r1); r++)
      for (let c = Math.max(0, c0); c <= Math.min(cols - 1, c1); c++) grid[r * cols + c] = v;
  };
  def.solids.forEach(s => set(s[0], s[1], s[2], s[3], 1));
  (def.holes || []).forEach(h => set(h[0], h[1], h[2], h[3], 0));

  const traps = [];
  for (const d of def.traps) {
      if (!d.trig) d.trig = { when: ['shard', 'pad', 'portal', 'doorWarp', 'sawPath'].includes(d.kind) ? 'touch' : 'now' };
    const t = { def: d, id: d.id, kind: d.kind, state: 'idle', timer: 0, armed: !d.trig.after, stopT: 0 };
    if (d.kind === 'mover') {
      const [c, r, w, h] = d.rect;
      set(c, r, c + w - 1, r + h - 1, 0); // movers replace the ground they sit in
      t.home = tr(c, r, w, h); t.box = { ...t.home }; t.vy = 0; t.cells = { c, r, w, h };
      if (d.move) { t.target = { x: t.home.x + d.move[0] * T, y: t.home.y + d.move[1] * T }; }
      t.dx = 0; t.dy = 0;
    } else if (d.kind === 'collapse') {
      const [c, r, w, h] = d.rect;
      set(c, r, c + w - 1, r + h - 1, 0);
      t.cols = [];
      for (let i = 0; i < w; i++) t.cols.push({ box: tr(c + i, r, 1, h), home: tr(c + i, r, 1, h), vy: 0, at: i / d.rate, falling: false, c: c + i, r, h, dx: 0, dy: 0 });
    } else if (d.kind === 'popup') {
      const [c, r, w, h] = d.rect; t.rect = tr(c, r, w, h); t.cells = { c, r, w, h }; t.rise = d.reverse ? 1 : 0;
    } else if (d.kind === 'hblock') {
      const [c, r, w, h] = d.rect; t.box = tr(c, r, w, h); t.cells = { c, r, w, h }; t.revealed = false;
    } else if (d.kind === 'saw') {
      t.home = { x: (d.at[0] + 0.5) * T, y: (d.at[1] + 0.5) * T }; t.pos = { ...t.home }; t.rad = 7; t.vy = 0; t.on = false; t.emerge = 0;
    } else if (d.kind === 'fakeDoor') {
      t.at = d.at; t.bite = 0;
    } else if (d.kind === 'sawPath') {          // always-visible saw on a ping-pong path
      t.pts = d.path.map(p => ({ x: (p[0] + 0.5) * T, y: (p[1] + (d.half ? 1 : 0.5)) * T })); t.pos = { ...t.pts[0] }; t.seg = 1; t.sdir = 1; t.rad = d.big ? 11 : 7; t.emerge = 1;
      t.state = 'active'; t.armed = true;
    } else if (d.kind === 'lava') {
      t.y = d.row * T; t.home = t.y;
    } else if (d.kind === 'pad') {
      t.pos = { x: (d.at[0] + 0.5) * T, y: (d.at[1] + 1) * T }; t.home = { ...t.pos }; t.pathI = 0; t.bite = 0;
    } else if (d.kind === 'portal') {
      t.a = { x: (d.a[0] + 0.5) * T, y: (d.a[1] + 1) * T }; t.b = { x: (d.b[0] + 0.5) * T, y: (d.b[1] + 1) * T }; t.cool = 0;
    } else if (d.kind === 'rule') {
      const [c, r, w, h] = d.rect; t.rect = tr(c, r, w, h); t.inside = false; t.stillT = 0;
    } else if (d.kind === 'gclock') {
      t.clock = 0;
    } else if (d.kind === 'rocket') {          // hidden until fired: flies straight, breaks on the first wall/floor
      t.home = { x: (d.at[0] + 0.5) * T, y: (d.at[1] + 0.5) * T }; t.pos = { ...t.home }; t.dist = 0; t.gone = false;
    } else if (d.kind === 'shard') {
      t.box = R(d.at[0] * T + 4, d.at[1] * T + 3, 8, 10);
      if (d.hops && d.hops.length) { t.hopI = 0; t.hop = null; }   // runaway shard: hops to each cell in turn when you come near
    } else if (d.kind === 'shadow') {          // a copy of you that replays your moves `lag` seconds behind
      t.pos = null; t.on = 0;
    } else if (d.kind === 'swap') {            // swap block: set A is solid at the start, every jump swaps A and B
      const [c, r, w, h] = d.rect; t.box = tr(c, r, w, h); t.cells = { c, r, w, h }; t.pending = false;
    } else if (d.kind === 'wall') {            // spike wall: slides in from the left edge, like lava turned sideways
      t.x = (d.col ?? -1) * T; t.home = t.x;
    } else if (d.kind === 'doorWarp') {
      t.left = d.times || 1;
    }
    traps.push(t);
  }

  // spikes standing on a trap floor ride along with it
  const spikes = def.spikes.map(s => {
    const o = { c: s[0], r: s[1], dir: s[2], ox: 0, oy: 0, carrier: null };
    const sc = s[0], sr = s[2] === 'up' ? s[1] + 1 : s[2] === 'down' ? s[1] - 1 : s[1];
    for (const t of traps) {
      if (t.kind === 'mover') { const { c, r, w, h } = t.cells; if (sc >= c && sc < c + w && sr >= r && sr < r + h) o.carrier = t; }
      if (t.kind === 'collapse') for (const k of t.cols) if (k.c === sc && sr >= k.r && sr < k.r + k.h) o.carrier = k;
    }
    return o;
  });
  for (const t of traps) if (t.kind === 'popup') {
    const { c, r, w, h } = t.cells; const sr = t.def.dir === 'up' ? r + h : r - 1;
    for (const m of traps) if (m.kind === 'mover') { const k = m.cells; if (c >= k.c && c < k.c + k.w && sr >= k.r && sr < k.r + k.h) t.carrier = m; }
    t.ox = 0; t.oy = 0;
  }
  const door = { x: (def.goal[0] + 0.5) * T, y: (def.goal[1] + 1) * T, ceil: !!def.goalCeil }; // bottom-center (top-center when it hangs from the ceiling)
  if (door.ceil) door.y = def.goal[1] * T;
  // respawning at a checkpoint: a door that had already run away stays where it ran to (its trigger may be behind you)
  let doorPathI = 0;
  if (def._spawn && def._doors) for (const t of traps) if (t.kind === 'doorRun' && def._doors.includes(t.id)) {
    const end = t.def.path[t.def.path.length - 1];
    door.x = (end[0] + 0.5) * T; door.y = (end[1] + 1) * T; doorPathI = t.def.path.length; t.state = 'active'; t.done = true;
  }
  const spawn = def._spawn || def.player;
  const p = { x: spawn[0] * T + (T - PW) / 2, y: (spawn[1] + 1) * T - PH, w: PW, h: PH, vx: 0, vy: 0,
    grounded: false, coyote: 0, buffer: 0, jumpHeld: false, cutDone: true, groundRef: null, face: 1, lock: 0 };

  return { def, cols, rows, grid, traps, spikes, door, doorPathI, p, time: 0, dead: false, won: false, killer: null,
    deadT: 0, events: [], lastJump: false, checkpoint: def._spawn ? def._spawn : null, gflip: false, g: 1, fx: {}, opts: opts || {},
    swapN: 0, hist: traps.some(t => t.kind === 'shadow') ? [] : null };
}

const solidAt = (S, c, r) => (c < 0 || c >= S.cols) ? 1 : (r < 0 ? 1 : (r >= S.rows ? 0 : S.grid[r * S.cols + c]));

function solidPoint(S, x, y) {
  if (solidAt(S, Math.floor(x / T), Math.floor(y / T))) return true;
  const pt = R(x, y, 0.01, 0.01);
  for (const t of S.traps) {
    if (t.kind === 'mover' && !t.gone && ov(pt, t.box)) return true;
    if (t.kind === 'collapse') for (const k of t.cols) if (!k.gone && ov(pt, k.box)) return true;
    if (t.kind === 'swap' && swapSolid(S, t) && ov(pt, t.box)) return true;
  }
  return false;
}

// all solid boxes near a rect (tiles + moving solids)
function solidsNear(S, rect) {
  const out = [];
  const c0 = Math.floor(rect.x / T) - 1, c1 = Math.floor((rect.x + rect.w) / T) + 1;
  const r0 = Math.floor(rect.y / T) - 1, r1 = Math.floor((rect.y + rect.h) / T) + 1;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solidAt(S, c, r)) out.push({ ...tr(c, r, 1, 1), ref: null });
  for (const t of S.traps) {
    if (t.kind === 'mover' && !t.gone) out.push({ ...t.box, ref: t });
    if (t.kind === 'collapse') for (const k of t.cols) if (!k.gone) out.push({ ...k.box, ref: k });
    if (t.kind === 'hblock' && t.revealed) out.push({ ...t.box, ref: t });
    if (t.kind === 'swap' && swapSolid(S, t)) out.push({ ...t.box, ref: t });
  }
  return out;
}

/** Is this swap block solid right now? Set A on even jump counts, set B on odd ones. A block that
 * turns solid while you are inside it stays open until you are out (it never traps you). */
function swapSolid(S, t) { return ((t.def.set === 'b') === (S.swapN % 2 === 1)) && !t.pending; }
function swapAll(S) {
  S.swapN++; S.events.push({ type: 'swap' });
  for (const t of S.traps) if (t.kind === 'swap') t.pending = ((t.def.set === 'b') === (S.swapN % 2 === 1)) && ov(S.p, t.box);
}

/** Where the shadow is: the player's own position `lag` seconds ago. */
function shadowAt(S, t) {
  const h = S.hist; if (!h || !h.length) return null;
  const e = h[Math.max(0, h.length - 1 - Math.round((t.def.lag || 1) / DT))];
  return { x: e[0], y: e[1], w: PW, h: PH, face: e[2], frame: e[3] };
}

/** The spike wall's drawn pixels: solid up to its front edge, then a row of teeth pointing right. */
function wallPixels(S, t, out = []) {
  const x = Math.round(t.x);
  out.push(R(-4 * T, 0, x + 4 * T, S.rows * T));
  for (let r = 0; r < S.rows; r++) spikePixels(x, r * T, 'right', 1, out);
  return out;
}

function fire(S, t) {
  if (t.state !== 'idle') return;
  // instant pop-up spikes (new long stages): no wait, no spring moment, fully out this step
  if (t.kind === 'popup' && t.def.instant && !t.def.trig.delay) { t.state = 'active'; t.rise = 1; onActive(S, t); return; }
  t.state = t.def.trig.delay ? 'wait' : 'spring';
  t.timer = t.def.trig.delay || SPRING;
  if (t.state === 'spring') S.events.push({ type: 'spring', id: t.id });
}

function onActive(S, t) {
  S.events.push({ type: 'active', id: t.id });
  for (const o of S.traps) if (o.def.trig.after === t.id) o.armed = true;
}

function playerOn(S, ref) { return S.p.grounded && S.p.groundRef === ref; }

function rules(S) {
  // invisible rule zones: compute effects for this step
  const p = S.p, fx = { mirror: false, ice: false, autojump: false, speed: 1, gravity: false };
  for (const t of S.traps) {
    if (t.kind !== 'rule') continue;
    const inside = ov(p, t.rect), live = t.state === 'active' || (t.def.trig.when === 'now' && t.armed);
    if (!live) { t.inside = inside; continue; }
    const eff = t.def.effect;
    if (inside && !t.inside) { S.events.push({ type: 'rule', id: t.id, effect: eff }); if (eff === 'flip') { S.gflip = !S.gflip; S.events.push({ type: 'flip' }); } if (eff === 'mirrorFlip') S.mirrorFlip = !S.mirrorFlip; }
    if (inside) {
      if (eff === 'mirror') fx.mirror = true;
      if (eff === 'ice') fx.ice = true;
      if (eff === 'autojump') fx.autojump = true;
      if (eff === 'speed') fx.speed = t.def.value;
      if (eff === 'gravity') fx.gravity = true;
      if (eff === 'freeze') { if (p.grounded && Math.abs(p.vx) < 5) { t.stillT += DT; if (t.stillT >= (t.def.value || 1)) kill(S, 'freeze', t.id); } else t.stillT = 0; }
    } else t.stillT = 0;
    t.inside = inside;
  }
  if (S.mirrorFlip) fx.mirror = !fx.mirror;
  if (S.opts.mirror) fx.mirror = !fx.mirror;
  if (S.opts.speed) fx.speed *= S.opts.speed;
  S.fx = fx; S.g = ((S.gflip ? -1 : 1) * (fx.gravity ? -1 : 1));
}

function checkTriggers(S, input) {
  const p = S.p;
  for (const t of S.traps) {
    if (t.state !== 'idle' || !t.armed) continue;
    const g = t.def.trig;
    const inZone = g.zone ? ov(p, tr(...g.zone)) : false;
    switch (g.when) {
      case 'now': if (t.kind !== 'rule') fire(S, t); else if (t.armed) { t.state = 'active'; } break;
      case 'enter': if (inZone) fire(S, t); break;
      case 'land': if (playerOn(S, t)) fire(S, t); break;
      case 'jump': if (inZone && S.justJumped) fire(S, t); break;
      case 'stop':
        if (inZone && p.grounded && Math.abs(p.vx) < 5) { t.stopT += DT; if (t.stopT >= g.stop) fire(S, t); }
        else t.stopT = 0;
        break;
      // 'bump' (hidden block) and 'touch' (fake door) are handled in collision code
    }
  }
}

function updateTraps(S) {
  for (const t of S.traps) {
    if (t.state === 'wait') { t.timer -= DT; if (t.timer <= 0) { t.state = 'spring'; t.timer = SPRING; S.events.push({ type: 'spring', id: t.id }); } }
    else if (t.state === 'spring') { t.timer -= DT; if (t.timer <= 0) { t.state = 'active'; onActive(S, t); } }

    if (t.kind === 'mover') {
      t.dx = 0; t.dy = 0;
      if (t.state !== 'active' || t.gone) continue;
      const d = t.def, b = t.box;
      if (d.fall || t.dropping) {
        t.vy = Math.min(t.vy + 2600 * DT, 900); t.dy = t.vy * DT; b.y += t.dy;
        if (b.y > S.rows * T + 40) t.gone = true;
      } else if (t.target) {
        const ddx = t.target.x - b.x, ddy = t.target.y - b.y;
        const dist = Math.hypot(ddx, ddy);
        if (t.wait > 0) { t.wait -= DT; if (t.wait <= 0) S.events.push({ type: 'spring', id: t.id }); continue; }
        if (t.hold > 0) { t.hold -= DT; if (t.hold <= 0) { t.target = { x: t.home.x, y: t.home.y }; t.returning = true; } continue; }
        if (dist < 0.01) continue;
        const spd = (t.returning ? (d.backSpeed || d.speed) : d.speed) * T * DT;
        if (dist <= spd) { t.dx = ddx; t.dy = ddy; b.x = t.target.x; b.y = t.target.y; } else { t.dx = ddx / dist * spd; t.dy = ddy / dist * spd; b.x += t.dx; b.y += t.dy; }
        if (Math.hypot(t.target.x - b.x, t.target.y - b.y) < 0.01) {
          if (d.thenFall && !t.dropping) { t.dropAt = (t.dropAt ?? d.thenFall); t.dropAt -= DT; if (t.dropAt <= 0) { t.dropping = true; S.events.push({ type: 'spring', id: t.id }); } }
          else if (d.back && !t.returning) t.hold = d.back;
          else if (t.returning && d.cycle) { t.returning = false; t.target = { x: t.home.x + d.move[0] * T, y: t.home.y + d.move[1] * T }; t.hold = 0; t.wait = d.cycle; }
        }
      }
    } else if (t.kind === 'collapse') {
      if (t.state !== 'active') continue;
      t.timer += DT;
      for (const k of t.cols) {
        k.dx = 0; k.dy = 0;
        if (k.gone) continue;
        if (!k.falling && t.timer >= k.at) { k.falling = true; k.shake = SPRING; }
        if (k.falling) {
          if (k.shake > 0) { k.shake -= DT; continue; }
          k.vy = Math.min(k.vy + 2600 * DT, 900); k.dy = k.vy * DT; k.box.y += k.dy;
          if (k.box.y > S.rows * T + 40) k.gone = true;
        }
      }
    } else if (t.kind === 'popup') {
      if (t.def.reverse) {
        if (t.state === 'active') { t.downT = (t.downT || 0) + DT; const up = t.def.back && t.downT > t.def.back; t.rise = up ? Math.min(1, t.rise + DT / 0.1) : Math.max(0, t.rise - DT / 0.1); }
        else t.rise = 1;
      } else if (t.def.burst) {
        if (t.state === 'active') { t.on = (t.on || 0) + DT; t.rise = t.on < t.def.burst ? Math.min(1, t.on / 0.06) : 0; }
      } else if (t.state === 'active' && !t.def.period) t.rise = Math.min(1, t.rise + DT / 0.06);
    } else if (t.kind === 'saw') {
      if (t.state !== 'active' || t.gone) continue;
      if (t.def.drop && !t.landed) {   // dropping spike ball: falls first, then rolls (dir) or rests
        t.emerge = 1; t.vy = Math.min(t.vy + 2200 * DT, 700); t.pos.y += t.vy * DT;
        if (solidPoint(S, t.pos.x, t.pos.y + t.rad + 1)) { t.landed = true; t.pos.y = Math.floor((t.pos.y + t.rad + 1) / T) * T - t.rad - 1; t.vy = 0; t.home.x = t.pos.x + 9999; }
        if (t.pos.y > S.rows * T + 20) t.gone = true;
        continue;
      }
      if (!t.def.dir) continue;
      if (t.emerge < 1) { t.emerge = Math.min(1, t.emerge + DT / 0.15); continue; }
      t.pos.x += t.def.dir * t.def.speed * T * DT;
      // roll along the floor, fall into holes
      const below = solidPoint(S, t.pos.x, t.pos.y + t.rad + 1);
      if (!below) { t.vy = Math.min(t.vy + 1500 * DT, 600); t.pos.y += t.vy * DT; } else { t.vy = 0; }
      const ahead = solidPoint(S, t.pos.x + t.def.dir * t.rad, t.pos.y);
      if ((ahead && t.emerge >= 1 && Math.abs(t.pos.x - t.home.x) > T) || t.pos.y > S.rows * T + 20) t.gone = true;
    } else if (t.kind === 'doorRun') {
      if (t.state !== 'active' || t.done) continue;
      const path = t.def.path; const tgt = { x: (path[S.doorPathI][0] + 0.5) * T, y: (path[S.doorPathI][1] + 1) * T };
      const sp = t.def.speed * T * DT; const dx = tgt.x - S.door.x, dy = tgt.y - S.door.y; const dist = Math.hypot(dx, dy);
      if (dist <= sp) { S.door.x = tgt.x; S.door.y = tgt.y; S.doorPathI++; if (S.doorPathI >= path.length) t.done = true; }
      else { S.door.x += dx / dist * sp; S.door.y += dy / dist * sp; }
    } else if (t.kind === 'fakeDoor') {
      if (t.state === 'active') t.bite = Math.min(1, t.bite + DT / 0.08);
    } else if (t.kind === 'sawPath') {
      const tgt = t.pts[t.seg], sp = t.def.speed * T * DT, dx = tgt.x - t.pos.x, dy = tgt.y - t.pos.y, dist = Math.hypot(dx, dy);
      if (t.pause > 0) { t.pause -= DT; continue; }
      if (dist <= sp) { t.pos.x = tgt.x; t.pos.y = tgt.y; if (t.seg + t.sdir < 0 || t.seg + t.sdir >= t.pts.length) { t.sdir *= -1; t.pause = t.def.pause || 0.3; } t.seg += t.sdir; }
      else { t.pos.x += dx / dist * sp; t.pos.y += dy / dist * sp; }
    } else if (t.kind === 'rocket') {
      // an aimed (diving) rocket leads you: it comes out of the ceiling where you'll be if you keep going.
      // It aims once, when it is triggered, so its peeking nose shows where it will land.
      if (t.def.aim && t.state === 'spring' && !t.aimed) {
        const p = S.p, v = ROCKET_VEL[t.def.dir] || ROCKET_VEL.down, speed = (t.def.speed || 6.5) * T;
        const gap = v[1] ? Math.abs((v[1] > 0 ? p.y : p.y + p.h) - (t.home.y + v[1] * 8)) : Math.abs(p.x + p.w / 2 - (t.home.x + v[0] * 8));
        const lead = t.timer + gap / speed;
        if (v[1]) t.pos.x = Math.max(T, Math.min(S.cols * T - T, p.x + p.w / 2 + p.vx * lead));
        else t.pos.y = Math.max(T, Math.min(S.rows * T - T, p.y + p.h / 2 + p.vy * lead));
        t.aimed = true;
      }
      if (t.state !== 'active' || t.gone) continue;
      const [vx, vy] = ROCKET_VEL[t.def.dir] || ROCKET_VEL.left, sp = (t.def.speed || 6.5) * T * DT;
      t.pos.x += vx * sp; t.pos.y += vy * sp; t.dist += sp;
      const nose = { x: t.pos.x + vx * 8, y: t.pos.y + vy * 8 };
      const out = nose.x < -T || nose.x > S.cols * T + T || nose.y < -T || nose.y > S.rows * T + T;
      if (out || (t.dist > T * 0.75 && solidPoint(S, nose.x, nose.y))) { t.gone = true; t.boomT = S.time; S.events.push({ type: 'boom', id: t.id }); }
    } else if (t.kind === 'lava') {
      if (t.state === 'active') t.y = Math.max(t.def.stop * T, t.y - t.def.speed * T * DT);
    } else if (t.kind === 'wall') {
      if (t.state === 'active') t.x = Math.min(t.def.stop * T, t.x + t.def.speed * T * DT);
    } else if (t.kind === 'shadow') {
      if (t.state === 'spring' || t.state === 'active') t.pos = shadowAt(S, t);
      if (t.state === 'active') { t.on += DT; if (t.def.lasts && t.on >= t.def.lasts) t.gone = true; }
    } else if (t.kind === 'swap') {
      if (t.pending && !ov(S.p, t.box)) t.pending = false;
    } else if (t.kind === 'shard' && t.def.hops && !t.got) {
      if (t.hop) {
        if (t.hop.spring > 0) { t.hop.spring -= DT; continue; }     // it trembles for the spring moment, then hops
        const q = t.hop; q.k = Math.min(1, q.k + DT / q.dur);
        t.box.x = q.from.x + (q.to.x - q.from.x) * q.k; t.box.y = q.from.y + (q.to.y - q.from.y) * q.k - 4 * q.h * q.k * (1 - q.k);
        if (q.k >= 1) { t.hop = null; t.hopI++; }
      } else if (t.hopI < t.def.hops.length) {
        const p = S.p, near = (t.def.near || 2.5) * T;
        if (Math.abs(p.x + p.w / 2 - (t.box.x + 4)) < near && Math.abs(p.y + p.h / 2 - (t.box.y + 5)) < 3 * T) {
          const [c, r] = t.def.hops[t.hopI], to = { x: c * T + 4, y: r * T + 3 }, dist = Math.hypot(to.x - t.box.x, to.y - t.box.y) / T;
          t.hop = { from: { x: t.box.x, y: t.box.y }, to, k: 0, spring: SPRING, dur: 0.3 + 0.03 * dist, h: (1.5 + Math.max(0, (t.box.y - to.y) / T)) * T };
          S.events.push({ type: 'spring', id: t.id });
        }
      }
    } else if (t.kind === 'pad') {
      if (t.state === 'active' && t.def.path && !t.done) {
        const p = t.def.path[t.pathI], tgt = { x: (p[0] + 0.5) * T, y: (p[1] + 1) * T }, sp = t.def.speed * T * DT;
        const dx = tgt.x - t.pos.x, dy = tgt.y - t.pos.y, dist = Math.hypot(dx, dy);
        if (dist <= sp) { t.pos = tgt; t.pathI++; if (t.pathI >= t.def.path.length) t.done = true; } else { t.pos.x += dx / dist * sp; t.pos.y += dy / dist * sp; }
      }
    } else if (t.kind === 'gclock') {
      if (t.state === 'active') { t.clock += DT; if (t.clock >= t.def.period) { t.clock -= t.def.period; S.gflip = !S.gflip; S.events.push({ type: 'flip' }); } }
    } else if (t.kind === 'popup' && t.def.period) {
      // flame jet / timed spikes: cycles on/off once active
    }
    if (t.kind === 'popup' && t.def.period && t.state === 'active') {
      const [on, off] = t.def.period, ph = ((S.time - (t.t0 ??= S.time) + (t.def.phase || 0)) % (on + off));
      const live = ph < on;
      t.rise = live ? Math.min(1, ph / 0.08) : 0; t.warn = !live && (on + off - ph) < 0.35;
    }
  }
}

// carry the player with the solid they stand on; crush if squeezed
function carryAndCrush(S) {
  const p = S.p;
  const ref = p.grounded ? p.groundRef : null;
  if (ref && (ref.dx || ref.dy)) {
    p.x += ref.dx;
    if (ref.dy < 0) p.y += ref.dy;               // lifted up
    else if (ref.dy > 0 && ref.dy < 6) p.y += ref.dy; // gentle drop: stay attached
  }
  // pushed by a moving solid
  for (const s of solidsNear(S, p)) {
    if (!s.ref || !ov(p, s)) continue;
    const mx = s.ref.dx || 0, my = s.ref.dy || 0;
    if (Math.abs(mx) >= Math.abs(my) && mx !== 0) p.x = mx > 0 ? s.x + s.w : s.x - p.w;
    else if (my < 0) { p.y = s.y - p.h; p.vy = Math.min(p.vy, 0); }
    else if (my > 0) { p.y = s.y + s.h; }
    for (const o of solidsNear(S, p)) if (o !== s && ov(p, o)) { return kill(S, 'crush', s.ref ? (s.ref.id || 'collapse') : 'wall'); }
  }
}

function moveAxis(S, axis, amount) {
  const p = S.p;
  if (axis === 'x') {
    p.x += amount;
    for (const s of solidsNear(S, p)) if (ov(p, s)) {
      const lip = S.g > 0 ? (p.y + p.h) - s.y : (s.y + s.h) - p.y;     // tiny ledge (float error): step onto it
      if (lip > 0 && lip <= 1.0) { if (S.g > 0) p.y = s.y - p.h; else p.y = s.y + s.h; continue; }
      if (amount > 0) p.x = s.x - p.w; else if (amount < 0) p.x = s.x + s.w; p.vx = 0;
    }
  } else {
    p.y += amount;
    let landed = null;
    for (const s of solidsNear(S, p)) if (ov(p, s)) {
      if (amount > 0) { p.y = s.y - p.h; p.vy = 0; }
      else if (amount < 0) { p.y = s.y + s.h; p.vy = 0; }
      if (amount * S.g > 0) landed = s.ref || 'tile';
    }
    // hidden blocks: solid only when hit from below
    if (amount < 0) for (const t of S.traps) if (t.kind === 'hblock' && !t.revealed && ov(p, t.box)) {
      t.revealed = true; t.state = "active"; p.y = t.box.y + t.box.h; p.vy = 40; p.vx *= 0.15; S.events.push({ type: 'bonk', id: t.id });
    }
    return landed;
  }
}

// ---- pixel-exact contact ---------------------------------------------------------
// You die when a drawn pixel of the character touches a drawn pixel of a hazard:
// no hidden grace margins, no invisible reach. These helpers build the same pixel
// shapes js/retro/draw.js draws (as lists of 1-px-tall runs), in art px.

// The character's two frames (the game sprite, js/sprite.js: legs apart / together).
const BODY = ['................', '......XXXX......', '......XXXX......', '....XXXXXXXX....', '...XXXXXXXXXX...', '..XXXXXXXXXXXX..', '...XXXXXXXXXX...', '....XXXXXXXX....', '....XXXXXXXX....', '.....XXXXXX.....'];
const FRAMES = {
  A: BODY.concat(['....XXXXXXXX....', '....XXX..XXX....', '...XXX....XXX...', '..XXX......XXX..', '..XXX......XXX..', '.XXXX......XXXX.']),
  B: BODY.concat(['....XXXXXXXX....', '....XXX..XXX....', '....XXX..XXX....', '....XXX..XXX....', '....XXX..XXX....', '...XXXX..XXXX...'])
};
const WALK_FRAME = 14 / 60;                     // the walk cycle swaps legs every 14 frames at 60 fps
const runsOf = (rows) => rows.map(row => { const out = []; let x = 0; while (x < 16) { if (row[x] !== 'X') { x++; continue; } const x0 = x; while (x < 16 && row[x] === 'X') x++; out.push([x0, x - x0]); } return out; });
const FRAME_RUNS = { A: runsOf(FRAMES.A), B: runsOf(FRAMES.B) };

/** Which frame is on screen: in the air legs apart; walking alternates; standing legs together. */
function updateFrame(S) {
  const p = S.p;
  if (p.grounded && Math.abs(p.vx) > 5) p.walkT = (p.walkT || 0) + DT;
  p.frame = !p.grounded ? 'A' : Math.abs(p.vx) > 20 ? (Math.floor((p.walkT || 0) / WALK_FRAME) % 2 === 0 ? 'A' : 'B') : 'B';
}

/** The character's drawn pixels (16x16, bottom-centred on the hitbox; flipped upside down with gravity). */
function playerPixels(S, p = S.p) {
  const runs = FRAME_RUNS[p.frame || 'B'], out = [];
  const left = p.x + p.w / 2 - 8, flip = S.g < 0, top = flip ? p.y : p.y + p.h - 16;
  for (let j = 0; j < 16; j++) {
    const row = runs[flip ? 15 - j : j];
    for (const [x0, w] of row) out.push(R(left + (p.face < 0 ? 16 - x0 - w : x0), top + j, w, 1));
  }
  return out;
}

const hash = (c, r) => { let h = (c * 374761393 + r * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; };

/** How far a pop-up spike row is drawn out (0..1): the spring moment peeks, then it shoots up. */
function popupRise(t) {
  if (t.def.reverse) return t.rise;
  if (t.state === 'spring') return 0.35 * (1 - t.timer / SPRING);
  if (t.state === 'active') return t.def.burst || t.def.period ? t.rise : Math.max(0.35, t.rise);
  return 0;
}

function spikePixels(x, y, dir, rise, out) {
  const d = Math.round(7 * rise); if (d <= 0) return out;
  for (let k = 0; k < 2; k++) for (let i = 0; i < d; i++) {
    const w = i + 1, o = k * 8 + Math.floor((8 - w) / 2);
    if (dir === 'up') out.push(R(x + o, y + T - d + i, w, 1));
    else if (dir === 'down') out.push(R(x + o, y + d - 1 - i, w, 1));
    else if (dir === 'left') out.push(R(x + T - d + i, y + o, 1, w));
    else out.push(R(x + d - 1 - i, y + o, 1, w));
  }
  if (rise >= 1) { if (dir === 'up') out.push(R(x, y + T - 1, T, 1)); else if (dir === 'down') out.push(R(x, y, T, 1)); }
  return out;
}

function sawPixels(cx, cy, rad, ang, out) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let yy = -rad - 2; yy <= rad + 2; yy++) {
    let run = null;                              // start of the current run (offsets go negative)
    for (let xx = -rad - 2; xx <= rad + 3; xx++) {
      const d = Math.hypot(xx + 0.5, yy + 0.5), a = Math.atan2(yy, xx) + ang;
      const on = xx <= rad + 2 && d <= rad + (Math.cos(a * 8) > 0.2 ? 2 : 0) && d > 2.2;
      if (on && run === null) run = xx;
      if (!on && run !== null) { out.push(R(cx + run, cy + yy, xx - run, 1)); run = null; }
    }
  }
  return out;
}

// The rocket's shape: a long pointed nose that widens into the body, swept fins and a nozzle
// (draw.js shades it and adds the flame). Pointing left; turned for right / down / up.
// 16x8 (8x16 when it dives).
const ROCKET = [
  '............XXX.',
  '......XXXXXXXXX.',
  '...XXXXXXXXXXXX.',
  'XXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXX',
  '...XXXXXXXXXXXX.',
  '......XXXXXXXXX.',
  '............XXX.'
];
const ROCKET_VEL = { left: [-1, 0], right: [1, 0], down: [0, 1], up: [0, -1] };
const ROCKET_RUNS = (() => {
  const cells = { left: [], right: [], down: [], up: [] };
  ROCKET.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== 'X') return;
    cells.left.push([x, y]); cells.right.push([15 - x, y]);
    cells.down.push([y, 15 - x]); cells.up.push([y, x]);
  }));
  const runs = {};
  for (const [dir, list] of Object.entries(cells)) {
    const w = dir === 'left' || dir === 'right' ? 16 : 8, h = 24 - w, grid = new Set(list.map(([x, y]) => x + ',' + y)), out = [];
    for (let y = 0; y < h; y++) { let x = 0; while (x < w) { if (!grid.has(x + ',' + y)) { x++; continue; } const x0 = x; while (x < w && grid.has(x + ',' + y)) x++; out.push([x0, y, x - x0]); } }
    runs[dir] = { w, h, out };
  }
  return runs;
})();

/** The rocket's drawn pixels: the nose peeks out during the spring moment, then the whole rocket. */
function rocketPixels(t, out = []) {
  if (t.gone || (t.state !== 'active' && t.state !== 'spring')) return out;
  const dir = ROCKET_VEL[t.def.dir] ? t.def.dir : 'left', sh = ROCKET_RUNS[dir];
  const x0 = Math.round(t.pos.x - sh.w / 2), y0 = Math.round(t.pos.y - sh.h / 2);
  const peek = t.state === 'spring';
  for (const [x, y, w] of sh.out) {
    if (peek) {   // only the 3-px nose tip shows before it launches
      const tip = dir === 'left' ? x < 3 : dir === 'right' ? x + w > 13 : dir === 'down' ? y > 12 : y < 3;
      if (!tip) continue;
      if (dir === 'left') { out.push(R(x0 + x, y0 + y, Math.min(w, 3 - x), 1)); continue; }
      if (dir === 'right') { const a = Math.max(x, 13); out.push(R(x0 + a, y0 + y, x + w - a, 1)); continue; }
    }
    out.push(R(x0 + x, y0 + y, w, 1));
  }
  return out;
}

function flamePixels(S, t, out) {
  const { c, r, w, h } = t.cells, d = t.def.dir, x0 = c * T, y0 = r * T, Wd = w * T, Hd = h * T;
  const k = t.rise || 0; if (k <= 0) return out;
  const len = (d === 'up' || d === 'down') ? Hd : Wd;
  for (let i = 0; i < len * k; i += 2) {
    // the jet sways like a flame: steady at the mouth, up to 2 px either way at the tip, in a wave that travels outward
    const wob = Math.round(Math.sin(i * 0.42 - S.time * 15) * (0.5 + 1.5 * i / len)), wide = 8 - Math.floor(i / len * 5) + (hash(i, 3) % 2);
    if (d === 'up') out.push(R(x0 + 8 - wide / 2 + wob, y0 + Hd - 3 - i, wide, 2));
    else if (d === 'down') out.push(R(x0 + 8 - wide / 2 + wob, y0 + 3 + i, wide, 2));
    else if (d === 'right') out.push(R(x0 + 3 + i, y0 + 8 - wide / 2 + wob, 2, wide));
    else out.push(R(x0 + Wd - 3 - i, y0 + 8 - wide / 2 + wob, 2, wide));
  }
  return out;
}

function touches(pix, bound, shape) {
  for (const r of shape) { if (!ov(bound, r)) continue; for (const q of pix) if (ov(q, r)) return true; }
  return false;
}

function hazards(S) {
  const p = S.p;
  const hit = (r) => ov(p, r);
  const pix = playerPixels(S);
  const bound = R(p.x + p.w / 2 - 8, S.g < 0 ? p.y : p.y + p.h - 16, 16, 16);   // the sprite's box
  const near = (x, y, w, h) => ov(bound, R(x, y, w, h));
  for (const sp of S.spikes) {
    const x = Math.round(sp.c * T + sp.ox), y = Math.round(sp.r * T + sp.oy);
    if (near(x, y, T, T) && touches(pix, bound, spikePixels(x, y, sp.dir, 1, []))) return kill(S, 'spike', 'spikes');
  }
  for (const t of S.traps) {
    if (t.kind === 'popup' && t.def.style === 'flame') {
      if (t.rise > 0 && touches(pix, bound, flamePixels(S, t, []))) return kill(S, 'fire', t.id);
      continue;
    }
    if (t.kind === 'popup') {
      const rise = popupRise(t); if (rise <= 0) continue;
      const { c, r, w, h } = t.cells, shape = [];
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) spikePixels(Math.round((c + i) * T + (t.ox || 0)), Math.round((r + j) * T + (t.oy || 0)), t.def.dir, rise, shape);
      if (touches(pix, bound, shape)) return kill(S, 'spike', t.id);
    }
    if (t.kind === 'saw' && t.state === 'active' && !t.gone) {
      const rad = Math.max(1, Math.round(t.rad * t.emerge)), ang = t.def.drop && !t.landed ? 0 : -S.time * 14 * (t.def.dir || 0);
      if (near(t.pos.x - rad - 3, t.pos.y - rad - 3, rad * 2 + 6, rad * 2 + 6) && touches(pix, bound, sawPixels(t.pos.x, t.pos.y, rad, ang, []))) return kill(S, 'saw', t.id);
    }
    if (t.kind === 'rocket' && !t.gone && (t.state === 'active' || t.state === 'spring')) {
      const sh = rocketPixels(t, []);
      if (sh.length && touches(pix, bound, sh)) return kill(S, 'rocket', t.id);
    }
    if (t.kind === 'fakeDoor') {
      // same zone as walking into the real door, so touching its frame tells you nothing
      const r = R((t.at[0] + 0.5) * T - 4, (t.at[1] + 1) * T - 18, 8, 16);
      if (hit(r)) { fire(S, t); return kill(S, 'bite', t.id); }
    }
  }
  if (p.y > S.rows * T + 8 || p.y < -T * 2) return kill(S, 'fall', 'pit');
  for (const t of S.traps) {
    if (t.kind === 'sawPath') {
      if (near(t.pos.x - t.rad - 3, t.pos.y - t.rad - 3, t.rad * 2 + 6, t.rad * 2 + 6) && touches(pix, bound, sawPixels(t.pos.x, t.pos.y, t.rad, -S.time * 14, []))) return kill(S, 'saw', t.id);
    }
    if (t.kind === 'wall' && t.state === 'active' && bound.x <= Math.round(t.x) + 7) {
      if (touches(pix, bound, wallPixels(S, t, []))) return kill(S, 'spike', t.id);
    }
    if (t.kind === 'shadow' && t.state === 'active' && !t.gone && t.pos && Math.abs(t.pos.x - p.x) < 17 && Math.abs(t.pos.y - p.y) < 17) {
      if (touches(pix, bound, playerPixels(S, t.pos))) return kill(S, 'shadow', t.id);
    }
    if (t.kind === 'lava' && bound.y + bound.h > Math.round(t.y) + 1) {
      // the lava's wavy top row starts at t.y; its pixels are what you touch
      if (touches(pix, bound, [R(bound.x - 1, Math.round(t.y) + 1, 18, 40)])) return kill(S, 'lava', t.id);
    }
    if (t.kind === 'pad' && t.def.mimic && t.state !== 'idle') {
      const x = Math.round(t.pos.x) - 7, y = Math.round(t.pos.y);
      const teeth = [R(x, y - 6, 14, 2)]; for (let i = 0; i < 4; i++) teeth.push(R(x + 1 + i * 4, y - 10, 2, 4));
      if (touches(pix, bound, teeth)) return kill(S, 'bite', t.id);
    }
  }
}

function interact(S) {
  const p = S.p;
  for (const t of S.traps) {
    if (t.kind === 'shard' && !t.got && ov(p, t.box) && S.opts.shardsBite) { kill(S, 'bite', t.id); return; }
    if (t.kind === 'shard' && !t.got && ov(p, t.box)) { t.got = true; S.shards = (S.shards || 0) + 1; S.events.push({ type: 'shard', id: t.id }); t.state = 'active'; onActive(S, t); }
    if (t.kind === 'pad') {
      const pr = R(t.pos.x - 7, t.pos.y - 5, 14, 5);
      if (!ov(p, pr) || p.vy < -1) continue;
      if (t.def.mimic) { fire(S, t); t.state = 'active'; continue; }
      const g = PHYS.grav, v = Math.sqrt(2 * g * (t.def.power || 7) * T);
      if (t.def.dir === 'left' || t.def.dir === 'right') { const sg = t.def.dir === 'right' ? 1 : -1; p.vx = sg * PHYS.run * 2.1; p.vy = -v * 0.55; p.lock = 0.45; }
      else p.vy = -v;
      p.grounded = false; p.coyote = 0; p.cutDone = true; p.y = pr.y - p.h - 0.5;
      S.events.push({ type: 'bounce', id: t.id });
      if (t.state === 'idle' && t.def.trig.when === 'touch') fire(S, t);
      if (!t.used) { t.used = true; for (const o of S.traps) if (o.def.trig.after === t.id) o.armed = true; S.events.push({ type: 'active', id: t.id }); }
    }
    if (t.kind === 'portal') {
      if (t.cool > 0) { t.cool -= DT; continue; }
      const ar = R(t.a.x - 6, t.a.y - 26, 12, 26);
      if (ov(p, ar)) {
        t.uses = (t.uses || 0) + 1;
        const dst = (t.def.loops && t.uses <= t.def.loops) ? { x: (t.def.loopTo[0] + 0.5) * T, y: (t.def.loopTo[1] + 1) * T } : t.b;
        p.x = dst.x - p.w / 2; p.y = dst.y - p.h - 1; t.cool = 0.35;
        if (t.def.exitVx !== undefined) p.vx = t.def.exitVx * T;
        S.events.push({ type: 'warp', id: t.id });
        if (!t.used) { t.used = true; for (const o of S.traps) if (o.def.trig.after === t.id) o.armed = true; S.events.push({ type: 'active', id: t.id }); }
      }
    }
  }
}

function kill(S, how, by) {
  if (S.dead || S.won) return true;
  S.dead = true; S.killer = { how, by }; S.events.push({ type: 'death', how, by });
  return true;
}

// input: { l, r, j } booleans (j = jump held)
function step(S, input) {
  if (S.dead || S.won) { S.time += DT; S.deadT += DT; return; }
  S.time += DT; S.events.length = 0;
  const p = S.p;

  updateTraps(S);
  for (const t of S.traps) if (t.kind === 'popup' && t.carrier) { t.ox = t.carrier.box.x - t.carrier.home.x; t.oy = t.carrier.box.y - t.carrier.home.y; }
  for (const s of S.spikes) if (s.carrier) { s.ox = s.carrier.box.x - (s.carrier.home ? s.carrier.home.x : s.carrier.box.x); s.oy = s.carrier.box.y - (s.carrier.home ? s.carrier.home.y : s.carrier.box.y); }
  carryAndCrush(S);
  if (S.dead) return;

  rules(S);
  if (S.dead) return;
  const s = S.g, fx = S.fx;
  // horizontal
  let dir = (input.r ? 1 : 0) - (input.l ? 1 : 0);
  if (fx.mirror) dir = -dir;
  if (dir) p.face = dir;
  if (p.lock > 0) { p.lock -= DT; dir = Math.sign(p.vx); }
  const ice = fx.ice && p.grounded;
  const acc = p.grounded ? (dir ? (ice ? 420 : PHYS.accG) : (ice ? 140 : PHYS.decG)) : PHYS.accA;
  const target = dir * PHYS.run * fx.speed;
  if (p.lock <= 0) { if (p.vx < target) p.vx = Math.min(target, p.vx + acc * DT); else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * DT); }

  // jump
  const jumpIn = input.j || (fx.autojump && p.grounded);
  const pressed = jumpIn && !S.lastJump; S.lastJump = input.j || false;
  if (pressed || (fx.autojump && p.grounded)) p.buffer = PHYS.buffer; else p.buffer = Math.max(0, p.buffer - DT);
  p.coyote = p.grounded ? PHYS.coyote : Math.max(0, p.coyote - DT);
  S.justJumped = false;
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -s * PHYS.jumpV; p.buffer = 0; p.coyote = 0; p.grounded = false; p.cutDone = !!fx.autojump; S.justJumped = true;
    S.events.push({ type: 'jump' });
    if (S.traps.some(t => t.kind === 'swap')) swapAll(S);
  }
  if (!input.j && !p.cutDone && p.vy * s < 0) { p.vy *= PHYS.cut; p.cutDone = true; }
  if (p.vy * s >= 0) p.cutDone = true;

  p.vy += s * PHYS.grav * DT;
  p.vy = s > 0 ? Math.min(PHYS.maxFall, p.vy) : Math.max(-PHYS.maxFall, p.vy);
  moveAxis(S, 'x', p.vx * DT);
  moveAxis(S, 'y', p.vy * DT);
  // ground probe (1px toward gravity)
  p.y += s; let ground = null;
  for (const b of solidsNear(S, p)) if (ov(p, b) && (s > 0 ? b.y >= p.y + p.h - 2 : b.y + b.h <= p.y + 2)) { ground = b.ref || 'tile'; break; }
  p.y -= s;
  p.grounded = !!ground && p.vy * s >= 0; p.groundRef = ground;

  checkTriggers(S, input);
  updateFrame(S);
  interact(S);
  if (S.hist) S.hist.push([p.x, p.y, p.face, p.frame]);
  if (hazards(S)) return;

  // goal
  const dr = S.door.ceil ? R(S.door.x - 4, S.door.y + 2, 8, 16) : R(S.door.x - 4, S.door.y - 18, 8, 16);
  if (ov(p, dr)) {
    const w = S.traps.find(t => t.kind === 'doorWarp' && t.left > 0 && t.armed);
    if (w) { w.left--; p.x = w.def.to[0] * T + (T - p.w) / 2; p.y = (w.def.to[1] + 1) * T - p.h; p.vx = 0; p.vy = 0; S.events.push({ type: 'warp', id: w.id }); if (w.state === 'idle') { w.state = 'active'; onActive(S, w); } }
    else { S.won = true; S.events.push({ type: 'win' }); }
  }
  // checkpoints
  const both = twoAxis(S.def), cps = S.def.checkpoints || [];
  const at = S.checkpoint ? cps.findIndex(c => c[0] === S.checkpoint[0] && c[1] === S.checkpoint[1]) : -1;
  for (const [k, cp] of cps.entries()) {
    // two-axis stages: you reach a checkpoint by standing at it, and a later one in the list beats an earlier one
    const reached = both ? (Math.abs((p.x + p.w / 2) / T - (cp[0] + 0.5)) < 1.5 && p.y + p.h > (cp[1] - 3) * T && p.y < (cp[1] + 1) * T)
      : S.def.vertical ? (p.y <= (cp[1] + 1) * T && Math.abs(p.x / T - cp[0]) < 3) : p.x >= cp[0] * T;
    const newer = !S.checkpoint || (both ? at < k
      : S.def.vertical ? S.checkpoint[1] > cp[1] : S.checkpoint[0] < cp[0]);
    if (reached && newer) {
      S.checkpoint = cp;
      S.checkpointDoors = S.traps.filter(t => t.kind === 'doorRun' && t.def.trig.when !== 'now' && t.state !== 'idle').map(t => t.id);
      S.events.push({ type: 'checkpoint' });
    }
  }
}

// ---- headless run with a step script. Each step: [condition, keys]
// condition: number = absolute time; '+0.3' = 0.3s after previous step; 'x>=10.5' / 'x<=5' (tiles, player left edge);
// 'ground' = grounded; 'active:id' = trap id became active; keys: any of 'L','R','J'
function scriptPlayer(S, script) {
  let i = 0, keys = '', lastT = 0; const seen = new Set();
  const ok = (c) => {
    if (typeof c === 'number') return S.time >= c - 1e-9;
    if (c[0] === '+') return S.time >= lastT + parseFloat(c.slice(1)) - 1e-9;
    if (c.startsWith('x>=')) return S.p.x / T >= parseFloat(c.slice(3));
    if (c.startsWith('x<=')) return S.p.x / T <= parseFloat(c.slice(3));
    if (c === 'ground') return S.p.grounded;
    if (c.startsWith('y>=')) return S.p.y / T >= parseFloat(c.slice(3));
    if (c.startsWith('y<=')) return S.p.y / T <= parseFloat(c.slice(3));
    if (c.startsWith('calm:')) { const t = S.traps.find(t => t.id === c.slice(5)); return (t.rise || 0) === 0 && !t.warn && (!t.def.period || (((S.time - (t.t0 ?? 0) + (t.def.phase || 0)) % (t.def.period[0] + t.def.period[1])) - t.def.period[0]) > 0.05); }
    if (c.startsWith('lit:')) { const t = S.traps.find(t => t.id === c.slice(4)); return (t.rise || 0) > 0.5; }
    if (c === 'mirrored') return !!(S.fx && S.fx.mirror);
    if (c === 'unmirrored') return !(S.fx && S.fx.mirror);
    if (c === 'falling') return S.p.vy * S.g > 0 && !S.p.grounded;
    if (c === 'flipped') return S.g < 0;
    if (c === 'normal') return S.g > 0;
    if (c.startsWith('active:')) return seen.has(c.slice(7));
    const m = c.match(/^(\w+)\.([xy])(<=|>=)([\d.]+)$/);
    if (m) { const t = S.traps.find(t => t.id === m[1]); const pos = t.pos || t.box; const v = (m[2] === 'x' ? pos.x : pos.y) / T; return (t.state === 'active') && (m[3] === '<=' ? v <= +m[4] : v >= +m[4]); }
    throw new Error('bad cond ' + c);
  };
  return {
    // call once per engine step, BEFORE step(); returns the input to use
    next() { while (i < script.length && ok(script[i][0])) { keys = script[i][1]; lastT = S.time; i++; } return { l: keys.includes('L'), r: keys.includes('R'), j: keys.includes('J') }; },
    // call once per engine step, AFTER step()
    observe() { for (const e of S.events) if (e.type === 'active') seen.add(e.id); },
    get index() { return i; }
  };
}

// ---- headless run with a step script. Each step: [condition, keys]
/** A stage bigger than one screen both ways (and not a climb): the camera follows both axes. */
function twoAxis(def) { return !def.vertical && def.cols > 40 && def.rows > 22; }

function runScript(def, script, maxT = 25, keepDead, opts) {
  const S = build(def, opts);
  const sp = scriptPlayer(S, script);
  const trail = [];
  while (S.time < maxT && ((!S.dead && !S.won) || (keepDead && S.time < maxT))) {
    if (S.dead || S.won) { step(S, {}); continue; }
    step(S, sp.next()); sp.observe();
    trail.push([S.p.x, S.p.y, S.p.grounded ? 1 : 0]);
  }
  return { S, trail, won: S.won, dead: S.dead, killer: S.killer, time: +S.time.toFixed(2), x: +(S.p.x / T).toFixed(2), y: +(S.p.y / T).toFixed(2), step: sp.index, shards: S.shards || 0 };
}

const API = { T, PHYS, PW, PH, DT, SPRING, twoAxis, build, step, runScript, scriptPlayer, solidAt, tr, ov, popupRise, playerPixels, rocketPixels, flamePixels, swapSolid };

export const Engine = API;
export default API;
