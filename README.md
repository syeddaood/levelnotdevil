# The Impossible Levels

A Level Devil-style troll platformer: **4 worlds × 11 stages + 1 secret** (45 stages).
Every stage looks like an easy walk to the door and hides 2–4 traps that stay
invisible until they fire (6–9 in each world's Hell Gate).

**Retro redesign:** all stages run on the retro engine (`js/retro/`) and are designed in
LDtk (`design/retro/impossible-levels.ldtk`). See `design/retro/README.md` to edit stages
and `docs/retro/` for how it works, the trap catalog and the list of stages.

```bash
npm run retro-levels   # LDtk -> js/retro/levels.js
npm run retro-check    # every stage winnable, every careless run dies, fair jump windows
```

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

See `docs/retro/LEVEL_DEVIL_TRAP_CATALOG.md`: falling, sliding and rising floors,
collapsing runs, pop-up spikes and flames, falling slabs, hidden blocks and saws,
runaway / climbing / fake doors, springs, warps, and invisible rule zones (mirror,
ice, forced jump, freeze, gravity).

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
