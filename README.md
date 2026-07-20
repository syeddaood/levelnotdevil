# The Impossible Levels

A Level Devil-style troll platformer. The map looks simple and stays identical
every attempt — but which traps are armed changes after every death, so the
floor that held you last time might be the one that drops you next time.

Beat all three levels and your character dissolves into the exit portal.

## Run it

No build step. It's plain ES modules, so it needs to be served over HTTP
(opening `index.html` via `file://` will be blocked by the browser's module
security rules).

```bash
npm start          # runs: npx serve .
# then open the printed http://localhost:... URL
```

Any static server works (`python3 -m http.server`, VS Code Live Server, etc).

## Controls

- Move: arrow keys / A D, or the on-screen buttons on touch devices
- Jump: up arrow / W / space (tap = short hop, hold = full height)
- Switch level: click 1 / 2 / 3 in the HUD, or press those number keys

## Project layout

```
index.html          Markup + canvas + HUD
css/style.css       All styling
js/
  config.js         Constants (canvas, physics, palette) + seeded RNG
  state.js          Shared mutable state (meta, player, world, keys, hooks)
  levels.js         Level geometry + trap pools (data only)
  sprite.js         The pixel character grid + walk-cycle drawing
  world.js          Builds a level: picks one trap combo, resets, switches levels
  physics.js        AABB collision + player movement + trap interactions
  effects.js        Death shatter, floating debris, reassembly, vanish ending
  render.js         Draws the scene each frame
  input.js          Keyboard + touch wiring
  ui.js             DOM wrappers (HUD, message banner)
  main.js           Entry point + game loop
```

## How the traps work

The geometry of each level is fixed. Every level also defines a *pool* of
possible traps; each of the 15 variants arms a different combination:

- **Collapsing floor** — a normal-looking platform that drops shortly after you
  stand on it. One is guaranteed per variant; sometimes a second.
- **Pop-up spikes** — hidden until you get close, then they shoot up. 2 of 4
  spots armed per variant. Never near the spawn.
- **Crusher** — drops from the ceiling when you pass underneath. 1 of 2 spots.
  Never over the exit.
- **Runaway platform** — behaves normally until you touch it, then slides away.
- **Patrolling floor** — slides back and forth on its own, carrying you with it.

Fairness rules baked into `world.js`: a spike never spawns on a floor that will
collapse that round, a platform is never both a runaway and a collapser, and no
trap is armed at the spawn or at the exit.

## Tuning

Most feel/difficulty knobs live in `config.js` (gravity, jump, speed) and in the
per-trap `chance` / `speed` / radius values in `levels.js` and `world.js`.
