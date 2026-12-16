// Renders games/<slug>/og.png (1200×630 social preview) for every ready game from its
// thumbnail. Needs a local server on the repo and Playwright (npx -p playwright-core):
//   node games/tools/og.mjs [http://localhost:5077]
// Then run pages.mjs again so the pages point at the new images.
import { readdirSync, existsSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { GAMES } from '../shared/catalog.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cache = join(process.env.HOME, '.npm/_npx');
const pw = existsSync(cache) && readdirSync(cache).map(d => join(cache, d, 'node_modules/playwright-core/index.mjs')).find(existsSync);
if (!pw) { console.error('Playwright not found: run "npx -y -p playwright-core node -e 0" once, then try again.'); process.exit(1); }
const { chromium } = await import(pw);
const BASE = process.argv[2] || 'http://localhost:5077';
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const g of GAMES.filter(g => g.ready)) {
  await p.goto(`${BASE}/games/`);
  await p.setContent(`<!DOCTYPE html><html><head><base href="${BASE}/">
<link href="https://fonts.googleapis.com/css2?family=Bungee&family=IBM+Plex+Mono:wght@500;700&display=swap" rel="stylesheet">
<style>
body{margin:0;width:1200px;height:630px;background:radial-gradient(ellipse at 30% 0%,#22545E 0%,transparent 60%),linear-gradient(180deg,#163A42,#0A1C24);color:#D8EDF1;font-family:'IBM Plex Mono',monospace;display:flex;align-items:center;gap:56px;padding:0 64px;box-sizing:border-box}
.t{width:560px;height:350px;border-radius:18px;border:3px solid #0D061D;box-shadow:0 18px 40px rgba(0,0,0,.45);overflow:hidden;background:#160935;flex:none}
.t img{width:100%;height:100%;display:block}
.k{font:700 22px 'IBM Plex Mono';letter-spacing:.18em;color:#63DEF7;text-transform:uppercase}
h1{font:400 64px/1.05 Bungee;margin:18px 0 22px;color:${g.color}}
p{font:500 26px/1.45 'IBM Plex Mono';margin:0;color:#D8EDF1}
.c{margin-top:30px;display:inline-block;font:700 18px 'IBM Plex Mono';letter-spacing:.12em;text-transform:uppercase;border:2px solid #63DEF7;color:#63DEF7;border-radius:999px;padding:8px 18px}
</style></head><body>
<div class="t"><img src="games/shared/thumbs/${g.slug}.svg" alt=""></div>
<div><div class="k">Pawive games · ${esc(g.category)}</div><h1>${esc(g.name)}</h1><p>${esc(g.blurb)}</p><span class="c">Free · play in your browser</span></div>
</body></html>`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: join(ROOT, 'games', g.slug, 'og.png') });
  console.log('wrote', `games/${g.slug}/og.png`);
}
await b.close();
