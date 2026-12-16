// Rules for the five solitaires. Pure logic, no drawing: the solver and the game both use it.
// A card in a pile is a number: id * 2 + (face up ? 1 : 0). g.S[id] is its suit, g.R[id] its rank.
// Suits: 0 spades, 1 hearts, 2 diamonds, 3 clubs.
import { rng as mkRng } from '../shared/daily.js';

export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
export const SUIT_CH = ['♠', '♥', '♦', '♣'];
export const isRed = s => s === 1 || s === 2;
export const cid = v => v >> 1;
export const isUp = v => (v & 1) === 1;
const mk = (id, up) => id * 2 + (up ? 1 : 0);
const faceUp = v => v | 1;
const faceDown = v => v & ~1;

export const VARIANTS = {
  klondike1: { id: 'klondike1', fam: 'klondike', name: 'Klondike', sub: 'Draw 1', draw: 1, xp: 15 },
  klondike3: { id: 'klondike3', fam: 'klondike', name: 'Klondike', sub: 'Draw 3', draw: 3, xp: 25 },
  spider1: { id: 'spider1', fam: 'spider', name: 'Spider', sub: '1 suit', suits: 1, xp: 20 },
  spider2: { id: 'spider2', fam: 'spider', name: 'Spider', sub: '2 suits', suits: 2, xp: 30 },
  spider4: { id: 'spider4', fam: 'spider', name: 'Spider', sub: '4 suits', suits: 4, xp: 40 },
  freecell: { id: 'freecell', fam: 'freecell', name: 'FreeCell', sub: '', xp: 25 },
  pyramid: { id: 'pyramid', fam: 'pyramid', name: 'Pyramid', sub: '', xp: 15 },
  tripeaks: { id: 'tripeaks', fam: 'tripeaks', name: 'TriPeaks', sub: '', xp: 12 }
};
export const ORDER = ['klondike1', 'klondike3', 'spider1', 'spider2', 'spider4', 'freecell', 'pyramid', 'tripeaks'];
/** Variants whose Easy deals are checked by the solver. */
export const EASY_OK = new Set(['klondike1', 'klondike3', 'freecell', 'pyramid', 'tripeaks']);

// ---------- shared helpers ----------
function makeDeck(n, suits) {
  const S = new Int8Array(n), R = new Int8Array(n);
  for (let id = 0; id < n; id++) {
    R[id] = (id % 13) + 1;
    const k = Math.floor(id / 13);
    S[id] = suits === 1 ? 0 : suits === 2 ? (k % 2) : (k % 4);
  }
  return { S, R };
}
const range = n => Array.from({ length: n }, (_, i) => i);

/** Card name for hints and the screen reader: "7 of hearts", "king of spades". */
export function cardName(g, v) {
  const r = g.R[cid(v)], s = g.S[cid(v)];
  const rn = r === 1 ? 'ace' : r === 11 ? 'jack' : r === 12 ? 'queen' : r === 13 ? 'king' : String(r);
  return `${rn} of ${SUIT_NAMES[s]}`;
}
export const short = (g, v) => RANKS[g.R[cid(v)]] + SUIT_CH[g.S[cid(v)]];

export function snapshot(st) {
  const o = {};
  for (const k in st) o[k] = k === 'p' ? st.p.map(a => a.slice()) : st[k];
  return o;
}

/** Start a game: variant id + seed. */
export function newGame(vid, seed) {
  const V = VARIANTS[vid];
  const F = FAM[V.fam];
  const n = V.fam === 'spider' ? 104 : 52;
  const { S, R } = makeDeck(n, V.suits || 4);
  const g = { V, F, vid, seed, S, R, piles: F.piles(V), st: null };
  const order = mkRng(seed).shuffle(range(n));
  g.st = F.deal(g, order);
  g.st.moves = 0;
  return g;
}

const r = (g, v) => g.R[cid(v)];
const s = (g, v) => g.S[cid(v)];
const top = a => a[a.length - 1];
const kindIdx = (piles, kind) => piles.findIndex(p => p.kind === kind);

function altRun(g, cards) { // alternating colours, descending, all face up
  for (let i = 0; i < cards.length; i++) {
    if (!isUp(cards[i])) return false;
    if (i && (r(g, cards[i]) !== r(g, cards[i - 1]) - 1 || isRed(s(g, cards[i])) === isRed(s(g, cards[i - 1])))) return false;
  }
  return true;
}
function suitRun(g, cards) { // same suit, descending, all face up
  for (let i = 0; i < cards.length; i++) {
    if (!isUp(cards[i])) return false;
    if (i && (r(g, cards[i]) !== r(g, cards[i - 1]) - 1 || s(g, cards[i]) !== s(g, cards[i - 1]))) return false;
  }
  return true;
}
function fitsFound(g, pile, v) {
  if (!pile.length) return r(g, v) === 1;
  const t = top(pile);
  return s(g, t) === s(g, v) && r(g, t) === r(g, v) - 1;
}
function fitsAlt(g, pile, v) {
  if (!pile.length) return r(g, v) === 13;
  const t = top(pile);
  return isUp(t) && r(g, t) === r(g, v) + 1 && isRed(s(g, t)) !== isRed(s(g, v));
}
function flipTop(st, i) {
  const a = st.p[i];
  if (a.length && !isUp(top(a))) { a[a.length - 1] = faceUp(top(a)); return true; }
  return false;
}
function moveCards(st, from, n, to) {
  const a = st.p[from];
  const cards = a.splice(a.length - n, n);
  st.p[to].push(...cards);
  return cards;
}
/** Can every remaining card go to the foundations by itself, one at a time? (used for auto-finish) */
function greedyClears(g, foundIdx, srcIdx) {
  const p = g.st.p.map(a => a.slice());
  let moved = true;
  while (moved) {
    moved = false;
    for (const i of srcIdx) {
      const a = p[i];
      if (!a.length) continue;
      const v = top(a);
      if (!isUp(v)) return false;
      for (const f of foundIdx) if (fitsFound(g, p[f], v)) { p[f].push(a.pop()); moved = true; break; }
    }
  }
  return srcIdx.every(i => !p[i].length);
}

// ---------- Klondike ----------
const klondike = {
  piles() {
    return [{ kind: 'stock' }, { kind: 'waste' },
      ...range(4).map(i => ({ kind: 'found', i })), ...range(7).map(i => ({ kind: 'tab', i }))];
  },
  deal(g, order) {
    const p = range(13).map(() => []);
    let k = 0;
    for (let i = 0; i < 7; i++) for (let j = 0; j <= i; j++) p[6 + i].push(mk(order[k++], j === i));
    while (k < 52) p[0].push(mk(order[k++], false));
    return { p, score: 0, recycles: 0 };
  },
  canPick(g, i, idx) {
    const a = g.st.p[i], kind = g.piles[i].kind;
    if (idx < 0 || idx >= a.length) return false;
    if (kind === 'waste' || kind === 'found') return idx === a.length - 1;
    if (kind === 'tab') return altRun(g, a.slice(idx));
    return false;
  },
  dropMove(g, from, n, to) {
    if (from === to) return null;
    const src = g.st.p[from], dst = g.st.p[to], kt = g.piles[to].kind;
    if (!klondike.canPick(g, from, src.length - n)) return null;
    const first = src[src.length - n];
    if (kt === 'found') return n === 1 && fitsFound(g, dst, first) ? { t: 'mv', from, n, to } : null;
    if (kt === 'tab') return fitsAlt(g, dst, first) ? { t: 'mv', from, n, to } : null;
    return null;
  },
  apply(g, m) {
    const st = g.st, P = g.piles;
    if (m.t === 'draw') {
      const n = Math.min(g.V.draw, st.p[0].length);
      for (let i = 0; i < n; i++) st.p[1].push(faceUp(st.p[0].pop()));
    } else if (m.t === 'recycle') {
      st.p[0] = st.p[1].reverse().map(faceDown);
      st.p[1] = [];
      st.recycles++;
      if (g.V.draw === 1) st.score = Math.max(0, st.score - 20);
    } else {
      const kf = P[m.from].kind, kt = P[m.to].kind;
      moveCards(st, m.from, m.n, m.to);
      if (kt === 'found') st.score += 10;
      else if (kf === 'waste') st.score += 5;
      else if (kf === 'found') st.score = Math.max(0, st.score - 15);
      if (kf === 'tab' && flipTop(st, m.from)) { st.score += 5; m.flipped = true; }
    }
    st.moves++;
  },
  tapMove(g, i, idx) {
    const kind = g.piles[i].kind, a = g.st.p[i];
    if (kind === 'stock') return a.length ? { t: 'draw' } : g.st.p[1].length ? { t: 'recycle' } : null;
    if (!klondike.canPick(g, i, idx)) return null;
    const n = a.length - idx;
    if (n === 1 && kind !== 'found') for (let f = 2; f < 6; f++) { const m = klondike.dropMove(g, i, 1, f); if (m) return m; }
    let empty = null;
    for (const t of nearOrder(i, 6, 13)) {
      if (t === i) continue;
      const m = klondike.dropMove(g, i, n, t);
      if (!m) continue;
      if (!g.st.p[t].length) { if (!(kind === 'tab' && idx === 0) && !empty) empty = m; continue; }
      return m;
    }
    return empty;
  },
  hints(g) {
    const st = g.st, out = [], p = st.p;
    const add = (m, pri, why) => out.push({ m, pri, why });
    const kingWaiting = () => {
      const w = top(p[1]);
      if (w && r(g, w) === 13) return true;
      for (let t = 6; t < 13; t++) { const a = p[t], j = a.findIndex(isUp); if (j > 0 && r(g, a[j]) === 13) return true; }
      return false;
    };
    // waste
    const w = top(p[1]);
    if (w) {
      for (let f = 2; f < 6; f++) if (fitsFound(g, p[f], w)) { add({ t: 'mv', from: 1, n: 1, to: f }, 75, `Put the ${cardName(g, w)} from the pile on its foundation: it builds a suit up.`); break; }
      for (let t = 6; t < 13; t++) if (fitsAlt(g, p[t], w)) {
        add({ t: 'mv', from: 1, n: 1, to: t }, p[t].length ? 50 : 45, p[t].length
          ? `Play the ${cardName(g, w)} from the pile onto the ${cardName(g, top(p[t]))}: it brings a new card into play.`
          : `Move the ${cardName(g, w)} into the empty column: a king there can hold a long run.`);
        break;
      }
    }
    for (let i = 6; i < 13; i++) {
      const a = p[i];
      if (!a.length) continue;
      const j = a.findIndex(isUp);
      const v = top(a);
      const reveals = j === a.length - 1 && j > 0;
      for (let f = 2; f < 6; f++) if (fitsFound(g, p[f], v)) {
        add({ t: 'mv', from: i, n: 1, to: f }, reveals ? 90 : 80, `Put the ${cardName(g, v)} on its foundation: it builds a suit up${reveals ? ' and turns over a hidden card' : ''}.`);
        break;
      }
      // whole face-up run
      const run = a[j];
      for (let t = 6; t < 13; t++) {
        if (t === i || !fitsAlt(g, p[t], run)) continue;
        if (!p[t].length) {
          if (j > 0) add({ t: 'mv', from: i, n: a.length - j, to: t }, 65, `Move the ${cardName(g, run)} to the empty column: it uncovers a hidden card.`);
          continue;
        }
        if (j > 0) add({ t: 'mv', from: i, n: a.length - j, to: t }, 70 + j, `Move the ${cardName(g, run)} onto the ${cardName(g, top(p[t]))}: it turns over a hidden card.`);
        else if (kingWaiting()) add({ t: 'mv', from: i, n: a.length - j, to: t }, 40, `Move the ${cardName(g, run)} onto the ${cardName(g, top(p[t]))}: it empties a column for a king.`);
        break;
      }
      // part of a run, to free a card for its foundation
      for (let k = j + 1; k < a.length; k++) {
        const under = a[k - 1];
        if (![2, 3, 4, 5].some(f => fitsFound(g, p[f], under))) continue;
        for (let t = 6; t < 13; t++) {
          if (t === i || !p[t].length || !fitsAlt(g, p[t], a[k])) continue;
          add({ t: 'mv', from: i, n: a.length - k, to: t }, 60, `Move the ${cardName(g, a[k])} onto the ${cardName(g, top(p[t]))}: it frees the ${cardName(g, under)} for its foundation.`);
          break;
        }
      }
    }
    if (p[0].length) add({ t: 'draw' }, 10, out.length ? 'Turn over the next stock card.' : 'Turn over the next stock card: nothing on the table can move usefully.');
    else if (p[1].length) add({ t: 'recycle' }, 5, 'Turn the pile over to go through it again.');
    return out;
  },
  stuck(g) {
    const p = g.st.p;
    if (klondike.hints(g).some(h => h.m.t === 'mv')) return false;
    // any card in the stock or pile that could be played somewhere?
    const talon = [...p[1], ...p[0].slice().reverse()];
    for (const v of talon) {
      for (let f = 2; f < 6; f++) if (fitsFound(g, p[f], v)) return false;
      for (let t = 6; t < 13; t++) if (fitsAlt(g, p[t], v)) return false;
    }
    return true;
  },
  canFinish(g) {
    const p = g.st.p;
    if (p[0].length || p[1].length) return false;
    for (let t = 6; t < 13; t++) if (p[t].some(v => !isUp(v))) return false;
    return !klondike.won(g);
  },
  autoStep(g, finishing) {
    if (!finishing) return null;
    const p = g.st.p;
    let best = null;
    for (let i = 6; i < 13; i++) {
      const v = top(p[i]);
      if (v === undefined) continue;
      for (let f = 2; f < 6; f++) if (fitsFound(g, p[f], v) && (!best || r(g, v) < best.rank)) best = { m: { t: 'mv', from: i, n: 1, to: f }, rank: r(g, v) };
    }
    return best && best.m;
  },
  won: g => [2, 3, 4, 5].every(f => g.st.p[f].length === 13),
  progress: g => [2, 3, 4, 5].reduce((n, f) => n + g.st.p[f].length, 0) / 52,
  winBonus: (g, secs) => Math.max(0, 700 - secs)
};

function nearOrder(i, lo, hi) { // tableau columns, starting right after i, wrapping
  const out = [];
  for (let k = 1; k <= hi - lo; k++) out.push(lo + ((i - lo + k) % (hi - lo) + (hi - lo)) % (hi - lo));
  if (i < lo || i >= hi) return range(hi - lo).map(k => lo + k);
  return out;
}

// ---------- Spider ----------
const SP_T0 = 9;
const spider = {
  piles() {
    return [{ kind: 'stock' }, ...range(8).map(i => ({ kind: 'found', i })), ...range(10).map(i => ({ kind: 'tab', i }))];
  },
  deal(g, order) {
    const p = range(19).map(() => []);
    let k = 0;
    for (let i = 0; i < 10; i++) {
      const n = i < 4 ? 6 : 5;
      for (let j = 0; j < n; j++) p[SP_T0 + i].push(mk(order[k++], j === n - 1));
    }
    while (k < 104) p[0].push(mk(order[k++], false));
    return { p, score: 500, runs: 0 };
  },
  canPick(g, i, idx) {
    const a = g.st.p[i];
    return g.piles[i].kind === 'tab' && idx >= 0 && idx < a.length && suitRun(g, a.slice(idx));
  },
  dropMove(g, from, n, to) {
    if (from === to || g.piles[to].kind !== 'tab') return null;
    const src = g.st.p[from], dst = g.st.p[to];
    if (!spider.canPick(g, from, src.length - n)) return null;
    const first = src[src.length - n];
    if (dst.length && r(g, top(dst)) !== r(g, first) + 1) return null;
    return { t: 'mv', from, n, to };
  },
  canDeal(g) {
    const p = g.st.p;
    if (!p[0].length) return false;
    for (let t = SP_T0; t < SP_T0 + 10; t++) if (!p[t].length) return false;
    return true;
  },
  apply(g, m) {
    const st = g.st;
    if (m.t === 'deal') {
      for (let t = SP_T0; t < SP_T0 + 10; t++) st.p[t].push(faceUp(st.p[0].pop()));
      st.score = Math.max(0, st.score - 1);
    } else {
      moveCards(st, m.from, m.n, m.to);
      if (g.piles[m.to].kind === 'found') { st.score += 100; st.runs++; }
      else st.score = Math.max(0, st.score - 1);
      if (flipTop(st, m.from)) m.flipped = true;
    }
    st.moves++;
  },
  tapMove(g, i, idx) {
    if (g.piles[i].kind === 'stock') return spider.canDeal(g) ? { t: 'deal' } : null;
    if (!spider.canPick(g, i, idx)) return null;
    const a = g.st.p[i], n = a.length - idx, v = a[idx];
    let best = null, bestScore = -1;
    for (const t of nearOrder(i, SP_T0, SP_T0 + 10)) {
      if (!spider.dropMove(g, i, n, t)) continue;
      const d = g.st.p[t];
      let sc = !d.length ? 1 : s(g, top(d)) === s(g, v) ? 3 : 2;
      if (!d.length && idx === 0) sc = 0;
      if (sc > bestScore) { bestScore = sc; best = { t: 'mv', from: i, n, to: t }; }
    }
    return bestScore > 0 ? best : null;
  },
  hints(g) {
    const p = g.st.p, out = [];
    for (let i = SP_T0; i < SP_T0 + 10; i++) {
      const a = p[i];
      if (!a.length) continue;
      let j = a.length - 1;
      while (j > 0 && spider.canPick(g, i, j - 1)) j--;
      const v = a[j];
      const under = j > 0 ? a[j - 1] : null;
      const reveals = under !== null && !isUp(under);
      const onNatural = under !== null && isUp(under) && r(g, under) === r(g, v) + 1;
      for (let t = SP_T0; t < SP_T0 + 10; t++) {
        if (t === i || !spider.dropMove(g, i, a.length - j, t)) continue;
        const d = p[t];
        const same = d.length && s(g, top(d)) === s(g, v);
        if (!d.length) {
          if (reveals) out.push({ m: { t: 'mv', from: i, n: a.length - j, to: t }, pri: 45, why: `Move the ${cardName(g, v)} run to the empty column: it turns over a hidden card.` });
          continue;
        }
        if (onNatural && !(same && s(g, under) !== s(g, v))) continue;
        if (reveals) out.push({ m: { t: 'mv', from: i, n: a.length - j, to: t }, pri: same ? 85 : 70, why: `Move the ${cardName(g, v)} onto the ${cardName(g, top(d))}: it turns over a hidden card${same ? ' and keeps a suit together' : ''}.` });
        else if (same) out.push({ m: { t: 'mv', from: i, n: a.length - j, to: t }, pri: 75, why: `Move the ${cardName(g, v)} onto the ${cardName(g, top(d))}: it makes a longer run of one suit.` });
        else if (j === 0) out.push({ m: { t: 'mv', from: i, n: a.length - j, to: t }, pri: 40, why: `Move the ${cardName(g, v)} onto the ${cardName(g, top(d))}: it empties a column.` });
      }
    }
    const empty = range(10).map(k => SP_T0 + k).find(t => !p[t].length);
    if (p[0].length && empty === undefined) out.push({ m: { t: 'deal' }, pri: 10, why: 'Deal a new row from the stock: no helpful moves are left on the table.' });
    else if (p[0].length && !out.length) {
      for (let i = SP_T0; i < SP_T0 + 10; i++) {
        const a = p[i];
        if (a.length < 2) continue;
        out.push({ m: { t: 'mv', from: i, n: 1, to: empty }, pri: 10, why: `Move the ${cardName(g, top(a))} into the empty column: every column needs a card before you can deal.` });
        break;
      }
    }
    return out;
  },
  stuck(g) {
    if (g.st.p[0].length) return false;
    for (let i = SP_T0; i < SP_T0 + 10; i++) {
      const a = g.st.p[i];
      for (let j = 0; j < a.length; j++) if (spider.canPick(g, i, j)) for (let t = SP_T0; t < SP_T0 + 10; t++) {
        if (!spider.dropMove(g, i, a.length - j, t)) continue;
        if (!g.st.p[t].length && j === 0) continue;
        return false;
      }
    }
    return true;
  },
  canFinish: () => false,
  autoStep(g) {
    const p = g.st.p;
    for (let i = SP_T0; i < SP_T0 + 10; i++) {
      const a = p[i];
      if (a.length >= 13 && r(g, top(a)) === 1 && suitRun(g, a.slice(-13))) {
        const f = range(8).map(k => 1 + k).find(k => !p[k].length);
        if (f !== undefined) return { t: 'mv', from: i, n: 13, to: f };
      }
    }
    return null;
  },
  won: g => g.st.runs === 8,
  progress: g => g.st.runs / 8,
  winBonus: () => 0
};

// ---------- FreeCell ----------
const FC_F0 = 4, FC_T0 = 8;
const freecell = {
  piles() {
    return [...range(4).map(i => ({ kind: 'cell', i })), ...range(4).map(i => ({ kind: 'found', i })), ...range(8).map(i => ({ kind: 'tab', i }))];
  },
  deal(g, order) {
    const p = range(16).map(() => []);
    order.forEach((id, k) => p[FC_T0 + (k % 8)].push(mk(id, true)));
    return { p, score: 0 };
  },
  capacity(g, toEmpty, exceptFrom) {
    const p = g.st.p;
    let cells = 0, empty = 0;
    for (let i = 0; i < 4; i++) if (!p[i].length) cells++;
    for (let t = FC_T0; t < FC_T0 + 8; t++) if (!p[t].length && t !== exceptFrom) empty++;
    if (toEmpty) empty--;
    return (cells + 1) * Math.pow(2, Math.max(0, empty));
  },
  canPick(g, i, idx) {
    const a = g.st.p[i], kind = g.piles[i].kind;
    if (idx < 0 || idx >= a.length) return false;
    if (kind !== 'tab') return idx === a.length - 1;
    const run = a.slice(idx);
    return altRun(g, run) && run.length <= freecell.capacity(g, false, i);
  },
  dropMove(g, from, n, to) {
    if (from === to) return null;
    const src = g.st.p[from], dst = g.st.p[to], kt = g.piles[to].kind;
    if (!freecell.canPick(g, from, src.length - n)) return null;
    const first = src[src.length - n];
    if (kt === 'cell') return n === 1 && !dst.length ? { t: 'mv', from, n, to } : null;
    if (kt === 'found') return n === 1 && fitsFound(g, dst, first) ? { t: 'mv', from, n, to } : null;
    if (n > freecell.capacity(g, !dst.length, from)) return null;
    if (!dst.length) return { t: 'mv', from, n, to };
    const t = top(dst);
    return r(g, t) === r(g, first) + 1 && isRed(s(g, t)) !== isRed(s(g, first)) ? { t: 'mv', from, n, to } : null;
  },
  apply(g, m) {
    const st = g.st, kf = g.piles[m.from].kind, kt = g.piles[m.to].kind;
    moveCards(st, m.from, m.n, m.to);
    if (kt === 'found') st.score += 10;
    if (kf === 'found') st.score = Math.max(0, st.score - 10);
    st.moves++;
  },
  tapMove(g, i, idx) {
    if (!freecell.canPick(g, i, idx)) return null;
    const a = g.st.p[i], n = a.length - idx, kind = g.piles[i].kind;
    if (n === 1 && kind !== 'found') for (let f = FC_F0; f < FC_F0 + 4; f++) { const m = freecell.dropMove(g, i, 1, f); if (m) return m; }
    let empty = null;
    for (const t of nearOrder(i, FC_T0, FC_T0 + 8)) {
      const m = freecell.dropMove(g, i, n, t);
      if (!m) continue;
      if (!g.st.p[t].length) { if (!(kind === 'tab' && idx === 0) && !empty) empty = m; continue; }
      return m;
    }
    if (empty) return empty;
    if (n === 1 && kind === 'tab') for (let c = 0; c < 4; c++) { const m = freecell.dropMove(g, i, 1, c); if (m) return m; }
    return null;
  },
  hints(g) {
    const p = g.st.p, out = [];
    const add = (m, pri, why) => out.push({ m, pri, why });
    const srcs = [...range(4), ...range(8).map(k => FC_T0 + k)];
    for (const i of srcs) {
      const a = p[i];
      if (!a.length) continue;
      const v = top(a);
      for (let f = FC_F0; f < FC_F0 + 4; f++) if (fitsFound(g, p[f], v)) { add({ t: 'mv', from: i, n: 1, to: f }, 90, `Put the ${cardName(g, v)} on its foundation: it builds a suit up.`); break; }
    }
    for (let c = 0; c < 4; c++) {
      const v = top(p[c]);
      if (v === undefined) continue;
      for (let t = FC_T0; t < FC_T0 + 8; t++) if (p[t].length && freecell.dropMove(g, c, 1, t)) { add({ t: 'mv', from: c, n: 1, to: t }, 70, `Move the ${cardName(g, v)} out of its free cell onto the ${cardName(g, top(p[t]))}: it frees a cell.`); break; }
    }
    for (let i = FC_T0; i < FC_T0 + 8; i++) {
      const a = p[i];
      if (!a.length) continue;
      let j = a.length - 1;
      while (j > 0 && altRun(g, a.slice(j - 1))) j--;
      for (let k = j; k < a.length; k++) {
        if (!freecell.canPick(g, i, k)) continue;
        const under = k > 0 ? a[k - 1] : null;
        for (let t = FC_T0; t < FC_T0 + 8; t++) {
          if (t === i || !p[t].length || !freecell.dropMove(g, i, a.length - k, t)) continue;
          if (k === j && under !== null && !(k === 0)) {
            // moving the whole run off a card that it does not belong on
            const fu = [FC_F0, FC_F0 + 1, FC_F0 + 2, FC_F0 + 3].some(f => fitsFound(g, p[f], under));
            add({ t: 'mv', from: i, n: a.length - k, to: t }, fu ? 80 : 55, `Move the ${cardName(g, a[k])} onto the ${cardName(g, top(p[t]))}: ${fu ? `it frees the ${cardName(g, under)} for its foundation` : 'it uncovers the card below'}.`);
          } else if (k === 0) add({ t: 'mv', from: i, n: a.length - k, to: t }, 50, `Move the ${cardName(g, a[k])} onto the ${cardName(g, top(p[t]))}: it empties a column.`);
          break;
        }
      }
    }
    // free cell, to dig toward a low card
    let lowest = null;
    for (let i = FC_T0; i < FC_T0 + 8; i++) {
      const a = p[i];
      for (let k = 0; k < a.length; k++) {
        const v = a[k];
        const fnd = [0, 1, 2, 3].map(f => p[FC_F0 + f]).find(f => f.length && s(g, top(f)) === s(g, v));
        const nextRank = fnd ? r(g, top(fnd)) + 1 : 1;
        if (r(g, v) === nextRank) {
          const depth = a.length - 1 - k;
          if (depth > 0 && (!lowest || depth < lowest.depth)) lowest = { i, depth, v };
        }
      }
    }
    if (lowest && p.slice(0, 4).some(c => !c.length)) {
      const a = p[lowest.i];
      const c = range(4).find(k => !p[k].length);
      add({ t: 'mv', from: lowest.i, n: 1, to: c }, 30, `Put the ${cardName(g, top(a))} in a free cell: it digs toward the ${cardName(g, lowest.v)}, which can go up next.`);
    }
    return out;
  },
  stuck(g) {
    const p = g.st.p;
    const srcs = [...range(4), ...range(8).map(k => FC_T0 + k)];
    for (const i of srcs) {
      if (!p[i].length) continue;
      for (let t = 0; t < 16; t++) if (t !== i && freecell.dropMove(g, i, 1, t)) return false;
    }
    return true;
  },
  canFinish(g) {
    return !freecell.won(g) && greedyClears(g, range(4).map(k => FC_F0 + k), [...range(4), ...range(8).map(k => FC_T0 + k)]);
  },
  autoStep(g, finishing) {
    const p = g.st.p;
    const fr = suit => { const f = range(4).map(k => p[FC_F0 + k]).find(a => a.length && s(g, top(a)) === suit); return f ? r(g, top(f)) : 0; };
    const safe = v => {
      const rk = r(g, v), red = isRed(s(g, v));
      if (rk <= 2) return true;
      const opp = red ? [0, 3] : [1, 2];
      return opp.every(o => fr(o) >= rk - 1);
    };
    for (const i of [...range(4), ...range(8).map(k => FC_T0 + k)]) {
      const v = top(p[i]);
      if (v === undefined || (!finishing && !safe(v))) continue;
      for (let f = FC_F0; f < FC_F0 + 4; f++) if (fitsFound(g, p[f], v)) return { t: 'mv', from: i, n: 1, to: f };
    }
    return null;
  },
  won: g => range(4).every(k => g.st.p[FC_F0 + k].length === 13),
  progress: g => range(4).reduce((n, k) => n + g.st.p[FC_F0 + k].length, 0) / 52,
  winBonus: (g, secs) => 500 + Math.max(0, 600 - secs)
};

// ---------- Pyramid ----------
const PY_S0 = 3;
const PY_SLOTS = [];
for (let row = 0; row < 7; row++) for (let c = 0; c <= row; c++) PY_SLOTS.push({ row, c });
PY_SLOTS.forEach(sl => {
  sl.coveredBy = sl.row === 6 ? [] : [PY_SLOTS.findIndex(o => o.row === sl.row + 1 && o.c === sl.c), PY_SLOTS.findIndex(o => o.row === sl.row + 1 && o.c === sl.c + 1)];
});
const pyramid = {
  piles() {
    return [{ kind: 'stock' }, { kind: 'waste' }, { kind: 'discard' }, ...PY_SLOTS.map((sl, i) => ({ kind: 'slot', i, row: sl.row, c: sl.c, coveredBy: sl.coveredBy.map(k => PY_S0 + k) }))];
  },
  deal(g, order) {
    const p = range(PY_S0 + 28).map(() => []);
    for (let k = 0; k < 28; k++) p[PY_S0 + k].push(mk(order[k], true));
    for (let k = 28; k < 52; k++) p[0].push(mk(order[k], false));
    return { p, score: 0, recycles: 0 };
  },
  free(g, i) {
    const P = g.piles[i];
    if (P.kind === 'waste') return g.st.p[i].length > 0;
    if (P.kind !== 'slot') return false;
    return g.st.p[i].length > 0 && P.coveredBy.every(k => !g.st.p[k].length);
  },
  available(g) {
    const out = [];
    if (g.st.p[1].length) out.push(1);
    for (let k = 0; k < 28; k++) if (pyramid.free(g, PY_S0 + k)) out.push(PY_S0 + k);
    return out;
  },
  canPick(g, i, idx) { return idx === g.st.p[i].length - 1 && pyramid.free(g, i); },
  pairMove(g, a, b) {
    if (!pyramid.free(g, a)) return null;
    const va = top(g.st.p[a]);
    if (b < 0) return r(g, va) === 13 ? { t: 'pair', a, b: -1 } : null;
    if (a === b || !pyramid.free(g, b)) return null;
    return r(g, va) + r(g, top(g.st.p[b])) === 13 ? { t: 'pair', a, b } : null;
  },
  dropMove(g, from, n, to) {
    if (n !== 1) return null;
    if (g.piles[to].kind === 'discard') return pyramid.pairMove(g, from, -1);
    return pyramid.pairMove(g, from, to);
  },
  maxRecycles: 2,
  apply(g, m) {
    const st = g.st;
    if (m.t === 'draw') st.p[1].push(faceUp(st.p[0].pop()));
    else if (m.t === 'recycle') { st.p[0] = st.p[1].reverse().map(faceDown); st.p[1] = []; st.recycles++; }
    else {
      moveCards(st, m.a, 1, 2);
      if (m.b >= 0) moveCards(st, m.b, 1, 2);
      st.score += m.b >= 0 ? 10 : 5;
      if (pyramid.won(g)) st.score += 100;
    }
    st.moves++;
  },
  tapMove(g, i, idx, sel) {
    const kind = g.piles[i].kind;
    if (kind === 'stock') {
      if (g.st.p[0].length) return { t: 'draw' };
      return g.st.p[1].length && g.st.recycles < pyramid.maxRecycles ? { t: 'recycle' } : null;
    }
    if (!pyramid.free(g, i) || idx !== g.st.p[i].length - 1) return null;
    if (sel != null && sel !== i) { const m = pyramid.pairMove(g, sel, i); if (m) return m; }
    const k = pyramid.pairMove(g, i, -1);
    if (k) return k;
    const partners = pyramid.available(g).filter(b => pyramid.pairMove(g, i, b));
    if (partners.length === 1) return { t: 'pair', a: i, b: partners[0] };
    return { t: 'select', pile: i };
  },
  hints(g) {
    const out = [], av = pyramid.available(g);
    for (const a of av) {
      const va = top(g.st.p[a]);
      if (r(g, va) === 13) out.push({ m: { t: 'pair', a, b: -1 }, pri: 90, why: `Remove the ${cardName(g, va)}: a king is worth 13 on its own.` });
    }
    for (let x = 0; x < av.length; x++) for (let y = x + 1; y < av.length; y++) {
      const m = pyramid.pairMove(g, av[x], av[y]);
      if (!m) continue;
      const va = top(g.st.p[av[x]]), vb = top(g.st.p[av[y]]);
      const fromPile = av[x] === 1 || av[y] === 1;
      out.push({ m, pri: fromPile ? 60 : 80, why: `Pair the ${cardName(g, va)} with the ${cardName(g, vb)}: together they make 13${fromPile ? '' : ' and open up the pyramid'}.` });
    }
    if (g.st.p[0].length) out.push({ m: { t: 'draw' }, pri: 10, why: 'Turn over the next stock card: no open pair adds up to 13.' });
    else if (g.st.p[1].length && g.st.recycles < pyramid.maxRecycles) out.push({ m: { t: 'recycle' }, pri: 5, why: `Turn the pile over for another pass (${pyramid.maxRecycles - g.st.recycles} left).` });
    return out;
  },
  stuck: g => pyramid.hints(g).length === 0,
  canFinish: () => false,
  autoStep: () => null,
  won: g => range(28).every(k => !g.st.p[PY_S0 + k].length),
  progress: g => range(28).filter(k => !g.st.p[PY_S0 + k].length).length / 28,
  winBonus: (g, secs) => 300 + Math.max(0, 400 - secs)
};

// ---------- TriPeaks ----------
const TP_S0 = 2;
const TP_ROWS = [[1.5, 4.5, 7.5], [1, 2, 4, 5, 7, 8], [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]];
const TP_SLOTS = [];
TP_ROWS.forEach((xs, row) => xs.forEach(x => TP_SLOTS.push({ row, x })));
TP_SLOTS.forEach(sl => { sl.coveredBy = TP_SLOTS.map((o, k) => (o.row === sl.row + 1 && Math.abs(o.x - sl.x) === 0.5 ? k : -1)).filter(k => k >= 0); });
const adjacent = (a, b) => Math.abs(a - b) === 1 || (a === 1 && b === 13) || (a === 13 && b === 1);
const tripeaks = {
  piles() {
    return [{ kind: 'stock' }, { kind: 'waste' }, ...TP_SLOTS.map((sl, i) => ({ kind: 'slot', i, row: sl.row, x: sl.x, coveredBy: sl.coveredBy.map(k => TP_S0 + k) }))];
  },
  deal(g, order) {
    const p = range(TP_S0 + 28).map(() => []);
    for (let k = 0; k < 28; k++) p[TP_S0 + k].push(mk(order[k], TP_SLOTS[k].row === 3));
    for (let k = 28; k < 51; k++) p[0].push(mk(order[k], false));
    p[1].push(mk(order[51], true));
    return { p, score: 0, chain: 0, best: 0 };
  },
  open(g, i) {
    const P = g.piles[i];
    return P.kind === 'slot' && g.st.p[i].length > 0 && P.coveredBy.every(k => !g.st.p[k].length);
  },
  playable(g, i) {
    const w = top(g.st.p[1]);
    return tripeaks.open(g, i) && w !== undefined && adjacent(r(g, top(g.st.p[i])), r(g, w));
  },
  canPick(g, i, idx) { return idx === g.st.p[i].length - 1 && tripeaks.open(g, i); },
  dropMove(g, from, n, to) {
    return n === 1 && to === 1 && tripeaks.playable(g, from) ? { t: 'mv', from, n: 1, to: 1 } : null;
  },
  apply(g, m) {
    const st = g.st;
    if (m.t === 'draw') { st.p[1].push(faceUp(st.p[0].pop())); st.chain = 0; }
    else {
      moveCards(st, m.from, 1, 1);
      st.chain++;
      st.best = Math.max(st.best || 0, st.chain);
      st.score += 10 * st.chain;
      if (g.piles[m.from].row === 0) st.score += 50;
      for (let k = 0; k < 28; k++) {
        const i = TP_S0 + k;
        if (tripeaks.open(g, i) && !isUp(top(st.p[i]))) { st.p[i][0] = faceUp(st.p[i][0]); m.flipped = true; }
      }
      if (tripeaks.won(g)) st.score += 200 + 20 * st.p[0].length;
    }
    st.moves++;
  },
  tapMove(g, i) {
    if (g.piles[i].kind === 'stock') return g.st.p[0].length ? { t: 'draw' } : null;
    return tripeaks.playable(g, i) ? { t: 'mv', from: i, n: 1, to: 1 } : null;
  },
  hints(g) {
    const out = [], w = top(g.st.p[1]);
    for (let k = 0; k < 28; k++) {
      const i = TP_S0 + k;
      if (!tripeaks.playable(g, i)) continue;
      const v = top(g.st.p[i]);
      // does it uncover a face-down card?
      const uncovers = g.piles.some((P, j) => P.kind === 'slot' && g.st.p[j].length && !isUp(top(g.st.p[j])) && P.coveredBy.includes(i) && P.coveredBy.every(c => c === i || !g.st.p[c].length));
      // does another open card follow it?
      const follows = range(28).some(q => TP_S0 + q !== i && tripeaks.open(g, TP_S0 + q) && adjacent(r(g, top(g.st.p[TP_S0 + q])), r(g, v)));
      out.push({ m: { t: 'mv', from: i, n: 1, to: 1 }, pri: 60 + (uncovers ? 20 : 0) + (follows ? 10 : 0) + TP_SLOTS[k].row * -1,
        why: `Play the ${cardName(g, v)}: it is one away from the ${cardName(g, w)}${uncovers ? ' and turns over a hidden card' : follows ? ', and another open card can follow it' : ''}.` });
    }
    if (g.st.p[0].length) out.push({ m: { t: 'draw' }, pri: 10, why: `Turn over the next stock card: no open card is one away from the ${cardName(g, w)}.` });
    return out;
  },
  stuck: g => tripeaks.hints(g).length === 0,
  canFinish: () => false,
  autoStep: () => null,
  won: g => range(28).every(k => !g.st.p[TP_S0 + k].length),
  progress: g => range(28).filter(k => !g.st.p[TP_S0 + k].length).length / 28,
  winBonus: () => 0
};

export const FAM = { klondike, spider, freecell, pyramid, tripeaks };
export { PY_SLOTS, TP_SLOTS, PY_S0, TP_S0, SP_T0, FC_T0, FC_F0, kindIdx };

/** Is move m legal right now? (used to check moves from the UI) */
export function legal(g, m) {
  const F = g.F;
  if (m.t === 'draw') return g.piles[0].kind === 'stock' && g.st.p[0].length > 0;
  if (m.t === 'recycle') return !g.st.p[0].length && g.st.p[1].length > 0 && (g.V.fam !== 'pyramid' || g.st.recycles < F.maxRecycles);
  if (m.t === 'deal') return g.V.fam === 'spider' && F.canDeal(g);
  if (m.t === 'pair') return !!F.pairMove(g, m.a, m.b);
  if (m.t === 'mv') return !!F.dropMove(g, m.from, m.n, m.to) || (g.V.fam === 'spider' && g.piles[m.to].kind === 'found');
  return false;
}

/** The best hint: { m, why } or null. */
export function bestHint(g) {
  const hs = g.F.hints(g);
  if (!hs.length) return null;
  hs.sort((a, b) => b.pri - a.pri);
  return hs[0];
}
