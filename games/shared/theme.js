// The site's look inside a game. tokens.css holds a copy of the site's colours and
// fonts, so a game looks right even on its own. When it runs on its page, the wrapper
// sends the site's live CSS variables, so the games follow any change to the site.
import { onParent } from './bridge.js';

// site variable -> game variable
export const SITE_TO_GAME = {
  '--map-ink': '--gm-ink',
  '--map-deep': '--gm-bg',
  '--map-teal': '--gm-line',
  '--map-locked': '--gm-surface',
  '--map-foam': '--gm-text',
  '--map-acid': '--gm-accent',
  '--map-coral': '--gm-accent-2',
  '--map-node': '--gm-bright'
};

const cbs = new Set();
const cache = new Map();

onParent('theme', vars => {
  if (!vars || typeof vars !== 'object') return;
  const root = document.documentElement;
  for (const [site, game] of Object.entries(SITE_TO_GAME)) {
    const v = vars[site];
    // accept plain colours only
    if (typeof v === 'string' && /^#[0-9a-f]{3,8}$|^rgba?\([\d\s.,%]+\)$/i.test(v.trim())) root.style.setProperty(game, v.trim());
  }
  cache.clear();
  for (const cb of [...cbs]) { try { cb(); } catch (e) { console.error(e); } }
});

/** A theme colour for canvas drawing, e.g. color('accent') reads --gm-accent. */
export function color(name) {
  if (!cache.has(name)) cache.set(name, getComputedStyle(document.documentElement).getPropertyValue('--gm-' + name).trim() || '#ffffff');
  return cache.get(name);
}

/** Redraw when the theme changes. */
export const onThemeChange = cb => (cbs.add(cb), () => cbs.delete(cb));

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
