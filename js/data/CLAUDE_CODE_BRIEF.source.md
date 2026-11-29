# Brief for Claude Code: The Impossible Levels redesign

My 2D platformer, "The Impossible Levels" (tagline: "A survey of bad ideas"), already exists and works. This is an **upgrade of the existing game, not a rebuild**. You're implementing a visual and level redesign on top of the current code. The game is a troll-style platformer: each stage has one unique trap that kills you the first time. The design is done in Figma. This brief and the two JSON files in this folder hold everything you need.

## What to keep and what to replace

**Keep as is** (reuse the existing code):
- The player sprite, controls and movement physics.
- Death, the "pull yourself together" respawn, and the death counter.
- Game loop, scenes, menus, audio and save system.
- Anything else not listed under "Replace" below.

**Replace:**
- Colors and terrain/background rendering (the new themed look).
- The 44 level layouts, swapped for the 44 in `levels.json`, plus one new secret level "?".
- Every level's trap, one unique trap per stage.
- The HUD styling and the level select screen.

**Before you start:**
- Work on a new git branch, for example `redesign`.
- Keep the old level data in the repo, for example under `legacy/`, instead of deleting it.
- If the save data stores progress by level, make sure existing saves still load. Levels 1–44 keep their numbers.

- **Figma file:** https://www.figma.com/design/WW9HE6D4PhvqaziVcACgdH
  If the Figma MCP server is connected, read it for visual reference (frames are named `Level 1-1` … `Level 4-11`, `Level ?`, `Level select / Dusk`). Each level frame has a hideable layer `Trap (design note)`; it is a design annotation and must not be rendered in game.
- **`world-palettes.json`:** color tokens for the 5 worlds (Dusk, Ember, Toxic, Frost, Void).
- **`levels.json`:** all 45 stages (44 numbered + the secret "?"), with layout and trap data in tile units. The `grid.fields` section explains every field.

## Hard rules

1. **Do not change the player sprite.** It stays the original hollow white outline box, in every world. Don't recolor it with the palette.
2. **Don't change player movement physics** (speed, jump height, gravity) unless a trap or mechanic says so (ice, sticky floor, wind, reversed gravity). Before tuning layouts, check that jumps in `levels.json` are possible with the existing physics. Where they aren't, adjust the layout data, not the physics, and list what you changed.
3. **All colors come from `world-palettes.json`.** No hardcoded colors elsewhere. The hazard color is only for things that kill you.
4. Inspect the existing codebase first and fit its structure (engine, scene/state system, input, save data). Don't rewrite systems that already work. Start by summarizing how the current game is organized and where each part of this brief will plug in, then proceed.

## Build order

Work in this order and get each step running before the next.

1. **Theme system.** Load `world-palettes.json`. Each level has a `world`. Everything rendered (terrain, background, HUD, hazards, pickups, door) takes its colors from the active world.
2. **Tile rendering.** Replace flat rectangles with:
   - **Top tiles** on any exposed surface: `terrain/fill` body, a 6px `terrain/edge` strip on top, and a 3px `terrain/shade` line under it.
   - **Fill tiles** below, with small `terrain/shade` specks.
   - A 4px half-transparent `terrain/edge` line on exposed side walls.
   - A darker band (`ui/panel` at about 35% opacity) from 3 rows below the surface downward.
   - Ceilings use top tiles rotated 180° on their underside.
3. **Background.** From back to front: the `bg/sky` fill; stars and a moon in `bg/star`; a far stepped ridge in `bg/far`; near hills in `bg/near`. Move the ridge and hills with parallax (about 0.2 and 0.4 of camera speed). Seed the random generator with the level number, so each level looks different but stays the same every visit.
4. **Level loader.** Build each stage from `levels.json`. Coordinates are in tiles (32px). Note that `spikes` sit on top of the given row, and `pools` run from `rTop` to the bottom of the screen.
5. **Shared mechanics** (used by several levels):
   - **Crumble tiles:** a cracked top edge; they fall about 0.4s after the player leaves them, and respawn when the player dies.
   - **Moving platforms:** 3 tiles wide, moving along the `t` range, with a dotted track drawn in `ui/muted`.
   - **Bounce pads:** launch about 6 tiles high.
   - **Pools:** a wavy surface; instant death.
   - **Checkpoints:** the player respawns at the most recent flag touched.
   - **Ice** (Frost world): low friction and longer slides.
   - **Reversed gravity** (secret level).
   - **Shards:** 3 per level. Track them per level and in total.
   - **Decoy doors:** look like real exits, but kill the player.
6. **Traps.** Implement each `trap.type`. There are 45 types, one per stage; see the catalog below. Every trap resets when the player dies. Treat `params` as starting values to tune.
7. **HUD:** a dark rounded panel at the top-left (`ui/panel`) showing LEVEL, DEATHS (in the hazard color), SHARDS x/3 (in the pickup color) and a MAP button (outlined in `terrain/edge`). On the secret level it moves to the bottom-left.
8. **Title card:** when a level starts, show its `title` and `hint` at the top-left (centered on the secret level), then fade it out after about 2.5s. Boss levels use a "BOSS · LEVEL x-y" label in the hazard color.
9. **Level select:**
   - The header "A SURVEY OF BAD IDEAS / THE IMPOSSIBLE LEVELS".
   - World tabs: 1 Dusk, 2 Ember, 3 Toxic, 4 Frost, and a locked "?" tab that unlocks at 132 shards. Each tab is drawn in its own world's palette.
   - 11 level nodes on a winding dotted path, with states Locked, Open, Cleared (showing shards earned) and Current (marked with an arrow). Level 11 is labeled BOSS.
   - A bottom bar with the level name, best time, shards, and a PLAY button in the goal color.
   - Keys: arrows choose, SPACE plays, TAB switches world.
   - Match the `Level select / Dusk` frame in Figma.
10. **Juice:**
    - On death: screen shake plus the player breaking into white fragments. Keep the existing "PULL YOURSELF TOGETHER / SPACE to reassemble" respawn prompt.
    - World particles: dust (Dusk), rising embers (Ember), floating spores (Toxic), snow (Frost).
    - A soft glow on the exit door.

## Trap catalog

`zone` is the trigger area in tiles. "Ghost" data in the JSON shows where hidden things appear or end up.

**Dusk** (classic tricks)
- `popup_spikes`: the ghost spikes pop up when the player enters the zone.
- `fake_floor`: the ground tiles in the zone fall away when the player steps in, revealing spikes.
- `runaway_door`: when the player gets within the zone, the door slides to `ghostGoal`.
- `falling_ceiling`: the ceiling slab drops to `ghostBlocks` when the player is under it.
- `invisible_block`: a hidden solid block appears at `ghostBlocks` only when the player jumps into it from below.
- `fake_door`: the decoy door kills the player; the real `goal` is up top.
- `collapsing_bridge`: the bridge is made of crumble tiles.
- `sliding_wall`: the pillar slides right to `ghostBlocks` when the player enters the zone.
- `spike_ball_drop`: picking up the low shard drops a spiked ball from above onto it.
- `mirror_zone`: inside the zone, left and right input are swapped. Show a faint screen tint.
- `crushing_ceiling` (boss): the ceiling lowers 1 tile per second once the player starts moving.

**Ember** (fire and lava)
- `rising_lava`: the lava level rises 1 tile every 2s.
- `lava_geyser`: a lava column erupts through the 3rd platform as the player lands on it.
- `chain_collapse`: touching the first crumble platform makes all of them fall in sequence.
- `shifty_fireball`: fireballs fall in columns; the middle column shifts to `ghostOrbs` when the player is beneath it.
- `cool_lava`: the bridge burns away, but the lava directly below it is safe (visually darker and cooler).
- `flame_jets`: jets fire down from the ceiling every 1.5s; the last jet fires half a beat early.
- `diving_platform`: the moving platform sinks into the lava at its halfway point.
- `hot_floor`: ground in the zone turns to lava 2s after the player first touches it.
- `shard_bomb`: the top shard explodes when collected (radius shown by `ghostOrbs`).
- `lava_wave`: a lava wave sweeps the floor from right to left.
- `magma_worm` (boss): a lava worm chases the player under the ground and bursts up through the gaps.

**Toxic** (pads and acid)
- `dropping_spikes`: the ceiling spikes drop 2 tiles when the player uses a pad.
- `sideways_pad`: the 2nd pad launches the player diagonally into the acid.
- `acid_drips`: acid drips fall on a beat; the 4th drip is off-beat.
- `runaway_pad`: after one bounce, the pad slides 3 tiles left.
- `spore_cloud`: a gas cloud grows and fills the low path.
- `mimic_pad`: the 2nd pad is a monster and kills the player.
- `rising_acid`: the acid rises 1 tile per second.
- `lowering_ceiling`: every bounce lowers the ceiling 1 tile.
- `sticky_floor_jets`: half speed in the zone while acid jets fire.
- `snapping_vine`: a swingable vine that snaps at mid-swing.
- `toxic_bloom` (boss): the plant fires spores at the player's predicted landing spot.

**Frost** (ice and snow)
- `icicle_drop`: icicles fall when the player passes under them.
- `snow_cornice`: the last 2 tiles of the first ledge snap off.
- `thin_ice`: the pond surface breaks 3 tiles in, dropping the player into freezing water.
- `snowball`: a snowball rolls down the steps and doubles in size.
- `melting_ice`: each platform melts 1s after the player lands on it.
- `wind_gust`: a leftward gust while the player is over the 2nd gap.
- `reversing_platform`: halfway across, the platform reverses and speeds up.
- `fake_wall`: the first wall breaks into spikes; the second wall is the real path.
- `avalanche`: snow pours down from the top right.
- `freeze_timer`: if the player stands still for 2s, they freeze and die.
- `ice_crusher` (boss): ice walls close in from both edges.

**Void** (secret level)
- `gravity_flip`: gravity is reversed for the whole level; this zone flips it back mid-jump.

## Bonus stages (bigger than one screen)

`levels.json` → `bonusLevels` holds two extra stages. They need a **scrolling camera**; every other stage fits on one screen.

- **L-1 "The Long Way Round"** (Dusk): 4 screens wide (160 × 22.5 tiles).
  - The camera follows the player horizontally and is clamped to the level edges.
  - Background parallax: far ridge at 0.2, near hills at 0.4.
  - The HUD gets a 4-segment progress bar that fills as the player crosses each screen.
  - Three checkpoints and four traps, one per screen.
- **V-1 "The Chimney"** (Ember): 4 screens tall (40 × 90 tiles).
  - The player climbs up from the bottom; the camera follows vertically.
  - Background: tall stepped towers instead of hills, at the same parallax speeds, plus a red lava glow at the bottom.
  - The HUD gets a HEIGHT readout, and a thin height meter runs along the left wall.
  - `rising_lava_global` runs for the whole stage, alongside four section traps:
    - The lava starts rising when the player leaves the floor.
    - When the player respawns at a checkpoint, the lava resets to 8 rows below it.

Both use the same components, palette rules and trap conventions as the main stages. Their trap types reuse ids from the catalog where they match. New ids, which only these stages use:
- `rising_lava_global`
- `false_step`: a platform that looks solid, but the player falls through it.
- `wall_flames`: flames burst horizontally out of a wall.
- `freefall_elevator`: a vertical moving platform that drops fast after reaching its top.
- `spiked_ceiling_drop`: the spiked ceiling drops 2 tiles.

Show both stages in the level select as a "BONUS" row (or tab) after the "?" tab. Unlock them when World 1 is cleared.

## Done means

- All 45 stages load from `levels.json`, are reachable from the level select, and can be completed with the existing physics. Report any layout data you changed to make a jump possible.
- Every trap works and resets on death, and no two stages share a trap.
- Switching worlds changes every color, and nothing outside the palette is hardcoded.
- The player sprite is unchanged.
- Shard totals and level progress are saved, and the "?" level unlocks at 132 shards.
