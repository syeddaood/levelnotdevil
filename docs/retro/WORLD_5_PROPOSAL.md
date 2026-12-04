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
