# World 5 proposal: DAWN

You survived the night. Now you're late.

Dusk opened the game, so Dawn follows the night. It uses only trap kinds the engine already has.

![Stage 1-1 recoloured with the Dawn palette](world-5-dawn-preview.png)

The picture is stage 1-1 with the new colours, not a new stage.

## The one idea of each door

| Door | Idea | Built from |
|---|---|---|
| **Door 9 · THE RHYTHM** (5-1 to 5-5) | Everything moves to a beat you can see, and you learn to trust it. Then something hidden breaks the beat. | `SawPath` (no stage uses it yet), timed `Popup` jets, `Mover` with `Cycle` |
| **Door 10 · THE RUSH** (5-6 to 5-10) | Invisible zones make you faster or slower, so the jump you know lands somewhere else. | `Rule` `Speed` (no stage uses it yet), `Collapse`, `Popup` |
| **Hell Gate** (5-11) | Both at once: keep the beat while your speed changes. | The above |

## Palette

Rose and plum, which no current world uses. Hazards are orange, the door is teal and shards are yellow.

| Role | Colour |
|---|---|
| `bg/sky` | `#240B1E` |
| `bg/far` | `#3A132D` |
| `bg/near` | `#521C3D` |
| `bg/star` | `#FFB3C7` |
| `terrain/fill` | `#7A2E55` |
| `terrain/shade` | `#5E2342` |
| `terrain/edge` | `#FF9EC4` |
| `actor/player` | `#FFFFFF` |
| `actor/hazard` | `#FF7A2E` |
| `actor/goal` | `#5CF2E3` |
| `actor/pickup` | `#FFE45C` |
| `ui/text` | `#FFEAF2` |
| `ui/muted` | `#C98AA8` |
| `ui/panel` | `#16060F` |

Contrast, next to the lowest and highest of the five current palettes:

| Pair | Current worlds | Dawn |
|---|---|---|
| Hazard on sky | 5.4 to 6.4 | 7.1 |
| Hazard on ground | 2.5 to 4.2 | 3.4 |
| Door on sky | 5.5 to 14.8 | 13.4 |
| Main text on panel | 16.5 to 18.3 | 17.2 |
| Muted text on panel | 4.8 to 8.0 | 7.2 |

## How it gets built

- One stage per round, 5-1 to 5-11, hidden from players until all 11 are merged and the launch is approved.
- Saves store stages by position and the secret stage is number 44, so the new stages must be numbered after it. Existing progress then stays valid.

## Rebuilt as long stages (2026-12-10)

The owner asked for Worlds 5 to 7 to be rebuilt the way World 8 was: all eleven Dawn stages are now long multi-screen stages that follow [STAGE_DESIGN.md](../../STAGE_DESIGN.md) and pass its layout checks (none of them is in `scripts/layout-exempt.json` any more). Ids, titles, doors and positions stay the same, so saves, shards and story order carry over. Each stage keeps the trick of the one it replaces as its heart, grown into a journey with a late twist; flame jets, saws, rockets, pop-up spikes, falling floors and crumbling ledges fill in around it.

| Stage | Route shape | Size | Traps (kinds) | Winning run | Careless runs | Narrowest jump |
|---|---|---|---|---|---|---|
| 5-1 KEEP TIME | Tunnel then pit: a low tunnel of saws on one beat, then an open pit run and a staircase | 124×30 | 15 (5) | 20.9 s | 11 | 1.85 |
| 5-2 HEADS DOWN | Overhang run: a shelf under a jagged ceiling of presses, right and slowly down | 130×30 | 14 (4) | 26.8 s | 13 | 1.60 |
| 5-3 MIND THE GAP | Island hops: lifts and ferries over a void, stepping down to the door | 130×32 | 13 (4) | 30.6 s | 9 | 1.15 |
| 5-4 MOVING TARGET | Switchback: three floors, with the door gliding over a field of islands on the middle one | 100×40 | 26 (6) | 33.5 s | 16 | 1.60 |
| 5-5 WRONG NOTE | The descent: three keyboards down a long staircase | 136×42 | 20 (4) | 20.4 s | 7 | 1.75 |
| 5-6 TAILWIND | Canyon: clifftop, down into the canyon, up to a mesa and back under it | 136×37 | 14 (6) | 19.1 s | 15 | 1.60 |
| 5-7 MOLASSES | The underpass: right along the top, down a shaft, back left underneath | 124×48 | 51 (5) | 34.0 s | 11 | 1.45 |
| 5-8 LEAP OF FAITH | Pillar field: leaps between pillars in the wind, slowly down | 140×32 | 15 (5) | 19.9 s | 11 | 1.70 |
| 5-9 SPEED TRAP | False floor: the quick high road is the dead end; the way on is down | 126×42 | 16 (8) | 23.8 s | 11 | 1.05 |
| 5-10 BEHIND YOU | Zig-zag shafts (tall): five ledges, each with a rocket from behind | 60×56 | 17 (5) | 20.6 s | 11 | 1.35 |
| 5-11 DAWN GATE | Spiral down: beats on every side, with the wind changing how you reach them | 100×46 | 29 (5) | 37.8 s | 20 | 1.20 |

Every hint is unchanged.
