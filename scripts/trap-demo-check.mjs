// Part 3 audit (brief rule D): drives each of the 10 new trap types in its
// own demo level (js/data/trapDemoLevels.js) through real physics — the
// same updatePlayer() the game itself calls, stepped at a fixed 1/60s, no
// wall-clock timing — and reports a one-line pass/fail per trap: the golden
// path survives, and (where the mechanic has an obvious wrong move) that
// wrong move is actually punished, proving the hazard is real and not just
// cosmetic.
//
// Run: npm run trap-demo-check
// Needs a dev server; reuses one already running on :5055, or spins up its
// own temporary one on :5099 (same pattern as replay-check.mjs).

import { readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawn } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PORT = 5099;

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
    port = 5055;
  } else {
    ownServer = spawn('npx', ['serve', '.', '-p', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 40 && !(await isServerUp(PORT)); i++) await new Promise(r => setTimeout(r, 150));
  }

  const { chromium } = await import(pwPath);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const consoleErrors = [];
  page.on('pageerror', e => consoleErrors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle' });

  const results = await page.evaluate(async () => {
    const stateMod = await import('/js/state.js');
    const worldMod = await import('/js/world.js');
    const physicsMod = await import('/js/physics.js');
    const demoMod = await import('/js/data/trapDemoLevels.js');
    const configMod = await import('/js/config.js');
    const { player, world, keys } = stateMod;
    const { PH } = configMod;
    const TILE = 24;
    const onFloorY = row => row * TILE - PH; // feet resting exactly on that row's floor

    function resetKeys() { ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'a', 'd', 'w', ' '].forEach(k => { keys[k] = false; }); }

    function load(key) {
      resetKeys();
      const lvl = demoMod.findTrapDemo(key);
      worldMod.loadDemoLevel(lvl);
      return lvl;
    }

    function step(n, onFrame) {
      for (let i = 0; i < n; i++) {
        if (onFrame) onFrame(i);
        if (player.dead) return i;
        physicsMod.updatePlayer(() => {}, 1 / 60);
      }
      return n;
    }

    const out = {};

    // 1. coin_bait — walking straight through grabs all 3 coins and springs
    // the hidden spike; moving steadily (not lingering) should clear it.
    {
      const lvl = load('coin_bait');
      const def = lvl.traps[0];
      resetKeys(); keys.ArrowRight = true;
      step(400);
      out.coin_bait = {
        pass: !player.dead && /SPRUNG/.test(def._state),
        note: `survived=${!player.dead}, finalX=${Math.round(player.x)}, state="${def._state}"`
      };
    }

    // 2. chasing_saw — golden path: hold right the whole way; the saw (2.0
    // px/f) is slower than the player (3.4 px/f) so it can never catch up.
    {
      const lvl = load('chasing_saw');
      const def = lvl.traps[0];
      resetKeys(); keys.ArrowRight = true;
      step(400);
      out.chasing_saw = {
        pass: !player.dead && player.x > 34 * TILE,
        note: `survived=${!player.dead}, finalX=${Math.round(player.x)}, state="${def._state}"`
      };
    }

    // 3. homing_shot — golden path: retreat from the moment of spawn. The
    // shot (2.6 px/f) is slower than the player (3.4 px/f), so a target
    // that's already moving away when it fires is never caught.
    {
      const lvl = load('homing_shot');
      const def = lvl.traps[0];
      resetKeys(); keys.ArrowLeft = true;
      const framesRun = step(400);
      out.homing_shot = {
        pass: !player.dead,
        note: `survived=${!player.dead}, framesRun=${framesRun}, finalX=${Math.round(player.x)}, state="${def._state}"`
      };
    }

    // 4. failing_jetpack — golden path: hold right the whole way; the
    // pickup is passive (no key needed) and fuel is tuned to clear the gap.
    {
      load('failing_jetpack');
      resetKeys(); keys.ArrowRight = true;
      step(400);
      out.failing_jetpack = {
        pass: !player.dead && player.x > 24 * TILE,
        note: `survived=${!player.dead}, finalX=${Math.round(player.x)}`
      };
    }

    // 5. size_button — golden path: the main floor is never touched by the
    // trap, so walking straight across (never detouring to the bonus
    // platform) always reaches the far side regardless of the button.
    // Separately, pressing the button for real should still shrink the
    // bonus platform exactly once, without crashing.
    {
      load('size_button');
      resetKeys(); keys.ArrowRight = true;
      step(400);
      const mainPathOk = !player.dead && player.x > 34 * TILE;

      load('size_button');
      const def2 = demoMod.findTrapDemo('size_button').traps[0];
      player.x = 10 * TILE; player.y = onFloorY(18);
      step(40);
      out.size_button = {
        pass: mainPathOk && def2._state === 'SHRUNK',
        note: `mainPathOk=${mainPathOk}, buttonState="${def2._state}"`
      };
    }

    // 6. wrong_button — pressing the WRONG button should pop the spike;
    // pressing the CORRECT one should not.
    {
      load('wrong_button');
      const defWrong = demoMod.findTrapDemo('wrong_button').traps[0];
      player.x = 10 * TILE; player.y = onFloorY(18); player.vx = 0; player.vy = 0;
      step(10);
      const wrongState = defWrong._state; // snapshot before the next load() reuses/mutates this same def object
      const wrongPopped = /WRONG/.test(wrongState);

      load('wrong_button');
      const defRight = demoMod.findTrapDemo('wrong_button').traps[0];
      player.x = 14 * TILE; player.y = onFloorY(18); player.vx = 0; player.vy = 0;
      step(10);
      const rightState = defRight._state;
      const rightSafe = /correct/.test(rightState) && !/WRONG/.test(rightState);

      out.wrong_button = {
        pass: wrongPopped && rightSafe,
        note: `wrongButtonState="${wrongState}", correctButtonState="${rightState}"`
      };
    }

    // 7. clone_mirror — walking straight across the axis with no jump
    // should die (the hazard is real); jumping once near the axis should
    // clear it.
    {
      load('clone_mirror');
      resetKeys(); keys.ArrowRight = true;
      const framesA = step(400);
      const diedWalking = player.dead;

      load('clone_mirror');
      resetKeys(); keys.ArrowRight = true;
      // One full-height jump (held, not tapped — releasing early cuts the
      // arc short) started with enough runway before the axis to be near
      // its ~114px peak (well over the clone's ~37px body height) by the
      // time x crosses it.
      let jumpT = -1;
      step(400, i => {
        if (jumpT < 0 && player.x > 16 * TILE) jumpT = i;
        keys.ArrowUp = jumpT >= 0 && i - jumpT < 25;
      });
      const survivedJumping = !player.dead;

      out.clone_mirror = {
        pass: diedWalking && survivedJumping,
        note: `diedWalking=${diedWalking} (framesA=${framesA}), survivedJumping=${survivedJumping}`
      };
    }

    // 8. glitch_tiles — crossing right at t=0 (tiles solid) should survive;
    // crossing while the tiles are in their "gone" window should fall.
    {
      load('glitch_tiles');
      player.x = 14 * TILE; player.y = onFloorY(18); player.vx = 0; player.vy = 0;
      resetKeys(); keys.ArrowRight = true;
      step(120);
      const survivedSolidWindow = !player.dead && player.x > 25 * TILE;

      const lvl2 = load('glitch_tiles');
      const def2 = lvl2.traps[0];
      resetKeys();
      step(100); // period=120f, goneStart=96f — 100f lands inside "gone"
      const goneWhileWaiting = /tiles gone/.test(def2._state);
      resetKeys(); keys.ArrowRight = true;
      player.x = 14 * TILE; player.y = onFloorY(18); player.vx = 0; player.vy = 0;
      step(150);
      const fellInGoneWindow = player.dead || player.y > 19 * TILE;

      out.glitch_tiles = {
        pass: survivedSolidWindow && goneWhileWaiting && fellInGoneWindow,
        note: `survivedSolidWindow=${survivedSolidWindow}, goneWhileWaiting=${goneWhileWaiting}, fellInGoneWindow=${fellInGoneWindow}`
      };
    }

    // 9. wall_wrap — retreating (away from the edge) always reaches the
    // goal safely; walking INTO the edge wraps around onto the waiting spike.
    {
      load('wall_wrap');
      resetKeys(); keys.ArrowLeft = true;
      step(150); // well short of reaching the left edge and wrapping back around
      const safeRouteOk = !player.dead && player.x < 22 * TILE;

      load('wall_wrap');
      resetKeys(); keys.ArrowRight = true;
      step(400);
      const wrapIsLethal = player.dead;

      out.wall_wrap = {
        pass: safeRouteOk && wrapIsLethal,
        note: `safeRouteOk=${safeRouteOk}, wrapIsLethal=${wrapIsLethal}`
      };
    }

    // 10. gravity_button — pressing it flips world.grav and player.vy
    // exactly once; the main floor path is unaffected if it's never pressed.
    {
      load('gravity_button');
      resetKeys(); keys.ArrowRight = true;
      step(400);
      const mainPathOk = !player.dead && player.x > 34 * TILE;

      load('gravity_button');
      const def2 = demoMod.findTrapDemo('gravity_button').traps[0];
      const gravBefore = world.grav;
      player.x = 10 * TILE; player.y = onFloorY(18); player.vx = 0; player.vy = -2;
      step(10);
      const flipped = world.grav === -gravBefore && /flipped/.test(def2._state);

      out.gravity_button = {
        pass: mainPathOk && flipped,
        note: `mainPathOk=${mainPathOk}, gravBefore=${gravBefore}, gravAfter=${world.grav}, state="${def2._state}"`
      };
    }

    return out;
  });

  await browser.close();
  if (ownServer) ownServer.kill();

  console.log('Part 3 trap demo audit\n' + '='.repeat(60));
  let failed = 0;
  for (const [key, r] of Object.entries(results)) {
    console.log(`[${r.pass ? 'PASS' : 'FAIL'}] ${key} — ${r.note}`);
    if (!r.pass) failed++;
  }
  console.log('='.repeat(60));
  if (consoleErrors.length) {
    console.log('Console/page errors during the run:');
    consoleErrors.forEach(e => console.log('  ' + e));
    failed++;
  }
  console.log(`\n${Object.keys(results).length - failed >= 0 ? Object.keys(results).length - failed : 0}/${Object.keys(results).length} traps passed.`);
  process.exitCode = failed > 0 ? 1 : 0;
}

main();
