/* Christmas snow: small, light flakes on one see-through canvas over the whole page.
   Loaded only while the Christmas touch is on (the script in each page's <head>).
   Every flake has its own size, speed and sway; the cursor (or a finger) pushes the
   flakes near it and drags them along the way it moves.
   Flakes are never drawn over a game that is being played: the stage, the builder and
   the arcade game frames stay clear (the intro, the title screen and the map get snow). */
(function () {
  if (window.__xmasSnow) return;
  var api = window.__xmasSnow = {};             // api.flakes: for checks in the console

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv, ctx, W = 0, H = 0, dpr = 1, flakes = [], last = 0, clear = [], clearAt = 0;
  var mx = -1e4, my = -1e4, mvx = 0, mvy = 0, mt = 0, wind = 0, running = false;
  var R = 130;                                  // how far the cursor reaches, in CSS px

  function rand(a, b) { return a + Math.random() * (b - a); }

  function flake(anyY) {
    var s = Math.random();
    s = s * s;                                  // mostly tiny, a few larger
    return {
      x: rand(-20, W + 20),
      y: anyY ? rand(-10, H) : rand(-30, -4),
      r: 0.6 + s * 1.7,                         // radius 0.6 .. 2.3 px
      a: 0.35 + Math.random() * 0.55,           // opacity
      vy: 16 + s * 34 + rand(0, 10),            // fall speed, px/s (bigger = nearer = faster)
      sw: rand(6, 22),                          // sway width
      sf: rand(0.4, 1.3),                       // sway speed
      ph: rand(0, 6.283),
      ex: 0, ey: 0                              // extra speed from the cursor, fades out
    };
  }

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.max(35, Math.min(150, Math.round(W * H / 11000)));
    while (flakes.length < want) flakes.push(flake(true));
    flakes.length = want;
  }

  // Game areas that are being played: no flakes there.
  function findClear() {
    clear = [];
    var wrap = document.getElementById('wrap');
    if (wrap && !/\bon-(title|map|intro)\b/.test(wrap.className)) clear.push(wrap.getBoundingClientRect());
    var g = document.querySelectorAll('.gm-stage');
    for (var i = 0; i < g.length; i++) clear.push(g[i].getBoundingClientRect());
  }
  function inClear(x, y) {
    for (var i = 0; i < clear.length; i++) {
      var b = clear[i];
      if (x > b.left - 3 && x < b.right + 3 && y > b.top - 3 && y < b.bottom + 3) return true;
    }
    return false;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#F2FBFF';
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var x = f.x + Math.sin(f.ph) * f.sw, y = f.y;
      if (clear.length && inClear(x, y)) continue;
      ctx.globalAlpha = f.a;
      if (f.r < 1) ctx.fillRect(x - f.r, y - f.r, f.r * 2, f.r * 2);
      else { ctx.beginPath(); ctx.arc(x, y, f.r, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  function step(t) {
    var dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    if (t - clearAt > 300) { findClear(); clearAt = t; }
    // the cursor's own speed fades out a moment after it stops
    var k = Math.exp(-dt * 4);
    mvx *= k; mvy *= k;
    // a light breeze that leans toward the side the cursor is on
    var target = mx > -1e3 ? ((mx / W) - 0.5) * 18 : 0;
    wind += (target - wind) * Math.min(1, dt * 0.8);
    var dk = Math.exp(-dt * 1.6), R2 = R * R;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.ph += f.sf * dt;
      f.y += (f.vy + f.ey) * dt;
      f.x += (wind * (0.5 + f.r / 2.3) + f.ex) * dt;
      var x = f.x + Math.sin(f.ph) * f.sw, y = f.y;
      var dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
      if (d2 < R2) {
        var d = Math.sqrt(d2) || 1, near = 1 - d / R;
        near *= near;
        // pushed away from the cursor, and carried along the way it moves
        f.ex += (dx / d * 260 + mvx * 2.2) * near * dt;
        f.ey += (dy / d * 260 + mvy * 2.2) * near * dt;
      }
      f.ex *= dk; f.ey *= dk;
      if (y > H + 10 || y < -60 || x < -40 || x > W + 40) {
        var n = flake(false);
        if (x < -40) n.x = W + 20; else if (x > W + 40) n.x = -20;
        flakes[i] = n;
      }
    }
    draw();
    if (document.hidden) running = false; else requestAnimationFrame(step);
  }
  function run() { if (!running) { running = true; last = 0; requestAnimationFrame(step); } }
  function away() { mx = my = -1e4; mvx = mvy = 0; }

  function move(e) {
    var t = performance.now(), dt = Math.max(16, t - mt) / 1000;
    if (mx > -1e3 && t - mt < 200) {
      mvx = mvx * 0.6 + ((e.clientX - mx) / dt) * 0.4;
      mvy = mvy * 0.6 + ((e.clientY - my) / dt) * 0.4;
      var cap = 900;
      if (mvx > cap) mvx = cap; else if (mvx < -cap) mvx = -cap;
      if (mvy > cap) mvy = cap; else if (mvy < -cap) mvy = -cap;
    }
    mx = e.clientX; my = e.clientY; mt = t;
  }

  function start() {
    cv = document.createElement('canvas');
    cv.id = 'xmas-snow';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    ctx = cv.getContext('2d');
    if (!ctx) return;
    api.flakes = flakes;
    size();
    findClear();
    window.addEventListener('resize', function () { size(); if (reduce) { findClear(); draw(); } });
    if (reduce) { draw(); return; }                       // still snow, no motion
    document.addEventListener('scroll', function () { clearAt = 0; }, { capture: true, passive: true });
    window.addEventListener('pointermove', move, { passive: true });
    // a finger lifted, or the mouse left the window: nothing pushes the snow any more
    window.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') away(); }, { passive: true });
    window.addEventListener('pointercancel', away, { passive: true });
    document.documentElement.addEventListener('mouseleave', away);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
    run();
  }

  // After the page has loaded, so the snow never slows the first paint.
  function later() { ('requestIdleCallback' in window) ? requestIdleCallback(start, { timeout: 1500 }) : setTimeout(start, 300); }
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
})();
