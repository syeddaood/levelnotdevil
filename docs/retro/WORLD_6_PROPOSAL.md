# World 6: MIRAGE

Noon in the desert. Nothing you see is quite there, and the things that are there you can't see.

Chosen by the improvement loop (the owner decided on 2026-12-05 that new worlds don't need a proposal approved first). It uses only trap kinds the engine already has, and leans on the two that only one stage used before: the hidden block (1-2) and the fake door (1-8).

![Stage 6-1 THE OASIS before anything fires](w6/6-1-the-oasis.png)

## The one idea of each door

| Door | Idea | Built from |
|---|---|---|
| **Door 11 · THE MIRAGE** (6-1 to 6-5) | What you see isn't real, and what's real you can't see: doors that bite, invisible blocks that are sometimes the only way up and sometimes in the way, ground that isn't there. | `FakeDoor`, `HiddenBlock`, Door `WarpTo`, `Mover` `Fall` |
| **Door 12 · THE HEAT** (6-6 to 6-10) | The desert is on fire: rising lava keeps you moving, the sand melts under you, and jets of flame keep a beat. | `Lava` (one stage so far), `Collapse`, `Popup` `Style`=Flame |
| **Hell Gate** (6-11) | Climb away from rising lava on stairs you can't see, past doors that lie. | The above |

## Palette

Golden sand under a dark sky. Hazards are a light pink, the door is cyan (water) and shards are green.

| Role | Colour |
|---|---|
| `bg/sky` | `#1A1206` |
| `bg/far` | `#2E220D` |
| `bg/near` | `#3E2E11` |
| `bg/star` | `#FFE29A` |
| `terrain/fill` | `#6E5220` |
| `terrain/shade` | `#57401A` |
| `terrain/edge` | `#FFE07A` |
| `actor/player` | `#FFFFFF` |
| `actor/hazard` | `#FF7AA6` |
| `actor/goal` | `#4FE3FF` |
| `actor/pickup` | `#A6FF7A` |
| `ui/text` | `#FFF4DC` |
| `ui/muted` | `#C4A66A` |
| `ui/panel` | `#110C04` |

Contrast, next to the lowest and highest of Worlds 1 to 5:

| Pair | Worlds 1 to 5 | Mirage |
|---|---|---|
| Hazard on sky | 5.4 to 7.1 | 7.6 |
| Hazard on ground | 2.5 to 3.4 | 3.0 |
| Door on sky | 12.8 to 14.8 | 12.1 |
| Shard on sky | 12.5 to 15.0 | 14.9 |
| Main text on panel | 16.5 to 18.3 | 17.8 |
| Muted text on panel | 5.8 to 8.0 | 8.4 |

## How it gets built

- Half a world per round: 6-1 to 6-5 (Door 11), then 6-6 to 6-11 (Door 12 and the Hell Gate), hidden by `HIDDEN_WORLDS` in `js/levels.js` until all 11 are merged. 6-1 came first on its own; 6-2 to 6-5 finished Door 11; 6-6 to 6-11 finished Door 12 and the Hell Gate (NOON GATE).
- Its stages go after Dawn's (positions 56 to 66), so existing saves keep their positions.
- LDtk: enum `Mirage`, ground IntGrid value 6, its own auto-tile rule group and tileset row (y 208), levels `W6_1` … at worldX 8400.
- Launch (map tab, 198 shards for the secret stage, site counts and a world card) is its own round after 6-11. Launched on 2026-12-06.

## Rebuilt as long stages (2026-12-10)

The owner asked for Worlds 5 to 7 to be rebuilt the way World 8 was: all eleven Mirage stages are now long multi-screen stages that follow [STAGE_DESIGN.md](../../STAGE_DESIGN.md) and pass its layout checks (none of them is in `scripts/layout-exempt.json` any more). Ids, titles, doors and positions stay the same, so saves, shards and story order carry over. Each stage keeps the trick of the one it replaces as its heart, grown into a journey with a late twist.

| Stage | Route shape | Size | Traps (kinds) | Winning run | Careless runs | Narrowest jump |
|---|---|---|---|---|---|---|
| 6-1 THE OASIS | False floor: doors in plain sight bite; the way on is a step nobody can see | 126×32 | 16 (5) | 20.5 s | 15 | 1.20 |
| 6-2 HEAT HAZE | Pillar field: invisible blocks hang over the gaps, and later one is the only way across | 127×34 | 18 (5) | 21.3 s | 11 | 1.15 |
| 6-3 STILL THIRSTY | Switchback: the door sends you back, and the floors you crossed have changed | 100×46 | 30 (9) | 32.8 s | 13 | 1.25 |
| 6-4 KNOCK KNOCK | Zig-zag shafts (tall): identical doors all the way down, and most of them bite | 60×62 | 21 (7) | 20.5 s | 15 | 1.00 |
| 6-5 THE OTHER DOOR | Cave mouth: the door you can reach sends you to the one you couldn't | 104×44 | 27 (6) | 24.5 s | 16 | 1.50 |
| 6-6 HOT SAND | Tunnel then pit: wait for the flames, but only on rock | 106×28 | 17 (6) | 22.8 s | 8 | 2.20 |
| 6-7 LOW ROAD | Canyon: the easy low road floods, again and again | 128×34 | 14 (7) | 25.2 s | 13 | 1.95 |
| 6-8 BACKDRAFT | Overhang run: fire comes out of the pit as you run up to it | 119×32 | 18 (5) | 21.4 s | 12 | 2.35 |
| 6-9 MELTDOWN | Island hops: sand bridges melt behind you and the lava comes up with each one | 134×28 | 19 (5) | 23.2 s | 13 | 1.60 |
| 6-10 NO RUSH | The underpass: flames make you want to wait, and the lava rises when you stand still | 104×40 | 23 (5) | 24.1 s | 9 | 1.75 |
| 6-11 NOON GATE | The descent: lava below, steps you can't see, melting sand and lying doors | 140×44 | 18 (6) | 25.3 s | 14 | 1.20 |

Every hint is unchanged.
