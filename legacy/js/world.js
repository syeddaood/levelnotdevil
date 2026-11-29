// Builds a stage: chunky terrain + spikes/orbs/saws + optional collapses.
// Also owns level / stage reset and switching.

import {
  VARIANTS, H, PH, DOOR_W, DOOR_H, SPIKE_H, TRAP_NEAR, COIN_R, CRATE_SIZE, TRAVEL_GAP_SPEED, JUMP_FLEE_SPEED, mulberry32
} from './config.js';
import { LEVELS, getStage } from './levels.js';
import { meta, player, world, hooks } from './state.js';
import { showMsg, hideMsg, syncHud } from './ui.js';
import { markCleared } from './progress.js';

function stealthFields(src) {
  const invisible = !!src.invisible;
  return {
    invisible,
    visible: !invisible,
    armed: !invisible,
    revealAfter: src.revealAfter != null ? src.revealAfter : (invisible ? 99999 : 0),
    radius: src.radius != null ? src.radius : TRAP_NEAR,
    phase: src.phase != null ? src.phase : invisible
  };
}

export function buildLevel(levelIndex, stageIndex, v) {
  const L = getStage(levelIndex, stageIndex);
  const theme = LEVELS[levelIndex].theme;
  const rand = mulberry32(levelIndex * 5077 + stageIndex * 911 + v * 131 + 7);
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const pool = L.pool || {};

  world.theme = theme;
  world.wrapX = !!L.wrap;
  world.solids = L.platforms.map(p => ({
    x: p.x, y: p.y, w: p.w, h: p.h,
    floor: p.floor || 'solid',
    boost: p.boost != null ? p.boost : null,
    kick: p.kick || 0,
    squash: 0,
    hidden: !!p.hidden,
    decoy: !!p.decoy,
    active: !p.hidden,
    revealT: 0,
    delay: p.delay != null ? p.delay : null,
    vanishNear: !!p.vanishNear,
    vanishT: 0,
    vanishing: false,
    vanished: false,
    startPad: !!p.startPad
  }));

  // Runaway platform (bolts once stood on) - maybe.
  world.movers = [];
  const mv = pool.mover;
  let moverOn = false;
  if (mv) {
    moverOn = rand() < mv.chance;
    if (moverOn) {
      const m = world.solids[mv.plat];
      m.moving = { to: mv.to }; m.mdir = mv.dir; m.activated = false;
      world.movers.push(m);
    }
  }

  // Collapsing floors — brown 'fake' or orange-looking 'sink'.
  const fakeSet = new Set();
  if (pool.fakePrimary && pool.fakePrimary.length) {
    fakeSet.add(pick(pool.fakePrimary));
    (pool.fakeExtra || []).forEach(fe => {
      if (mv && fe.plat === mv.plat && moverOn) return;
      if (rand() < fe.chance) fakeSet.add(fe.plat);
    });
  }
  function markCollapse(s, keepFloor) {
    s.fake = true; s.fallen = false; s.t = 0; s.warn = false;
    if (!keepFloor) s.floor = 'fake';
    const d = s.delay;
    s.delay = d != null ? d : 140 + Math.round(rand() * 80);
  }
  fakeSet.forEach(idx => markCollapse(world.solids[idx], false));
  world.solids.forEach((s, idx) => {
    if (s.decoy) return;
    if ((s.floor === 'fake' || s.floor === 'sink') && !s.fake) {
      markCollapse(s, s.floor === 'sink');
      fakeSet.add(idx);
    }
  });

  // Oscillating floors: classic mode enables at most one; rhythm pads can all run.
  const oscPool = (pool.osc || []).slice();
  for (let k = oscPool.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [oscPool[k], oscPool[j]] = [oscPool[j], oscPool[k]];
  }
  let classicOscOn = false;
  for (const oc of oscPool) {
    if (fakeSet.has(oc.plat)) continue;
    if (moverOn && mv && oc.plat === mv.plat) continue;
    const isRhythm = !!oc.rhythm;
    if (!isRhythm && classicOscOn) continue;
    if (rand() < (oc.chance != null ? oc.chance : 1)) {
      const s = world.solids[oc.plat];
      if (isRhythm) {
        s.osc = {
          rhythm: true,
          align: oc.align,
          away: oc.away != null ? oc.away : oc.min,
          safeBeat: oc.safeBeat != null ? oc.safeBeat : 2,
          speed: oc.speed || 3.2,
          min: oc.min, max: oc.max
        };
        s.ovx = 0;
        s.x = s.osc.away;
      } else {
        s.osc = { min: oc.min, max: oc.max };
        s.ovx = oc.speed * (rand() < 0.5 ? 1 : -1);
        classicOscOn = true;
      }
    }
  }

  world.rhythm = pool.rhythm
    ? { period: pool.rhythm.period || 36, beats: pool.rhythm.beats || 3 }
    : null;

  // Floor spikes: static, movable, proximity-stealth, coin-triggered pop-ups, or timed pulses.
  world.spikes = (pool.spikes || [])
    .filter(s => s.plat == null || !fakeSet.has(s.plat))
    .map(s => {
      const coinTrig = s.coinTrigger || null;
      // Pulse spikes are always visible (the cycle itself is the telegraph), never stealthed.
      const stealth = s.pulse
        ? { invisible: false, visible: true, armed: false, revealAfter: 0, radius: 0, phase: false }
        : coinTrig
        ? { invisible: true, visible: false, armed: false, revealAfter: 99999, radius: 0, phase: false }
        : stealthFields(s);
      const sp = {
        x: s.x, y: s.y, w: s.w || 36, h: s.h || SPIKE_H,
        ceil: !!s.ceil,
        ...stealth,
        coinTrigger: coinTrig,
        rise: (coinTrig || s.pulse) ? 0 : (s.h || SPIKE_H),
        popping: false
      };
      if (s.move) {
        sp.move = {
          axis: s.move.axis || 'x',
          min: s.move.min,
          max: s.move.max,
          speed: s.move.speed || 1.2
        };
        sp.dir = 1;
      }
      if (s.pulse) {
        sp.pulse = {
          period: s.pulse.period || 120,
          armFor: s.pulse.armFor != null ? s.pulse.armFor : 50,
          warnFor: s.pulse.warnFor != null ? s.pulse.warnFor : 20
        };
        sp.pulseT = s.pulse.startAt || 0;
        sp.warn = false;
      }
      return sp;
    });

  // Pendulum blades: swing from a fixed anchor on a visible chain. Always visible —
  // the swing itself is the telegraph.
  world.pendulums = (pool.pendulums || []).map(p => ({
    ax: p.ax, ay: p.ay,
    len: p.len,
    maxAngle: p.maxAngle != null ? p.maxAngle : 0.9,
    speed: p.speed != null ? p.speed : 0.045,
    r: p.r || 15,
    t: p.startAt || 0,
    bx: p.ax, by: p.ay + p.len
  }));

  // Falling ceiling drops: idle near the ceiling, wobble-warn when the player gets
  // underneath, then fall and reset after a cooldown.
  world.drops = (pool.drops || []).map(d => ({
    x: d.x, restY: d.y, y: d.y,
    fallTo: d.fallTo,
    r: d.r || 13,
    triggerRadius: d.triggerRadius != null ? d.triggerRadius : 70,
    warnFor: d.warnFor != null ? d.warnFor : 25,
    cooldown: d.cooldown != null ? d.cooldown : 90,
    state: 'idle', timer: 0, vy: 0
  }));

  // Floating orbs.
  world.orbs = [];
  (pool.orbs || []).forEach(o => {
    if (o.chance != null && rand() >= o.chance) return;
    world.orbs.push({
      x: o.x, y: o.y, r: o.r || 12,
      axis: o.axis || 'x',
      min: o.min, max: o.max,
      speed: o.speed || 1.2,
      dir: rand() < 0.5 ? 1 : -1,
      ...stealthFields(o)
    });
  });

  // Moving saws.
  world.saws = [];
  (pool.saws || []).forEach(sw => {
    if (sw.chance != null && rand() >= sw.chance) return;
    world.saws.push({
      x: sw.x, y: sw.y, r: sw.r || 18,
      axis: sw.axis || 'x',
      min: sw.min, max: sw.max,
      speed: sw.speed || 1.5,
      dir: sw.dir != null ? sw.dir : (rand() < 0.5 ? 1 : -1),
      angle: 0,
      wrapX: !!sw.wrapX,
      ...stealthFields(sw)
    });
  });

  // Bait coins (optional collectibles; never required to finish).
  world.coins = (pool.coins || []).map((c, i) => ({
    x: c.x, y: c.y, r: c.r || COIN_R,
    group: c.group || 'default',
    taken: false,
    bob: i * 0.7
  }));

  // Pushable / bolted / unstable crates.
  world.crates = (pool.crates || []).map(c => ({
    x: c.x, y: c.y,
    w: c.w || CRATE_SIZE, h: c.h || CRATE_SIZE,
    vx: 0, vy: 0,
    bolted: !!c.bolted,
    unstable: !!c.unstable,
    slide: c.slide != null ? c.slide : 2.2,
    slideDir: c.slideDir != null ? c.slideDir : 1,
    rideT: 0,
    fallen: false
  }));

  // Wall turrets + live bullets.
  world.bullets = [];
  world.turrets = (pool.turrets || []).map(t => ({
    x: t.x, y: t.y,
    w: t.w || 26, h: t.h || 18,
    aim: t.aim || 'left',           // left | right | up | down
    mode: t.mode || 'auto',         // auto | manual
    period: t.period != null ? t.period : 70,
    delay: t.delay || 0,
    speed: t.speed != null ? t.speed : 4.5,
    cooldown: t.delay || 0,
    burstLeft: 0,
    burstGap: t.burstGap != null ? t.burstGap : 5,
    burstCount: t.burstCount != null ? t.burstCount : 6,
    flash: 0
  }));

  // Floor switches: burst fire + optional brief platform reveal.
  world.switches = (pool.switches || []).map(s => ({
    x: s.x, y: s.y, w: s.w || 36, h: s.h || 12,
    once: s.once !== false,
    used: false,
    inside: false,
    burst: s.burst != null ? s.burst : true,
    turretIds: s.turrets || [],     // indices into world.turrets
    revealPlat: s.revealPlat != null ? s.revealPlat : null,
    revealFrames: s.revealFrames != null ? s.revealFrames : 50
  }));

  world.crushers = [];

  // Gravity flip zones (invisible by default).
  world.grav = 1;
  world.gravFlips = 0;
  world.gravTriggers = (pool.gravTriggers || []).map(t => ({
    x: t.x, y: t.y != null ? t.y : 0,
    w: t.w != null ? t.w : 10,
    h: t.h != null ? t.h : H,
    mode: t.mode || 'flip',
    grav: t.grav != null ? t.grav : -1,
    once: t.once !== false,
    airOnly: !!t.airOnly,
    // invertVy: true always, false never, 'air' only when airborne (default)
    invertVy: t.invertVy == null ? 'air' : t.invertVy,
    used: false,
    inside: false
  }));

  // Left/right control swap lines (invisible). Cross = toggle world.ctrlInvert.
  world.ctrlInvert = false;
  world.ctrlTriggers = (pool.ctrlTriggers || []).map(t => ({
    x: t.x, y: t.y != null ? t.y : 0,
    w: t.w != null ? t.w : 10,
    h: t.h != null ? t.h : H,
    once: !!t.once,
    used: false,
    inside: false
  }));

  // Traveling single-tile gap along a floor row (arms when leaving start pad).
  world.travelGap = null;
  const tg = pool.travelGap;
  if (tg && tg.tiles && tg.tiles.length) {
    const safe = new Set(tg.safe || []);
    const tileSolids = tg.tiles.map(i => world.solids[i]).filter(Boolean);
    const startAt = tg.startAt != null ? tg.startAt : tileSolids.length - 1;
    const startSolid = tileSolids[startAt] || tileSolids[tileSolids.length - 1];
    const tileW = startSolid ? startSolid.w : 80;
    const tileH = startSolid ? startSolid.h : 160;
    world.travelGap = {
      armed: false,
      wasOnStart: true,
      tileIdx: tg.tiles.slice(),
      tileSolids,
      safe,
      pos: startAt,
      startAt,
      speed: tg.speed != null ? tg.speed : TRAVEL_GAP_SPEED, // tiles per second
      dir: -1,
      lastT: 0,
      tileW,
      tileH,
      x: startSolid ? startSolid.x : 0,
      y: startSolid ? startSolid.y : 0,
      w: tileW,
      h: tileH
    };
    tileSolids.forEach(s => { s.travelGapTile = true; });
  }

  // Exit tile + door flee when the player jumps (near the gap).
  world.jumpFlee = null;
  const jf = pool.jumpFlee;
  if (jf && jf.plat != null && world.solids[jf.plat]) {
    const plat = world.solids[jf.plat];
    const dir = jf.dir != null ? jf.dir : 1;
    world.jumpFlee = {
      plat,
      to: jf.to,
      dir,
      speed: jf.speed != null ? jf.speed : JUMP_FLEE_SPEED,
      armX: jf.armX != null ? jf.armX : 0,
      activated: false,
      done: false,
      portalOx: null // filled after portal is placed
    };
  }

  // Door sits flush on exit platform (top or underside).
  const exit = world.solids[L.exitPlat];
  const ox = L.portalOx != null ? L.portalOx : Math.max(6, (exit.w - DOOR_W) / 2);
  const doorSide = L.portalSide || 'top';
  const needFlips = L.portalNeedFlips || 0;
  world.portal = {
    x: exit.x + ox,
    y: doorSide === 'bottom' ? exit.y + exit.h : exit.y - DOOR_H,
    w: DOOR_W, h: DOOR_H, hue: 0,
    side: doorSide,
    needFlips,
    hidden: needFlips > 0,
    active: needFlips === 0,
    closing: false,
    shutter: 0,
    gone: false,
    sinking: false,
    sinkSpeed: 0,
    sinkKillY: 0,
    ox
  };
  if (world.jumpFlee) world.jumpFlee.portalOx = ox;

  // Stepping-stone door chain over spikes; final sink door becomes the real exit.
  world.doorChain = null;
  const chain = pool.doorChain;
  if (chain && chain.steps && chain.steps.length) {
    const padH = 12;
    const steps = chain.steps.map((st, i) => {
      const solid = {
        x: st.x,
        y: st.y,
        w: st.w != null ? st.w : DOOR_W,
        h: padH,
        floor: 'doorPad',
        stepDoor: true,
        stepIndex: i,
        triggered: false,
        active: i === 0,
        boost: null,
        kick: 0,
        squash: 0,
        hidden: false,
        decoy: false,
        revealT: 0,
        delay: null
      };
      world.solids.push(solid);
      return {
        x: st.x, y: st.y, w: solid.w, h: DOOR_H,
        solid,
        revealed: i === 0,
        triggered: false
      };
    });
    const sink = chain.sink || {};
    world.doorChain = {
      steps,
      dropBehind: !!chain.dropBehind,
      sinkSpawned: false,
      sink: {
        x: sink.x != null ? sink.x : exit.x + ox,
        y: sink.y != null ? sink.y : exit.y - DOOR_H,
        speed: sink.speed != null ? sink.speed : 0.4,
        killY: sink.killY != null ? sink.killY : 400
      }
    };
    // Real exit waits until the chain finishes
    world.portal.hidden = true;
    world.portal.active = false;
    world.portal.x = world.doorChain.sink.x;
    world.portal.y = world.doorChain.sink.y;
    world.portal.sinkSpeed = world.doorChain.sink.speed;
    world.portal.sinkKillY = world.doorChain.sink.killY;
  }
  if (L.fakeDoorPlat != null) {
    const fp = world.solids[L.fakeDoorPlat];
    const fox = L.fakeDoorOx != null ? L.fakeDoorOx : Math.max(6, (fp.w - DOOR_W) / 2);
    const fside = L.fakeDoorSide || 'top';
    world.fakePortal = {
      x: fp.x + fox,
      y: fside === 'bottom' ? fp.y + fp.h : fp.y - DOOR_H,
      w: DOOR_W, h: DOOR_H,
      side: fside,
      inside: false
    };
  } else {
    world.fakePortal = null;
  }
  if (L.trollPlat != null) {
    const tp = world.solids[L.trollPlat];
    const tox = L.trollOx != null ? L.trollOx : Math.max(6, (tp.w - DOOR_W) / 2);
    const tside = L.trollSide || 'top';
    world.trollPos = {
      x: tp.x + tox,
      y: tside === 'bottom' ? tp.y + tp.h : tp.y - DOOR_H,
      side: tside
    };
    world.trollLeft = 1;
  } else {
    world.trollPos = null;
    world.trollLeft = 0;
  }
  syncHud();
}

export function resetPlayer() {
  const st = getStage(meta.levelIndex, meta.stageIndex).start;
  player.x = st.x; player.y = st.y - PH; player.vx = 0; player.vy = 0;
  player.dead = false; player.particles = []; player.animT = 0;
  player.coyote = 0; player.jumpBuf = 0;
  player.springArc = false; player.springJumpWas = false;
  player.locked = false; player.hidden = false;
  meta.state = 'play'; world.chunks = []; meta.hintShown = false;
  meta.playT = 0;
  buildLevel(meta.levelIndex, meta.stageIndex, meta.variant);
}

export function gotoLevel(i) {
  if (i < 0 || i >= LEVELS.length) return;
  meta.levelIndex = i;
  meta.stageIndex = 0;
  meta.variant = Math.floor(Math.random() * VARIANTS);
  meta.vanishT = 0;
  // Ensure map overlay is gone when jumping in from HUD / shortcuts
  document.getElementById('wrap')?.classList.remove('on-map');
  const map = document.getElementById('map-screen');
  if (map) {
    map.hidden = true;
    map.setAttribute('aria-hidden', 'true');
  }
  resetPlayer();
  showMsg('LEVEL ' + (i + 1), 900);
}

/** Jump to a specific stage for testing. Levels/stages are 1-based: gotoStage(6, 3). */
export function gotoStage(level1, stage1) {
  const li = (level1 | 0) - 1;
  const si = (stage1 | 0) - 1;
  if (li < 0 || li >= LEVELS.length) return;
  const n = LEVELS[li].stages.length;
  if (si < 0 || si >= n) return;
  meta.levelIndex = li;
  meta.stageIndex = si;
  meta.variant = Math.floor(Math.random() * VARIANTS);
  meta.vanishT = 0;
  document.getElementById('wrap')?.classList.remove('on-map');
  const map = document.getElementById('map-screen');
  if (map) {
    map.hidden = true;
    map.setAttribute('aria-hidden', 'true');
  }
  resetPlayer();
  showMsg('LEVEL ' + level1 + '-' + stage1, 900);
}

if (typeof window !== 'undefined') {
  window.gotoLevel = gotoLevel;
  window.gotoStage = gotoStage;
}

export function advanceStage() {
  const lastStage = LEVELS[meta.levelIndex].stages.length - 1;
  if (meta.stageIndex < lastStage) {
    meta.stageIndex++;
    meta.variant = Math.floor(Math.random() * VARIANTS);
    return 'stage';
  }
  markCleared(meta.levelIndex);
  if (meta.levelIndex < LEVELS.length - 1) {
    meta.levelIndex++;
    meta.stageIndex = 0;
    meta.variant = Math.floor(Math.random() * VARIANTS);
    return 'level';
  }
  return 'win';
}

hooks.resetPlayer = resetPlayer;
hooks.hideMsg = hideMsg;
