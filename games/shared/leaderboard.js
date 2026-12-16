// High scores: top 10 per game per mode, kept on this device.
// The interface is async so an online backend can be plugged in later with setBackend():
// a backend has the same submit/top methods; local scores are always kept as well.
import { read, update } from './storage.js';

const SIZE = 10;
const key = (game, mode) => `lb.${game}.${mode}`;

const better = (a, b, lowerIsBetter) => (lowerIsBetter ? a.score < b.score : a.score > b.score);

const local = {
  async submit(game, mode, entry, { lowerIsBetter = false } = {}) {
    let rank = null;
    const list = update(key(game, mode), [], arr => {
      let i = arr.findIndex(e => better(entry, e, lowerIsBetter));
      if (i === -1) i = arr.length;
      if (i < SIZE) { arr.splice(i, 0, entry); rank = i + 1; }
      arr.length = Math.min(arr.length, SIZE);
    });
    return { rank, entries: list };
  },
  async top(game, mode, n = SIZE) {
    return read(key(game, mode), []).slice(0, n);
  }
};

let backend = null;

/** Plug in an online leaderboard later. Pass null to go back to local only. */
export function setBackend(b) { backend = b || null; }

/**
 * Record a finished run. `score` is the number to rank by; `lowerIsBetter` for times.
 * Returns { rank (1-10, or null if it missed the table), best, entries, isBest }.
 */
export async function submit(game, mode, { score, meta = null }, opts = {}) {
  const entry = { score: Number(score) || 0, at: Date.now(), meta };
  const prevBest = bestLocal(game, mode);
  const res = await local.submit(game, mode, entry, opts);
  if (backend) { try { await backend.submit(game, mode, entry, opts); } catch { /* offline: local still counts */ } }
  const best = res.entries[0] ? res.entries[0].score : entry.score;
  const isBest = prevBest === null || better(entry, { score: prevBest }, opts.lowerIsBetter);
  return { rank: res.rank, best, isBest, entries: res.entries };
}

export async function top(game, mode, n = SIZE) {
  if (backend) { try { return await backend.top(game, mode, n); } catch { /* fall back to local */ } }
  return local.top(game, mode, n);
}

/** Best local score, or null. Synchronous, for HUDs. */
export function bestLocal(game, mode) {
  const list = read(key(game, mode), []);
  return list.length ? list[0].score : null;
}
