// Layouts, the "free tile" rule, solvable deals and a small solver for hints.
// Coordinates are in half tiles: a tile at (x, y, z) covers x..x+2 and y..y+2 on layer z.

function rows(z, widths, y0, cx = 10) {
  const out = [];
  widths.forEach((w, r) => { for (let i = 0; i < w; i++) out.push({ x: cx - w + 2 * i, y: y0 + 2 * r, z }); });
  return out;
}
function block(z, xs, ys) {
  const out = [];
  for (const y of ys) for (const x of xs) out.push({ x, y, z });
  return out;
}
function wings(z, widths, r0, body) {
  const out = [];
  widths.forEach((w, r) => {
    const y = 2 * (r0 + r);
    for (let i = 0; i < w; i++) { out.push({ x: 8 - 2 * w + 2 * i, y, z }); out.push({ x: 12 + 2 * i, y, z }); }
  });
  for (const r of body) out.push({ x: 9, y: 2 * r, z });
  return out;
}

export const LAYOUTS = [
  { id: 'garden', name: 'Garden', tiles: [...rows(0, [6, 8, 8, 8, 8, 6], 0), ...rows(1, [4, 6, 6, 4], 2), ...rows(2, [2, 4, 2], 3), ...rows(3, [2], 5)] },
  { id: 'lantern', name: 'Lantern', tiles: [...rows(0, [4, 6, 8, 8, 8, 8, 6, 4], 0), ...rows(1, [2, 4, 6, 6, 4, 2], 2), ...rows(2, [2, 4, 4, 2], 4), ...rows(3, [2, 2], 6)] },
  { id: 'bridge', name: 'Bridge', tiles: [...rows(0, [6, 10, 10, 10, 6], 0), ...block(1, [0, 2, 4], [2, 4, 6]), ...block(1, [14, 16, 18], [2, 4, 6]), ...block(1, [6, 8, 10, 12], [4]), ...block(2, [1, 3], [3, 5]), ...block(2, [15, 17], [3, 5]), ...block(3, [2], [4]), ...block(3, [16], [4])] },
  { id: 'butterfly', name: 'Butterfly', tiles: [...wings(0, [3, 4, 4, 3, 3, 4, 4, 3], 0, [1, 2, 3, 4, 5, 6]), ...wings(1, [2, 3, 2, 2, 3, 2], 1, [2, 3, 4, 5]), ...wings(2, [1, 2, 2, 1], 2, [])] },
  { id: 'hills', name: 'Hills', tiles: [...block(0, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [0, 2, 4, 6, 8]), ...block(1, [1, 3, 5], [1, 3, 5]), ...block(1, [13, 15, 17], [1, 3, 5]), ...block(1, [8, 10], [3, 5]), ...block(2, [2, 4], [2, 4]), ...block(2, [14, 16], [2, 4]), ...block(3, [3], [3]), ...block(3, [15], [3])] }
];

/** Tiles with their neighbours: left, right (same layer) and above (the layer on top). */
export function prepare(layout) {
  const T = layout.tiles.map((t, i) => ({ ...t, i, left: [], right: [], above: [], below: [] }));
  for (const a of T) for (const b of T) {
    if (a === b) continue;
    if (a.z === b.z && Math.abs(a.y - b.y) < 2) {
      if (b.x === a.x - 2) a.left.push(b.i);
      if (b.x === a.x + 2) a.right.push(b.i);
    }
    if (b.z === a.z + 1 && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2) { a.above.push(b.i); b.below.push(a.i); }
  }
  // draw order: lower layers first, then top to bottom, left to right
  const order = T.map(t => t.i).sort((p, q) => T[p].z - T[q].z || T[p].y - T[q].y || T[p].x - T[q].x);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxZ = 0;
  for (const t of T) { minX = Math.min(minX, t.x); maxX = Math.max(maxX, t.x + 2); minY = Math.min(minY, t.y); maxY = Math.max(maxY, t.y + 2); maxZ = Math.max(maxZ, t.z); }
  return { T, order, box: { minX, maxX, minY, maxY, maxZ } };
}

export function isFree(T, alive, i) {
  if (!alive[i]) return false;
  const t = T[i];
  for (const j of t.above) if (alive[j]) return false;
  let l = true, r = true;
  for (const j of t.left) if (alive[j]) { l = false; break; }
  if (l) return true;
  for (const j of t.right) if (alive[j]) { r = false; break; }
  return r;
}

/** One pair-kind per pair: k kinds, used as evenly as possible (4 of each where it can). */
export function kindPairs(nPairs, setCount, rng) {
  const k = Math.min(setCount, Math.ceil(nPairs / 2));
  const kinds = rng.shuffle([...Array(setCount).keys()]).slice(0, k);
  const out = [];
  for (let i = 0; i < nPairs; i++) out.push(kinds[i % k]);
  return out;
}

/**
 * Deal kinds onto the tiles in `idx` so the board can always be cleared: we take pairs of
 * free tiles away from the full stack until it is empty, then give each pair one kind.
 * That removal order is a solution. Returns an array of kinds by tile, or null.
 */
export function deal(T, idx, pairs, rng) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const alive = new Uint8Array(T.length);
    for (const i of idx) alive[i] = 1;
    const order = [];
    let left = idx.length;
    while (left > 0) {
      const free = idx.filter(i => isFree(T, alive, i));
      if (free.length < 2) break;
      const a = weighted(free, T, rng);
      const rest = free.filter(i => i !== a);
      const b = weighted(rest, T, rng);
      alive[a] = 0; alive[b] = 0; left -= 2;
      order.push([a, b]);
    }
    if (left > 0) continue;
    const ks = rng.shuffle(pairs);
    const kinds = new Int16Array(T.length).fill(-1);
    order.forEach(([a, b], n) => { kinds[a] = ks[n]; kinds[b] = ks[n]; });
    return kinds;
  }
  return null;
}
function weighted(list, T, rng) { // higher tiles first, so tall stacks do not strand a tile
  let tot = 0;
  for (const i of list) tot += (T[i].z + 1) * (T[i].z + 1);
  let r = rng.next() * tot;
  for (const i of list) { r -= (T[i].z + 1) * (T[i].z + 1); if (r <= 0) return i; }
  return list[list.length - 1];
}

/** Every matching pair of free tiles right now. */
export function freePairs(T, alive, kinds) {
  const byKind = new Map();
  for (let i = 0; i < T.length; i++) if (isFree(T, alive, i)) {
    const k = kinds[i];
    if (!byKind.has(k)) byKind.set(k, []);
    byKind.get(k).push(i);
  }
  const out = [];
  for (const list of byKind.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) out.push([list[a], list[b]]);
  return out;
}

/**
 * Look for a way to clear the board from here (bounded). Returns the first pair of a
 * solution, or null if none was found within the budget.
 */
export function solveFirst(T, alive0, kinds, budget = 6000) {
  const alive = Uint8Array.from(alive0);
  const seen = new Set();
  let nodes = 0;
  const total = new Map();
  for (let i = 0; i < T.length; i++) if (alive[i]) total.set(kinds[i], (total.get(kinds[i]) || 0) + 1);
  function moves() {
    const ps = freePairs(T, alive, kinds);
    // a kind whose every remaining tile is free can be cleared safely in any order
    const free = new Map();
    for (const [a, b] of ps) { free.set(kinds[a], (free.get(kinds[a]) || new Set()).add(a).add(b)); }
    for (const [k, s] of free) if (s.size === total.get(k)) { const [a, b] = [...s]; return [[a, b]]; }
    const score = ([a, b]) => T[a].below.length + T[b].below.length + T[a].z + T[b].z + (T[a].left.length + T[a].right.length + T[b].left.length + T[b].right.length) * 0.5;
    return ps.sort((p, q) => score(q) - score(p));
  }
  function dfs(left) {
    if (left === 0) return true;
    if (++nodes > budget) return false;
    let key = '';
    for (let i = 0; i < alive.length; i++) key += alive[i];
    if (seen.has(key)) return false;
    seen.add(key);
    for (const [a, b] of moves()) {
      alive[a] = 0; alive[b] = 0;
      const k = kinds[a];
      total.set(k, total.get(k) - 2);
      const ok = dfs(left - 2);
      alive[a] = 1; alive[b] = 1;
      total.set(k, total.get(k) + 2);
      if (ok) { path.push([a, b]); return true; }
      if (nodes > budget) return false;
    }
    return false;
  }
  const path = [];
  let left = 0;
  for (let i = 0; i < alive.length; i++) left += alive[i];
  if (!dfs(left)) return null;
  return path[path.length - 1];
}
