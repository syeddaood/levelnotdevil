# World 8: STORM

A graveyard in the rain, under a slate-blue sky. The ground is wet, and you can't see where. Then the lightning starts.

Chosen by the improvement loop (the owner decided on 2026-12-05 that new worlds don't need a proposal approved first). It uses only trap kinds the game already has, picked from the ones the stages have used least: invisible ice (only 4-4 and 4-11 so far), aimed diving rockets (2-6, 2-7, 5-11) and dropping spike balls (2-8). No new trap kinds.

![Stage 8-1 WET FLOOR before anything fires](w8/8-1-wet-floor.png)

## The one idea of each door

| Door | Idea | Built from |
|---|---|---|
| **Door 15 · THE SLICK** (8-1 to 8-5) | Some of the ground is wet and looks exactly like the rest. On it you can't stop where you meant to: let go and you slide about five tiles, and turning round takes a while. Stop early, or brake by holding the other way. | `Rule` `Ice`, with honest flame jets, pits, a runaway door and dropping floors |
| **Door 16 · THE BOLT** (8-6 to 8-10) | Lightning aims at where you'll be, not where you are. Diving rockets lead you, hail drops and rolls, and the answer is always to change your pace. | `Rocket` `Dir`=Down with `Aim`, `Saw` `Drop`, falling ceilings (`Mover` `Disguise`=Ceiling, and `Collapse` on the ceiling rows) |
| **Hell Gate** (8-11) | Change your pace on ground where you can't. | The above |

## Palette

Slate-blue rock under a near-black rain sky. Hazards are a warm red, the door is lightning yellow and shards are ice blue.

| Role | Colour |
|---|---|
| `bg/sky` | `#0C1019` |
| `bg/far` | `#151B2A` |
| `bg/near` | `#1E2639` |
| `bg/star` | `#AFC0E0` |
| `terrain/fill` | `#3A4563` |
| `terrain/shade` | `#2D364F` |
| `terrain/edge` | `#D3DEF7` |
| `actor/player` | `#FFFFFF` |
| `actor/hazard` | `#FF5C6C` |
| `actor/goal` | `#FFE14D` |
| `actor/pickup` | `#7CF0FF` |
| `ui/text` | `#E8EEFF` |
| `ui/muted` | `#8793B5` |
| `ui/panel` | `#070A11` |

Contrast, next to the lowest and highest of Worlds 1 to 7:

| Pair | Worlds 1 to 7 | Storm |
|---|---|---|
| Hazard on sky | 5.4 to 7.6 | 6.3 |
| Hazard on ground | 2.5 to 3.4 | 3.2 |
| Door on sky | 12.1 to 14.8 | 14.6 |
| Shard on sky | 12.5 to 15.2 | 14.3 |
| Main text on panel | 16.5 to 18.3 | 17.1 |
| Muted text on panel | 5.8 to 8.4 | 6.5 |

## How it gets built

- Half a world per round: 8-1 to 8-5 (Door 15), then 8-6 to 8-11 (Door 16 and the Hell Gate), hidden by `HIDDEN_WORLDS` in `js/levels.js` until all 11 are merged. 8-1 to 8-5 finished Door 15 (WET FLOOR, SLIP UP, U-TURN, WAIT HERE, HOP TO IT). 8-6 to 8-11 finished Door 16 and the Hell Gate (STRIKE TWICE, HAILSTONES, ROLLING THUNDER, PACE YOURSELF, STOP AND GO, STORM GATE). All 11 are built; the launch is the next round.
- Its stages go after Echo's (positions 78 to 88), so existing saves keep their positions.
- LDtk: enum `Storm`, ground IntGrid value 8, its own auto-tile rule group and tileset row (y 240), levels `W8_1` … at worldX 11200.
- Launch (map tab, 264 shards for the secret stage, site counts and a world card) is its own round after 8-11. Launched on 2026-12-09.

## Rebuilt as long stages (2026-12-09)

The owner found the first World 8 too easy and samey: eleven one-screen boxes. All eleven were rebuilt the same day as long multi-screen stages that follow [STAGE_DESIGN.md](../../STAGE_DESIGN.md) and pass its layout checks (none of them is in `scripts/layout-exempt.json` any more). Ids, titles, doors and positions stay the same, so saves, shards and story order carry over. Each door's idea is still the heart of its stages. Pop-up spikes, falling floors, crumbling bridges, hidden blocks, fake doors, saws, rockets and rising lava fill in around it, so no single rule gets you through.

| Stage | Route shape | Size | Traps (kinds) | Winning run | Careless runs | Narrowest jump |
|---|---|---|---|---|---|---|
| 8-1 WET FLOOR | The descent: cliffs and wet landings from the top-left down to the bottom-right | 112×36 | 12 (5) | 15.0 s | 9 | 1.90 |
| 8-2 SLIP UP | Island hops over a void, wet islands, the door up a hidden step | 110×30 | 12 (7) | 17.9 s | 11 | 1.20 |
| 8-3 U-TURN | Switchback: the door flies back over your head and down, and you follow it | 104×40 | 18 (8) | 25.5 s | 11 | 1.45 |
| 8-4 WAIT HERE | Cave mouth: down a hillside, into the cave, back under the entrance as lava rises | 110×44 | 14 (8) | 20.5 s | 10 | 1.45 |
| 8-5 HOP TO IT | Pillar field: wet pillar tops, let go in the air to land still | 120×32 | 18 (6) | 16.8 s | 9 | 1.25 |
| 8-6 STRIKE TWICE | Overhang run: aimed bolts out of a jagged ceiling, five times in new terrain | 142×30 | 19 (4) | 18.2 s | 13 | 1.45 |
| 8-7 HAILSTONES | Canyon: hail rolls down the stairs, jumping it calls the lightning | 125×36 | 11 (6) | 18.6 s | 11 | 1.30 |
| 8-8 ROLLING THUNDER | Tunnel then pit: the ceiling falls behind you, then toward you | 128×38 | 17 (4) | 21.8 s | 9 | 1.55 |
| 8-9 PACE YOURSELF | Zig-zag down a tall cave: ceilings drop on anyone waiting for the flames | 64×47 | 15 (5) | 22.6 s | 11 | 2.30 |
| 8-10 STOP AND GO | Spiral down: rows of aimed bolts, stop and go each time one peeks | 100×46 | 19 (7) | 27.4 s | 18 | 1.85 |
| 8-11 STORM GATE | Canyon, overhang and a false floor: hail, bolts and falling ceilings on wet ground | 142×40 | 19 (7) | 19.6 s | 15 | 1.05 |

Every stage hides its door at the start and has a checkpoint between 43% and 71% of the route. Its hidden traps are pixel-identical to plain ground before they fire. The trap-by-trap patterns are in [STAGE_LIST.md](STAGE_LIST.md).
