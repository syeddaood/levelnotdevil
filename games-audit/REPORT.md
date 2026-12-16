# Games section: Phase 3 report

Branch `feature/games`, from `main` at `625cfb6`. Nothing from this branch has been pushed to `main` or deployed to pawive.com yet.

## Summary

- **New pages:**
  - `/games/` is the hub.
  - There are 10 game pages, one per game, at `/games/<slug>/`.
  - Every game runs in a sandboxed iframe.
- **Existing site:** the only change to the existing pages is one "Games" link:
  - in the nav of the 6 site pages;
  - in the "Play" column of the home page footer.
- **Tests:** all checks pass.
  - The stage check (`npm run retro-check`) still passes.
  - The new browser tests (`games/tools/test-games.mjs`) pass all 190 checks.
- **Lighthouse:** home, FAQ, trailer and about score 100 / 100 / 100 / 100, the same as before. The new hub and game pages score 100 too.
- **Size:** each game page loads 58–85 KB gzipped in total, against a budget of 300 KB.

## 1. What was built

| Game | Category | What is in it | Game code (gzipped) |
|---|---|---|---|
| Block Drop | Puzzle | 8×8 board, drag or tap to place, combos, bombs and new-pieces power-ups, one undo, daily board | 12.7 KB |
| Merge Up | Puzzle | 3×3 to 6×6 boards, Classic and 3-minute Blitz, optional wildcards and blockers, 3 undos, 6 tile themes to earn | 11.1 KB |
| Solitaire Suite | Cards | Klondike (draw 1/3), Spider (1/2/4 suits), FreeCell, Pyramid, TriPeaks; unlimited undo; hints that explain the move; Easy deals that are always winnable; daily deal | 28.2 KB |
| Slither Arena | Arcade | 3-minute rounds against 15 bots with 3 personalities, boost, mini-map, live leaderboard, Hunter swarm mode, 7 skins to unlock | 13.4 KB |
| Bubble Pop Journey | Arcade | 60 levels in 6 worlds with stars, a boss wall every 10 levels, stones and shelled bubbles, endless mode; every colour also has a symbol | 15.6 KB |
| Mahjong Calm | Puzzle | 5 layouts, 4 tile sets, every board solvable (and shuffle keeps it so), Zen, Timed and Daily, solver-backed hints | 17.5 KB |
| Word Hunt | Word | 4–7 letters, daily puzzle, practice, hard mode, stats, share, colour-blind hints and a contrast mode | 16.2 KB + one word list (8–66 KB) |
| Hex Spin | Arcade | Turn the hexagon to stack falling blocks into rings; Classic, Sprint and Chill; hold slot; star blocks | 8.9 KB |
| Tiny Space Colony | Idle | 5 zones, 16 buildings, upgrades, earnings while away (up to 8 hours), rebirth | 17.3 KB |
| Stunt Wheels | Driving | 30 levels in 3 worlds (with loops), garage upgrades, ghost of your best run, level editor with share links | 25.0 KB |

All 10 games share:
- **Progress:** one profile, with XP, a level, a visit streak and a daily streak.
- **Scores:** a top-10 score list per game and mode, kept on this device.
- **Sound:** off until you turn it on, and the choice is remembered.
- **Pausing:** games pause when the tab is hidden or the game is scrolled off screen.
- **Hub:** "Continue playing" and the daily banner.

Every hub description says only what the game really does.

### Files

```
games/
  index.html                  the hub (generated)
  <slug>/index.html           game page (generated)
  <slug>/play.html, *.js      the game, loaded only inside its iframe
  <slug>/og.png               social preview image
  shared/                     the game SDK, hub and page scripts, styles, catalog, thumbnails
  tools/                      page generator, preview-image renderer, browser tests (not deployed)
  LICENSES.md
games-audit/                  this report, baseline and after screenshots, test output (not deployed)
.assetsignore                 keeps games-audit/, games/_demo/ and games/tools/ out of the deploy
```

To change a game's name or text, edit `games/shared/catalog.js`, then run `node games/tools/pages.mjs`.

## 2. Existing pages: before and after

The screenshots are in `games-audit/baseline/` and `games-audit/after/`. There are 5 pages, each at 3 widths, compared by `games-audit/tools/compare.py`. The results are in `after-compare.txt`.

- **Desktop and tablet:** the only changed pixels are the "Games" link in the nav (a box about 95 × 11 px).
- **Phones (375 px):**
  - The about, privacy and trailer navs wrap onto one more line, so those pages are 31 px taller. Everything below the nav is identical.
  - The FAQ nav already wrapped, so its height is unchanged.
- **Home page:** the footer's "Play" column has one more line, so the page is 21 px taller. Everything above the footer is identical.
- No existing page loads any game code, CSS or JS. The tests check all 7 site pages at both widths for requests under `/games/`, and none were made.

## 3. Lighthouse

Lighthouse was run with its mobile preset on a local server.
- **Before:** `main`, saved in `baseline-lighthouse.json`.
- **After:** this branch, saved in `after-lighthouse.json`.

| Page | Before (P / A / BP / SEO) | After (P / A / BP / SEO) | LCP before → after | CLS before → after | Size before → after |
|---|---|---|---|---|---|
| Home `/` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 1478 → 1464 ms | 0.006 → 0.006 | 981 → 981 KB |
| FAQ `/faq` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 1467 → 1470 ms | 0 → 0.006 | 62 → 62 KB |
| Trailer `/trailer` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 1476 → 1468 ms | 0.001 → 0.007 | 460 → 460 KB |
| About `/about` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 1476 → 1468 ms | 0.002 → 0.014 | 62 → 62 KB |
| Hub `/games/` (new) | – | 100 / 100 / 100 / 100 | 1439 ms | 0.019 | 87 KB |
| Block Drop (new) | – | 100 / 100 / 100 / 100 | 1443 ms | 0.004 | 114 KB |
| Word Hunt (new) | – | 100 / 100 / 100 / 100 | 1443 ms | 0.004 | 139 KB |

- **Existing pages:** no score dropped; all four are still 100 in every category. Their timings and sizes are the same within run-to-run noise, because the pages are unchanged apart from one link.
- **Hub layout shift:**
  - At first the hub scored 95 on performance, with a layout shift of 0.125: the "All games" grid moved down when the script showed your level and the daily banner.
  - Now the level, daily banner and search are in the page from the start, and "Continue playing" is built while the page loads.
  - Layout shift is now about 0.02, the same for new and returning visitors.
- **Lighthouse noise:** one early Block Drop run scored 95, with 240 ms of blocking time. Three runs after it scored 100 with 0 ms. With the CPU slowed 4×, loading the game directly showed no long tasks.

## 4. Tests

| Check | Result | Output |
|---|---|---|
| `npm run retro-check` (platformer stages) | all stages pass | `after-retro-check.txt` |
| `node games/tools/test-games.mjs` | 190 checks pass, 0 fail | `after-tests.txt` |
| Screenshot comparison | only the Games link changed | `after-compare.txt` |

`test-games.mjs` runs in a real Chrome browser and checks the following.

- **CSS isolation:**
  - Every selector in `games/shared/site.css` is scoped to a `.gm-` class.
  - No existing page links any games CSS or JS.
- **The 7 existing pages, at 1440 and 375 px:**
  - the Games link is present;
  - no game files load;
  - no console errors;
  - no sideways scroll.
- **The hub, at both widths:**
  - 10 playable cards;
  - the daily banner links to a game with `?daily=1`;
  - search works, and so does the category filter;
  - no errors.
- **Every game, at 1440 px (mouse) and at 375 px (touch, phone):**
  - it is ready in about 0.3 s on this machine;
  - nothing spills sideways;
  - arrow keys and Space don't scroll the page;
  - Restart works;
  - sound starts off and toggles;
  - it pauses off screen and resumes;
  - it loads under 300 KB gzipped;
  - after 5 round trips between the hub and the game there is exactly 1 game frame and 0 console errors.
- **Links into games:**
  - `?daily=1` reaches the game;
  - a shared Stunt Wheels level link opens that level.

Each game was also played through by the agent that built it, with real keyboard, mouse and touch input, at 1440×900, 375×667 and 349×463. That covered:
- full rounds through to game over or a win;
- Play again;
- the daily;
- reduced motion.

**How to run the tests again:**
1. Serve the repo: `npx serve . -p 5077`.
2. Get Playwright once: `npx -y -p playwright-core node -e 0`.
3. Run `node games/tools/test-games.mjs`.

No dependency was added to `package.json`.

## 5. Rules check

| Rule | How it is met |
|---|---|
| Existing pages unchanged | One link per page (7 files, 7 lines), and new sitemap entries for the new pages. Nothing else in the existing files changed. |
| No CSS or JS leaks | Games run in `<iframe sandbox="allow-scripts allow-same-origin allow-top-navigation-by-user-activation">`. The page styles use only `.gm-` classes, and only on `/games/` pages. The games set no globals on the site's pages and add no listeners there. |
| Performance | Game code loads only inside the iframe, which is created after the page has loaded. Each page loads 58–85 KB gzipped. Games pause on `visibilitychange` and when an IntersectionObserver reports them off screen. The space for the game is reserved with `aspect-ratio`, so nothing shifts when it loads. |
| Same design | Same nav, footer, fonts (Bungee, IBM Plex Mono), colours and card style. Games read the site's colours from the page. Dark only, like the site. |
| Original work | All code, art and sound were made for this site. The game names are generic, and none uses another game's name, art or levels. The only outside material is the public-domain ENABLE word list (the guesses Word Hunt accepts), listed in `games/LICENSES.md`. |
| No backend | All progress is kept in `localStorage` under the `gm_` prefix. Every read and write is wrapped, falls back to memory, and has a version number. The leaderboard has `setBackend()` so a server can be added later. |
| Accessibility | Real buttons with labels and focus rings. Every game can be played by keyboard. Each canvas has a label and a live status line. Reduced motion is respected. Sound is off by default. |
| Git | Branch `feature/games`, one commit per step and one per game. Nothing has been force-pushed and `main` has not been touched. |

## 6. Things to know before you approve

1. **Browser warning on game pages.** Chrome logs "An iframe which has both allow-scripts and allow-same-origin … can escape its sandboxing". It is a warning, not an error.
   - It comes from `allow-same-origin`, which lets all games share one profile (XP, streaks, "Continue playing").
   - Without it, each game would keep its progress separately and the hub could not show it.
   - All game code is our own, so the iframe is there to keep CSS and JS apart, not to guard against untrusted code.
2. **Ads.** `showBreakAd()` is in place. It fires only on game over or between levels, never during play. It does nothing until you connect it.
   - The wrapper page calls `window.gmBreakAd(reason)` if it exists.
   - The `sw.js` ad script is untouched and still loads only on the home page.
3. **Analytics.** The events `game_start`, `game_over`, `level_complete` and `daily_complete` are sent to the page. They go nowhere yet, because the site has no analytics.
4. **Clean URLs.** Game pages live at `/games/<slug>/`, with a trailing slash, which is how Cloudflare serves a folder's `index.html`. The canonical URLs and the sitemap use the same form.
5. **Difficulty may need tuning after real play:**
   - The later Bubble Pop Journey worlds were tuned with a bot.
   - In Stunt Wheels, a fully upgraded car can overshoot some Moon jumps unless you brake.
6. **Small known limits:**
   - Spider deals are not checked to be winnable; the other solitaires' Easy deals are.
   - On a 349 px phone, Word Hunt's keyboard keys and Spider's cards are about 31 px wide.
   - The wrapper's Restart button does not wipe Tiny Space Colony. "Start over" is in the game's Colony tab.
   - Restarting a Word Hunt practice word after guessing counts as a loss, so a restart can't protect a streak.

## 7. Next step

When you approve, I will push `feature/games` and open a pull request, as a draft unless you say otherwise. Nothing reaches `main` or pawive.com until you merge it.

## 8. Update (2026-12-16): after the site polish PR #86
- `main` was merged into this branch, bringing World 11 Door 21 and the site polish changes. The merge had no conflicts.
- The games pages were regenerated with `node games/tools/pages.mjs` and now load `style.css` and `site-pages.css` at `?v=20261216`, the same version as every other page.
- The phone nav no longer wraps. The extra 31 px recorded in §3 for the Games link on 375 px screens is gone: on every site page and games page, the nav is one row at 360–414 px.
- `node games/tools/test-games.mjs` still reports all checks pass.
