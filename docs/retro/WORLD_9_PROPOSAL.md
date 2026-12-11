# World 9: FOUNDRY

An ironworks under the storm, black with soot and lit by the furnaces. Nothing in here is just floor: it is all machinery, and it all moves. Then the metal pours.

Chosen by the improvement loop (the owner decided on 2026-12-05 that new worlds don't need a proposal approved first, and on 2026-12-09 that new stages are long multi-screen journeys that follow [STAGE_DESIGN.md](../../STAGE_DESIGN.md)). It uses only trap kinds the game already has. Its two doors use the ones the stages have used least: moving ground that slides, rises or pushes (only 1-2, 1-3, 1-4 and 2-10 so far), rising lava (6 stages) and crumbling floors. No new trap kinds (those still wait on the owner's pick in PR #42).

![Stage 9-1 SHIFT WORK before anything fires](w9/9-1-shift-work.png)

## The one idea of each door

| Door | Idea | Built from |
|---|---|---|
| **Door 17 · THE PISTON** (9-1 to 9-5) | The floor is a machine. Ground that looks like any other ground slides out from under you, rises into what's above, pushes in from the walls or carries you along. The honest machines run on a beat you can see. The hidden ones look like plain ground until they move. | `Mover` with `MoveX` / `MoveY`, `Back`, `Cycle`, When=Land / Enter / Stop |
| **Door 18 · THE POUR** (9-6 to 9-10) | The metal is coming up. Molten metal rises behind and below you while the catwalks crumble, so every stop costs height. | `Lava`, `Collapse`, falling floors |
| **Hell Gate** (9-11) | Ride the machines over the pour. | The above |

## Stages of Door 17

| Stage | Idea | Route shape |
|---|---|---|
| 9-1 SHIFT WORK | Floors slide out sideways as you land, opening the gap where you'd step. Late on, one slides *in* to close a gap, so the leap you learned is the wrong move. | The underpass |
| 9-2 GOING UP | Floors rise when you stand on them and lift you into the overhang. Hop off early, or wait for the one that only goes halfway. | Overhang run |
| 9-3 PISTON RUN | Honest pistons push in and out of the walls on a beat, and you cross the pits on their tops. Hidden ones join the rhythm off the beat. | Tunnel then pit |
| 9-4 CLOCKING OFF | The machines watch you: stop on a floor and it moves. Keep working, and learn where you may stop. | Switchback |
| 9-5 ASSEMBLY LINE | Floors that carry you deliver you into danger unless you get off at the right spot. The door's finale. | Island hops |

## Stages of Door 18 and the Hell Gate

The metal never goes back down, and the stages only go down, so each pour is planned: it fills what the route has already left, or it races you to a door just above where it stops. Every pour starts below the stage (lava kills below its start row even before it fires).

| Stage | Idea | Route shape |
|---|---|---|
| 9-6 FIRST POUR | First meeting: the canyon floods once you've crossed it, and the catwalks you climb out on crumble behind you. Late on, the last catwalk crumbles from the far end, toward you. | Canyon |
| 9-7 CATWALK | Every catwalk that falls lets the metal up a step, so the slow way across raises the danger. The wide, sturdy catwalk drops; the thin one holds. Late on, the same fork the other way round. | Pillar field |
| 9-8 SLAG HEAP | A race downhill toward the rising metal. Slag steps give way if you stand on them, and the shortcut drop lands on a shelf the metal floods. Late on, the only way into the door is to stand still on its roof. | The descent |
| 9-9 SLOW BURN | The metal only rises while you stand still, so you wait for the flames and saws by hopping in place. Late on, a niche with spikes in its roof where hopping kills, and a ferry that only moves while you stand. | Zig-zag shafts (tall) |
| 9-10 CRUCIBLE | The door's finale: the pour starts at the cave mouth and follows you a row at a time, catwalks crumble, and a bait shard sits where the metal comes first. Late on, the high road you kept to all stage falls, and the low road along the metal is the way out. | Cave mouth |
| 9-11 FOUNDRY GATE | Hell Gate: ride the Door 17 machines (shuttles, presses, rams, carriers, a ferry, a lift) over the Door 18 pour while catwalks crumble. Late on, you must stand still at the last gap: it starts the pour and slides out the bridge, so cross before the metal reaches it. | Spiral down |

![Stage 9-10 CRUCIBLE before anything fires](w9/9-10-crucible.png)

## Palette

A soot-black sky with a furnace glow. The ground is warm grey iron with pale copper edges. Hazards are molten orange, the door is cool cyan and shards are lime.

| Role | Colour |
|---|---|
| `bg/sky` | `#110C0A` |
| `bg/far` | `#1E1612` |
| `bg/near` | `#2A1F19` |
| `bg/star` | `#FF9A4D` |
| `terrain/fill` | `#4A4440` |
| `terrain/shade` | `#3A3531` |
| `terrain/edge` | `#EBD5BF` |
| `actor/player` | `#FFFFFF` |
| `actor/hazard` | `#FF6A1F` |
| `actor/goal` | `#5CF2FF` |
| `actor/pickup` | `#ADE64F` |
| `ui/text` | `#FFF1E6` |
| `ui/muted` | `#B39A88` |
| `ui/panel` | `#0A0706` |

Contrast, next to the lowest and highest of Worlds 1 to 8:

| Pair | Worlds 1 to 8 | Foundry |
|---|---|---|
| Hazard on sky | 5.4 to 7.6 | 6.8 |
| Hazard on ground | 2.5 to 3.4 | 3.3 |
| Door on sky | 12.1 to 14.8 | 14.4 |
| Shard on sky | 12.5 to 15.2 | 13.1 |
| Main text on panel | 16.5 to 18.3 | 18.1 |
| Muted text on panel | 5.8 to 8.4 | 7.5 |
| Ground edge on sky | 7.9 to 15.7 | 13.7 |
| Ground on sky | 1.7 to 2.6 | 2.0 |

## How it gets built

- Half a world per round: 9-1 to 9-5 (Door 17), then 9-6 to 9-11 (Door 18 and the Hell Gate). The world stays hidden by `HIDDEN_WORLDS` in `js/levels.js` until all 11 are merged. The launch is its own round after 9-11. Launched on 2026-12-10.
- Every stage follows STAGE_DESIGN.md and passes the layout checks in `npm run retro-check`, as World 8 does since its rebuild.
- Its stages go after Storm's (positions 89 to 99), so existing saves keep their positions.
- LDtk: enum `Foundry`, ground IntGrid value 9, its own auto-tile rule group and tileset row (y 256), levels `W9_1` … at worldX 16800.
