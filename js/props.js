// Renders each level's `props` — trap components in their IDLE ("tell")
// state, per trap-components.json. Purely decorative: the actual hazard or
// solid a trap manipulates lives in traps.js; this only draws the subtle
// difference that lets a careful player spot the trap before it fires.
// Colors are theme roles only, per the "no hardcoded colors" rule.

import { SCALE, TILE } from './config.js';
import { TRAP_COMPONENTS } from './data/trapComponents.js';
import { world } from './state.js';

function compPxSize(name) {
  const c = TRAP_COMPONENTS[name];
  if (!c || c.size === 'resizable') return null;
  const [w, h] = c.size;
  return { w: w * SCALE, h: h * SCALE };
}

export function buildProps(level) {
  world.props = (level.props || []).map(([component, variant, x, y, rotation, w, h]) => {
    const native = compPxSize(component);
    const pw = w != null ? w * TILE : (native ? native.w : TILE);
    const ph = h != null ? h * TILE : (native ? native.h : TILE);
    return {
      component, variant,
      x: x * TILE, y: y * TILE, w: pw, h: ph,
      rotation: rotation || 0,
      hidden: false
    };
  });

  // Default portal pairing: each "In" pairs with the nearest "Out"/"Bad out"
  // (one of each per level, in every case but one). A trap whose level needs
  // a different pairing (warp_bad's two "In"s) overrides `.pairTo` itself.
  const portals = world.props.filter(p => p.component === 'portal');
  portals.filter(p => p.variant === 'Kind=In').forEach(inP => {
    let best = null, bestD = Infinity;
    portals.forEach(o => {
      if (o === inP || o.variant === 'Kind=In') return;
      const d = Math.hypot(o.x - inP.x, o.y - inP.y);
      if (d < bestD) { bestD = d; best = o; }
    });
    inP.pairTo = best;
  });
}

/** Finds the prop a trap is about to spring, by component + tile position
 * (the trap's own def carries the same coordinates its props entry used),
 * and hides its idle tell once the active state takes over. */
export function propAt(component, tx, ty) {
  const px = tx * TILE, py = ty * TILE;
  return (world.props || []).find(p =>
    p.component === component && Math.abs(p.x - px) < 2 && Math.abs(p.y - py) < 2);
}

export function springProp(component, tx, ty) {
  const px = tx * TILE, py = ty * TILE;
  const p = (world.props || []).find(p =>
    p.component === component && Math.abs(p.x - px) < 2 && Math.abs(p.y - py) < 2);
  if (p) p.hidden = true;
  return p;
}

function withRot(ctx, p, fn) {
  if (!p.rotation) { fn(); return; }
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
  ctx.rotate((p.rotation * Math.PI) / 180);
  ctx.translate(-(p.x + p.w / 2), -(p.y + p.h / 2));
  fn();
  ctx.restore();
}

function hasSolidAt(rect) {
  return world.solids.some(s => s.active !== false && !s.decoy &&
    s.x < rect.x + rect.w && s.x + s.w > rect.x && s.y < rect.y + rect.h && s.y + s.h > rect.y);
}

function drawFakeFloorTell(ctx, p, th) {
  // The tile itself already looks like ordinary ground (drawn by the terrain
  // pass); add a hairline crack plus a 2px gap in the top edge strip.
  const midX = p.x + p.w / 2;
  ctx.strokeStyle = th['terrain/shade'];
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(midX, p.y + 5);
  ctx.lineTo(midX - 2, p.y + p.h * 0.55);
  ctx.lineTo(midX + 2, p.y + p.h - 2);
  ctx.stroke();
  ctx.fillStyle = th['bg/sky'];
  ctx.fillRect(p.x + p.w * 0.42, p.y, p.w * 0.16, 2);
}

function drawPopSpikesTell(ctx, p, th) {
  ctx.fillStyle = th['ui/panel'];
  const n = 3, slitW = 6 * SCALE, slitH = 2 * SCALE;
  for (let i = 0; i < n; i++) {
    const sx = p.x + (p.w * (i + 0.5)) / n - slitW / 2;
    ctx.fillRect(sx, p.y, slitW, slitH);
  }
}

function drawSlabTell(ctx, p, th) {
  ctx.fillStyle = th['terrain/fill'];
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillRect(p.x, p.y, p.w, 3);
  ctx.fillStyle = th['terrain/shade'];
  const teeth = Math.max(2, Math.round(p.w / (10 * SCALE)));
  for (let i = 0; i < teeth; i++) {
    const tx = p.x + (p.w * (i + 0.5)) / teeth;
    ctx.beginPath();
    ctx.moveTo(tx - 3, p.y + p.h - 6);
    ctx.lineTo(tx + 3, p.y + p.h - 6);
    ctx.lineTo(tx, p.y + p.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = th['ui/panel'];
  ctx.beginPath(); ctx.arc(p.x + p.w * 0.2, p.y + 6, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + p.w * 0.8, p.y + 6, 2, 0, Math.PI * 2); ctx.fill();
}

function drawSpikeBallTell(ctx, p, th) {
  const cx = p.x + p.w / 2;
  ctx.strokeStyle = th['ui/muted'];
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(cx, p.y - 14); ctx.lineTo(cx, p.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = th['terrain/fill'];
  ctx.beginPath(); ctx.arc(cx, p.y + p.h / 2, p.w / 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = th['terrain/edge'];
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, p.y + p.h / 2, p.w / 2 - 2, 0, Math.PI * 2); ctx.stroke();
}

function drawPortalTell(ctx, p, th, variant) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, rx = p.w / 2 - 3, ry = p.h / 2 - 3;
  const bad = variant === 'Kind=Bad out';
  const dashed = variant !== 'Kind=In';
  ctx.strokeStyle = bad ? th['actor/hazard'] : th['terrain/edge'];
  ctx.lineWidth = 3;
  if (dashed) ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(4, rx), Math.max(4, ry), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (variant === 'Kind=In') {
    ctx.fillStyle = th['terrain/edge'];
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 8); ctx.lineTo(cx + 5, cy + 8); ctx.lineTo(cx, cy + 16);
    ctx.closePath(); ctx.fill();
  }
  if (bad) {
    ctx.fillStyle = th['actor/hazard'];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rx * 0.5, cy + Math.sin(a) * ry * 0.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFakeDoorTell(ctx, p, th) {
  ctx.fillStyle = th['actor/goal'];
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = th['actor/hazard'];
  ctx.fillRect(p.x + p.w * 0.5 - 2, p.y + 6, 4, 2);
}

function drawRunawayDoorTell(ctx, p, th) {
  ctx.fillStyle = th['actor/goal'];
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = th['actor/player'];
  ctx.fillRect(p.x + p.w * 0.25 - 2, p.y + p.h, 4, 5);
  ctx.fillRect(p.x + p.w * 0.75 - 2, p.y + p.h, 4, 5);
}

function drawMimicPadTell(ctx, p, th) {
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = th['actor/hazard'];
  ctx.fillRect(p.x + p.w / 2 - 1, p.y + p.h / 2 - 1, 2, 2);
}

function drawFlameJetTell(ctx, p, th) {
  ctx.fillStyle = th['terrain/fill'];
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = th['terrain/edge'];
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h - 4, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawZoneTell(ctx, p, th, variant) {
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = th['terrain/edge'];
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = th['terrain/edge'];
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  ctx.restore();

  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  ctx.fillStyle = th['terrain/edge'];
  ctx.font = 'bold 18px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const icon = variant === 'Kind=Mirror' ? '⇄' : variant === 'Kind=Gravity' ? '⇅'
    : variant === 'Kind=Forced jump' ? '≫' : '❄';
  ctx.fillText(icon, cx, cy);
}

export function drawProps(ctx, th) {
  (world.props || []).forEach(p => {
    if (p.hidden) return;
    if (p.component === 'fakeFloor' && !hasSolidAt(p)) return; // tile's already gone
    withRot(ctx, p, () => {
      switch (p.component) {
        case 'fakeFloor': return drawFakeFloorTell(ctx, p, th);
        case 'popSpikes': return drawPopSpikesTell(ctx, p, th);
        case 'slab': return drawSlabTell(ctx, p, th);
        case 'spikeBall': return drawSpikeBallTell(ctx, p, th);
        case 'portal': return drawPortalTell(ctx, p, th, p.variant);
        case 'fakeDoor': return drawFakeDoorTell(ctx, p, th);
        case 'runawayDoor': return drawRunawayDoorTell(ctx, p, th);
        case 'mimicPad': return drawMimicPadTell(ctx, p, th);
        case 'flameJet': return drawFlameJetTell(ctx, p, th);
        case 'zone': return drawZoneTell(ctx, p, th, p.variant);
        default: return;
      }
    });
  });
}
