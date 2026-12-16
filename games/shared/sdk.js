// The game SDK. A game does:
//   import { initGame } from '../shared/sdk.js';
//   const sdk = initGame('block-drop');
// and then uses sdk.start(), sdk.over(), sdk.store, sdk.audio, sdk.loop() and the rest.
import * as storage from './storage.js';
import * as daily from './daily.js';
import * as audio from './audio.js';
import * as lifecycle from './lifecycle.js';
import * as input from './input.js';
import * as theme from './theme.js';
import { getProfile, addXP, award } from './profile.js';
import { touchVisit, completeDaily, isDailyDone, getStreaks } from './streaks.js';
import { submit, top, bestLocal, setBackend } from './leaderboard.js';
import { markPlayed, setNote } from './recent.js';
import { setPlaying, showBreakAd, track } from './hooks.js';
import { onParent, toParent, embedded } from './bridge.js';
import { bySlug } from './catalog.js';

export { storage, daily, audio, lifecycle, input, theme };

export function initGame(slug) {
  const meta = bySlug(slug);
  if (!meta) throw new Error('Unknown game: ' + slug);
  touchVisit();
  markPlayed(slug);

  const restartCbs = new Set();
  onParent('restart', () => { for (const cb of [...restartCbs]) { try { cb(); } catch (e) { console.error(e); } } });
  onParent('mute', () => { /* mute lives in shared storage; the storage event updates every game */ });

  const sdk = {
    slug,
    meta,
    embedded,
    store: storage.forGame(slug),
    audio,
    lifecycle,
    input,
    theme,
    daily,
    loop: lifecycle.loop,
    timer: lifecycle.timer,
    rng: daily.rng,
    dailyRng: (mode = 'daily') => daily.dailyRng(slug, mode),
    todayKey: daily.todayKey,
    isDailyDone: () => isDailyDone(slug),
    profile: getProfile,
    streaks: getStreaks,
    award: (id, name) => award(`${slug}.${id}`, { name, slug }),
    best: (mode = 'classic') => bestLocal(slug, mode),
    top: (mode = 'classic', n) => top(slug, mode, n),
    setBackend,
    setNote: note => setNote(slug, note),
    onRestart: cb => (restartCbs.add(cb), () => restartCbs.delete(cb)),

    /** A round begins. */
    start(mode = 'classic') {
      setPlaying(true);
      markPlayed(slug);
      track('game_start', { game: slug, mode });
    },

    /**
     * A round ends. Records the score, gives XP (and +50 the first time today's daily is
     * done), notes the game on the hub, then offers a break ad (which does nothing yet).
     * Returns { rank, best, isBest, entries, xp, profile, daily }.
     */
    async over({ mode = 'classic', score = 0, lowerIsBetter = false, xp = 0, won = false, isDaily = false, note = null } = {}) {
      setPlaying(false);
      const lb = await submit(slug, isDaily ? `${mode}.${daily.todayKey()}` : mode, { score }, { lowerIsBetter });
      let dailyRes = null, bonus = 0;
      if (isDaily) {
        dailyRes = completeDaily(slug);
        if (dailyRes.first) { bonus = 50; track('daily_complete', { game: slug }); }
      }
      const profile = addXP(xp + bonus, slug);
      if (note) setNote(slug, note);
      track('game_over', { game: slug, mode, score, won });
      return { ...lb, xp: profile.gained, profile, daily: dailyRes };
    },

    /** A level or stage inside a run is done (games with level maps). */
    levelComplete({ level, xp = 0, note = null } = {}) {
      const profile = addXP(xp, slug);
      if (note) setNote(slug, note);
      track('level_complete', { game: slug, level });
      return profile;
    },

    breakAd: showBreakAd,
    track
  };

  // Tell the wrapper page the game is up (it hides the loading card and sends the theme).
  toParent('ready', { slug });
  return sdk;
}
