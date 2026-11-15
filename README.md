# The Impossible Levels

A Level Devil-style troll platformer. **15 levels × 3 stages** (45 maps).
Chunky orange floors, yellow playfield, grey door exits, static spikes, and
floating orbs / saws. Trap combinations shift after each death.

Levels 11–15 are pit puzzles: mid-drop floaters, sink floors onto spikes,
staggered double-drops, crumbling far ledges, and bait platforms that look deadly.

## Run it

```bash
npm start          # npx serve .
```

Needs HTTP (ES modules won't load from `file://`).

## Controls

- Move: arrow keys / A D (on-screen buttons on touch)
- Jump: up / W / space
- Switch level: HUD 1–10, or keys `1`–`9` (`0` = level 10)

## Layout

```
index.html          Canvas + HUD
css/style.css       Level Devil frame styling
js/
  config.js         Physics + Level Devil palette
  state.js          Shared mutable state
  levels.js         10×3 chunky-floor stages
  sprite.js         Pixel character (unchanged feel)
  world.js          Builds terrain, spikes, orbs, door
  physics.js        Movement + trap hits (sprite feel unchanged)
  effects.js        Death / reassemble / vanish
  render.js         Orange floors, spikes, orbs, grey door
  input.js / ui.js / main.js
```

## Progression

Portal (door) → next stage → next level → vanish on 10-3. HUD shows `L-S`.

## Traps

- **Floor spikes** — visible by default; jump over them
- **Movable spikes** — `move: { axis, min, max, speed }` to patrol
- **Proximity stealth** — `invisible: true` reveals when near (`radius`), re-hides when far (`phase`)
- **Floating orbs / moving saws** — patrol gaps; same stealth rules
- **Brown fake floors** — collapse fast; warning dots intensify before vanish

No hanging crushers. Exits auto-align flush on `exitPlat`.

## Ads (all four sides)

Slots surround the canvas: `#ad-top`, `#ad-bottom`, `#ad-left`, `#ad-right`.

```js
// From browser console:
window.gameAds.setAd('top', '<img src="banner.png" alt="ad">');
window.gameAds.setAd('left', yourAdHtml);
window.gameAds.clearAd('right');
window.gameAds.showAdPlaceholders(); // dashed labels for layout testing
```

Or open with `?ads=1` to show placeholders. Side ads hide under 900px width.
