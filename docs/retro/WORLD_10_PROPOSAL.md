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

## Stages

| Stage | Hint | Size | Start of stage |
|---|---|---|---|
| 10-1 TICK TOCK | wait for it. not there. | 112×44 | [screenshot](w10/10-1-tick-tock.png) |
| 10-2 ROUND ABOUT | what goes around. | 120×32 | [screenshot](w10/10-2-round-about.png) |
| 10-3 BAD BOUNCE | it'll be back. | 68×52 | [screenshot](w10/10-3-bad-bounce.png) |
| 10-4 CLOSING TIME | we're closing. hurry up. | 134×46 | [screenshot](w10/10-4-closing-time.png) |
| 10-5 CLOCK TOWER | all the parts still work. | 100×46 | [screenshot](w10/10-5-clock-tower.png) |
| 10-6 BIG RED BUTTON | don't press it. press it. | 104×44 | [screenshot](w10/10-6-big-red-button.png) |
| 10-7 LOCK AND KEY | locked. obviously. | 140×36 | [screenshot](w10/10-7-lock-and-key.png) |
| 10-8 DISAPPEARING ACT | now you see it. | 100×44 | [screenshot](w10/10-8-disappearing-act.png) |
| 10-9 HOT AIR | going up. coming down. | 120×44 | [screenshot](w10/10-9-hot-air.png) |
| 10-10 FALSE ALARM | saved. probably. | 108×46 | [screenshot](w10/10-10-false-alarm.png) |
| 10-11 CLOCKWORK GATE | wind it up. it winds back. | 110×46 | [screenshot](w10/10-11-clockwork-gate.png) |
