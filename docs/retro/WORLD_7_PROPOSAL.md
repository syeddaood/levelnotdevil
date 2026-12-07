# World 7: ECHO

A cave under the graveyard, lit teal. Everything in here answers back: your own steps follow you, and the room changes every time you move.

Chosen by the improvement loop (the owner decided on 2026-12-05 that new worlds don't need a proposal approved first). It is built around the four trap kinds the owner approved and merged in PR #43: the shadow, the spike wall, swap blocks and the runaway shard. No other new trap kinds.

![Stage 7-1 FOLLOW ME before anything fires](w7/7-1-follow-me.png)

## The one idea of each door

| Door | Idea | Built from |
|---|---|---|
| **Door 13 · THE ECHO** (7-1 to 7-5) | Things that follow you: a copy of you that walks your steps a second behind, and a wall of spikes that slides in after you. Never stop, never turn back. | `Shadow`, `SpikeWall`, with a runaway door, a hidden block and a flame jet |
| **Door 14 · THE SHIFT** (7-6 to 7-10) | The room answers your moves: every jump swaps which blocks are solid, and shards run away onto the trap. | `SwapBlock`, `Shard` `Hops` |
| **Hell Gate** (7-11) | Count your jumps while something follows you. | The above |

## Palette

Teal rock under a dark sea-green sky. Hazards are coral, the door is yellow and shards are a pale lilac.

| Role | Colour |
|---|---|
| `bg/sky` | `#06171A` |
| `bg/far` | `#0C292C` |
| `bg/near` | `#12393D` |
| `bg/star` | `#8CEFE4` |
| `terrain/fill` | `#1C5A5A` |
| `terrain/shade` | `#154645` |
| `terrain/edge` | `#9CFFF0` |
| `actor/player` | `#FFFFFF` |
| `actor/hazard` | `#FF7B54` |
| `actor/goal` | `#FFE45C` |
| `actor/pickup` | `#EDD2FF` |
| `ui/text` | `#E2FFFA` |
| `ui/muted` | `#6FB3AC` |
| `ui/panel` | `#031012` |

Contrast, next to the lowest and highest of Worlds 1 to 6:

| Pair | Worlds 1 to 6 | Echo |
|---|---|---|
| Hazard on sky | 5.4 to 7.6 | 7.2 |
| Hazard on ground | 2.5 to 3.4 | 3.1 |
| Door on sky | 12.1 to 14.8 | 14.4 |
| Shard on sky | 12.5 to 15.2 | 13.3 |
| Main text on panel | 16.5 to 18.3 | 18.3 |
| Muted text on panel | 5.8 to 8.4 | 8.0 |

## How it gets built

- Half a world per round: 7-1 to 7-5 (Door 13), then 7-6 to 7-11 (Door 14 and the Hell Gate), hidden by `HIDDEN_WORLDS` in `js/levels.js` until all 11 are merged. 7-1 to 7-5 finished Door 13 (FOLLOW ME, TAKE YOUR TIME, GET OVER IT, STEP ON IT, ECHO CHAMBER). 7-6 to 7-11 finished Door 14 and the Hell Gate (LEAP OF FAITH, HARD TO GET, THINK TWICE, PLAY CATCH, HEADS UP, ECHO GATE). All 11 are built; the launch is the next round.
- Its stages go after Mirage's (positions 67 to 77), so existing saves keep their positions.
- LDtk: enum `Echo`, ground IntGrid value 7, its own auto-tile rule group and tileset row (y 224), levels `W7_1` … at worldX 9800.
- Launch (map tab, 231 shards for the secret stage, site counts and a world card) is its own round after 7-11. Launched on 2026-12-07.
