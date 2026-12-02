# Brief for Claude Code: The Impossible Levels redesign

My 2D platformer, "The Impossible Levels" (tagline: "A survey of bad ideas"), already exists and works. This is an **upgrade of the existing game, not a rebuild**. You're implementing a visual, level and trap redesign on top of the current code. The game is a troll-style platformer: traps kill you the first time, then you learn them. The design is done in Figma, and the files in this folder hold everything you need.

## What to keep and what to replace

**Keep as is** (reuse the existing code):
- The player sprite, controls and movement physics.
- Death, the "pull yourself together" respawn, and the death counter.
- Game loop, scenes, menus, audio and save system.
- Anything else not listed under "Replace" below.

**Replace:**
- Colors and terrain/background rendering (the new themed look).
- The 44 level layouts and their traps, swapped for the 44 in `levels.json`, plus one new secret level "?".
- The trap art (new components with a "tell" state and a "sprung" state).
- The HUD styling and the level select screen.

**Before you start:**
- Work on a new git branch, for example `redesign`.
- Keep the old level data in the repo, for example under `legacy/`, instead of deleting it.
- If the save data stores progress by level, make sure existing saves still load. Levels 1–44 keep their numbers.

## Files

- **Figma:** https://www.figma.com/design/WW9HE6D4PhvqaziVcACgdH
  - If the Figma MCP server is connected, use it for visual reference.
  - Level frames are named `Level 1-1` … `Level 4-11` and `Level ?`. There's also `Level select / Dusk`, plus the sections `Components` and `Trap components`.
  - Each level frame has a hideable layer named `Trap (design note)`. It's a design annotation; don't render it in game.
- **`world-palettes.json`:** color tokens for the 5 worlds.
- **`levels.json`:** all 45 stages, with layout, trap objects and trap behavior in tile units. The `grid.fields` section explains every field.
- **`trap-components.json`:** what each trap looks like in its idle (tell) and active (sprung) state.

## Game structure (Level Devil style)

- **4 worlds × 11 levels, plus a secret level.** Each world has:
  - **Door A**: 5 stages built around one idea.
  - **Door B**: 5 stages built around a second idea.
  - **Hell Gate**: one big stage combining the world's ideas.
- **Inside each door:**
  - Stage 1 teaches the idea.
  - Stages 2 and 3 twist it.
  - Stage 4 combines it.
  - Stage 5 breaks the player's expectation of it.

| World | Door A | Door B | Hell Gate |
|---|---|---|---|
| 1 Dusk | The Floor (1-1..1-5) | The Door (1-6..1-10) | 1-11 The Long Way Round: 4 screens wide |
| 2 Ember | Pop-up (2-1..2-5) | From Above (2-6..2-10) | 2-11 The Chimney: 4 screens tall, vertical climb |
| 3 Toxic | Springs (3-1..3-5) | Warps (3-6..3-10) | 3-11 Acid Test: 2 screens wide |
| 4 Frost (ice) | Controls (4-1..4-5) | Gravity (4-6..4-10) | 4-11 Whiteout: 2 screens wide |
| ? Void | secret: reversed gravity, unlocks at 132 shards | | |

## Hard rules

1. **Do not change the player sprite.** It stays the original hollow white outline box in every world. Don't recolor it with the palette.
2. **Don't change player movement physics** (speed, jump height, gravity) unless a trap or mechanic says so (ice, mirror, gravity, forced jump, freeze). Check that the jumps in `levels.json` are possible with the existing physics. Where one isn't, adjust the layout data, not the physics, and list what you changed.
3. **All colors come from `world-palettes.json`.** No hardcoded colors. The hazard color is only for things that kill the player.
4. **Fit the existing codebase.** Before changing anything, summarize how the current game is organized and where each part of this brief will plug in.

## Build order

Get each step running before starting the next.

1. **Theme system.** Each level has a `world`. Everything rendered takes its colors from that world's palette.
2. **Tile rendering:**
   - Top tiles: a `terrain/fill` body with a 6px `terrain/edge` strip on top and a 3px `terrain/shade` line under it.
   - Fill tiles below the top tiles, with small `terrain/shade` specks.
   - A 4px half-transparent edge line on exposed side walls.
   - A darker band (`ui/panel` at 35% opacity) from 3 rows below the surface downward.
   - Ceilings use top tiles rotated 180°.
   - In the ice world, add a light sheen line on every surface.
3. **Background:**
   - From back to front: the sky, stars and a moon, a far ridge, near hills.
   - Parallax: about 0.2 for the ridge and 0.4 for the hills.
   - Seed the random generator with the level number, so each level looks different but the same on every visit.
4. **Level loader.** Build each stage from `levels.json`. Tiles are 32px. Levels larger than 40×22.5 tiles need a camera that follows the player and is clamped to the level edges. The `camera` field says horizontal or vertical.
5. **Trap components.** Implement every entry in `trap-components.json` with both its idle and active states. Levels place them through `props` (idle state); the `ghosts` in each trap show the active state and where things end up.
6. **Shared mechanics:**
   - Crumble tiles.
   - Moving platforms.
   - Bounce pads (launch about 6 tiles).
   - Pools (instant death).
   - Checkpoints.
   - Ice (low friction).
   - Portals: the player keeps their velocity through a warp.
   - Rule zones: Mirror swaps left/right; Gravity flips gravity; Forced jump makes the player jump nonstop; Freeze kills the player if they stand still for 1s.
   - Shards: 3 per level; track them per level and in total.
   - Exit door variants (`goalKind`): normal, runaway, flipped, none.
7. **Traps.** Implement every `trap.type` (catalog below). Every trap resets on death. Treat `params` as starting values to tune.
8. **HUD:**
   - A dark rounded panel showing LEVEL, DEATHS in the hazard color, SHARDS x/3 in the pickup color, and a MAP button.
   - Scrolling levels add a progress bar (horizontal stages) or a height readout and meter (2-11).
9. **Title card.** On level start, show the `kicker` (for example "DOOR 1 · THE FLOOR · 1/5"), the `title` and the `hint`, then fade them out after about 2.5s. Hell Gate kickers use the hazard color.
10. **Level select** (match `Level select / Dusk` in Figma):
    - World tabs: 1–4 plus a locked "?" tab. Each tab is drawn in its own world's palette.
    - One row of 11 nodes, grouped under the labels "DOOR A · name", "DOOR B · name" and "HELL GATE".
    - Node states: Locked, Open, Cleared (showing shards earned) and Current.
    - A bottom bar with the level name, best time, shards and a PLAY button.
    - Keys: arrows choose, SPACE plays, TAB switches world.
11. **Juice:**
    - On death: screen shake and white fragments. Keep the "PULL YOURSELF TOGETHER" respawn prompt.
    - World particles: dust, embers, spores, snow.
    - A soft glow on the exit door.

## Trap rules (fix: traps that don't make sense, and the player getting stuck)

The current game has two known bugs: some traps feel random, and the player sometimes gets stuck because of a trap. **Every trap must follow these rules.**

### A. Fair traps: "surprising the first time, obvious the second time"
1. **One idea per trap.** After one death, the player knows what killed them and how to beat it.
2. **There is always a way through.** Once the player knows the trap, a route or timing beats it.
3. **A consistent tell.** Each trap's idle art has a subtle tell (see `trap-components.json`). The same trap type always has the same tell.
4. **A reaction window for dodgeable traps.** Falling, flame, rising and chasing hazards need 0.15–0.3s of warning before they can hurt the player. Instant "gotcha" traps are fine, as long as rule 2 holds.
5. **Nothing off screen.** A trap never triggers or kills from outside the camera view.
6. **Show the cause of death.** On death, freeze for about 0.3s and flash whatever killed the player.
7. **The same every time.** A trap fires at the same place and time on every attempt. No randomness.

### B. The player must never get stuck
1. **A solid appearing inside the player** (sliding wall, slab, rising floor, a door landing):
   - Before a solid appears or moves, check whether it would overlap the player.
   - Push the player out along the shortest direction if possible.
   - If something blocks the push, the player dies from being crushed.
   - Never leave the player overlapping a solid.
2. **Moving solids.** Move the solid first, carry any rider along with it, then resolve collisions. If the player is squeezed between two solids, they die.
3. **Removing the floor.** When a tile disappears, recheck the ground under the player that same frame, so they start falling straight away.
4. **Collision order.** Move on X and resolve X, then move on Y and resolve Y. Cap the top speed, and split fast movement into smaller steps so the player can't pass through thin tiles.
5. **Everything resets on death.**
   - Each trap is a state machine with a `reset()` that runs on every death and respawn.
   - The reset restores positions, timers, tiles, liquid levels, zone effects and gravity.
   - No trap state carries over from one attempt to the next.
6. **Safety net.** If the player overlaps a solid for more than 0.25s, push them free. If that isn't possible, respawn them at the last checkpoint and log the trap and level.
7. **Hitboxes.** The player's collision box is 2px narrower than the sprite on each side. Hazard boxes are slightly smaller than their art.

### C. Debug tools (dev builds only)
- An overlay toggle showing hitboxes, solids, trap zones and each trap's current state.
- Keys for level skip and level reset.

### D. Audit
Play every trap 3 times:
1. Walking into it blind.
2. Standing where its solid will appear or move.
3. Beating it the intended way.

Then write a one-line pass/fail note for each trap.

## Trap catalog (by door)

`zone` = trigger area. `ghosts` = the sprung state and where it ends up.

**Door 1 · The Floor** (`fakeFloor`)
- `fake_floor`: the tiles drop away when the player enters the zone.
- `fake_landing`: the tiles just past a gap drop away.
- `fake_platform`: the platform over spikes is fake.
- `collapsing_run`: each tile drops 0.3s after the player touches it.
- `stop_and_drop`: the tiles drop only if the player stops moving for 1s (the break stage).

**Door 2 · The Door** (`runawayDoor`, `fakeDoor`)
- `runaway_door`: the door runs to `params.to`, then works as the exit.
- `climbing_door`: the door hops up to a ledge.
- `fake_door`: the decoy door bites.
- `runaway_door_back`: the door runs back toward the player, onto a platform.
- `door_drop`: no door at first; it falls from the sky and lands at `params.landsAt`. Being under it kills the player.

**Door 3 · Pop-up** (`popSpikes`)
- `popup_spikes`: spikes rise when the player is 2 tiles away.
- `popup_landing`: spikes rise where the player lands.
- `popup_ceiling`: ceiling spikes drop if the player jumps high beneath them.
- `popup_chase`: spikes rise one by one behind the player.
- `popup_reverse`: the visible floor spikes sink, and the platform above pops spikes instead.

**Door 4 · From Above** (`slab`, `spikeBall`, `flameJet`)
- `falling_slab`: the slab drops when the player passes under it.
- `delayed_slab`: the 2nd slab drops 0.8s late.
- `spike_ball_drop`: collecting the shard drops the lantern onto it.
- `flame_jets`: jets fire in turn every 1.5s, and the last one fires early.
- `rising_floor`: the floor section rises into the ceiling spikes.

**Door 5 · Springs** (pads, `mimicPad`)
- `dropping_spikes`: bouncing makes the ceiling spikes drop 2 tiles.
- `sideways_pad`: the 2nd pad launches the player diagonally.
- `runaway_pad`: after one bounce, the pad slides 3 tiles left.
- `mimic_pad`: the pad bites.
- `forced_bounce`: the Forced jump zone, under ceiling spikes with one gap.

**Door 6 · Warps** (`portal`)
- `warp_exit_spike`: a spike sits right after the exit portal.
- `warp_momentum`: the exit is mid-air; the player keeps their velocity.
- `warp_bad`: the "Bad out" exit drops the player into acid.
- `warp_loop`: the portal sends the player back to the start.
- `door_warp`: the exit door warps the player to the start, and the real exit appears at `ghostGoal`.

**Door 7 · Controls** (rule `zone`s, ice)
- `mirror_zone`: left and right swap inside the zone.
- `forced_jump`: the player jumps nonstop inside the zone.
- `mirror_edge`: the mirror ends mid-gap.
- `mirror_ice`: a mirror zone on ice.
- `freeze_ice`: Freeze zone on ice; standing still for 1s freezes the player.

**Door 8 · Gravity** (Gravity `zone`s)
- `gravity_zone`: entering the zone flips gravity.
- `gravity_midair`: a floating zone flips gravity mid-jump.
- `ceiling_exit`: the exit door is on the ceiling (`goalKind: flipped`).
- `icicle_flip`: when the player walks the ceiling, the icicles pop up into their new floor.
- `gravity_timer`: gravity flips every 2s.

**Hell Gates** reuse the ids above, plus:
- `popup_spikes`, `falling_ceiling`, `sliding_wall`, `runaway_door` (1-11)
- `rising_lava_global`, `false_step`, `wall_flames`, `freefall_elevator`, `spiked_ceiling_drop` (2-11)
  - In 2-11, the lava starts rising when the player leaves the floor, and resets to 8 rows below the checkpoint on respawn.

**Secret** `gravity_flip`: the level is upside down, and the zone flips the player back mid-jump.

## Done means
- All 45 stages load from `levels.json`, can be reached from the level select, and can be completed with the existing physics. Report any layout changes.
- Every trap uses its component art (idle tell → active), works, and resets on death.
- Switching worlds changes every color; nothing outside the palette is hardcoded.
- The player sprite is unchanged.
- Shards and progress are saved, and "?" unlocks at 132 shards.
