// The game page around a game: loads the game's iframe after the page has painted,
// passes the site's theme in, pauses it when scrolled away, and runs the buttons
// (restart, sound, fullscreen). It holds no game code.
import { isMuted, setMuted, onMuteChange } from './audio.js';
import { SITE_TO_GAME } from './theme.js';

const box = document.querySelector('[data-gm-box]');
const stage = box && box.querySelector('[data-gm-stage]');

if (stage) {
  const slug = stage.dataset.slug;
  let frame = null;

  const send = (cmd, data = null) => {
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: 'gm', cmd, data }, location.origin);
  };

  const load = () => {
    frame = document.createElement('iframe');
    frame.className = 'gm-frame';
    frame.title = stage.dataset.title || 'Game';
    // allow-same-origin lets every game share one saved profile (localStorage "gm_*");
    // allow-top-navigation-by-user-activation lets the "Try next" links open another game page.
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-top-navigation-by-user-activation');
    frame.setAttribute('allow', 'autoplay; fullscreen; clipboard-write');
    // "/play", not "/play.html": the host serves clean URLs and would redirect
    // The query (?daily=1) and hash (shared levels) go to the game as they are.
    frame.src = `/games/${slug}/play${location.search}${location.hash}`;
    stage.append(frame);
  };

  // Load after the page itself is done, so the game never slows the page's first paint.
  const schedule = () => (window.requestIdleCallback ? requestIdleCallback(load, { timeout: 300 }) : setTimeout(load, 50));
  if (document.readyState === 'complete') schedule(); else addEventListener('load', schedule, { once: true });

  const theme = () => {
    const cs = getComputedStyle(document.documentElement);
    const vars = {};
    for (const k of Object.keys(SITE_TO_GAME)) { const v = cs.getPropertyValue(k).trim(); if (v) vars[k] = v; }
    return vars;
  };

  addEventListener('message', e => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
    const m = e.data;
    if (!m || m.type !== 'gm') return;
    if (m.evt === 'ready') {
      stage.classList.add('is-ready');
      send('theme', theme());
      if (!visible) send('pause');
    } else if (m.evt === 'analytics') {
      if (m.data && m.data.name === 'game_start') reveal();
      forwardAnalytics(m.data);
    } else if (m.evt === 'breakAd') {
      // The hook for a break ad between rounds. Nothing is shown yet.
      if (typeof window.gmBreakAd === 'function') { try { window.gmBreakAd(m.data); } catch { /* ignore */ } }
    }
  });

  // When a round starts, scroll just enough that the whole game is on screen (8px to
  // spare), so on a phone no control sits below the fold. Does nothing when it already fits.
  const reveal = () => {
    if (box.classList.contains('is-fs') || document.fullscreenElement) return;
    const r = stage.getBoundingClientRect(), pad = 8;
    let dy = 0;
    if (r.bottom > innerHeight - pad) dy = r.bottom - (innerHeight - pad);
    if (r.top - dy < pad) dy = r.top - pad;
    if (Math.abs(dy) < 2) return;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollBy({ top: dy, behavior: smooth ? 'smooth' : 'auto' });
  };

  // Pause the game while it is scrolled off screen.
  let visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      send(visible ? 'resume' : 'pause');
    }, { threshold: 0.2 }).observe(stage);
  }

  // Buttons
  const muteBtn = box.querySelector('[data-gm-action="mute"]');
  const fsBtn = box.querySelector('[data-gm-action="fullscreen"]');
  const showMute = () => {
    if (!muteBtn) return;
    const on = !isMuted();
    muteBtn.setAttribute('aria-pressed', String(on));
    muteBtn.textContent = on ? 'Sound: on' : 'Sound: off';
  };
  showMute();
  onMuteChange(showMute);

  const fullscreenNow = () => document.fullscreenElement === box || box.classList.contains('is-fs');
  const showFs = () => {
    if (!fsBtn) return;
    fsBtn.setAttribute('aria-pressed', String(fullscreenNow()));
    fsBtn.textContent = fullscreenNow() ? 'Exit full screen' : 'Full screen';
  };
  const pseudoFs = on => {
    box.classList.toggle('is-fs', on);
    document.documentElement.style.overflow = on ? 'hidden' : '';
    showFs();
  };
  document.addEventListener('fullscreenchange', showFs);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('is-fs')) pseudoFs(false); });

  box.addEventListener('click', e => {
    const b = e.target.closest('[data-gm-action]');
    if (!b) return;
    const act = b.dataset.gmAction;
    if (act === 'restart') { send('restart'); frame && frame.focus(); }
    else if (act === 'mute') { setMuted(!isMuted()); send('mute', { muted: isMuted() }); }
    else if (act === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (box.classList.contains('is-fs')) pseudoFs(false);
      else if (box.requestFullscreen && document.fullscreenEnabled) box.requestFullscreen().catch(() => pseudoFs(true));
      else pseudoFs(true);
    }
  });
}

/** Send game events to the site's analytics, if the site ever has one. Today it has none. */
function forwardAnalytics(d) {
  if (!d || !d.name) return;
  const { name, ...props } = d;
  try {
    if (typeof window.gtag === 'function') window.gtag('event', name, props);
    else if (typeof window.plausible === 'function') window.plausible(name, { props });
    else if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...props });
  } catch { /* analytics must never break a game */ }
}
