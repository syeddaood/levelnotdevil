// node shots.mjs <outdir> [base] : screenshots of key pages at 375/768/1440 + console errors
import { readdirSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const c = join(process.env.HOME, '.npm/_npx'); const pw = readdirSync(c).map(d => join(c, d, 'node_modules/playwright-core/index.mjs')).find(existsSync);
const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome' });
const OUT = process.argv[2], BASE = process.argv[3] || 'http://localhost:5077';
const pages = [['home', '/'], ['faq', '/faq'], ['trailer', '/trailer'], ['about', '/about'], ['privacy', '/privacy']];
for (const w of [375, 768, 1440]) for (const [n, u] of pages) {
  const ctx = await b.newContext({ viewport: { width: w, height: w === 375 ? 812 : w === 768 ? 1024 : 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  // seen-intro save so the home page shows the title screen, same as a returning visitor
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('til-map-v1')) localStorage.setItem('til-map-v1', JSON.stringify({ introSeen: true })); } catch {} });
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.route(/5gvci|googlesyndication|doubleclick/, r => r.abort());
  await p.goto(BASE + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelectorAll('video').forEach(v => { v.pause(); v.currentTime = 0; }));
  // the home page scrolls inside #shell, not the window: let it grow so a full-page shot shows everything
  await p.evaluate(() => { const s = document.getElementById('shell'); if (s && s.scrollHeight > s.clientHeight + 50) { document.documentElement.style.height = 'auto'; document.body.style.height = 'auto'; document.body.style.overflow = 'visible'; s.style.height = s.scrollHeight + 'px'; s.style.overflow = 'visible'; } });
  await p.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }); })));
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/${n}-${w}.png`, fullPage: true, animations: 'disabled' });
  console.log(n, w, 'errors', errors.length ? JSON.stringify(errors).slice(0, 200) : 0);
  await ctx.close();
}
await b.close();
