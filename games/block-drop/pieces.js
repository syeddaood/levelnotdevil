// The piece set: each family is drawn once; its turns are made by rotate().
// `w` is how often the family turns up; it is shared out among its turns.

export const COLORS = ['#63DEF7', '#FF4A86', '#FFD84D', '#3EF0C0', '#B388FF', '#FF8C42', '#9BE564', '#8A84A3'];
export const STONE = 7; // the grey of the daily board's starting blocks

const FAMILIES = [
  { rows: ['#'], w: 1.4, color: 2 },
  { rows: ['##'], w: 2.6, color: 0 },
  { rows: ['###'], w: 2.6, color: 3 },
  { rows: ['##', '#.'], w: 3, color: 1 },
  { rows: ['####'], w: 1.8, color: 4 },
  { rows: ['##', '##'], w: 2.6, color: 2 },
  { rows: ['###', '.#.'], w: 2, color: 5 },
  { rows: ['.##', '##.'], w: 1.4, color: 6 },
  { rows: ['##.', '.##'], w: 1.4, color: 6 },
  { rows: ['###', '#..'], w: 1.8, color: 0 },
  { rows: ['###', '..#'], w: 1.8, color: 1 },
  { rows: ['#####'], w: 0.9, color: 3 },
  { rows: ['###', '#..', '#..'], w: 1.2, color: 4 },
  { rows: ['###', '###'], w: 1, color: 5 },
  { rows: ['###', '###', '###'], w: 0.8, color: 2 }
];

const norm = cells => {
  const r0 = Math.min(...cells.map(c => c[0])), c0 = Math.min(...cells.map(c => c[1]));
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
const rotate = cells => norm(cells.map(([r, c]) => [c, -r]));
const key = cells => cells.map(c => c.join(',')).join(';');

export const PIECES = [];
for (const f of FAMILIES) {
  let cells = norm(f.rows.flatMap((row, r) => [...row].map((ch, c) => (ch === '#' ? [r, c] : null)).filter(Boolean)));
  const turns = [];
  for (let i = 0; i < 4; i++) {
    if (!turns.some(t => key(t) === key(cells))) turns.push(cells);
    cells = rotate(cells);
  }
  for (const t of turns) {
    PIECES.push({
      cells: t,
      h: Math.max(...t.map(c => c[0])) + 1,
      w: Math.max(...t.map(c => c[1])) + 1,
      color: f.color,
      weight: f.w / turns.length
    });
  }
}
const TOTAL = PIECES.reduce((s, p) => s + p.weight, 0);

/** A random piece index, using `rand` (an sdk.rng). */
export function pickPiece(rand) {
  let x = rand.next() * TOTAL;
  for (let i = 0; i < PIECES.length; i++) { x -= PIECES[i].weight; if (x <= 0) return i; }
  return PIECES.length - 1;
}
