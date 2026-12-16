// Bounded solvers, used to deal only winnable games in Easy mode and for the daily deal.
// Each is a generator: it yields now and then so the game can spread the work over many
// short slices, and it returns true (a win was found) or false (no win, or out of budget).
// Every solver only uses legal moves, so "true" always means the deal can be won.
// They count nodes, not time, so the same deal gives the same answer on every device.
import { isUp, cid } from './rules.js';

const SLICE = 400;

export function* solve(g, budget = 60000, out = null) {
  const f = g.V.fam;
  if (f === 'klondike') return yield* klondike(g, budget, out);
  if (f === 'freecell') return yield* freecell(g, budget, out);
  if (f === 'pyramid') return yield* pyramid(g, budget);
  if (f === 'tripeaks') return yield* tripeaks(g, budget);
  return false;
}

const SU = id => Math.floor(id / 13) % 4, RK = id => (id % 13) + 1;
const RED = id => { const s = SU(id); return s === 1 || s === 2; };

// ---------- Klondike ----------
function* klondike(g, budget, out) {
  const p = g.st.p, draw = g.V.draw;
  const root = {
    cols: [], down: [], found: [0, 0, 0, 0],
    talon: [...p[1].map(cid), ...p[0].slice().reverse().map(cid)], w: p[1].length
  };
  for (let t = 6; t < 13; t++) {
    const a = p[t];
    root.cols.push(a.map(cid));
    root.down.push(a.filter(v => !isUp(v)).length);
  }
  for (let f = 2; f < 6; f++) for (const v of p[f]) root.found[SU(cid(v))] = Math.max(root.found[SU(cid(v))], RK(cid(v)));
  const fits = (st, id) => st.found[SU(id)] === RK(id) - 1;
  const onto = (col, id) => {
    if (!col.length) return RK(id) === 13;
    const t = col[col.length - 1];
    return RK(t) === RK(id) + 1 && RED(t) !== RED(id);
  };
  const clone = st => ({ cols: st.cols.map(c => c.slice()), down: st.down.slice(), found: st.found.slice(), talon: st.talon.slice(), w: st.w });
  const safe = (st, id) => {
    const r = RK(id);
    if (r <= 2) return true;
    const opp = RED(id) ? [0, 3] : [1, 2];
    return st.found[opp[0]] >= r - 1 && st.found[opp[1]] >= r - 1;
  };
  const auto = st => {
    let moved = true;
    while (moved) {
      moved = false;
      for (let i = 0; i < 7; i++) {
        const c = st.cols[i];
        if (!c.length) continue;
        const id = c[c.length - 1];
        if (fits(st, id) && safe(st, id)) {
          st.found[SU(id)]++;
          c.pop();
          settle(st, i);
          moved = true;
        }
      }
    }
  };
  // fix down count after removing cards: the new top is turned over
  const settle = (st, i) => { const c = st.cols[i]; if (st.down[i] >= c.length) st.down[i] = Math.max(0, c.length - 1); };
  const reach = st => {
    const n = st.talon.length, out = [];
    if (!n) return out;
    if (draw === 1) { for (let k = 0; k < n; k++) out.push(k); return out; }
    const seen = new Set();
    let w = Math.min(st.w, n);
    if (w > 0) seen.add(w);
    for (let guard = 0; guard < 200; guard++) {
      w = w >= n ? 0 : Math.min(n, w + draw);
      if (w === 0) continue;
      if (seen.has(w)) break;
      seen.add(w);
    }
    for (const x of seen) out.push(x - 1);
    return out;
  };
  const key = st => {
    const cs = st.cols.map((c, i) => String.fromCharCode(48 + st.down[i], ...c.map(x => x + 64))).sort().join('|');
    return cs + '#' + st.found.join('') + '#' + String.fromCharCode(...st.talon.map(x => x + 64)) + (draw === 1 ? '' : '#' + st.w);
  };
  const won = st => {
    if (st.talon.length) return false;
    for (let i = 0; i < 7; i++) if (st.down[i] > 0) return false;
    return true;
  };
  const kingWaiting = st => st.talon.some(x => RK(x) === 13) || st.cols.some((c, i) => st.down[i] > 0 && RK(c[st.down[i]]) === 13);
  const gen = st => {
    const ms = [];
    const firstEmpty = st.cols.findIndex(c => !c.length);
    // tableau: whole face-up runs that reveal, to foundation that reveal
    for (let i = 0; i < 7; i++) {
      const c = st.cols[i];
      if (!c.length) continue;
      const d = st.down[i];
      const topId = c[c.length - 1];
      if (fits(st, topId) && d > 0 && d === c.length - 1) ms.push([90 + d, 'tf', i]);
      const run = c[d];
      for (let t = 0; t < 7; t++) {
        if (t === i) continue;
        const tc = st.cols[t];
        if (!tc.length && t !== firstEmpty) continue;
        if (!onto(tc, run)) continue;
        if (d > 0) ms.push([80 + d, 'tt', i, d, t]);
        else if (tc.length && kingWaiting(st)) ms.push([20, 'tt', i, d, t]);
      }
      // part of a run to free a card for the foundation
      for (let k = d + 1; k < c.length; k++) {
        if (!fits(st, c[k - 1])) continue;
        for (let t = 0; t < 7; t++) if (t !== i && st.cols[t].length && onto(st.cols[t], c[k])) { ms.push([60, 'tt', i, k, t]); break; }
      }
      if (fits(st, topId) && !(d > 0 && d === c.length - 1)) ms.push([50, 'tf', i]);
    }
    for (const k of reach(st)) {
      const id = st.talon[k];
      if (fits(st, id)) ms.push([70, 'wf', k]);
      for (let t = 0; t < 7; t++) {
        const tc = st.cols[t];
        if (!tc.length && t !== firstEmpty) continue;
        if (onto(tc, id)) ms.push([tc.length ? 65 : 40, 'wt', k, t]);
      }
    }
    ms.sort((a, b) => b[0] - a[0]);
    return ms;
  };
  const apply = (st, m) => {
    const n = clone(st);
    switch (m[1]) {
      case 'tf': { const i = m[2]; const id = n.cols[i].pop(); n.found[SU(id)]++; settle(n, i); break; }
      case 'tt': { const [, , i, k, t] = m; const moved = n.cols[i].splice(k); n.cols[t].push(...moved); settle(n, i); break; }
      case 'wf': { const id = n.talon.splice(m[2], 1)[0]; n.found[SU(id)]++; n.w = m[2]; break; }
      case 'wt': { const id = n.talon.splice(m[2], 1)[0]; n.cols[m[3]].push(id); n.w = m[2]; break; }
    }
    return n;
  };
  return yield* dfs(root, { auto, won, key, gen, apply }, budget, out);
}

function* dfs(root, { auto, won, key, gen, apply }, budget, out) {
  const seen = new Set();
  const stack = [{ st: root, ms: null, k: 0 }];
  let nodes = 0;
  while (stack.length) {
    if (++nodes > budget) return false;
    if (nodes % SLICE === 0) yield nodes;
    const fr = stack[stack.length - 1];
    if (!fr.ms) {
      auto(fr.st);
      if (won(fr.st)) { if (out) out.path = stack.slice(0, -1).map(f => f.ms[f.k - 1]); return true; }
      const k = key(fr.st);
      if (seen.has(k)) { stack.pop(); continue; }
      seen.add(k);
      fr.ms = gen(fr.st);
    }
    if (fr.k >= fr.ms.length) { stack.pop(); continue; }
    stack.push({ st: apply(fr.st, fr.ms[fr.k++]), ms: null, k: 0 });
  }
  return false;
}

// ---------- FreeCell ----------
function* freecell(g, budget, out) {
  const p = g.st.p;
  const root = { cols: [], cells: [], found: [0, 0, 0, 0] };
  for (let t = 8; t < 16; t++) root.cols.push(p[t].map(cid));
  for (let c = 0; c < 4; c++) if (p[c].length) root.cells.push(cid(p[c][0]));
  for (let f = 4; f < 8; f++) for (const v of p[f]) root.found[SU(cid(v))] = Math.max(root.found[SU(cid(v))], RK(cid(v)));
  const fits = (st, id) => st.found[SU(id)] === RK(id) - 1;
  const onto = (col, id) => { const t = col[col.length - 1]; return RK(t) === RK(id) + 1 && RED(t) !== RED(id); };
  const natural = (col) => col.length >= 2 && onto(col.slice(0, -1), col[col.length - 1]);
  const safe = (st, id) => {
    const r = RK(id);
    if (r <= 2) return true;
    const opp = RED(id) ? [0, 3] : [1, 2];
    return st.found[opp[0]] >= r - 1 && st.found[opp[1]] >= r - 1;
  };
  const clone = st => ({ cols: st.cols.map(c => c.slice()), cells: st.cells.slice(), found: st.found.slice() });
  const auto = st => {
    let moved = true;
    while (moved) {
      moved = false;
      for (let i = 0; i < 8; i++) {
        const c = st.cols[i];
        if (c.length && fits(st, c[c.length - 1]) && safe(st, c[c.length - 1])) { st.found[SU(c.pop())]++; moved = true; }
      }
      for (let k = 0; k < st.cells.length; k++) {
        const id = st.cells[k];
        if (fits(st, id) && safe(st, id)) { st.found[SU(id)]++; st.cells.splice(k, 1); k--; moved = true; }
      }
    }
  };
  const won = st => st.found.every(x => x === 13) || (!st.cells.length && st.cols.every(c => c.every((x, i) => !i || RK(c[i - 1]) > RK(x))));
  const key = st => st.cols.map(c => String.fromCharCode(...c.map(x => x + 64))).sort().join('|') + '#' + st.cells.slice().sort((a, b) => a - b).join(',') + '#' + st.found.join('');
  const h = st => {
    let v = 0;
    for (let s = 0; s < 4; s++) {
      const need = s * 13 + st.found[s]; // id of next card
      if (st.found[s] === 13) continue;
      for (const c of st.cols) { const k = c.indexOf(need); if (k >= 0) { v += (c.length - 1 - k) * 2; break; } }
    }
    for (const c of st.cols) for (let i = 1; i < c.length; i++) if (RK(c[i - 1]) < RK(c[i])) v++;
    return v + st.cells.length * 2 + (52 - st.found.reduce((a, b) => a + b, 0)) * 3;
  };
  const gen = st => {
    const ms = [];
    const firstEmpty = st.cols.findIndex(c => !c.length);
    for (let i = 0; i < 8; i++) {
      const c = st.cols[i];
      if (!c.length) continue;
      const id = c[c.length - 1];
      if (fits(st, id)) ms.push(['tf', i]);
      for (let t = 0; t < 8; t++) if (t !== i && st.cols[t].length && onto(st.cols[t], id) && !natural(c)) ms.push(['tt', i, t]);
      if (firstEmpty >= 0 && c.length > 1) ms.push(['tt', i, firstEmpty]);
      if (st.cells.length < 4) ms.push(['tc', i]);
    }
    for (let k = 0; k < st.cells.length; k++) {
      const id = st.cells[k];
      if (fits(st, id)) ms.push(['cf', k]);
      for (let t = 0; t < 8; t++) if (st.cols[t].length && onto(st.cols[t], id)) ms.push(['ct', k, t]);
      if (firstEmpty >= 0) ms.push(['ct', k, firstEmpty]);
    }
    const scored = ms.map(m => { const n = applyRaw(st, m); return [h(n), m, n]; });
    scored.sort((a, b) => a[0] - b[0]);
    return scored;
  };
  const applyRaw = (st, m) => {
    const n = clone(st);
    switch (m[0]) {
      case 'tf': n.found[SU(n.cols[m[1]].pop())]++; break;
      case 'tt': n.cols[m[2]].push(n.cols[m[1]].pop()); break;
      case 'tc': n.cells.push(n.cols[m[1]].pop()); break;
      case 'cf': n.found[SU(n.cells.splice(m[1], 1)[0])]++; break;
      case 'ct': n.cols[m[2]].push(n.cells.splice(m[1], 1)[0]); break;
    }
    return n;
  };
  return yield* dfs(root, { auto, won, key, gen, apply: (st, m) => m[2] }, budget, out);
}

// ---------- Pyramid ----------
function* pyramid(g, budget) {
  const p = g.st.p, P = g.piles;
  const slotIds = [], coverMask = [];
  for (let k = 0; k < 28; k++) {
    const i = 3 + k;
    slotIds.push(p[i].length ? cid(p[i][0]) : -1);
    coverMask.push(P[i].coveredBy.reduce((m, j) => m | (1 << (j - 3)), 0));
  }
  let mask0 = 0;
  for (let k = 0; k < 28; k++) if (slotIds[k] >= 0) mask0 |= 1 << k;
  const talon = [...p[1].map(cid), ...p[0].slice().reverse().map(cid)];
  const T = talon.length, maxRec = 2;
  const seen = new Set();
  let nodes = 0;
  const free = (mask, k) => (mask & (1 << k)) && !(mask & coverMask[k]);
  const wasteTop = (rem, ptr) => { for (let q = ptr - 1; q >= 0; q--) if (!(rem & (1 << q))) return q; return -1; };
  // iterative DFS over (mask, removed, ptr, rec)
  const stack = [[mask0, 0, p[1].length, g.st.recycles, null, 0]];
  while (stack.length) {
    if (++nodes > budget) return false;
    if (nodes % SLICE === 0) yield nodes;
    const fr = stack[stack.length - 1];
    const [mask, rem, ptr, rec] = fr;
    if (!fr[4]) {
      if (mask === 0) return true;
      const k = mask + ':' + rem + ':' + ptr + ':' + rec;
      if (seen.has(k)) { stack.pop(); continue; }
      seen.add(k);
      const ms = [];
      const open = [];
      for (let k2 = 0; k2 < 28; k2++) if (free(mask, k2)) open.push(k2);
      const wt = wasteTop(rem, ptr);
      for (const a of open) if (RK(slotIds[a]) === 13) ms.push([mask & ~(1 << a), rem, ptr, rec]);
      if (wt >= 0 && RK(talon[wt]) === 13) ms.push([mask, rem | (1 << wt), ptr, rec]);
      for (let x = 0; x < open.length; x++) {
        const ra = RK(slotIds[open[x]]);
        for (let y = x + 1; y < open.length; y++) if (ra + RK(slotIds[open[y]]) === 13) ms.push([mask & ~(1 << open[x]) & ~(1 << open[y]), rem, ptr, rec]);
        if (wt >= 0 && ra + RK(talon[wt]) === 13) ms.push([mask & ~(1 << open[x]), rem | (1 << wt), ptr, rec]);
      }
      let q = ptr;
      while (q < T && (rem & (1 << q))) q++;
      if (q < T) ms.push([mask, rem, q + 1, rec]);
      else if (rec < maxRec && wt >= 0) ms.push([mask, rem, 0, rec + 1]);
      fr[4] = ms;
    }
    if (fr[5] >= fr[4].length) { stack.pop(); continue; }
    const m = fr[4][fr[5]++];
    stack.push([m[0], m[1], m[2], m[3], null, 0]);
  }
  return false;
}

// ---------- TriPeaks ----------
function* tripeaks(g, budget) {
  const p = g.st.p, P = g.piles;
  const ids = [], coverMask = [];
  let mask0 = 0;
  for (let k = 0; k < 28; k++) {
    const i = 2 + k;
    ids.push(p[i].length ? cid(p[i][0]) : -1);
    if (p[i].length) mask0 |= 1 << k;
    coverMask.push(P[i].coveredBy.reduce((m, j) => m | (1 << (j - 2)), 0));
  }
  const stock = p[0].slice().reverse().map(cid);
  const adj = (a, b) => { const d = Math.abs(RK(a) - RK(b)); return d === 1 || d === 12; };
  const seen = new Set();
  let nodes = 0;
  const w0 = cid(p[1][p[1].length - 1]);
  const stack = [[mask0, 0, w0, null, 0]];
  while (stack.length) {
    if (++nodes > budget) return false;
    if (nodes % SLICE === 0) yield nodes;
    const fr = stack[stack.length - 1];
    const [mask, sp, w] = fr;
    if (!fr[3]) {
      if (mask === 0) return true;
      const k = (mask * 32 + sp) * 64 + w;
      if (seen.has(k)) { stack.pop(); continue; }
      seen.add(k);
      const ms = [];
      for (let q = 0; q < 28; q++) {
        if (!(mask & (1 << q)) || (mask & coverMask[q]) || !adj(ids[q], w)) continue;
        ms.push([mask & ~(1 << q), sp, ids[q]]);
      }
      if (sp < stock.length) ms.push([mask, sp + 1, stock[sp]]);
      fr[3] = ms;
    }
    if (fr[4] >= fr[3].length) { stack.pop(); continue; }
    const m = fr[3][fr[4]++];
    stack.push([m[0], m[1], m[2], null, 0]);
  }
  return false;
}
