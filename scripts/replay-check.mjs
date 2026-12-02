// Brief section 1.3: "Add a test that replays every recording through the
// real game loop (headless) and checks that the player reaches the door."
//
// Loads the real page in headless Chromium, and for each solutions/<num>.json
// recording, drives js/recorder.js's replayRecording() — the exact physics.js
// updatePlayer() real play uses, stepped at a fixed 1/60s per recorded frame
// — then reports whether the player reached that level's door.
//
// Run: npm run replay-solutions
// Needs a dev server; spins up its own temporary one if nothing is already
// serving the page, so it never disturbs a server you already have running.

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawn } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SOLUTIONS_DIR = join(ROOT, 'solutions');
const PORT = 5099; // dedicated port so this never collides with a dev server you're using

async function findPlaywrightCore() {
  const npxCache = join(process.env.HOME || '', '.npm', '_npx');
  if (!existsSync(npxCache)) return null;
  for (const dir of readdirSync(npxCache)) {
    const candidate = join(npxCache, dir, 'node_modules', 'playwright-core', 'index.mjs');
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

async function isServerUp(port) {
  try {
    const res = await fetch(`http://localhost:${port}/`);
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const pwPath = await findPlaywrightCore();
  if (!pwPath) {
    console.error('playwright-core not found under ~/.npm/_npx — run `npx playwright-core` once first, or adjust this script.');
    process.exitCode = 1;
    return;
  }

  let ownServer = null;
  let port = PORT;
  if (await isServerUp(5055)) {
    port = 5055; // reuse an already-running dev server instead of starting a second one
  } else {
    ownServer = spawn('npx', ['serve', '.', '-p', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 40 && !(await isServerUp(PORT)); i++) await new Promise(r => setTimeout(r, 150));
  }

  const { chromium } = await import(pwPath);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('[page error]', e.message));
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle' });

  const files = existsSync(SOLUTIONS_DIR)
    ? readdirSync(SOLUTIONS_DIR).filter(f => f.endsWith('.json'))
    : [];

  if (!files.length) {
    console.log(`No recordings in ${SOLUTIONS_DIR} yet — nothing to replay.`);
  }

  const results = [];
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(SOLUTIONS_DIR, file), 'utf8'));
    const num = data.level;
    const result = await page.evaluate(async ({ num, frames }) => {
      const levels = await import('/js/levels.js');
      const recorder = await import('/js/recorder.js');
      const idx = levels.LEVELS.findIndex(l => l.num === num);
      if (idx < 0) return { error: `no level with num ${num}` };
      return { idx, ...recorder.replayRecording(idx, frames) };
    }, { num, frames: data.frames });
    results.push({ file, num, ...result });
  }

  await browser.close();
  if (ownServer) ownServer.kill();

  let failed = 0;
  results.forEach(r => {
    if (r.error) { console.log(`[${r.num}] ERROR: ${r.error}`); failed++; return; }
    if (r.reachedGoal) {
      console.log(`[${r.num}] PASS — reached the door in ${r.framesPlayed} frames (${(r.framesPlayed / 60).toFixed(1)}s)`);
    } else if (r.diedAtFrame >= 0) {
      console.log(`[${r.num}] FAIL — died at frame ${r.diedAtFrame} (${(r.diedAtFrame / 60).toFixed(1)}s), never reached the door`);
      failed++;
    } else {
      console.log(`[${r.num}] FAIL — recording ran out (${r.framesPlayed} frames) without reaching the door`);
      failed++;
    }
  });

  console.log(`\n${results.length - failed}/${results.length} recordings reached the door.`);
  process.exitCode = failed > 0 ? 1 : 0;
}

main();
