// node games-audit/tools/game-shots.mjs <outdir> [base]: the hub at 1440 and 375 px, and every game mid-round at 1440 and 375 px.
import { readdirSync, existsSync, mkdirSync } from 'node:fs'; import { join } from 'node:path';
import { GAMES } from '../../games/shared/catalog.js';
const c = join(process.env.HOME, '.npm/_npx'); const pw = readdirSync(c).map(d => join(c, d, 'node_modules/playwright-core/index.mjs')).find(existsSync);
const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome' });
const OUT = process.argv[2], BASE = process.argv[3] || 'http://localhost:5077'; mkdirSync(OUT, { recursive: true });
for (const [w, h, m] of [[1440, 900, false], [375, 812, true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: m, isMobile: m, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.goto(BASE + '/games/', { waitUntil: 'networkidle' });
  await p.screenshot({ path: `${OUT}/hub-${w}.png`, fullPage: true });
  for (const g of GAMES.filter(g => g.ready)) {
    await p.goto(`${BASE}/games/${g.slug}/`, { waitUntil: 'load' }); await p.waitForSelector('.gm-stage.is-ready'); await p.waitForTimeout(500);
    const f = p.frame({ url: new RegExp(`${g.slug}/play`) });
    await f.click('.gm-panel .gm-btn-primary', { timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(1500);
    await p.locator('.gm-box, .gm-stage').first().screenshot({ path: `${OUT}/${g.slug}-${w}.png` });
  }
  await ctx.close();
}
await b.close();
