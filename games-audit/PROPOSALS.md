# Phase 4 — Proposals for the whole site

Nothing here is built yet. Each idea lists what it does, the expected impact, the effort, and every existing file it would change. Pick the ones you want, and I'll build each on its own branch with the same checks as Phase 3: screenshots, Lighthouse, retro-check and the games tests.

The effort scale assumes one focused working session per "S":
- **S**: under half a day.
- **M**: about a day.
- **L**: two to three days.

## What the site has today

These facts shape the proposals:
- **The home page is the platformer itself.** `index.html` holds the title screen, map, stages and pause menu, with the SEO sections underneath. It has no `site-nav` header. The six other pages and the games all use the `site-nav` bar.
- **Two progress stores:**
  - The platformer keeps `til-map-v1` (shards, cleared stages, daily streak in `progress.daily`), `impossible-levels-stage-stats-v1` and `til-sound`.
  - The games keep everything under `gm_` (XP, level, visit streak, recent games, per-game bests).
  - Neither side reads the other.
- **There are two daily challenges:**
  - the platformer's (`js/daily.js`: one stage plus a twist, with its own streak);
  - the games' (one game a day on the hub).
- **The manifest has no icons**, and only `index.html` links to it. The site can't be installed as an app today.
- **`sw.js` is your ad service worker** at scope `/`. It is registered only on the home page. Every proposal below leaves it untouched.

---

## 1. "Today" panel on the home page

**What:** a small panel in the home page's SEO area, placed directly under the game, above "How to play". It shows:
- **Today's stage:** the platformer daily stage and twist, with a Play button that starts it (the same action as the title screen's daily entry).
- **Today's game:** the games daily, linking to `/games/<slug>/?daily=1`.
- **Your streak:** the platformer daily streak and the games visit streak, shown side by side.
- **Continue:** the last stage reached, and the last game played, from `gm_recent`.

First-time visitors see a plain version ("Today's stage", "Today's game") with no streak numbers. It reads the stores directly, so it adds no network requests.

**Expected impact:** high. It's the clearest daily reason to come back, and it introduces the games to platformer players who never open the nav.

**Effort:** M.

**Existing files changed:**
- `index.html`: one `<section>` of markup, plus one `<script type="module">` that imports a new file.
- `js/daily.js`: export `dailyPick` and the twist label in a form the panel can read. It's already exported, so maybe no change.
- `css/site-pages.css`: panel styles, scoped to a new class.

**New files:**
- `js/today.js`, under 3 KB.
- `games/shared/today-data.js`: exposes the games daily pick and the recent games without loading any game code.

**Risks:**
- It changes the home page's look, so it needs your approval of the design.
- It must not delay the game canvas, so the script loads after the game starts and is measured with Lighthouse.

## 2. One player badge across the site

**What:** a small badge on the right of the `site-nav` bar: a level ring, the level number and the streak flame. Clicking it opens a panel with:
- shards (platformer);
- XP and level (games);
- streaks;
- best scores;
- a link to the map.

On the home page, where there's no nav bar, the same badge sits in the title screen's corner menu. It never shows for first-time visitors until they have something to show.

**Expected impact:** medium. It makes progress visible on every page, including FAQ and About, and ties the platformer and the games into one profile.

**Effort:** M.

**Existing files changed:**
- `faq.html`, `trailer.html`, `about.html`, `contact.html`, `privacy.html`, `terms.html`: one empty `<span class="site-nav-badge">` plus one script tag each.
- `css/site-pages.css`: badge and panel styles.
- `js/titleScreen.js`: the home page slot.
- `games/shared/frame.js` and the generated hub: the same badge in the games header, which already exists in a different form.

**New files:**
- `js/profile.js`: reads both stores into one object; read-only, so existing saves are never rewritten.
- `js/badge.js`.

**Risks:**
- It's a design change to every page's header.
- It must be lazy and under 4 KB.
- On a 375 px screen the nav already wraps to two lines, so the badge should replace the brand's right-hand space rather than add a third line. See 5c.

## 3. Faster navigation

### 3a. Prefetch on hover
**What:** a `<script type="speculationrules">` block that prefetches same-site pages when the pointer rests on a link or the finger starts a tap. Chrome and Edge use it; other browsers ignore it.

**Impact:** medium. The next page often opens instantly.

**Effort:** S.

**Existing files changed:** the 7 pages, one block each, and the generated games pages through `games/tools/pages.mjs`.

**Risk:** a little extra bandwidth on hover only. It excludes `/games/*/play`, so it never prefetches game code.

### 3b. Cross-page view transitions
**What:** the `@view-transition { navigation: auto; }` rule, plus a `view-transition-name` on the nav bar. Moving between pages cross-fades and the nav stays still, instead of flashing white. It's off for `prefers-reduced-motion`.

**Impact:** low to medium. It mainly makes the site feel polished.

**Effort:** S.

**Existing files changed:**
- `css/site-pages.css`: 4 lines.
- `games/shared/tokens.css`: the same 4 lines.

**Risk:** none for browsers without support, which simply ignore it.

### 3c. Loading state for game pages
**What:** the game card's colour and thumbnail shown inside the frame until the game says "ready", instead of an empty dark box for about 0.3 s.

**Impact:** low. Games are already ready in about 0.3 s, so most players won't see this.

**Effort:** S.

**Existing files changed:** none. It only touches `games/shared/frame.js` and `games/tools/pages.mjs`, which are both new in this branch.

I don't recommend skeleton screens for the content pages: they render from static HTML and paint in about 1.5 s with CLS at or below 0.014, so there's nothing for a skeleton to cover.

## 4. Installable app and offline play

**What, in two parts:**

**4a. Installable.**
- Add 192 px, 512 px and maskable icons to `site.webmanifest`, generated from the existing logo.
- Add `<link rel="manifest">` and `apple-touch-icon` to every page.

Chrome no longer requires a service worker for installing, so this alone makes the "Install" / "Add to Home Screen" option appear.

**4b. Offline games.**
- A second service worker at `/games/sw.js`, whose scope is only `/games/`, caches:
  - the hub;
  - the shared files;
  - each game after its first play.
- The games then work on a plane or the subway.
- Your ad worker keeps `/`, and the browser uses the most specific scope for each page, so the two never meet.

**What I'd leave out:** offline play for the platformer on the home page. That needs caching in the worker at `/`, which is your ad worker, and I won't change it. If you want offline platformer play later, it's your call how to combine the two.

**Expected impact:**
- medium for installs, which bring people back from their home screen;
- low to medium for offline.

**Effort:**
- 4a: S.
- 4b: M, including an update flow so new game versions replace cached ones.

**Existing files changed:**
- `site.webmanifest`: icons, `id`, `scope`, `shortcuts` (Play, Games, Daily).
- `faq.html`, `trailer.html`, `about.html`, `contact.html`, `privacy.html`, `terms.html`: two `<link>` lines each. `index.html` already has the manifest link and would get only `apple-touch-icon`.

**New files:**
- `img/icon-192.png`, `img/icon-512.png`, `img/icon-maskable.png`.
- `games/sw.js`, registered from `games/shared/frame.js` and the hub.

**Risks:**
- Service workers can serve stale files if versioning is wrong, so the worker must update itself on every deploy. I'd version it from the build date that `pages.mjs` already writes.
- The installed app's name is "Pawive" (`short_name`). Tell me if you want a different home-screen label.

## 5. Fixes I noticed during the audit

### 5a. Pages load different CSS versions (consistency)
- `about`, `contact`, `privacy` and `terms` load `style.css?v=20260728` and `site-pages.css?v=20260728`.
- `faq` and `trailer` load `?v=20261212a`.
- The home page loads `style.css?v=20261212t`.

It's the same file, but a returning visitor's browser can keep an older cached copy for the old query string, so those four pages may look slightly off for some people after a style change.

**Fix:** one version string on all pages. **Effort:** S. **Files:** `about.html`, `contact.html`, `privacy.html`, `terms.html`, two lines each.

### 5b. The home page loads a 381 KB video at once (performance)
The gameplay clip (`img/gameplay.mp4`) autoplays, so it downloads on load even though it sits below the game, where most phone visitors never scroll. It's 381 of the home page's 981 KB.

**Fix:** set `preload="none"` and start the video when it scrolls into view. The poster still shows, and the clip still plays and loops as before. With reduced motion, the clip stays paused on the poster with a play button.

**Impact:** about 40% less data for visitors who don't scroll. Lighthouse is already 100, so the score won't move, but phone data and battery will.

**Effort:** S.

**Files:**
- `index.html`: the `<video>` tag;
- one small existing inline script, or a new 1 KB file.

### 5c. The nav wraps to two lines on phones (visual consistency)
With "Games" added, the `site-nav` bar wraps on 375 px screens, 31 px taller than before. That's the one visible change Phase 3 recorded.

**Fix:** at screens 400 px wide or narrower, slightly tighter link spacing, so the links fit on one line again.

**Effort:** S.

**Files:** `css/site-pages.css`, one media query.

**Risk:** the links get closer together. I'd keep each tap target at 44 px or more.

### 5d. Two separate sound settings (consistency)
- The platformer's sound is **on** by default (`til-sound`).
- The games' sound is **off** by default (`gm_` audio), as the games spec asked.

Muting in one doesn't mute the other.

**Fix:** keep both defaults, but make an explicit mute anywhere apply everywhere. Both sides would read each other's saved choice.

**Effort:** S.

**Files:**
- `js/sfx.js`: read `gm_audio` as well when present;
- `games/shared/audio.js`: read `til-sound` as well.

**Risk:** it touches the platformer's sound code, but in a single line.

### 5e. Optional: remove the iframe sandbox warning (games only)
This is the Chrome warning from REPORT.md §6.1.

**Fix:** drop `allow-same-origin` and move storage reads and writes over the existing `postMessage` bridge, so the wrapper page owns the saves.

**Impact:** a clean console, and stricter isolation.

**Effort:** M. Every game's storage calls would go through an async layer that already exists in the SDK, so the games need no changes, but it needs a full retest.

**Existing files changed:** none outside `/games/`.

### 5f. Things I checked that need no change
- Internal links already use clean URLs, with no `.html`, so the Search Console "Page with redirect" entries should clear as Google recrawls.
- Accessibility already scores 100 on every page measured.
- Images below the fold already use `loading="lazy"` with fixed width and height.

---

## Suggested order

| # | Idea | Impact | Effort | Changes the look? |
|---|---|---|---|---|
| 5a | One CSS version | consistency | S | no |
| 5b | Lazy home video | perf (data) | S | no |
| 5c | One-line phone nav | consistency | S | slightly |
| 3a + 3b | Prefetch and view transitions | speed feel | S | transitions only |
| 4a | Installable (icons, manifest) | return visits | S | no |
| 1 | Today panel on home | **return visits** | M | **yes: needs your design OK** |
| 2 | Player badge in the nav | return visits | M | **yes: needs your design OK** |
| 5d | Shared mute | consistency | S | no |
| 4b | Offline games | return visits | M | no |
| 5e | No sandbox warning | console and isolation | M | no |
| 3c | Game loading state | polish | S | slightly |

My recommendation:
1. Start with **5a, 5b, 5c and 3a/3b** together as one small "site polish" PR: low risk, about half a day.
2. Then **4a**.
3. Then **1** (the Today panel), with a mockup screenshot for you to approve before I build it.
