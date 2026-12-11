# World 10: CLOCKWORK

Hidden (`HIDDEN_WORLDS` in js/levels.js) until all 11 stages are merged and it is launched.

You are inside a huge clock. The ground is dark wine red with ivory edges; anything that kills you is brass amber.
It is the first world built on the twenty newer traps.

## Doors

| Door | Stages | The one idea |
|---|---|---|
| DOOR 19 · THE SWING | 10-1 to 10-5 | The moving parts keep time. You can see them and wait for them; what you can't see is where waiting is a mistake. Pendulum blades, fire bars, bouncing saws, slam gates, crawlers. |
| DOOR 20 · THE WIND-UP | 10-6 to 10-10 | Things you set off yourself: buttons, keys, vanishing tiles, bubble lifts. |
| HELL GATE | 10-11 | Wind it up while it swings. |

## Palette

Same roles as the other worlds (`js/data/worldPalettes.js`, `clockwork`).

| Role | Colour |
|---|---|
| Sky / far / near | `#19070A` / `#2A0D12` / `#3A1319` |
| Ground / shade / edge | `#6A2230` / `#521A26` / `#F6E3C1` |
| Hazard | `#FF9F1C` |
| Door and checkpoint | `#5CF2C8` |
| Shards | `#8FD3FF` |

## Newer traps in the level editor

The newer traps are placed in LDtk as a `Gadget` entity: its `Json` field holds the trap's settings, and where the entity
sits sets the trap's position.

## Door 19 stages

