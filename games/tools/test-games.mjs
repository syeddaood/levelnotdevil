// Browser tests for the games section.
//   1. Serve the repo:      npx serve . -p 5077
//   2. Get Playwright once: npx -y -p playwright-core node -e 0
//   3. Run:                 node games/tools/test-games.mjs [http://localhost:5077] [slug ...]
// Uses the installed Chrome. Exits 1 if anything fails.
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { GAMES } from '../shared/catalog.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cache = join(process.env.HOME, '.npm/_npx');
const pw = existsSync(cache) && readdirSync(cache).map(d => join(cache, d, 'node_modules/playwright-core/index.mjs')).find(existsSync);
if (!pw) { console.error('Playwright not found: run "npx -y -p playwright-core node -e 0" once, then try again.'); process.exit(1); }
const { chromium } = await import(pw);

const args = process.argv.slice(2);
const B = (args[0] && args[0].startsWith('http')) ? args.shift() : 'http://localhost:5077';
const only = new Set(args);
const games = GAMES.filter(g => g.ready && (!only.size || only.has(g.slug)));
const BUDGET = 300 * 1024;
const SITE_PAGES = ['/', '/faq', '/trailer', '/about', '/contact', '/privacy', '/terms'];

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ok  ' : '  FAIL'} ${msg}`); if (!cond) fails++; };
// the browser warns about allow-scripts + allow-same-origin on every game page; that is expected
const realErrors = list => list.filter(e => !/allow-scripts and allow-same-origin/.test(e));

const browser = await chromium.launch({ channel: 'chrome' });
async function page(w, h, mobile) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  // the home page's ad script is the owner's and is not part of these tests
  await ctx.route(/5gvci|googlesyndication|doubleclick/, r => r.abort());
  const p = await ctx.newPage();
  p.errors = []; p.urls = new Set();
  p.on('pageerror', e => p.errors.push('pageerror: ' + e.message));
  p.on('console', m => m.type() === 'error' && p.errors.push(m.text()));
  p.on('request', r => { const u = new URL(r.url()); if (u.origin === B) p.urls.add(u.pathname); });
  return p;
}
const gz = files => files.reduce((n, u) => {
  let f = join(ROOT, u); if (u.endsWith('/')) f += 'index.html'; else if (!/\.[a-z0-9]+$/i.test(u)) f += '.html';
  return existsSync(f) ? n + gzipSync(readFileSync(f)).length : n;
}, 0);

// ---------- 1. Static checks: no global CSS from the games section
console.log('\nCSS isolation');
{
  const css = readFileSync(join(ROOT, 'games/shared/site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [];
  css.replace(/([^{}]+)\{/g, (_, s) => { if (s.trim().startsWith('@')) return; s.split(',').map(x => x.trim()).filter(x => x && !/^(from|to|\d+%)$/.test(x)).forEach(x => selectors.push(x)); });
  const loose = selectors.filter(s => !/\.gm-/.test(s) && !/^:root$/.test(s));
  ok(loose.length === 0, `site.css: every selector is scoped to a .gm- class (${selectors.length} selectors${loose.length ? '; loose: ' + loose.slice(0, 5).join(' | ') : ''})`);
  const sitePagesLinkGameCss = SITE_PAGES.map(p => p === '/' ? 'index.html' : p.slice(1) + '.html')
    .filter(f => /games\/shared\/(game|site)\.css|games\/shared\/.*\.js/.test(readFileSync(join(ROOT, f), 'utf8')));
  ok(sitePagesLinkGameCss.length === 0, 'no existing page links any games CSS or JS');
}

// ---------- 2. Existing pages: nav link, no game code loaded, no errors
console.log('\nExisting pages');
for (const [w, h, m] of [[1440, 900, false], [375, 812, true]]) {
  const p = await page(w, h, m);
  for (const path of SITE_PAGES) {
    p.urls.clear(); p.errors.length = 0;
    await p.goto(B + path, { waitUntil: 'networkidle' });
    const link = await p.evaluate(() => !!document.querySelector('a[href="/games/"]'));
    // the home page shows the game cards' pictures (/games/shared/thumbs/*.svg); no game code may load
    const gameReqs = [...p.urls].filter(u => u.startsWith('/games/') && !/^\/games\/shared\/thumbs\/[\w-]+\.svg$/.test(u));
    ok(link && gameReqs.length === 0 && realErrors(p.errors).length === 0 && !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)),
      `${w}px ${path}: Games link ${link}, game files loaded ${gameReqs.length}, errors ${realErrors(p.errors).length}`);
  }
  await p.context().close();
}

// ---------- 3. Hub
console.log('\nHub /games/');
for (const [w, h, m] of [[1440, 900, false], [375, 812, true]]) {
  const p = await page(w, h, m);
  await p.goto(B + '/games/', { waitUntil: 'networkidle' });
  const r = await p.evaluate(() => ({
    cards: document.querySelectorAll('[data-gm-grid] li').length,
    soon: document.querySelectorAll('[data-gm-grid] .is-soon').length,
    daily: !document.querySelector('[data-gm-daily]').hidden && document.querySelector('[data-gm-daily] a')?.getAttribute('href'),
    overflow: document.documentElement.scrollWidth > innerWidth
  }));
  ok(r.cards === 10 && r.soon === 0, `${w}px: ${r.cards} cards, ${r.soon} marked Soon`);
  ok(!!r.daily && /\?daily=1$/.test(r.daily), `${w}px: daily banner links to ${r.daily}`);
  ok(!r.overflow, `${w}px: no sideways scroll`);
  await p.fill('[data-gm-search]', 'mahjong');
  const s = await p.evaluate(() => [...document.querySelectorAll('[data-gm-grid] li')].filter(l => !l.hidden).map(l => l.dataset.slug).join(','));
  ok(s === 'mahjong-calm', `${w}px: search "mahjong" -> ${s}`);
  await p.fill('[data-gm-search]', '');
  await p.click('[data-gm-cat="Cards"]');
  const c = await p.evaluate(() => [...document.querySelectorAll('[data-gm-grid] li')].filter(l => !l.hidden).map(l => l.dataset.slug).join(','));
  ok(c === 'solitaire-suite', `${w}px: Cards filter -> ${c}`);
  ok(realErrors(p.errors).length === 0, `${w}px: errors ${realErrors(p.errors).length} ${realErrors(p.errors).slice(0, 2).join(' | ')}`);
  await p.context().close();
}

// ---------- 4. Every game
for (const g of games) {
  console.log(`\n${g.name} (/games/${g.slug}/)`);
  for (const [w, h, m] of [[1440, 900, false], [375, 812, true]]) {
    const p = await page(w, h, m);
    const t0 = Date.now();
    await p.goto(`${B}/games/${g.slug}/`, { waitUntil: 'load' });
    const ready = await p.waitForSelector('.gm-stage.is-ready', { timeout: 8000 }).then(() => true, () => false);
    const ms = Date.now() - t0;
    await p.waitForTimeout(600);
    const f = p.frame({ url: new RegExp(`/games/${g.slug}/play`) });
    ok(ready && f, `${w}px: game ready in ${ms} ms`);
    if (!f) { await p.context().close(); continue; }
    const st = await p.evaluate(() => { const s = document.querySelector('.gm-stage').getBoundingClientRect(); return { w: Math.round(s.width), h: Math.round(s.height), overflow: document.documentElement.scrollWidth > innerWidth }; });
    const fo = await f.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    ok(!st.overflow && !fo, `${w}px: game area ${st.w}×${st.h}, nothing spills sideways`);
    // start a round the way a player does: click the start panel's main button
    await f.click('.gm-panel .gm-btn-primary', { timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(500);
    for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']) { await p.keyboard.press(k); await p.waitForTimeout(80); }
    const box = await p.locator('.gm-frame').boundingBox();
    if (m) await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await p.waitForTimeout(400);
    const y = await p.evaluate(() => scrollY);
    ok(y === 0, `${w}px: game keys do not scroll the page (scrollY ${y})`);
    // wrapper controls
    await p.click('[data-gm-action="restart"]'); await p.waitForTimeout(300);
    const before = await p.textContent('[data-gm-action="mute"]');
    await p.click('[data-gm-action="mute"]');
    const after = await p.textContent('[data-gm-action="mute"]');
    await p.click('[data-gm-action="mute"]');
    ok(/off/i.test(before) && /on/i.test(after), `${w}px: sound starts off ("${before.trim()}"), toggles to "${after.trim()}"`);
    // pause off screen
    await p.evaluate(() => { document.documentElement.style.height = '6000px'; scrollTo(0, 5000); }); await p.waitForTimeout(600);
    const paused = await f.evaluate(async () => (await import('/games/shared/lifecycle.js')).isPaused());
    await p.evaluate(() => { scrollTo(0, 0); document.documentElement.style.height = ''; }); await p.waitForTimeout(600);
    const resumed = await f.evaluate(async () => !(await import('/games/shared/lifecycle.js')).isPaused());
    ok(paused && resumed, `${w}px: pauses off screen (${paused}), resumes on screen (${resumed})`);
    // budget
    const kb = gz([...p.urls]);
    ok(kb < BUDGET, `${w}px: loaded ${(kb / 1024).toFixed(1)} KB gzipped (budget 300 KB)`);
    // 5 round trips
    for (let i = 0; i < 5; i++) {
      await p.goto(B + '/games/', { waitUntil: 'load' });
      await p.goto(`${B}/games/${g.slug}/`, { waitUntil: 'load' });
      await p.waitForSelector('.gm-stage.is-ready', { timeout: 8000 });
    }
    const frames = await p.evaluate(() => document.querySelectorAll('iframe').length);
    ok(frames === 1, `${w}px: after 5 round trips, ${frames} game frame on the page`);
    const errs = realErrors(p.errors);
    ok(errs.length === 0, `${w}px: console errors ${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
    await p.context().close();
  }
}

// ---------- 5. Links into games
console.log('\nLinks');
{
  const p = await page(1440, 900, false);
  const daily = games.find(g => g.daily);
  if (daily) {
    await p.goto(`${B}/games/${daily.slug}/?daily=1`, { waitUntil: 'load' });
    await p.waitForSelector('.gm-stage.is-ready', { timeout: 8000 });
    ok(p.frames().some(f => f.url().includes(`${daily.slug}/play?daily=1`)), `?daily=1 reaches the ${daily.name} game`);
  }
  if (games.some(g => g.slug === 'stunt-wheels')) {
    await p.goto(`${B}/games/stunt-wheels/play`);
    const code = await p.evaluate(async () => { const L = await import('/games/stunt-wheels/levels.js'); return L.encodeCustom(L.defaultCustom()); });
    await p.goto(`${B}/games/stunt-wheels/#lvl=${code}`, { waitUntil: 'load' });
    await p.waitForSelector('.gm-stage.is-ready', { timeout: 8000 }); await p.waitForTimeout(600);
    const f = p.frame({ url: /stunt-wheels\/play/ });
    const title = await f.evaluate(() => document.querySelector('.gm-panel h2')?.textContent);
    ok(title === 'Shared level', `a shared Stunt Wheels link opens the shared level ("${title}")`);
  }
  await p.context().close();
}

await browser.close();
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks pass');
process.exit(fails ? 1 : 0);
