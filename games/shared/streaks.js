// Daily-visit streak and daily-challenge completion.
import { read, update, onChange } from './storage.js';
import { todayKey, shiftKey } from './daily.js';

const NS = 'streaks';
const EMPTY = () => ({ visit: { last: null, count: 0, best: 0 }, daily: { last: null, count: 0, best: 0 }, done: {} });

function bump(s, today) {
  if (s.last === today) return false;
  s.count = s.last === shiftKey(today, -1) ? s.count + 1 : 1;
  s.best = Math.max(s.best, s.count);
  s.last = today;
  return true;
}

// A streak that missed yesterday shows as 0 until the player comes back.
const live = (s, today) => (s.last === today || s.last === shiftKey(today, -1) ? s.count : 0);

export function getStreaks(today = todayKey()) {
  const s = read(NS, EMPTY());
  return {
    visit: { count: live(s.visit, today), best: s.visit.best, today: s.visit.last === today },
    daily: { count: live(s.daily, today), best: s.daily.best, today: s.daily.last === today },
    doneToday: [...(s.done[today] || [])]
  };
}

/** Count today's visit. Safe to call on every page load. */
export function touchVisit(today = todayKey()) {
  update(NS, EMPTY(), s => { bump(s.visit, today); });
  return getStreaks(today);
}

/** Mark `slug`'s daily challenge as done today. `first` is true the first time today. */
export function completeDaily(slug, today = todayKey()) {
  let first = false;
  update(NS, EMPTY(), s => {
    const list = s.done[today] || (s.done[today] = []);
    if (!list.includes(slug)) { list.push(slug); first = true; }
    bump(s.daily, today);
    // keep two weeks of history
    for (const k of Object.keys(s.done)) if (k < shiftKey(today, -14)) delete s.done[k];
  });
  return { first, ...getStreaks(today) };
}

export const isDailyDone = (slug, today = todayKey()) => (read(NS, EMPTY()).done[today] || []).includes(slug);
export const onStreaksChange = cb => onChange(NS, () => cb(getStreaks()));
