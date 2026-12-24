/* Christmas snow: small, light flakes on one see-through canvas over the whole page.
   Loaded only while the Christmas touch is on (the script in each page's <head>).
   Every flake has its own size, speed and sway; the cursor (or a finger) pushes the
   flakes near it and drags them along the way it moves.
   Some flakes land on the top edge of the cards and boxes on the page and pile up there;
   moving the cursor over a pile brushes the snow off in a little puff.
   Flakes are never drawn over a game that is being played: the stage, the builder and
   the arcade game frames stay clear (the intro, the title screen and the map get snow). */
(function () {
  if (window.__xmasSnow) return;
  var api = window.__xmasSnow = {};             // api.flakes: for checks in the console

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv, ctx, W = 0, H = 0, dpr = 1, flakes = [], last = 0, clear = [], clearAt = 0;
  var mx = -1e4, my = -1e4, mvx = 0, mvy = 0, mt = 0, wind = 0, running = false;
  var R = 130;                                  // how far the cursor reaches, in CSS px

  // Blocks that snow piles up on (their top edge).
  var SEL = '#wrap, .site-nav, .site-card, .faq-item, .gm-card, .gm-box, .gm-daily, .gm-me, .home-world-card, .home-game, .gm-btn, .gm-how, .site-footer';
  var CW = 3, HMAX = 10, BRUSH = 34;             // pile column width, tallest pile, brush reach (px)
  var piles = new Map(), surf = [], puffs = [], scanAt = 0, scrolled = false;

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
      ex: 0, ey: 0,                             // extra speed from the cursor, fades out
      land: Math.random() < 0.6                 // the others fall past every block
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

  // ---- piles of snow on the blocks ----
  function capAt(p, i) {                        // lower at the two ends, so a pile has round corners
    var e = Math.min(i, p.n - 1 - i);
    return HMAX * Math.min(1, (e + 1) / 5);
  }
  function makePile(el, w) {
    var n = Math.max(2, Math.floor(w / CW)), p = { el: el, n: n, h: new Float32Array(n), x: 0, y: 0, w: w, on: false };
    // it has been snowing for a while: start with a light, uneven layer
    var a = rand(0, 6), b = rand(0, 6);
    for (var i = 0; i < n; i++) p.h[i] = capAt(p, i) * (0.5 + 0.2 * Math.sin(a + i * 0.21) + 0.12 * Math.sin(b + i * 0.57));
    return p;
  }
  function fit(p, w) {                          // the block changed width: stretch the pile to match
    var n = Math.max(2, Math.floor(w / CW));
    if (n !== p.n) {
      var h = new Float32Array(n);
      for (var i = 0; i < n; i++) h[i] = p.h[Math.min(p.n - 1, Math.floor(i * p.n / n))];
      p.h = h; p.n = n;
      for (i = 0; i < n; i++) if (p.h[i] > capAt(p, i)) p.h[i] = capAt(p, i);
    }
    p.w = w;
  }
  // Is the top edge of this block really in view (not under a menu, a dialog or a game screen)?
  function topShows(el, r) {
    var y = r.top + 2;
    for (var k = 1; k <= 3; k++) {
      var hit = document.elementFromPoint(r.left + r.width * k / 4, y);
      if (!hit || (hit !== el && !el.contains(hit))) return false;
    }
    return true;
  }
  function scan() {
    surf = [];
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i], r = el.getBoundingClientRect();
      if (r.width < 48 || r.height < 16 || r.top < 24 || r.top > H) continue;   // 24: below the lights
      var p = piles.get(el);
      if (!p) { p = makePile(el, r.width); piles.set(el, p); }
      fit(p, r.width);
      p.x = r.left; p.y = r.top;
      p.on = !inClear(r.left + r.width / 2, r.top + 1) && topShows(el, r);
      if (p.on) surf.push(p);
    }
  }
  function follow() {                           // after a scroll: the piles move with their blocks
    for (var i = 0; i < surf.length; i++) {
      var p = surf[i], r = p.el.getBoundingClientRect();
      p.x = r.left; p.y = r.top;
      if (r.top < 24 || r.top > H) p.on = false;
    }
  }
  // A falling flake that reaches the top of a pile stays there.
  function land(f, x, y0, y1) {
    for (var i = 0; i < surf.length; i++) {
      var p = surf[i];
      if (!p.on || x < p.x || x >= p.x + p.n * CW) continue;
      var c = Math.floor((x - p.x) / CW), top = p.y - p.h[c];
      if (y0 < top && y1 >= top) {
        var a = 0.7 + f.r * 0.9;
        for (var d = -2; d <= 2; d++) {
          var j = c + d;
          if (j < 0 || j >= p.n) continue;
          var add = a * (d === 0 ? 1 : (d === 1 || d === -1) ? 0.55 : 0.2);
          p.h[j] = Math.min(capAt(p, j), p.h[j] + add);
        }
        return true;
      }
    }
    return false;
  }
  // Snow slides down a steep side, and the cursor brushes it off.
  function tend(dt) {
    var speed = Math.abs(mvx) + Math.abs(mvy);
    for (var i = 0; i < surf.length; i++) {
      var p = surf[i];
      if (!p.on) continue;
      var h = p.h, n = p.n;
      for (var j = 0; j < n - 1; j++) {
        var diff = h[j] - h[j + 1];
        if (diff > 2 || diff < -2) { var m = (diff - (diff > 0 ? 2 : -2)) * Math.min(1, dt * 6) * 0.5; h[j] -= m; h[j + 1] += m; }
      }
      if (mx < p.x - BRUSH || mx > p.x + p.n * CW + BRUSH || my < p.y - HMAX - BRUSH || my > p.y + BRUSH) continue;
      var vy = Math.abs(my - p.y + HMAX / 2), ky = Math.max(0, 1 - vy / (BRUSH + HMAX));
      var c0 = Math.max(0, Math.floor((mx - BRUSH - p.x) / CW)), c1 = Math.min(n - 1, Math.ceil((mx + BRUSH - p.x) / CW));
      for (j = c0; j <= c1; j++) {
        if (h[j] < 0.05) continue;
        var cx = p.x + j * CW + CW / 2, kx = 1 - Math.abs(cx - mx) / BRUSH;
        if (kx <= 0) continue;
        var take = Math.min(h[j], (45 + speed * 0.4) * kx * ky * dt);
        h[j] -= take;
        // what was brushed off flies away in a little puff
        if (puffs.length < 260 && Math.random() < take * 0.9) {
          var side = cx < mx ? -1 : 1;
          puffs.push({ x: cx, y: p.y - h[j] - 1, vx: mvx * 0.45 + side * rand(30, 90), vy: -rand(50, 130) + mvy * 0.3, r: rand(0.7, 1.6), t: 0, life: rand(0.6, 1.1) });
        }
      }
    }
  }
  function drawPiles() {
    var i, j, p, h;
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#DDEFF8';                  // the body of the snow, a little blue
    ctx.beginPath();
    for (i = 0; i < surf.length; i++) {
      p = surf[i]; if (!p.on) continue; h = p.h;
      for (j = 0; j < p.n; j++) { var t = Math.round(h[j]); if (t > 0) ctx.rect(p.x + j * CW, p.y - t, CW, t); }
    }
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';                  // a bright top
    ctx.beginPath();
    for (i = 0; i < surf.length; i++) {
      p = surf[i]; if (!p.on) continue; h = p.h;
      for (j = 0; j < p.n; j++) { var u = Math.round(h[j]); if (u > 1) ctx.rect(p.x + j * CW, p.y - u, CW, 1); }
    }
    ctx.fill();
    ctx.fillStyle = '#F2FBFF';
    for (i = 0; i < puffs.length; i++) {
      var q = puffs[i];
      if (clear.length && inClear(q.x, q.y)) continue;
      ctx.globalAlpha = 0.9 * (1 - q.t / q.life);
      ctx.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    }
    ctx.globalAlpha = 1;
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
    drawPiles();
  }

  function step(t) {
    var dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    if (t - clearAt > 300) { findClear(); clearAt = t; }
    if (t - scanAt > 500) { scan(); scanAt = t; scrolled = false; }
    else if (scrolled) { follow(); scrolled = false; }
    // the cursor's own speed fades out a moment after it stops
    var k = Math.exp(-dt * 4);
    mvx *= k; mvy *= k;
    // a light breeze that leans toward the side the cursor is on
    var target = mx > -1e3 ? ((mx / W) - 0.5) * 18 : 0;
    wind += (target - wind) * Math.min(1, dt * 0.8);
    var dk = Math.exp(-dt * 1.6), R2 = R * R;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i], y0 = f.y;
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
      if (f.land && f.y > y0 && land(f, x, y0, y)) { flakes[i] = flake(false); continue; }
      if (y > H + 10 || y < -60 || x < -40 || x > W + 40) {
        var n = flake(false);
        if (x < -40) n.x = W + 20; else if (x > W + 40) n.x = -20;
        flakes[i] = n;
      }
    }
    tend(dt);
    for (i = puffs.length - 1; i >= 0; i--) {
      var q = puffs[i];
      q.t += dt; q.vy += 300 * dt; q.vx *= Math.exp(-dt * 2);
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.t > q.life) puffs.splice(i, 1);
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
    api.flakes = flakes; api.piles = piles; api.surf = function () { return surf; }; api.puffs = puffs;
    size();
    findClear();
    window.addEventListener('resize', function () { size(); if (reduce) { findClear(); scan(); draw(); } });
    if (reduce) { scan(); draw(); return; }               // still snow and still piles, no motion
    document.addEventListener('scroll', function () { clearAt = 0; scrolled = true; }, { capture: true, passive: true });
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
