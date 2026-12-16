# Games section: audit and plan (Phase 0)

Branch `feature/games`, cut from `main` at `625cfb6`. Nothing in the live site has changed yet.
The baseline files are in this folder:

- `baseline/`: 15 full-page screenshots (home, faq, trailer, about, privacy at 375, 768 and 1440 px)
- `baseline-lighthouse.json`: Lighthouse scores for home, faq, trailer and about

## 1. What the site is

| | Found |
|---|---|
| Stack | Plain static HTML, CSS and vanilla ES modules. There is no framework, router, bundler or `node_modules`. |
| Pages | `index.html` (the game plus the home page below it), `faq`, `trailer`, `about`, `contact`, `privacy`, `terms`. Each page is a hand-written HTML file, so the nav is copied into each file rather than coming from a shared template. |
| Routing | Cloudflare serves files as they are (`wrangler.jsonc`, `assets.directory: "./"`), with clean URLs: `/faq` serves `faq.html`, and `/about.html` redirects to `/about`. |
| Deploy | A merge to `main` triggers Cloudflare Workers Builds, which deploys pawive.com. There is no build step. |
| Package manager | npm. `package.json` has scripts only and no dependencies. |
| Tests | `npm run retro-check` checks every stage of the platformer. There is no lint and no build. |
| Analytics | None. The analytics hook will do nothing for now. |
| Ads | `sw.js` loads the owner's ad network. It is registered only by `index.html`. I will not touch it. |
| Saved data | `localStorage` key `til-map-v1` (the platformer). Games will use the separate prefix `gm_`. |

### Design system

- **Colours:** CSS variables in `css/style.css`:
  - `--map-ink #0D061D`, `--map-deep #160935`, `--map-teal #271455`
  - `--map-foam #D8EDF1` (text)
  - `--map-acid #63DEF7` (accent and links)
  - `--map-coral #FF4A86` (second accent)
  - `--map-node #E3F0F2`, `--map-locked #1D103C`
  - The site pages (`css/site-pages.css`) use a teal gradient background (`#163A42` to `#0A1C24`).
- **Type:** Bungee for headings and the PAWIVE brand, IBM Plex Mono for body text, both from Google Fonts. The game itself also uses Silkscreen and Pixelify Sans.
- **Shapes:** card radius 8 to 10 px, pill chips at 999 px, home cards with a 2 px dark border.
- **Components I will reuse:** `.site-nav`, `.site-main`, `.site-footer`, and the home-page card and chip styles from `site-pages.css`.
- **Light/dark:** the site is dark only, with no light theme and no `prefers-color-scheme`. Games will be dark to match (see question 1).

## 2. How the games fit in

```
games/
  index.html              hub page (/games/)
  hub.js, hub.css         hub only: cards, search, filter, "continue playing", daily banner
  shared/                 the SDK, loaded only by game pages
    sdk.js                storage, profile, streaks, leaderboard, daily, audio, lifecycle, adSlot, analytics, input
    tokens.css            the site's colours, fonts and radius as CSS variables (the fallback theme)
    frame.js              wrapper-page script: iframe sizing, fullscreen, mute, restart, theme hand-off
  block-drop/
    index.html            wrapper page: site nav, title, how to play, controls, "More games", SEO and Open Graph
    play.html             the game itself, self-contained, loaded in the iframe
    game.js               the game code
    thumb.svg             card thumbnail, also the Open Graph image source
  ... one folder per game
  LICENSES.md
```

- **Isolation:** each game runs in an `<iframe sandbox="allow-scripts allow-same-origin">` that points to its own `play.html`.
  - CSS cannot leak in either direction, and none of the game's globals or listeners outlive the iframe.
  - `allow-same-origin` is needed so every game can read the shared `gm_` progress (one XP level across all games).
  - The iframe's aspect ratio is reserved with CSS `aspect-ratio`, so loading it causes no layout shift.
- **Code loading:**
  - No game code is linked from any existing page. The only link is a plain `<a href="/games/">`.
  - The hub loads only `hub.js` and the SVG thumbnails.
  - A game's code loads only inside its own iframe, and the iframe loads only after the wrapper page has painted.
- **Theme:**
  - `tokens.css` copies the site's variables, so a game looks right even when opened on its own.
  - On load, the wrapper page reads the computed site variables and sends them to the iframe with `postMessage`. If the site colours change later, the games follow.
  - The games use Bungee and IBM Plex Mono like the site pages, plus Silkscreen for in-game numbers.
- **No new dependencies:**
  - All code is vanilla JS and canvas, with no frameworks.
  - Stunt Wheels gets a small physics engine written for it, instead of Planck.js. That keeps it well under budget and means no third-party license.
  - The only outside material is a public-domain word list for Word Hunt, listed in `games/LICENSES.md`.
- **Budget:**
  - I expect each game to be about 15–80 KB gzipped. Word Hunt's dictionary (about 120 KB gzipped) loads after the first frame.
  - A size check in the test script will fail any game over 300 KB gzipped.
- **Pausing:** `sdk.lifecycle` stops `requestAnimationFrame`, timers and audio on `visibilitychange`, and when an `IntersectionObserver` reports the game is off screen. The iframe is removed when you leave the page.
- **Input:** pointer events for touch, mouse and pen, plus keyboard. `touch-action: none` and `preventDefault` apply only inside the game canvas, and only while the game has focus.
- **Accessibility:**
  - All controls are real buttons with visible focus rings and ARIA labels.
  - Colour contrast meets AA. Screen shake and particles are off under `prefers-reduced-motion`.
  - Sound is off by default, and the mute choice is remembered.
- **Daily seed:** the local calendar date, the same rule the platformer's daily uses (`js/daily.js`), so "today" means the same thing site-wide.

## 3. Existing files I plan to change

| File | Change | Why |
|---|---|---|
| `faq.html`, `trailer.html`, `about.html`, `contact.html`, `privacy.html`, `terms.html` | One `<a href="/games/">Games</a>` in `.site-nav-links`, right after "Play" | The nav link. The nav is copied into each page, so it is six one-line edits. |
| `index.html` | One `<a href="/games/">Games</a>` in the footer's "Play" column | The home page has no `.site-nav`. Its existing links are the footer columns and the hero's jump row (see question 2). |
| `sitemap.xml` | Add `/games/` and the 10 game pages | So they get indexed |

New files only, apart from the table above:

- `games/**` and `games-audit/**`
- `tests/games.spec.mjs` (see question 4)
- `.assetsignore`, containing `games-audit/` and `tests/`. Cloudflare serves the whole repo folder, so without it the audit screenshots would be public.

I will not change any existing CSS or JS, `sw.js`, `wrangler.jsonc`, or the platformer.

## 4. The ten games (working names, all original)

1. **Block Drop**: block puzzle, 8×8
2. **Merge 2048+**: swipe-to-merge. The "2048" name is generic, but I suggest **Merge Up** to be safe.
3. **Solitaire Suite**: Klondike, Spider, FreeCell, Pyramid, TriPeaks
4. **Slither Arena**: snake against bots
5. **Bubble Pop Journey**: bubble shooter
6. **Mahjong Calm**: mahjong solitaire
7. **Word Hunt**: guess the word in 6 tries
8. **Hex Spin**: falling blocks on a hexagon
9. **Tiny Space Colony**: idle clicker
10. **Stunt Wheels**: physics stunt driving

Build order is easiest-to-verify first, so the SDK is proven early: Merge Up, Block Drop, Word Hunt, Hex Spin, Tiny Space Colony, Mahjong Calm, Bubble Pop Journey, Solitaire Suite, Slither Arena, Stunt Wheels.

## 5. Baseline

- **Lighthouse:** 100 / 100 / 100 / 100 on home, faq, trailer and about, with Total Blocking Time 0 ms and CLS under 0.01.
  - My target is no drop at all. That is stricter than your 2-point budget, but it is the rule this repo already follows for every change.
- **Console errors:** 0 on all 15 screenshot runs.
- **Tests:** `npm run retro-check`, on `main` at `625cfb6`. All stages passed.
- **Screenshot method:** the home page scrolls inside `#shell`, not the window, so the script expands it to show the whole page. Lazy images are forced to load before each shot, and the video is paused on its first frame. The "after" shots will use the same script.

## 6. Risks

- **Size of the job.** Ten games with every feature listed is a very large build. Solitaire (five rule sets, winnable deals, a solver), Slither Arena (bots) and Stunt Wheels (physics, 30 levels, an editor) are each a project in their own right. I will build them one at a time, with a commit each, but it will take many sessions.
- **Merge conflicts with the stage loop.** The automatic stage loop keeps running on the main checkout. It sometimes edits `index.html` and `sitemap.xml` when a world launches. This work lives in a separate worktree (`../levelnotdevil-games`), so nothing collides on disk. I will merge `main` into `feature/games` before Phase 3.
- **Word list.** I plan to use a public-domain list such as ENABLE for valid guesses. The daily answers will be a hand-picked list of common words with offensive words removed.
- **The ad worker.** `sw.js` controls `/` and so also covers `/games/` for returning visitors. Games make no network calls, so this does not affect them, and I will leave it alone.

## 7. Questions before I start

1. **Theme.** The site has no light mode. Is it fine for the games to be dark only, matching the site and following its tokens? I would build the theme hook so a light theme can be added later.
2. **Where the Games link goes.** I propose:
   - the `.site-nav` on the six content pages
   - the home footer's "Play" column
   - not the hero jump row on the home page (How it works, Worlds, Builder, FAQ)

   Do you also want it in that hero row? That row is the most visible spot, but it changes the look of the home hero.
3. **Names.** Are the ten names above OK, with "Merge Up" instead of "Merge 2048+"?
4. **Test runner.**
   - The repo has no test runner. My recommendation is to add `@playwright/test` as a dev dependency. That changes `package.json` and adds a lockfile. I would first check that Cloudflare's deploy build still passes, since it may start running `npm install`.
   - The other option is a standalone script that uses an already-installed Playwright, with no changes to `package.json`.
5. **Pushing.** I plan to keep all commits on `feature/games` and push the branch, and open a draft PR at the end of Phase 3. Nothing goes to `main` or pawive.com until you approve. Is that what you want?
