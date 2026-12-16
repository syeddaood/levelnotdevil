// Tile faces, all drawn here in a 100 × 100 box. Four sets: classic-style symbols
// (dots, sticks, numerals, winds, gems), fruit, space and pets.

const TAU = Math.PI * 2;
function circ(c, x, y, r, fill, stroke, lw) {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
}
function ell(c, x, y, rx, ry, rot, fill, stroke, lw) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
}
function poly(c, pts, fill, stroke, lw) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
}
function line(c, x1, y1, x2, y2, col, lw) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.stroke();
}
function rrect(c, x, y, w, h, r, fill, stroke, lw) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
}
function star(c, x, y, R, r, n, fill, rot = -Math.PI / 2) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fillStyle = fill; c.fill();
}
const INK = '#23203A';

// ---------- classic-style ----------
const DOT_POS = {
  1: [[50, 50]], 2: [[50, 28], [50, 72]], 3: [[28, 26], [50, 50], [72, 74]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]], 5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[32, 22], [68, 22], [32, 50], [68, 50], [32, 78], [68, 78]],
  7: [[24, 20], [50, 30], [76, 40], [32, 62], [68, 62], [32, 84], [68, 84]],
  8: [[32, 16], [68, 16], [32, 39], [68, 39], [32, 62], [68, 62], [32, 85], [68, 85]],
  9: [[24, 22], [50, 22], [76, 22], [24, 50], [50, 50], [76, 50], [24, 78], [50, 78], [76, 78]]
};
const DOT_COL = ['#2C6FB7', '#2E8B57', '#C8323C'];
function dots(c, n) {
  const r = n === 1 ? 26 : n <= 3 ? 15 : n <= 5 ? 13 : n <= 6 ? 12 : 10.5;
  DOT_POS[n].forEach(([x, y], i) => {
    const col = n === 1 ? DOT_COL[2] : DOT_COL[(i + n) % 3];
    circ(c, x, y, r, col);
    circ(c, x, y, r * 0.55, '#FBF6EA');
    circ(c, x, y, r * 0.28, col);
  });
}
function stick(c, x, y, h, col) {
  rrect(c, x - 5, y - h / 2, 10, h, 5, col);
  line(c, x - 4, y, x + 4, y, '#FBF6EA', 2.5);
}
function sticks(c, n) {
  if (n === 1) { // one tall stick with a leaf
    stick(c, 50, 54, 70, '#2E8B57');
    ell(c, 66, 26, 14, 7, -0.6, '#58B368');
    return;
  }
  const rows = n <= 3 ? [n] : n === 4 ? [2, 2] : n === 5 ? [2, 1, 2] : n === 6 ? [3, 3] : n === 7 ? [1, 3, 3] : n === 8 ? [4, 4] : [3, 3, 3];
  const H = 84 / rows.length;
  rows.forEach((k, ri) => {
    for (let i = 0; i < k; i++) {
      const x = 50 + (i - (k - 1) / 2) * (k === 4 ? 20 : 24);
      const col = (ri + i) % 3 === 1 && n > 3 ? '#C8323C' : '#2E8B57';
      stick(c, x, 8 + H * (ri + 0.5), H - 8, col);
    }
  });
}
function numeral(c, n) {
  c.fillStyle = INK;
  c.font = '700 64px "IBM Plex Mono", monospace';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(String(n), 50, 44);
  c.beginPath(); c.moveTo(18, 82); c.quadraticCurveTo(50, 70, 84, 84);
  c.strokeStyle = '#C8323C'; c.lineWidth = 8; c.lineCap = 'round'; c.stroke();
}
function wind(c, k) {
  circ(c, 50, 50, 38, null, '#2C6FB7', 4);
  const a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][k];
  poly(c, [50 + Math.cos(a) * 44, 50 + Math.sin(a) * 44, 50 + Math.cos(a + 0.35) * 30, 50 + Math.sin(a + 0.35) * 30, 50 + Math.cos(a - 0.35) * 30, 50 + Math.sin(a - 0.35) * 30], '#C8323C');
  c.fillStyle = INK;
  c.font = '700 44px "IBM Plex Mono", monospace';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('NESW'[k], 50, 53);
}
function gem(c, k) {
  if (k === 0) { poly(c, [50, 12, 82, 42, 50, 88, 18, 42], '#C8323C'); poly(c, [50, 12, 64, 42, 50, 88, 36, 42], '#E86A73'); line(c, 18, 42, 82, 42, '#8E1E28', 3); }
  else if (k === 1) { circ(c, 50, 50, 34, '#2E8B57'); circ(c, 50, 50, 22, '#58B368'); circ(c, 42, 42, 7, '#BDE8C4'); }
  else { rrect(c, 18, 18, 64, 64, 8, null, '#2C6FB7', 7); rrect(c, 32, 32, 36, 36, 4, null, '#2C6FB7', 5); }
}
const classic = {
  name: 'Classic', count: 34,
  label(k) {
    if (k < 9) return `${k + 1} dots`;
    if (k < 18) return `${k - 8} sticks`;
    if (k < 27) return `numeral ${k - 17}`;
    if (k < 31) return ['north', 'east', 'south', 'west'][k - 27] + ' wind';
    return ['red gem', 'green gem', 'blue frame'][k - 31];
  },
  draw(c, k) {
    if (k < 9) dots(c, k + 1);
    else if (k < 18) sticks(c, k - 8);
    else if (k < 27) numeral(c, k - 17);
    else if (k < 31) wind(c, k - 27);
    else gem(c, k - 31);
  }
};

// ---------- fruit ----------
const FRUIT = [
  ['apple', c => { circ(c, 38, 58, 26, '#D63A3A'); circ(c, 62, 58, 26, '#D63A3A'); circ(c, 50, 70, 24, '#D63A3A'); line(c, 50, 36, 53, 16, '#6B4226', 5); ell(c, 64, 22, 12, 6, -0.5, '#4E9F3D'); ell(c, 36, 50, 6, 10, 0.4, '#F08A8A'); }],
  ['pear', c => { circ(c, 50, 66, 26, '#A8C93A'); circ(c, 50, 38, 16, '#A8C93A'); poly(c, [34, 40, 66, 40, 74, 62, 26, 62], '#A8C93A'); line(c, 50, 24, 48, 10, '#6B4226', 5); ell(c, 42, 62, 5, 9, 0.3, '#D4E78A'); }],
  ['cherries', c => { c.beginPath(); c.moveTo(34, 62); c.quadraticCurveTo(40, 30, 58, 16); c.moveTo(66, 66); c.quadraticCurveTo(62, 36, 58, 16); c.strokeStyle = '#4E7F2A'; c.lineWidth = 4; c.stroke(); circ(c, 32, 70, 15, '#C2185B'); circ(c, 66, 74, 15, '#C2185B'); circ(c, 27, 65, 4, '#F48FB1'); circ(c, 61, 69, 4, '#F48FB1'); ell(c, 68, 18, 11, 5, -0.3, '#4E9F3D'); }],
  ['lemon', c => { ell(c, 50, 52, 34, 24, -0.35, '#F2C230'); circ(c, 19, 63, 5, '#F2C230'); circ(c, 81, 41, 5, '#F2C230'); ell(c, 42, 46, 10, 5, -0.35, '#FBE38A'); }],
  ['orange', c => { circ(c, 50, 54, 32, '#F28C28'); for (let i = 0; i < 6; i++) circ(c, 40 + (i % 3) * 10, 56 + Math.floor(i / 3) * 12, 1.8, '#C86A10'); ell(c, 60, 20, 12, 6, -0.4, '#4E9F3D'); circ(c, 50, 23, 4, '#6B4226'); }],
  ['grapes', c => { const g = '#7B3FA0'; [[38, 34], [52, 34], [66, 34], [44, 48], [58, 48], [72, 48], [36, 48], [50, 62], [64, 62], [44, 76], [58, 76], [51, 88]].slice(0, 11).forEach(([x, y]) => circ(c, x, y, 9, g)); line(c, 52, 24, 56, 10, '#6B4226', 4); ell(c, 66, 16, 10, 5, -0.3, '#4E9F3D'); }],
  ['strawberry', c => { c.beginPath(); c.moveTo(50, 88); c.bezierCurveTo(14, 60, 18, 26, 50, 30); c.bezierCurveTo(82, 26, 86, 60, 50, 88); c.fillStyle = '#E0303A'; c.fill(); for (let i = 0; i < 8; i++) circ(c, 36 + (i % 3) * 14, 44 + Math.floor(i / 3) * 14, 2.2, '#FFE38A'); poly(c, [50, 32, 34, 22, 44, 30, 50, 16, 56, 30, 66, 22], '#3E8E3A'); }],
  ['banana', c => { c.beginPath(); c.arc(62, 30, 46, 1.75, 3.05); c.strokeStyle = '#F2C230'; c.lineWidth = 18; c.lineCap = 'round'; c.stroke(); c.beginPath(); c.arc(62, 30, 46, 2.3, 2.9); c.strokeStyle = '#FBE38A'; c.lineWidth = 5; c.stroke(); circ(c, 54, 75, 4, '#6B4226'); circ(c, 17, 30, 4, '#6B4226'); }],
  ['watermelon', c => { c.beginPath(); c.arc(50, 36, 40, 0.15, Math.PI - 0.15); c.closePath(); c.fillStyle = '#3E8E3A'; c.fill(); c.beginPath(); c.arc(50, 36, 33, 0.15, Math.PI - 0.15); c.closePath(); c.fillStyle = '#EF4D5A'; c.fill(); [[36, 48], [50, 56], [64, 48], [44, 64], [58, 64]].forEach(([x, y]) => ell(c, x, y, 2.5, 4, 0, INK)); }],
  ['peach', c => { circ(c, 50, 56, 30, '#F6A27A'); c.beginPath(); c.moveTo(50, 28); c.quadraticCurveTo(38, 54, 50, 84); c.strokeStyle = '#D9774E'; c.lineWidth = 3; c.stroke(); ell(c, 64, 24, 12, 6, -0.5, '#4E9F3D'); ell(c, 64, 52, 8, 12, 0, '#F9C2A3'); }],
  ['kiwi', c => { circ(c, 50, 50, 36, '#8B6A3E'); circ(c, 50, 50, 31, '#7CB342'); circ(c, 50, 50, 11, '#F1F0C8'); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; ell(c, 50 + Math.cos(a) * 18, 50 + Math.sin(a) * 18, 2, 3.5, a, INK); } }],
  ['pineapple', c => { ell(c, 50, 62, 22, 28, 0, '#E9A23B'); c.save(); c.beginPath(); c.ellipse(50, 62, 22, 28, 0, 0, TAU); c.clip(); for (let i = -4; i < 5; i++) { line(c, 30 + i * 9, 34, 70 + i * 9, 92, '#B8741A', 2.5); line(c, 70 + i * 9, 34, 30 + i * 9, 92, '#B8741A', 2.5); } c.restore(); poly(c, [50, 36, 36, 12, 46, 26, 50, 6, 54, 26, 64, 12], '#3E8E3A'); }],
  ['blueberries', c => { [[36, 40], [62, 44], [46, 66]].forEach(([x, y]) => { circ(c, x, y, 17, '#3F51B5'); star(c, x, y - 4, 6, 2.5, 5, '#1A237E'); circ(c, x - 7, y + 4, 3.5, '#7986CB'); }); }],
  ['avocado', c => { c.beginPath(); c.moveTo(50, 12); c.bezierCurveTo(78, 14, 84, 88, 50, 90); c.bezierCurveTo(16, 88, 22, 14, 50, 12); c.fillStyle = '#3B6B2A'; c.fill(); c.beginPath(); c.moveTo(50, 20); c.bezierCurveTo(72, 22, 76, 82, 50, 82); c.bezierCurveTo(24, 82, 28, 22, 50, 20); c.fillStyle = '#C5E17A'; c.fill(); circ(c, 50, 60, 14, '#8B5A2B'); }],
  ['coconut', c => { circ(c, 50, 52, 34, '#7A4E2D'); circ(c, 50, 52, 26, '#FFFDF5', '#E8DCC0', 2); circ(c, 50, 52, 16, '#EFE6D0'); [[40, 40], [60, 40], [50, 58]].forEach(([x, y]) => circ(c, x, y, 3.5, '#7A4E2D')); }],
  ['plum', c => { ell(c, 50, 56, 28, 32, 0.2, '#5E2A84'); ell(c, 40, 48, 6, 12, 0.3, '#9C64C4'); line(c, 52, 24, 56, 10, '#6B4226', 4); }]
];
const fruit = { name: 'Fruit', count: FRUIT.length, label: k => FRUIT[k][0], draw: (c, k) => FRUIT[k][1](c) };

// ---------- space ----------
const SPACE = [
  ['ringed planet', c => { c.save(); c.translate(50, 50); c.rotate(-0.35); ell(c, 0, 0, 44, 12, 0, null, '#C98B3A', 5); c.restore(); circ(c, 50, 50, 24, '#E9A23B'); ell(c, 50, 44, 18, 4, -0.1, '#F5C66E'); c.save(); c.beginPath(); c.rect(0, 50, 100, 50); c.clip(); c.translate(50, 50); c.rotate(-0.35); ell(c, 0, 0, 44, 12, 0, null, '#C98B3A', 5); c.restore(); }],
  ['moon', c => { c.beginPath(); c.arc(50, 50, 34, 0.9, TAU - 0.9 + 0.0001); c.arc(64, 40, 26, -1.3, 2.4, true); c.closePath(); c.fillStyle = '#E2B93B'; c.fill(); circ(c, 34, 58, 4, '#C99A20'); circ(c, 40, 74, 3, '#C99A20'); }],
  ['star', c => { star(c, 50, 54, 40, 17, 5, '#F2B705'); star(c, 50, 54, 22, 9, 5, '#FBD85D'); }],
  ['rocket', c => { poly(c, [36, 62, 22, 82, 38, 76], '#D63A3A'); poly(c, [64, 62, 78, 82, 62, 76], '#D63A3A'); ell(c, 50, 50, 15, 34, 0, '#E9EEF5', '#5A6B85', 2.5); c.beginPath(); c.moveTo(36, 30); c.quadraticCurveTo(50, 4, 64, 30); c.fillStyle = '#D63A3A'; c.fill(); circ(c, 50, 44, 7, '#3B82C4', '#5A6B85', 2.5); poly(c, [42, 82, 50, 98, 58, 82], '#F28C28'); }],
  ['comet', c => { line(c, 66, 34, 16, 84, '#9CC7EE', 8); line(c, 72, 40, 34, 90, '#C7E1F7', 5); line(c, 60, 28, 12, 62, '#C7E1F7', 5); circ(c, 70, 32, 15, '#3B82C4'); circ(c, 66, 28, 5, '#C7E1F7'); }],
  ['flying saucer', c => { ell(c, 50, 42, 18, 16, 0, '#7CD4A8', '#2E8B57', 2.5); ell(c, 50, 56, 42, 13, 0, '#8D99AE'); ell(c, 50, 52, 42, 9, 0, '#B8C2D0'); [26, 42, 58, 74].forEach(x => circ(c, x, 58, 3.5, '#F2B705')); line(c, 36, 70, 30, 84, '#F2B705', 3); line(c, 64, 70, 70, 84, '#F2B705', 3); }],
  ['space helmet', c => { circ(c, 50, 52, 36, '#E9EEF5', '#5A6B85', 3); rrect(c, 26, 36, 48, 32, 14, '#24345C'); ell(c, 38, 46, 7, 4, -0.4, '#7FA6D9'); rrect(c, 34, 86, 32, 8, 3, '#8D99AE'); }],
  ['satellite', c => { rrect(c, 6, 38, 28, 24, 3, '#3B82C4', '#1F4E86', 2); rrect(c, 66, 38, 28, 24, 3, '#3B82C4', '#1F4E86', 2); line(c, 34, 50, 66, 50, '#5A6B85', 4); rrect(c, 40, 36, 20, 28, 4, '#C7CDD6', '#5A6B85', 2.5); c.beginPath(); c.arc(50, 30, 12, Math.PI, 0); c.fillStyle = '#8D99AE'; c.fill(); line(c, 50, 30, 50, 14, '#5A6B85', 3); }],
  ['galaxy', c => { c.beginPath(); for (let t = 0; t < 14; t += 0.2) { const r = 3 + t * 2.6, a = t * 0.7; c.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r * 0.7); } c.strokeStyle = '#7B3FA0'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); c.beginPath(); for (let t = 0; t < 14; t += 0.2) { const r = 3 + t * 2.6, a = t * 0.7 + Math.PI; c.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r * 0.7); } c.strokeStyle = '#C06DD8'; c.stroke(); circ(c, 50, 50, 7, '#F2B705'); }],
  ['earth', c => { circ(c, 50, 50, 36, '#3B82C4'); c.save(); c.beginPath(); c.arc(50, 50, 36, 0, TAU); c.clip(); ell(c, 36, 38, 16, 12, 0.5, '#4E9F3D'); ell(c, 62, 64, 18, 10, -0.4, '#4E9F3D'); ell(c, 70, 30, 8, 6, 0, '#4E9F3D'); c.restore(); ell(c, 50, 14, 14, 4, 0, '#F4F7FB'); }],
  ['alien', c => { c.beginPath(); c.moveTo(50, 14); c.bezierCurveTo(90, 14, 84, 62, 50, 88); c.bezierCurveTo(16, 62, 10, 14, 50, 14); c.fillStyle = '#6CC24A'; c.fill(); ell(c, 36, 46, 11, 7, 0.6, INK); ell(c, 64, 46, 11, 7, -0.6, INK); line(c, 44, 70, 56, 70, '#2E6B1F', 3); }],
  ['meteor', c => { line(c, 30, 30, 8, 8, '#F28C28', 7); line(c, 40, 26, 24, 6, '#F2B705', 5); line(c, 26, 40, 6, 24, '#F2B705', 5); poly(c, [36, 40, 58, 28, 82, 40, 88, 64, 70, 86, 44, 82, 30, 62], '#8B6A3E'); circ(c, 58, 50, 7, '#6B4F2A'); circ(c, 72, 68, 5, '#6B4F2A'); circ(c, 48, 70, 4, '#6B4F2A'); }],
  ['sun', c => { for (let i = 0; i < 12; i++) { const a = i * TAU / 12; poly(c, [50 + Math.cos(a) * 44, 50 + Math.sin(a) * 44, 50 + Math.cos(a + 0.18) * 28, 50 + Math.sin(a + 0.18) * 28, 50 + Math.cos(a - 0.18) * 28, 50 + Math.sin(a - 0.18) * 28], '#F28C28'); } circ(c, 50, 50, 26, '#F2B705'); }],
  ['telescope', c => { c.save(); c.translate(48, 42); c.rotate(-0.5); rrect(c, -36, -9, 64, 18, 4, '#24345C'); rrect(c, 22, -12, 14, 24, 3, '#3B82C4'); rrect(c, -42, -6, 8, 12, 2, '#5A6B85'); c.restore(); line(c, 50, 50, 30, 90, '#6B4226', 4); line(c, 50, 50, 70, 90, '#6B4226', 4); line(c, 50, 50, 50, 92, '#6B4226', 4); }],
  ['constellation', c => { const p = [[18, 70], [34, 44], [54, 52], [70, 26], [84, 46]]; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = '#5A6B85'; c.lineWidth = 2.5; c.stroke(); p.forEach(([x, y], i) => star(c, x, y, i === 3 ? 11 : 8, i === 3 ? 4.5 : 3.2, 4, '#24345C', 0)); }],
  ['black hole', c => { ell(c, 50, 50, 42, 14, -0.25, null, '#F28C28', 6); circ(c, 50, 50, 22, '#14101F'); circ(c, 50, 50, 25, null, '#F2B705', 3); }]
];
const space = { name: 'Space', count: SPACE.length, label: k => SPACE[k][0], draw: (c, k) => SPACE[k][1](c) };

// ---------- pets ----------
const eyes = (c, y, dx, r = 4.5) => { circ(c, 50 - dx, y, r, INK); circ(c, 50 + dx, y, r, INK); };
const PETS = [
  ['cat', c => { poly(c, [22, 40, 26, 10, 46, 28], '#F28C28'); poly(c, [78, 40, 74, 10, 54, 28], '#F28C28'); circ(c, 50, 54, 32, '#F28C28'); poly(c, [27, 34, 28, 18, 40, 29], '#F9C2A3'); poly(c, [73, 34, 72, 18, 60, 29], '#F9C2A3'); eyes(c, 50, 13); poly(c, [45, 60, 55, 60, 50, 66], '#D9477A'); line(c, 18, 62, 36, 64, INK, 2); line(c, 82, 62, 64, 64, INK, 2); line(c, 18, 70, 36, 68, INK, 2); line(c, 82, 70, 64, 68, INK, 2); }],
  ['dog', c => { circ(c, 50, 52, 30, '#B07A45'); ell(c, 22, 50, 10, 22, 0.3, '#6B4226'); ell(c, 78, 50, 10, 22, -0.3, '#6B4226'); ell(c, 50, 66, 16, 12, 0, '#E3C49A'); eyes(c, 46, 11); ell(c, 50, 60, 6, 4.5, 0, INK); ell(c, 50, 74, 5, 6, 0, '#D9477A'); }],
  ['rabbit', c => { ell(c, 38, 26, 8, 22, -0.15, '#A7A9BE'); ell(c, 62, 26, 8, 22, 0.15, '#A7A9BE'); ell(c, 38, 26, 4, 15, -0.15, '#F4A6C0'); ell(c, 62, 26, 4, 15, 0.15, '#F4A6C0'); circ(c, 50, 62, 26, '#A7A9BE'); eyes(c, 58, 10, 4); ell(c, 50, 68, 4, 3, 0, '#D9477A'); }],
  ['hamster', c => { circ(c, 32, 32, 9, '#C98B3A'); circ(c, 68, 32, 9, '#C98B3A'); ell(c, 50, 56, 36, 30, 0, '#E9A23B'); ell(c, 50, 66, 22, 16, 0, '#FBE3B0'); eyes(c, 48, 13, 4); circ(c, 50, 58, 3, '#D9477A'); circ(c, 28, 62, 6, '#F4A6C0'); circ(c, 72, 62, 6, '#F4A6C0'); }],
  ['fish', c => { poly(c, [70, 50, 92, 30, 92, 70], '#2C8FD6'); ell(c, 46, 50, 32, 22, 0, '#3BA7E8'); poly(c, [40, 30, 52, 16, 58, 32], '#2C8FD6'); circ(c, 28, 46, 5, INK); c.beginPath(); c.arc(46, 50, 14, -0.9, 0.9); c.strokeStyle = '#2C8FD6'; c.lineWidth = 3; c.stroke(); }],
  ['bird', c => { circ(c, 48, 54, 30, '#F2C230'); ell(c, 54, 60, 16, 10, -0.4, '#E0A800'); poly(c, [76, 46, 92, 52, 76, 58], '#F28C28'); circ(c, 62, 44, 4.5, INK); line(c, 40, 84, 38, 94, '#F28C28', 3); line(c, 54, 84, 56, 94, '#F28C28', 3); }],
  ['turtle', c => { circ(c, 84, 60, 9, '#7CB342'); ell(c, 26, 78, 8, 5, 0, '#7CB342'); ell(c, 70, 80, 8, 5, 0, '#7CB342'); c.beginPath(); c.ellipse(48, 66, 34, 30, 0, Math.PI, 0); c.fillStyle = '#3E8E3A'; c.fill(); rrect(c, 14, 64, 68, 8, 4, '#2E6B1F'); poly(c, [48, 42, 60, 50, 56, 62, 40, 62, 36, 50], '#7CB342'); circ(c, 87, 58, 2.5, INK); }],
  ['frog', c => { circ(c, 32, 34, 13, '#8BC34A'); circ(c, 68, 34, 13, '#8BC34A'); ell(c, 50, 60, 38, 26, 0, '#8BC34A'); circ(c, 32, 34, 6, INK); circ(c, 68, 34, 6, INK); c.beginPath(); c.arc(50, 58, 20, 0.3, Math.PI - 0.3); c.strokeStyle = '#33691E'; c.lineWidth = 3.5; c.stroke(); circ(c, 30, 66, 5, '#F4A6C0'); circ(c, 70, 66, 5, '#F4A6C0'); }],
  ['mouse', c => { circ(c, 26, 32, 17, '#8D8FA3'); circ(c, 74, 32, 17, '#8D8FA3'); circ(c, 26, 32, 10, '#F4A6C0'); circ(c, 74, 32, 10, '#F4A6C0'); ell(c, 50, 60, 26, 24, 0, '#A7A9BE'); eyes(c, 54, 10, 4); circ(c, 50, 70, 4.5, '#D9477A'); }],
  ['parrot', c => { ell(c, 48, 56, 22, 32, 0.2, '#D63A3A'); ell(c, 40, 64, 10, 20, 0.4, '#3B82C4'); ell(c, 44, 70, 6, 14, 0.4, '#F2C230'); c.beginPath(); c.moveTo(64, 30); c.quadraticCurveTo(84, 30, 76, 52); c.quadraticCurveTo(70, 40, 64, 40); c.fillStyle = '#F2B705'; c.fill(); circ(c, 56, 34, 4, INK); poly(c, [40, 86, 34, 98, 50, 90], '#3B82C4'); }],
  ['paw print', c => { ell(c, 50, 64, 22, 18, 0, '#7B3FA0'); ell(c, 26, 40, 8, 10, -0.3, '#7B3FA0'); ell(c, 42, 26, 8, 11, -0.1, '#7B3FA0'); ell(c, 58, 26, 8, 11, 0.1, '#7B3FA0'); ell(c, 74, 40, 8, 10, 0.3, '#7B3FA0'); }],
  ['bone', c => { c.save(); c.translate(50, 50); c.rotate(-0.6); rrect(c, -28, -9, 56, 18, 6, '#FFFDF5', '#8D7A5A', 3); [[-30, -10], [-30, 10], [30, -10], [30, 10]].forEach(([x, y]) => circ(c, x, y, 11, '#FFFDF5', '#8D7A5A', 3)); rrect(c, -27, -7, 54, 14, 5, '#FFFDF5'); c.restore(); }],
  ['pig', c => { poly(c, [24, 36, 26, 14, 44, 28], '#F48FB1'); poly(c, [76, 36, 74, 14, 56, 28], '#F48FB1'); circ(c, 50, 54, 32, '#F8A5C2'); ell(c, 50, 64, 14, 10, 0, '#F06292'); circ(c, 45, 64, 3, '#8E2453'); circ(c, 55, 64, 3, '#8E2453'); eyes(c, 46, 14, 4); }],
  ['owl', c => { poly(c, [24, 30, 30, 14, 40, 28], '#8B5A2B'); poly(c, [76, 30, 70, 14, 60, 28], '#8B5A2B'); ell(c, 50, 58, 30, 36, 0, '#8B5A2B'); ell(c, 50, 70, 18, 20, 0, '#D9B88A'); circ(c, 38, 42, 12, '#FFF6D8'); circ(c, 62, 42, 12, '#FFF6D8'); circ(c, 38, 42, 6, INK); circ(c, 62, 42, 6, INK); poly(c, [46, 52, 54, 52, 50, 60], '#F2B705'); }],
  ['snail', c => { ell(c, 50, 80, 42, 9, 0, '#9CB089'); line(c, 82, 72, 88, 52, '#9CB089', 4); line(c, 76, 72, 78, 54, '#9CB089', 4); circ(c, 88, 50, 3, INK); circ(c, 78, 52, 3, INK); circ(c, 44, 54, 26, '#E9A23B'); c.beginPath(); for (let t = 0; t < 12; t += 0.2) { const r = t * 2; c.lineTo(44 + Math.cos(t) * r, 54 + Math.sin(t) * r); } c.strokeStyle = '#A8611C'; c.lineWidth = 3.5; c.stroke(); }],
  ['hedgehog', c => { c.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI + i * Math.PI / 12, r = i % 2 ? 26 : 40; c.lineTo(46 + Math.cos(a) * r, 66 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#6B4226'; c.fill(); ell(c, 70, 62, 20, 14, 0.2, '#E3C49A'); circ(c, 88, 62, 4.5, INK); circ(c, 72, 56, 3.5, INK); rrect(c, 12, 64, 74, 10, 5, '#E3C49A'); }]
];
const pets = { name: 'Pets', count: PETS.length, label: k => PETS[k][0], draw: (c, k) => PETS[k][1](c) };

export const SETS = { classic, fruit, space, pets };
export const SET_ORDER = ['classic', 'fruit', 'space', 'pets'];
