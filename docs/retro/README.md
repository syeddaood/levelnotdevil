# Retro redesign: how it fits into the game

All 111 stages now use the retro redesign: a minimal 2-color pixel look, Level Devil-style layouts, and hidden traps that stay invisible until they fire. Everything around the stages is unchanged: intro, title screen, graveyard map, saves and progress, hints, "Skip stage" / "Show me", daily challenge, cosmetics, HUD and ads.

## Code
| File | Role |
|---|---|
| `js/retro/engine.js` | Gameplay core: physics, collision, every trap type, gravity flipping, rule zones. Pure JS (no DOM), fixed 1/120 s step, 16px art tiles. Also runs headless in `scripts/retro-check.mjs`. |
| `js/retro/levels.js` | Stage data, generated from `design/retro/impossible-levels.ldtk` (`npm run retro-levels`). |
| `js/retro/solutions.js` | Recorded winning run + careless runs per stage (tests and "Show me"). |
| `js/retro/play.js` | Bridge to the shell: loads the stage for `meta.levelIndex`, steps the engine from the shared `keys`, and keeps `player`, `world.camera`, `world.portal` and `world.shards` in game coordinates so the existing death shatter, door shutters, trail particles, scroll HUD and save system work as before. |
| `js/retro/draw.js` | Renderer: pixel-art level into an offscreen 1280×720 surface, composited onto the 960×540 canvas; then the game's own door (`drawDoor`), player sprite, shatter chunks, particles and title card on top. |

Changes to existing files are small and marked in the code:
- `world.js`: `resetPlayer()` calls `retroLoad()` instead of the old builder. The old builder is kept for the dev trap demos.
- `main.js`: in `play`, `retroUpdate()` replaces the old physics and door check. A death calls `die()`, and a win calls the existing `startDoorClose()`.
- `render.js`: `draw()` hands retro stages to `drawRetro()`, and exports `drawDoorShutters` / `drawTitleCard`. The title card also shows the stage hint.
- `effects.js`: the shatter / reassemble / vanish animations use the drawn sprite's real position and size.
- `levels.js`: stage titles, door kickers and hints come from the retro data, so the map and title card show the new names.
- `deathScreen.js`: "Show me" replays the stage's recorded winning run as a ghost.

## Player
The character sprite and the door are the game's own, unchanged. In retro stages the sprite is drawn one tile tall (16×16 cells, 24 px) over a 10×14 art-px hitbox, because the stages are tuned for that size and for the movement below. Movement: run 9.4 tiles/s, jump 3.4 tiles high and 5.1 tiles far, short hop when you release jump early, coyote time 0.1 s, jump buffer 0.12 s.

## Checks
- `npm run retro-check`: every stage's winning run wins and collects its shards, every careless run dies, and every jump has at least 0.9 tiles of slack.
- `design/retro/prototype.html?camo=1`: idle traps are pixel-identical to plain ground on the 45 stages it contains (worlds 1–4 and the secret).

See also `LEVEL_DEVIL_TRAP_CATALOG.md` (every trap and where it makes sense) and `STAGE_LIST.md` (all stages and their traps).
