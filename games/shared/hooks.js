// Hooks for later: break ads and analytics. Both do nothing yet.
import { toParent } from './bridge.js';

let playing = false;

/** Games call this when a round starts and ends, so a break ad can never interrupt play. */
export function setPlaying(on) { playing = !!on; }
export const isPlaying = () => playing;

/**
 * A natural break: between rounds or on game over. Never during play.
 * For now it only tells the wrapper page (which does nothing with it) and resolves at once.
 * Resolves to true if an ad was shown.
 */
export async function showBreakAd(reason = 'break') {
  if (playing) {
    console.warn('[games] showBreakAd ignored: a round is in progress');
    return false;
  }
  toParent('breakAd', { reason });
  return false;
}

/**
 * Analytics events: game_start, game_over, level_complete, daily_complete.
 * The wrapper page forwards them to the site's analytics if it ever has one; today it has none.
 */
export function track(name, data = {}) {
  toParent('analytics', { name, ...data });
}
