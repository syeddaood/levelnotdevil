// Ad slots around the game: top (leaderboard), left/right (skyscrapers), bottom optional.
//
// From console or your ad SDK wrapper:
//   gameAds.setAd('top', '<img src="banner.png" width="728" height="90">');
//   gameAds.setAd('left', '<iframe src="..." width="160" height="600"></iframe>');
//   gameAds.setAd('right', adHtml);
//
// Preview layout:  ?ads=1   or   gameAds.showAdPlaceholders()

const SIDES = ['top', 'bottom', 'left', 'right'];
/** Primary rails for this layout — top banner + left/right skyscrapers */
const PRIMARY = ['top', 'left', 'right'];

function slot(side) {
  return document.getElementById('ad-' + side);
}

/** Put ad markup into a side slot. Pass empty string to clear. */
export function setAd(side, html) {
  if (!SIDES.includes(side)) return;
  const el = slot(side);
  if (!el) return;
  el.innerHTML = html || '';
  el.classList.toggle('has-ad', !!html);
  el.setAttribute('aria-hidden', html ? 'false' : 'true');
  // Canvas fit listens to wrap size; nudge after layout settles
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}

export function clearAd(side) {
  setAd(side, '');
}

export function clearAllAds() {
  SIDES.forEach(clearAd);
}

/**
 * Placeholder labels so slots are visible while wiring real ads.
 * @param {string[]} [sides] defaults to top / left / right
 */
export function showAdPlaceholders(sides = PRIMARY) {
  sides.forEach(side => {
    if (!SIDES.includes(side)) return;
    setAd(side, `<div class="ad-placeholder">AD · ${side.toUpperCase()}</div>`);
  });
}

// Expose for quick testing from the browser console
if (typeof window !== 'undefined') {
  window.gameAds = { setAd, clearAd, clearAllAds, showAdPlaceholders };
}
