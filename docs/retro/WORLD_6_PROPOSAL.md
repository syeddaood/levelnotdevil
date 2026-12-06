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
