// Lints every level's raw tile geometry against the measured movement
// envelope (js/data/movement.json) and flags anything that looks physically
// impossible or unfair. This is a fast, deterministic guardrail for level
// DATA edits — it does not replace a real playthrough or the full
// spawn->goal reachability check (see js/data/trap-audit.md), and some
// flags are expected false positives for mechanics this flat scan can't
// model (warps, gravity flips, elevators, moving platforms, mirrored
// controls) — same caveat the manual audit already documented.
//
// Run: npm run check-levels

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { LEVELS } from '../js/levels.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const movement = JSON.parse(readFileSync(join(__dirname, '..', 'js', 'data', 'movement.json'), 'utf8'));

const RUN_TILES = movement.jumpDistance_sameHeightGap.running_tiles;
const PAD_RUN_TILES = movement.bouncePad.runningJumpDistance_tiles;
const RISE_TILES = movement.jump.maxRiseHeight_tiles;
const GAP_SAFETY = 1;       // tiles of safety margin the brief asks for
const RISE_SAFETY = 0.5;    // tiles of safety margin the brief asks for
const GAP_LIMIT = RUN_TILES - GAP_SAFETY;
const PAD_GAP_LIMIT = PAD_RUN_TILES - GAP_SAFETY;
const RISE_LIMIT = RISE_TILES - RISE_SAFETY;
const MIN_LANDING = 2;      // tiles
const MIN_LANDING_ICE = 3;
const MIN_SPIKE_HEADROOM = 1; // tiles
const MIN_CEIL_CLEARANCE = 2; // tiles — below this there's no room to even stand+hop
const PW_T = movement.hitbox.player_w_tiles;
const PH_T = movement.hitbox.player_h_tiles;
const EPS = 0.05;

const findings = [];
function flag(level, kind, detail, at) {
  findings.push({ level: level.num, kind, detail, at });
}

// `blocks` is the main floor — the path a level is actually built around.
// `plats`/`crumble`/moving platforms are optional stepping stones: they can
// bridge a gap between two blocks, but (being bonus/detour platforms, often
// stacked right above a solid floor for a pickup) they are never themselves
// the thing we measure a "gap" or "step" between.
function floorSegs(level) {
  return (level.blocks || []).map(([c0, c1, r0]) => ({ c0, c1, row: r0, kind: 'block' }));
}

function bridgeSegs(level) {
  const segs = [];
  (level.plats || []).forEach(([c0, c1, row]) => segs.push({ c0, c1, row, kind: 'plat' }));
  (level.crumble || []).forEach(([c0, c1, row]) => segs.push({ c0, c1, row, kind: 'crumble' }));
  (level.moving || []).forEach(m => {
    if (m.dir === 'h' && Array.isArray(m.t)) segs.push({ c0: Math.min(m.t[0], m.c), c1: Math.max(m.t[1], m.c), row: m.r, kind: 'moving' });
    else segs.push({ c0: m.c - 0.5, c1: m.c + 0.5, row: m.r, kind: 'moving' }); // vertical mover: narrow column range
  });
  // Many traps create/move their own ground at runtime (collapsing_run,
  // mimic_pad, sliding_wall, bounce pads, warps, ...) instead of listing it
  // in blocks/plats/crumble — js/data/trap-audit.md already confirms each
  // trap type's own mechanism works, so trust its trigger zone as a bridge
  // rather than re-deriving per-trap-type floor geometry here.
  (Array.isArray(level.traps) ? level.traps : level.trap ? [level.trap] : []).forEach(t => {
    if (!Array.isArray(t.zone) || t.zone.length < 4) return;
    const [x, y, w, h] = t.zone;
    segs.push({ c0: x, c1: x + w, row: y + h, kind: `trap:${t.type}` });
  });
  return segs;
}

// Is every sub-gap between s and next, once bridges inside [s.c1, next.c0]
// are used as stepping stones, within the running-jump limit? Each bridge's
// own c0..c1 span is solid ground you walk across, not a gap — only the
// space BETWEEN consecutive safe spans has to be jumped.
function bridgedAcross(s, next, bridges) {
  const inRange = bridges.filter(b => b.c1 > s.c1 + EPS && b.c0 < next.c0 - EPS);
  if (!inRange.length) return false;
  const spans = [{ c0: s.c1, c1: s.c1 }, ...inRange, { c0: next.c0, c1: next.c0 }]
    .sort((a, b) => a.c0 - b.c0);
  for (let i = 1; i < spans.length; i++) {
    if (spans[i].c0 - spans[i - 1].c1 > GAP_LIMIT) return false;
  }
  return true;
}

function rectOverlap(a, b) {
  return a.c0 < b.c1 - EPS && a.c1 > b.c0 + EPS && a.r0 < b.r1 - EPS && a.r1 > b.r0 + EPS;
}

function checkGapsAndSteps(level) {
  const segs = floorSegs(level).sort((a, b) => a.c0 - b.c0);
  const bridges = bridgeSegs(level);
  const pads = (level.pads || []).map(([c, row]) => ({ c, row }));
  const ice = !!level.ice || level.world === 'frost';
  const minLanding = ice ? MIN_LANDING_ICE : MIN_LANDING;

  bridges.filter(s => s.kind === 'plat' || s.kind === 'crumble').forEach(s => {
    const w = s.c1 - s.c0;
    if (w < minLanding) {
      flag(level, 'narrow-landing', `${s.kind} at cols ${s.c0}-${s.c1} is only ${w.toFixed(1)} tiles wide (min ${minLanding})`, [s.c0, s.row]);
    }
  });

  segs.forEach(s => {
    // nearest main-floor block to the right (by column)
    let next = null;
    for (const t of segs) {
      if (t === s || t.c0 < s.c1 - EPS) continue;
      if (!next || t.c0 < next.c0) next = t;
    }
    if (!next) return;
    const gapTiles = next.c0 - s.c1;
    const riseTiles = s.row - next.row; // positive = next floor is higher
    const padAssisted = pads.some(p => p.c >= s.c1 - 1 && p.c <= next.c0 + 1 && Math.abs(p.row - s.row) < 1);
    const limit = padAssisted ? PAD_GAP_LIMIT : GAP_LIMIT;
    if (gapTiles > EPS && gapTiles > limit && !bridgedAcross(s, next, bridges)) {
      flag(level, 'gap-too-wide', `gap of ${gapTiles.toFixed(2)} tiles between cols ${s.c1} and ${next.c0} exceeds the ${padAssisted ? 'bounce-pad-assisted' : 'running'}-jump limit (${limit.toFixed(2)} tiles after safety margin)`, [s.c1, s.row]);
    }
    if (riseTiles > RISE_LIMIT && !bridgedAcross(s, next, bridges)) {
      flag(level, 'step-too-tall', `step up of ${riseTiles.toFixed(2)} tiles (row ${s.row} -> row ${next.row}) exceeds max jump rise (${RISE_LIMIT.toFixed(2)} tiles after safety margin)`, [next.c0, next.row]);
    }
  });
}

function checkSpikeHeadroom(level) {
  const ceils = (level.ceil || []).map(([c0, c1, r0, r1]) => ({ c0, c1, r0, r1 }));
  (level.spikes || []).forEach(([c0, c1, row]) => {
    const above = ceils.filter(c => c.c0 < c1 - EPS && c.c1 > c0 + EPS);
    above.forEach(c => {
      const headroom = row - c.r1;
      if (headroom < MIN_SPIKE_HEADROOM) {
        flag(level, 'spike-headroom', `only ${headroom.toFixed(2)} tiles between spikes (row ${row}) and the ceiling above (cols ${c.c0}-${c.c1}) — needs >= ${MIN_SPIKE_HEADROOM}`, [c0, row]);
      }
    });
  });
}

function checkCeilingClearance(level) {
  const segs = floorSegs(level);
  (level.ceil || []).forEach(([c0, c1, r0, r1]) => {
    segs.filter(s => s.c0 < c1 - EPS && s.c1 > c0 + EPS).forEach(s => {
      const clearance = s.row - r1;
      if (clearance < MIN_CEIL_CLEARANCE) {
        flag(level, 'low-ceiling', `only ${clearance.toFixed(2)} tiles of clearance under ceiling (cols ${c0}-${c1}) above floor at row ${s.row}`, [c0, r1]);
      }
    });
  });
}

function hitboxRect(col, row) {
  return { c0: col, c1: col + PW_T, r0: row - PH_T, r1: row };
}

function checkPlacementInSolid(level) {
  const solidRects = [
    ...(level.blocks || []).map(([c0, c1, r0, r1]) => ({ c0, c1, r0, r1 })),
    ...(level.ceil || []).map(([c0, c1, r0, r1]) => ({ c0, c1, r0, r1 })),
  ];
  const hazardRects = (level.spikes || []).map(([c0, c1, row]) => ({ c0, c1, r0: row, r1: row + 0.5 }));

  const points = [];
  if (level.player) points.push(['spawn', level.player]);
  (level.checkpoints || []).forEach((p, i) => points.push([`checkpoint ${i + 1}`, p]));
  if (level.goal) points.push(['goal', level.goal]);

  points.forEach(([label, [col, row]]) => {
    const box = hitboxRect(col, row);
    solidRects.forEach(s => {
      if (rectOverlap(box, s)) flag(level, 'placement-in-solid', `${label} at (${col}, ${row}) overlaps a solid block`, [col, row]);
    });
    hazardRects.forEach(s => {
      if (rectOverlap(box, s)) flag(level, 'placement-in-hazard', `${label} at (${col}, ${row}) overlaps a hazard`, [col, row]);
    });
  });
}

const TIME_FIELD_RE = /speed|delay|interval|period|duration|secondsPerTile|cooldown/i;
function checkTrapTiming(level) {
  (Array.isArray(level.traps) ? level.traps : level.trap ? [level.trap] : []).forEach(t => {
    const params = t.params || {};
    Object.entries(params).forEach(([k, v]) => {
      if (typeof v !== 'number' || !TIME_FIELD_RE.test(k)) return;
      // Heuristic only: most trap timings live in js/traps.js, not level
      // data, so this rarely finds anything — it's a safety net for the
      // params that ARE per-level (e.g. secondsPerTile, explicit delays).
      if (/secondsPerTile|duration|delay|period|interval|cooldown/i.test(k) && v < 0.15 && v > 0) {
        flag(level, 'trap-timing', `trap "${t.type}" param ${k}=${v}s is under the 0.15-0.3s reaction window`, t.zone);
      }
    });
  });
}

LEVELS.forEach(level => {
  checkGapsAndSteps(level);
  checkSpikeHeadroom(level);
  checkCeilingClearance(level);
  checkPlacementInSolid(level);
  checkTrapTiming(level);
});

if (findings.length === 0) {
  console.log('check-levels: no issues found across', LEVELS.length, 'levels.');
} else {
  console.log(`check-levels: ${findings.length} finding(s) across ${LEVELS.length} levels.\n`);
  findings.forEach(f => {
    console.log(`[${f.level}] ${f.kind}: ${f.detail}${f.at ? ` (at ${JSON.stringify(f.at)})` : ''}`);
  });
  console.log('\nNote: some of these are expected to be false positives for mechanics this flat');
  console.log('geometry scan does not model — warp portals, gravity flips, scrolling elevators,');
  console.log('and moving platforms whose travel range this script could not infer. Cross-check');
  console.log('against js/data/trap-audit.md before treating a finding as a real bug.');
}

process.exitCode = findings.length > 0 ? 1 : 0;
