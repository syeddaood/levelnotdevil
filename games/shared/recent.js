// "Continue playing": which games were played lately, with an optional note
// from the game ("Level 12", "Best 2048").
import { read, update, onChange } from './storage.js';

const NS = 'recent';
const MAX = 8;

export function markPlayed(slug, note = null) {
  update(NS, [], list => {
    const old = list.find(e => e.slug === slug);
    const next = list.filter(e => e.slug !== slug);
    next.unshift({ slug, at: Date.now(), note: note ?? old?.note ?? null });
    return next.slice(0, MAX);
  });
}

/** Update the note shown on the hub for this game, without changing the order. */
export function setNote(slug, note) {
  update(NS, [], list => {
    const e = list.find(x => x.slug === slug);
    if (e) e.note = note;
  });
}

export const recentGames = () => read(NS, []);
export const onRecentChange = cb => onChange(NS, () => cb(recentGames()));
