// The "turn your phone" tip shown above the stage when a phone is held upright
// (css #rotate-hint decides when it shows). Closing it hides it for good on this device.
// Where the browser can, PLAY SIDEWAYS goes full screen and turns the picture to landscape
// (Android Chrome); elsewhere (iPhone) the tip only asks.

const KEY = 'til-rotate-hint';

export function initRotateHint() {
  const wrap = document.getElementById('wrap');
  const hint = document.getElementById('rotate-hint');
  if (!wrap || !hint) return;
  let off = false;
  try { off = localStorage.getItem(KEY) === 'off'; } catch { /* storage blocked: show it */ }
  if (off) { wrap.classList.add('rotate-off'); return; }

  document.getElementById('rotate-x')?.addEventListener('click', () => {
    wrap.classList.add('rotate-off');
    try { localStorage.setItem(KEY, 'off'); } catch { /* ignore */ }
  });

  const go = document.getElementById('rotate-go');
  const canTurn = document.fullscreenEnabled && screen.orientation && typeof screen.orientation.lock === 'function';
  if (!go || !canTurn) return;
  go.hidden = false;
  go.addEventListener('click', async () => {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch {
      // The browser said no: leave full screen if we got that far, and keep the tip as a plain ask.
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      go.hidden = true;
    }
  });
}
