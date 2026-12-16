// Stunt Wheels level editor: place ground points, coins and the flag, then test-drive
// or share by link. Pointer: tap to add, drag a point to move it, drag empty space to
// pan. Keyboard: arrows move the selected point, [ and ] pick another, N adds, Delete removes.
import { customToLevel } from './levels.js';

const MAX_PTS = 300, MAX_COINS = 120;
const snap = (v, s) => Math.round(v / s) * s;

export function makeEditor({ R, sdk, say, onTest, onShare, onMenu }) {
  let data = null, tool = 'ground', sel = -1, level = null;
  let drag = null; // { kind: 'pt'|'pan', i, sx, sy, cx, cy, moved }
  const cam = { x: 20, y: 2, ppm: 28 };
  const toolBtns = [...document.querySelectorAll('[data-tool]')];
  const edTop = document.getElementById('edTop');

  const rebuild = () => { level = customToLevel(data); sdk.store.write('custom', data); };
  const n = () => data.pts.length / 2;
  const px = i => data.pts[i * 2], py = i => data.pts[i * 2 + 1];

  function open(d) {
    data = { pts: d.pts.slice(), coins: d.coins.map(c => c.slice()), flag: d.flag };
    sel = -1;
    rebuild();
    cam.ppm = Math.max(14, Math.min(40, R.basePpm() * 0.6));
    cam.x = px(0) + (R.W / 2) / cam.ppm - 2; cam.y = py(0) + 2;
    setTool('ground');
    say('Level editor. Tap to add ground points, drag to move them. Test drive when ready.');
  }

  function setTool(t) {
    tool = t;
    for (const b of toolBtns) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
  }
  for (const b of toolBtns) b.addEventListener('click', () => { setTool(b.dataset.tool); sdk.audio.play('tap'); say(`${b.textContent} tool.`); });
  document.getElementById('edIn').addEventListener('click', () => zoom(1.25));
  document.getElementById('edOut').addEventListener('click', () => zoom(0.8));
  document.getElementById('edDel').addEventListener('click', () => del());
  document.getElementById('edTest').addEventListener('click', () => test());
  document.getElementById('edShare').addEventListener('click', () => onShare(get()));
  document.getElementById('edMenu').addEventListener('click', () => onMenu());

  function zoom(k) { cam.ppm = Math.max(8, Math.min(70, cam.ppm * k)); }
  const get = () => ({ pts: data.pts.slice(), coins: data.coins.map(c => c.slice()), flag: data.flag });

  function test() {
    if (data.flag <= px(0) + 6) { sdk.audio.play('error'); say('Put the flag further along first.'); return; }
    onTest(get());
  }

  function del() {
    if (tool === 'coin') {
      if (data.coins.length) { data.coins.pop(); rebuild(); say('Last coin removed.'); }
      return;
    }
    if (n() <= 2) { sdk.audio.play('error'); say('A level needs at least two points.'); return; }
    const i = sel >= 0 ? sel : n() - 1;
    data.pts.splice(i * 2, 2);
    sel = Math.min(i, n() - 1);
    fixFlag();
    rebuild();
    sdk.audio.play('pop', { pitch: 0.7 });
    say(`Point removed. ${n()} points.`);
  }

  function fixFlag() {
    const lo = px(0) + 8, hi = px(n() - 1);
    data.flag = Math.max(Math.min(lo, hi), Math.min(hi, data.flag));
  }

  function addPoint(x, y) {
    x = snap(x, 0.5); y = snap(y, 0.25);
    if (n() >= MAX_PTS) { sdk.audio.play('error'); say('That is the most points a level can have.'); return; }
    for (let i = 0; i < n(); i++) if (Math.abs(px(i) - x) < 0.5) { data.pts[i * 2 + 1] = y; sel = i; rebuild(); return; }
    let i = 0;
    while (i < n() && px(i) < x) i++;
    data.pts.splice(i * 2, 0, x, y);
    sel = i;
    fixFlag();
    rebuild();
    sdk.audio.play('place');
  }

  function movePoint(i, x, y) {
    x = snap(x, 0.5); y = snap(Math.max(-150, Math.min(150, y)), 0.25);
    const lo = i > 0 ? px(i - 1) + 0.5 : -1e9, hi = i < n() - 1 ? px(i + 1) - 0.5 : 1e9;
    data.pts[i * 2] = Math.max(lo, Math.min(hi, x));
    data.pts[i * 2 + 1] = y;
    fixFlag();
    rebuild();
  }

  function nearestPoint(sx, sy, maxPx) {
    let best = -1, bd = maxPx;
    for (let i = 0; i < n(); i++) {
      const p = R.toScreen(px(i), py(i));
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // pointer
  function down(p) {
    Object.assign(R.cam, cam);
    const hitPt = tool === 'ground' ? nearestPoint(p.x, p.y, p.type === 'touch' ? 26 : 16) : -1;
    drag = hitPt >= 0 ? { kind: 'pt', i: hitPt, sx: p.x, sy: p.y, moved: 0 } : { kind: 'pan', sx: p.x, sy: p.y, cx: cam.x, cy: cam.y, moved: 0 };
    if (hitPt >= 0) sel = hitPt;
    return true;
  }
  function move(p) {
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(p.x - drag.sx, p.y - drag.sy));
    if (drag.kind === 'pan') {
      cam.x = drag.cx - (p.x - drag.sx) / cam.ppm;
      cam.y = drag.cy + (p.y - drag.sy) / cam.ppm;
    } else if (drag.moved > 4) {
      Object.assign(R.cam, cam);
      const w = R.toWorld(p.x, p.y);
      movePoint(drag.i, w.x, w.y);
    }
  }
  function up(p, cancel) {
    const d = drag; drag = null;
    if (!d || cancel || d.moved > 8) return;
    Object.assign(R.cam, cam);
    const w = R.toWorld(p.x, p.y);
    if (d.kind === 'pt') { sdk.audio.play('tap'); say(`Point ${d.i + 1} picked. Arrow keys move it.`); return; }
    if (tool === 'ground') addPoint(w.x, w.y);
    else if (tool === 'coin') {
      let hit = -1;
      data.coins.forEach(([x, y], i) => { const s = R.toScreen(x, y); if (Math.hypot(s.x - p.x, s.y - p.y) < 20) hit = i; });
      if (hit >= 0) { data.coins.splice(hit, 1); sdk.audio.play('pop', { pitch: 0.7 }); }
      else if (data.coins.length < MAX_COINS) { data.coins.push([snap(w.x, 0.5), snap(w.y, 0.25)]); sdk.audio.play('coin'); }
      rebuild();
    } else if (tool === 'flag') {
      data.flag = snap(w.x, 0.5);
      fixFlag();
      rebuild();
      sdk.audio.play('place');
      say('Flag moved.');
    }
  }

  // keyboard: returns true when it used the key
  function key(name, e) {
    const big = e.shiftKey ? 4 : 1;
    if (name === 'left' || name === 'right' || name === 'up' || name === 'down') {
      const dx = name === 'left' ? -0.5 : name === 'right' ? 0.5 : 0, dy = name === 'up' ? 0.25 : name === 'down' ? -0.25 : 0;
      if (sel >= 0) movePoint(sel, px(sel) + dx * big, py(sel) + dy * big);
      else { cam.x += dx * 4 * big; cam.y += dy * 8 * big; }
      if (sel >= 0) follow();
      return true;
    }
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
      sel = sel < 0 ? 0 : Math.max(0, Math.min(n() - 1, sel + (e.code === 'BracketLeft' ? -1 : 1)));
      follow();
      say(`Point ${sel + 1} of ${n()}.`);
      return true;
    }
    if (e.code === 'KeyN' || e.code === 'Insert') {
      const i = sel >= 0 ? sel : n() - 1;
      const x = i < n() - 1 ? (px(i) + px(i + 1)) / 2 : px(i) + 4;
      addPoint(x, i < n() - 1 ? (py(i) + py(i + 1)) / 2 : py(i));
      follow();
      say(`Point added. ${n()} points.`);
      return true;
    }
    if (e.code === 'Delete' || e.code === 'Backspace') { del(); return true; }
    if (e.code === 'KeyT') { test(); return true; }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') { zoom(1.25); return true; }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') { zoom(0.8); return true; }
    return false;
  }

  function follow() {
    if (sel < 0) return;
    const halfW = R.W / 2 / cam.ppm * 0.8, halfH = R.H / 2 / cam.ppm * 0.7;
    if (Math.abs(px(sel) - cam.x) > halfW) cam.x = px(sel);
    if (Math.abs(py(sel) - cam.y) > halfH) cam.y = py(sel);
  }

  function draw(t) {
    Object.assign(R.cam, cam);
    const fy = level.ground[0] ? groundAt(data.flag) : 0;
    R.draw({ level, t, flagY: fy, taken: [], drawExtra: (ctx) => {
      // grid every 5 m
      const left = cam.x - R.W / 2 / cam.ppm, right = cam.x + R.W / 2 / cam.ppm;
      const bottom = cam.y - R.H * 0.42 / cam.ppm, top = cam.y + R.H * 0.58 / cam.ppm;
      ctx.strokeStyle = 'rgba(227, 240, 242, 0.12)'; ctx.lineWidth = 1 / cam.ppm;
      for (let x = Math.floor(left / 5) * 5; x < right; x += 5) { ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x, top); ctx.stroke(); }
      for (let y = Math.floor(bottom / 5) * 5; y < top; y += 5) { ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); }
      // start marker
      const sx = px(0) + 2;
      ctx.fillStyle = '#3ef0c0'; ctx.fillRect(sx - 0.05, groundAt(sx), 0.1, 1.6);
      ctx.beginPath(); ctx.moveTo(sx + 0.05, groundAt(sx) + 1.6); ctx.lineTo(sx + 0.9, groundAt(sx) + 1.3); ctx.lineTo(sx + 0.05, groundAt(sx) + 1.0); ctx.fill();
      // point handles
      const r = 7 / cam.ppm;
      for (let i = 0; i < n(); i++) {
        ctx.fillStyle = i === sel ? '#ffd84d' : '#e3f0f2';
        ctx.strokeStyle = '#1a0f2e'; ctx.lineWidth = 2 / cam.ppm;
        ctx.beginPath(); ctx.arc(px(i), py(i), i === sel ? r * 1.4 : r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    } });
    // hint
    const ctx = R.ctx;
    R.screenTf();
    ctx.font = `700 ${R.W < 420 ? 12 : 13}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    const hint = tool === 'ground' ? 'Tap to add a point, drag to move' : tool === 'coin' ? 'Tap to add or remove a coin' : 'Tap where the flag goes';
    const y = (edTop.offsetHeight || 58) + 16;
    ctx.lineWidth = 4; ctx.strokeStyle = '#0d061d'; ctx.strokeText(hint, R.W / 2, y);
    ctx.fillStyle = '#ffffff'; ctx.fillText(hint, R.W / 2, y);
  }

  function groundAt(x) {
    const pl = level.ground[0];
    for (let i = 0; i + 3 < pl.length; i += 2) {
      if (x >= pl[i] && x <= pl[i + 2]) return pl[i + 1] + (pl[i + 3] - pl[i + 1]) * (x - pl[i]) / Math.max(1e-6, pl[i + 2] - pl[i]);
    }
    return 0;
  }

  return { open, down, move, up, key, draw, get: () => (data ? get() : null) };
}
