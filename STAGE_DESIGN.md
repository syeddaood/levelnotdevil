# Stage design guide

Read this before you design any new stage. Every stage made after 2026-12-09 must follow it, and `npm run retro-check` enforces the hard rules (`scripts/stage-layout-checks.mjs`). Stages made before that date are listed in `scripts/layout-exempt.json` and skip these checks. Never add a new stage to that list.

A stage is not a box with traps on it. It is a **journey**: several screens long, explored by moving, with its own shape. The door is out of sight when you start. Every section of the route has one clear idea, and every trap breaks a promise the layout made.

## 1. The design order

Do these five steps in this order. Don't skip ahead to traps.

1. **Pick a route shape** from section 2. Write it in one line.
2. **Split the route into 3 to 5 sections** of about one screen each (a screen is 40×22 tiles). Give each section its own terrain idea (section 3), for example "staircase down across pits", "low tunnel", "zig-zag shaft", "islands over a void".
3. **Draw the whole stage as a text map** (section 4), ground only: `#`, empty space, `@`, `D`, `S`, `^`, `C`. Check the shape against the layout rules (section 5) before going on.
4. **Only then place the traps.** For each one, write which promise of the layout it breaks: "the wide step looks safest", "the obvious jump over the pit", "the spot right before the door". Add the trap letters to the map and a legend under it.
5. **Write the solution script and the careless runs** (section 8), then run `npm run retro-check` and fix what it reports.

## 2. Route shapes

The overall route goes **right, down, or back left underneath** where you came from. It never climbs overall. A short step or platform up is fine, but the door may not be more than 3 rows above the start.

| Shape | What it is |
|---|---|
| **The underpass** | Run right along the top, drop at the far right, come back left underneath to a door below the start. |
| **Canyon** | Staircase down into a canyon, cross the bottom, climb a few steps out to a cliff, drop again on the far side. |
| **Tunnel then pit** | A long tunnel with a low ceiling (no room to jump), then out into an open pit run where you must jump. |
| **Zig-zag shafts** | Drop down a shaft from ledge to ledge, left, right, left, each ledge a few rows below the last. |
| **Island hops** | Small islands of different heights over a long void, right to left or left to right. |
| **Switchback** | Three long floors stacked, each reached by dropping off the end of the one above, alternating direction. |
| **The descent** | A wide stage that only goes down: cliffs, ledges and drops from the top-left to the bottom-right. |
| **Overhang run** | A floor under a jagged overhang: the ceiling dips and rises, so where you can jump keeps changing. |
| **Pillar field** | Pillars of different heights to hop across, with drops between some of them. |
| **False floor** | The obvious floor is a dead end. The real route is a drop through a gap you ran past. |
| **Spiral down** | Right along the top, down the right side, left along the middle, down the left side, right along the bottom. |
| **Cave mouth** | Open sky outside, then into a cave that winds down and doubles back under the entrance. |

## 3. Terrain pieces, and the trap each one sets up

| Piece | What it is | How it sets up a trap |
|---|---|---|
| **Pit** | A gap in the floor, spikes or void below. | The jump over it: spikes rise where you land, an invisible block above bonks you into it, the far edge crumbles. |
| **Shaft** | A vertical drop between walls. | What is falling with you: a dropping ball, a rocket from the side, spikes on the ledge you land on. |
| **Tunnel** | A floor under a low ceiling (2 to 4 rows of room). | You can't jump in it. A slab drops from the ceiling, flame jets block it on a beat. |
| **Overhang** | Ceiling hanging over part of a floor. | It hides what is above. It is the ceiling that drops, or the place a rocket comes from. |
| **Pillar** | A narrow column to stand on. | A tiny landing spot: perfect for spikes on landing or a crumbling top. |
| **Staircase** | Steps going down (or a few up). | Every step is a landing. One of them is fake, or the next step is the trap. |
| **Island** | A floating block over a void. | The one that looks solid drops, the low one floods with rising lava. |
| **Cliff** | A tall drop-off. | The landing below is off screen until you are at the edge. Make the player stop and look (or give them a ledge). |
| **Ledge** | A narrow shelf on a wall. | Something pushes you off it: a rocket, spikes rising, a saw rolling along it. |
| **Alcove** | A small dent in a wall or floor. | The safe-looking place to wait. Make waiting there the mistake. |
| **Dead end** | A floor that stops at a wall. | Somewhere to put bait (a shard, a fake door) that costs you time or your life. |
| **False path** | The obvious way on that is wrong. | The fake door, the floor that falls away, the shortcut that drops into spikes. |

## 4. The text map

One character per tile. The ruler on top and the row numbers on the left are not part of the map.

| Char | Meaning |
|---|---|
| `#` | Ground (solid). |
| `.` or space | Empty. |
| `@` | Start (the tile the player stands in). |
| `D` | Door (the tile the player stands in to go through it). |
| `S` | Shard. |
| `^` / `v` | Spike pointing up / down. |
| `C` | Checkpoint (the tile you stand in). |
| any other letter | A trap, defined in the legend under the map. Trap ground (falling floors, crumbling bridges, dropping ceilings) uses its letter where `#` would be. |

The legend lists every letter with the trap kind, its fields (When, Zone, Delay, Speed, …) and the promise it breaks. Trap kinds and their fields are in [docs/retro/LEVEL_DEVIL_TRAP_CATALOG.md](docs/retro/LEVEL_DEVIL_TRAP_CATALOG.md). Rising lava has no tiles: list it in the legend only.

## 5. Hard rules: layout

`npm run retro-check` fails a new stage that breaks any of these, and says what to change.

1. **Size.** At least 100 columns wide, or at least 44 rows tall with the door at least 20 rows below the start. A stage taller than 22 rows must also be wider than 40, so the camera follows both ways.
2. **The door is hidden at the start.** With the camera where the game puts it on load, the door must be outside the visible window (40×22.5 tiles). In practice: more than about 25 columns or 13 rows from the start.
3. **No flat floors.** No walkable floor at one height longer than 8 tiles, and at least 2 floor-height changes in every 40-column window. Steps, drops, ledges and pits all count. A pit alone does not.
4. **No straight ceilings.** Where there is a ceiling, no stretch of it at one height is longer than 16 tiles. Open sky has no ceiling.
5. **Never up overall.** The door is at most 3 rows above the start.
6. **A unique shape.** The stage's solid/empty picture, shrunk to 32×16, must overlap less than 80% with every other stage's. The checker names the closest one.
7. **No blind drops.** When the player leaves the ground on the winning run, the landing must already be on screen. The camera shows about 10 rows below the player (and looks further down once you fall), so keep each drop to about 9 rows or put a ledge on the way down.
8. **A trap fires where it is.** Its trigger zone sits on the trap, or at most 1 tile from it (a moving block counts its whole path). A trap that fires early shows itself before the player gets there, and then it's no trap at all. Rockets and rolling or dropping balls may fire from up to 6 tiles away along their path, so they have room to travel. Rising lava and spike walls are exempt. Keep ground traps' zones at walking height, so a jump over the trap doesn't set it off.
9. **Pop-up spikes are instant.** Turn on `Instant` on every pop-up spike. With it, the spikes are fully out on the very step they fire, with no peek first. Flames, shy spikes (`Reverse`) and bursts keep their own timing.

## 6. Difficulty

New stages are the hardest in the game, and always fair. A first-time player dies many times. A player who has learned the stage clears it cleanly. Hard because of design, never because of luck or a death you can't read.

**Make it hard:**

- **Density.** At least 8 traps per stage and at least 2 in every screen's worth of route (40 tiles of travel). No rest longer than about one screen.
- **Chains.** Traps that set each other up: dodging one puts you into the next. Jump the spikes, land on a crumbling bridge, run off it into a rocket.
- **Broken promises.** Every safe-looking spot is suspect: the wide ledge, the alcove, the flat run, the spot right before the door. Use fake safe spots, false paths and fake doors.
- **Timing.** Flame jets, moving saws, rising lava. Put two different beats in one section.
- **Precision.** Tight jumps onto small landings. Push jump windows toward the 0.9-tile minimum, never below it.
- **Mix.** At least 4 different trap kinds, so no single rule gets you through.
- **A late twist.** The last section reuses an earlier trick in a new way, or flips it, so what you learned at the start gets you killed (or saved) at the end.

**Keep it fair (hard rules):**

- **Readable deaths.** The player can see what killed them. The game flashes the cause. Don't hide a killer behind another one.
- **No unavoidable deaths.** The winning run clears the stage with normal inputs. Every jump in it has a take-off window of at least 0.9 tiles, and every jump is keyed on position (`x>=` or `x<=`) so the checker can measure that window.
- **No blind jumps** into spikes you haven't seen (rule 7 above).
- **A checkpoint.** A route longer than 2 screens (80 tiles of travel) gets a checkpoint between 35% and 75% of the way, right after a hard section, not before it.
- **Careless runs die early and in different places.** Each careless run dies before it gets more than halfway along the route from where it started. Together they die in at least 3 places, at least 6 tiles apart. A careless run can start at a checkpoint: `{ from: [col, row], run: [...] }`.

## 7. Worked example

A 120×44 stage built in the design order.

1. **Route shape:** the underpass. Right across pits along the clifftop, down a shaft at the far right, back left through a cave underneath to a door hidden in the bottom-left.
2. **Sections:**
   - (1) clifftop run across four pits, cols 1–94;
   - (2) the drop shaft, cols 95–118, ledges left and right;
   - (3) the cave floor going back left, with a low tunnel, cols 118 → 60;
   - (4) the last room under an overhang, cols 60 → 1.
3. and 4. The map, with the traps placed:

```
   0         1         2         3         4         5         6         7         8         9         0         1         
 0 #......................................................................................................................#
 1 #......................................................................................................................#
 2 #......................................................................................................................#
 3 #......................................................................................................................#
 4 #......................................................................................................................#
 5 #......................................................................................................................#
 6 #......................................................................................................................#
 7 #......................................................................................................................#
 8 #......................................................................................................................#
 9 #..............................S..................................hh...................................................#
10 #..@.........................#####.....................................................................................#
11 ########......pp.............#####.....................................................................................#
12 ########...#######....ccccccc#####..................#######...............................#####........................#
13 ########...#######....ccccccc#####....#######.......#############....#######..............#####........................#
14 ########...#######....############....#######FFFFFFF#############....#######.......############........................#
15 ########...#######....############....#######FFFFFFF#############....##########################........................#
16 ########...#######....############....###########################....##########################........................#
17 ########^^^#######^^^^############^^^^###########################^^^^##########################..########..............#
18 ###############################################################################################..########..............#
19 ###############################################################################################........................#
20 ###############################################################################################.........o..............#
21 ###############################################################################################......................r.#
22 ###############################################################################################...............########.#
23 ################...............############################################################...................########.#
24 ################...............############################################################............................#
25 #############..................#############################################...........................................#
26 #############................................###############################...........................................#
27 #############................................################......................................########............#
28 #############................................################......................................########............#
29 #############................................################..........................................................#
30 #############................................################..........................................................#
31 #############................................################.......................................................S..#
32 #############................................################.................................................########.#
33 #............................................################.................................................########.#
34 #............................................################..........................................................#
35 #...............................................f....f.................................................................#
36 #..D............................................f....f.................................................................#
37 ######..........................................f....f......S..........................................................#
38 ######.kk...........X...........................f....f...########...............................................########
39 ######...........########.......................f################........########........########...C....###############
40 ######.....##############........########.......f################################........###############################
41 ########################################################################################################################
42 ########################################################################################################################
43 ########################################################################################################################
```

| Letter | Trap | Fields | The promise it breaks |
|---|---|---|---|
| `p` | Popup spikes, up, Instant | When=Enter, Zone on the spikes | **Chain, part 1.** The flat run past the first pit: walk on and the spikes come up under you, so you jump them... |
| `c` | Collapse bridge | Rate 8, When=Enter, Zone col 22 | **Chain, part 2.** ...and land on a bridge that crumbles under you. Stop and you fall into the pit. |
| `F` | Falling floor (`Mover` `Fall`) | When=Land, Delay 0.3 | **Broken promise.** The widest, flattest step on the clifftop is the one that drops 0.3 s after you land. |
| `h` | Hidden block (`HiddenBlock`) | When=Bump | The obvious full jump over the last pit bonks your head and drops you into it. |
| `o` | Dropping spike ball (`Saw` `Drop`) | When=Enter, Zone col 109 | Falls into the shaft as you land on a ledge and rolls at you. |
| `r` | Rocket, left | Speed 10, When=Enter, Zone col 111 | Fires along the ledge as you land on it. |
| `f` | Two flame jets | Up 0.8/1.0, down 0.6/0.9, phase 0.5 | Two beats in the low tunnel. You can't jump in there, only wait. |
| (lava) | Rising lava | Row 44 → 41, speed 1.5, When=Enter, Zone col 96 | The cave floor floods behind you. No standing still. |
| `X` | Fake door | When=Touch | **False path.** A door at the end of the obvious floor. It bites. |
| `k` | Hidden block (`HiddenBlock`) | When=Bump | **Late twist.** The real door is up on a ledge you can't reach. The invisible block that bonked you on the clifftop is now the only step up. Jump into the empty air under it to find it, then stand on it. |
| `S` | Shards | | One on the route, one at the end of the low ledge in the shaft (greed), one past the tunnel. |
| `C` | Checkpoint | | After the shaft, before the cave: about 60% of the route. |

5. The winning run and careless runs go in `js/retro/solutions.js`. This example is only a map. The playable sample is DEV-1 below.

## 8. Scripts

Each stage has an entry in `js/retro/solutions.js`: `{ solution: [...], naive: [[...], ...] }`. A script is a list of `[condition, keys]` steps. Keys are any of `L`, `R`, `J`, or `''` for none. Conditions are listed in `scriptPlayer` in `js/retro/engine.js`:

- `0`: a time;
- `+0.3`: seconds since the last step;
- `x>=12.5` / `x<=12.5`: player position in tiles;
- `y>=` / `y<=`;
- `ground` and `falling`;
- `active:<id>`: a trap has fired;
- `lit:<id>` / `calm:<id>`: a flame is on or off;
- `<id>.x>=` / `<id>.y<=`: where a moving trap is.

Key every jump on `x>=` or `x<=`.

## 9. From the text map to LDtk

1. In `design/retro/impossible-levels.ldtk`, add a level:
   - Name it `W<world>_<n>` for a story stage, or `DEV_<n>` for a dev-only one.
   - Set its size to cols × 16 by rows × 16 px.
   - Set its fields:
     - `Id`: e.g. `9-1`, or `DEV-2`.
     - `Title`: 2–3 words, uppercase, unique. Check the titles in `js/retro/levels.js`.
     - `Hint`: lowercase, dry.
     - `DoorName`.
     - `World`.
     - `Vertical`: off.
2. **Ground layer** (IntGrid): paint every `#` with the world's ground value (1–8, see `design/retro/README.md`). Also paint trap ground (the letters that stand for falling floors, bridges and ceilings). The trap replaces the ground it sits on.
3. **Entities layer:**
   - `Player` on `@`.
   - `Door` and `Checkpoint` are 2 tiles tall: put their bottom tile on the `D` / `C` tile.
   - `Spike` on every `^` / `v`, with `Dir`.
   - `Shard` on every `S`.
4. **Each trap letter** becomes its entity, covering the letter's tiles, with the fields from the legend.
   - For When=Enter / Jump / Stop, add a `Zone` entity over the trigger area and point the trap's `Zone` field at it. The zone goes on the trap (rule 8).
   - Pop-up spikes: tick `Instant` (rule 9).
   - `After` points at another trap. `Delay` is in seconds.
5. Run `npm run retro-levels`:
   - story stages go to `js/retro/levels.js`;
   - `DEV-` stages go to `js/retro/devLevels.js` and never reach the map, the totals, the daily or saves.
6. Add the scripts to `js/retro/solutions.js`, then run `npm run retro-check` (or `npm run retro-check <Id>` for one stage) until it passes.
7. Play it: run `npm start`, then open `http://localhost:5055/?stage=<Id>` (localhost or `?debug` only). Any stage Id works, story stages too.

## 10. DEV-1: THE LONG WAY DOWN

The sample stage built by this guide. Open it at `http://localhost:5055/?stage=DEV-1`.

```
   0         1         2         3         4         5         6         7         8         9         0         1         
 0 #........................................####################..........................................................#
 1 #........................................####################..........................................................#
 2 #........................................####################..........................................................#
 3 #........................................####################..........................................................#
 4 #........................................####################..........................................................#
 5 #........................................####################..........................................................#
 6 #........................................####################..........................................................#
 7 #........................................####################..........................................................#
 8 #........................................####################..........................................................#
 9 #.@......................................####################..........................................................#
10 ######.......pp..........................####################..........................................................#
11 ######...######....S...####.................f....f.##########..........................................................#
12 ######...######cccccccc####.......#####.....f....f.....................................................................#
13 ######...######cccccccc####FFFFFFF#####.....f....f.......................n.........r...................................#
14 ######^^^######........####FFFFFFF#############..f...########.........######....####...................................#
15 ###############........####.......#################################...######....####...................................#
16 ###############........####.......#################################...##############...................................#
17 ###############........####.......#################################...##############...................h...............#
18 ###############........####.......#################################...##############...................................#
19 ###############^^^^^^^^####^^^^^^^#################################^^^##############.....nnn...........................#
20 ####################################################################################.########..........................#
21 ####################################################################################.########..........................#
22 ####################################################################################...................................#
23 ####################################################################################...................................#
24 ####################################################################################...................................#
25 ########################################################..............##############............########...............#
26 ##############............TTTTTTT#######################..............##############............########...............#
27 ##############............TTTTTTT#########............................##############...................................#
28 #########........................#########.............................................................................#
29 #########........................................................................................................S....r#
30 #########.........................................................w........................................########....#
31 #########..................................................................................................########....#
32 #########..............................................................................................................#
33 #########..............................................................................................................#
34 #.................................................................................................w.....w..............#
35 #................................................................................................########..............#
36 #.D.........................................r....................................................########..............#
37 #####nn....########.......#######....########..n..S......########......................................................#
38 #################################....########..#######...########...######................C............................#
39 ##########################...........########..#######...########...######.............########........................#
40 #....######........#######.....................#######............w.######...######....########........................#
41 #............................................................................######....########........................#
42 #............................................................................######....................................#
43 #......................................................................................................................#
```

| Letter | Trap | The promise it breaks |
|---|---|---|
| `p` | Popup spikes on the first step | The flat run after the first pit. Jump them... **(chain)** |
| `c` | Collapse bridge | ...onto a bridge that crumbles from behind you. **(chain)** |
| `F` | Falling floor, When=Land, Delay 0.3 | **Broken promise:** the widest step drops. Land and leave. |
| `f` `f` | Flame jets, up and down, two beats | The low tunnel: wait for one, then the other. |
| `n` (col 73) | Instant popup spikes, zone on the spikes | The landing after the pit. Walk on and they come up under you, so land short and hop again... |
| `r` (col 83) | Rocket, left, fires as you drop into the dip at col 77 | ...into the dip. The rocket flies over the dip, so climb out too early and it hits you. |
| `n` (L1) | Instant popup spikes on the first shaft ledge | Walk along the ledge and they come up under you. Jump on from the edge. |
| `h` | Dropping spike ball, fires when you walk under it | Walk along the second ledge and it drops on you. Jump across it. |
| `r` (col 118) | Rocket, left, speed 12 | Fires when you grab the shard at the end of the third ledge. Jump it off the edge. |
| `w` (col 98–104) | Half saw on the fourth ledge | Visible; time the drop. |
| (lava) | Rising lava, row 44 → 39 | Starts as you leave the checkpoint. The low island floods. |
| `w` (col 66) | Saw going up and down between islands | Visible; wait for it to go low. |
| `r` (col 44) | Rocket, right, speed 12, fires when you take the third shard | **Greed.** It flies over a standing player, so leave a beat and jump over it, not into it. |
| `n` (col 47) | Instant popup spike on the island's edge | The edge you would jump from. Step on it and it's out. Jump from before it. |
| `T` | Ceiling slab, When=Jump | **Late twist:** the wide step before the door is built like the falling floor at the start, so you hop across it. This time the floor holds and the ceiling drops if you jump. Walk across. |
| `n` (col 5) | Popup spikes in front of the door | The spot right before the door. |

| Check | Result |
|---|---|
| Size and route | 120×44; route about 312 tiles |
| Traps | 17, of 7 kinds |
| Checkpoint | at 62% |
| Jump windows | 1.2 to 2.9 tiles |
| Winning run | wins in about 25 s with all 3 shards |
| Careless runs | 13 die, at 4% to 97% of the route |
