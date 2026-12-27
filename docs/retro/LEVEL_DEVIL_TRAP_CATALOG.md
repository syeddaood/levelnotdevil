# Trap catalog: every Level Devil trap + our extras

All of these are working in `prototype/engine.js` and are LDtk entities in `ldtk/impossible-levels.ldtk`. `STAGE_LIST.md` says which stage uses what.

## The pieces (LDtk entities)
| Entity | What it is | Looks like before it fires |
|---|---|---|
| `Mover` | Ground that falls, slides, rises, returns (`Back`), repeats (`Cycle`) or lifts then drops (`ThenFall`) | Ground or ceiling |
| `Collapse` | Ground that falls column by column | Ground |
| `Popup` | Spikes or flames shooting out. Variants: timed (`PeriodOn/Off`), one-shot (`Burst`), retracting (`Reverse`) | Nothing (timed jets show a nozzle; retracting spikes are visible) |
| `HiddenBlock` | Solid block that appears when your head hits it | Nothing |
| `Saw` | Hidden saw that rolls from a wall/floor, or a spike ball that drops (`Drop`) | Nothing |
| `Rocket` | A bullet with fins, one solid colour, no flame. Flies straight (`Dir` Left/Right at body height, or Down from the ceiling) and breaks on the first wall or floor. `Aim`: a diving rocket leads you, so stopping dodges it. Its nose peeks out during the spring moment | Nothing |
| `SawPath` | Always-visible saw on a path (spinner, half-buried ground runner) | Visible |
| `Pad` | Spring. Variants: sideways (`Dir`), mimic (`Mimic`), runaway (`Path`) | A spring |
| `Portal` | Warp, keeps your speed. Variants: bad exit, loop (`Loops`) | A warp ring |
| `Shard` | Pickup; traps can fire `After` it (shard bait). With `Hops` it runs away: when you come within 2.5 tiles it trembles, then hops to the next point | A shard |
| `Rule` | Invisible rule zone: `Mirror`, `MirrorFlip`, `Ice`, `AutoJump`, `Freeze`, `Gravity`, `Flip`, `Speed` | Nothing |
| `GravityClock` | Flips gravity every `Period` seconds | Nothing |
| `Lava` | Rising lava | Below the screen |
| `SpikeWall` | A wall of spikes that slides in from the left edge (`StartCol`, `StopCol`, `Speed`): lava turned sideways | Off the left edge |
| `Shadow` | A copy of you, in the hazard colour, replaying your exact moves `Lag` seconds behind (default 1). Touching it kills. Optional `Lasts` | Nothing (it flickers in during the spring moment) |
| `SwapBlock` | Floating block in set A (solid at the start) or B (`SetB`). Every jump you make swaps which set is solid. A block that turns solid while you are inside it stays open until you are out | A solid block, or a dashed outline |
| `Door` | Exit, with options: run along a `Path`, hang from the ceiling (`OnCeiling`), warp you back (`WarpTo`/`WarpTimes`) | The original door |
| `FakeDoor` | Bites | The original door |
| `Zone` | Invisible trigger area that traps point at | Nothing |

Every trap has the same trigger fields: `When` (Enter / Land / Jump / Stop / Now / Touch), `Zone`, `After` (another trap must fire first), `Delay`, `Stop`. Every trap has a 0.12 s spring moment before it moves.

Contact is pixel-exact: you die when a drawn pixel of the character touches a drawn pixel of a hazard (spike teeth, saw teeth, flame, lava, rocket, biting spring). The fake door is the one exception: it bites in the same zone the real door lets you in, so its frame can't give it away.

## Level Devil traps → how they're built
| Trap | Build | Used in |
|---|---|---|
| Fake floor | Mover `Fall` | 1-1, 1-6, 1-7, 1-8, 1-9, 2-11, 6-3, 7-7, Hell Gates |
| Floor slides away | Mover `MoveX` | 1-2, 1-11, 9-1, 9-3, 9-4, 9-5 |
| Rising floor into spikes | Mover `MoveY` − | 1-3, 2-10, 1-11, 9-2 |
| Rising step | Mover `MoveY` − small | 1-4, 1-11 |
| Collapsing run | Collapse | 1-4, 1-11, 6-6, 6-9, 6-11, 8-5, 9-6 … 9-11 |
| Stop and drop | Mover `Fall` or `MoveX`/`MoveY`, When=Stop | 1-5, 9-4 |
| Falling ceiling / slab | Mover `Disguise`=Ceiling (8-9, 9-4: When=Stop) | 2-6, 2-7, 2-11, 4-11, 8-9, 9-3, 9-4 |
| Pop-up spikes (floor/ceiling/wall) | Popup | 1-1, 2-1 … 2-5, 3-x, 4-6, 4-8 |
| Spike wave | Popups with stepped `Delay` | 2-4 |
| Runaway / climbing / homesick door | Door `Path` | 1-6, 1-7, 1-9, 1-11, 7-3, 8-3, 13-9 |
| Door comes to you | Door `Path`, When=Stop | 1-10, 8-4 |
| Fake door | FakeDoor | 1-8, 6-1, 6-4, 6-5, 6-11, 9-1 … 9-4, 9-8, 9-11, 12-8, 12-11, 13-9, 13-10, 13-11, 14-10 |
| Hidden block | HiddenBlock | 1-2, 6-1, 6-2, 6-11, 7-4, 13-1, 14-7, 14-10, 15-11 |
| Hidden saw / spike ball | Saw / Saw `Drop` | 1-3, 1-8, 1-11, 2-8, 8-7, 8-11, 13-1 … 13-5, 13-7 … 13-11, 14-1, 14-2, 14-4, 14-5, 14-6 … 14-11, 15-2, 15-6 … 15-11, 16-2, 16-7, 16-10 |
| Gravity flip, upside-down zones | Rule `Gravity` / `Flip`, GravityClock | 4-6 … 4-11 |
| Reversed controls | Rule `Mirror` / `MirrorFlip` | 4-1, 4-3, 4-4, 4-11 |
| Forced jumping | Rule `AutoJump` | 3-5, 4-2 |

## Our extras
| Trap | Build | Used in |
|---|---|---|
| Flame jets (honest rhythm + hidden burst) | Popup `Style`=Flame | 2-9, 2-11, 4-5, 6-6, 6-8, 6-10, 6-11, 7-2, 8-1, 8-5, 8-9, 12-6, 12-9, 12-11, 13-1, 13-2, 13-3, 13-5, 13-7, 13-10, 13-11, 14-3, 14-4, 14-6, 14-7, 14-8, 14-10, 14-11, 15-1, 15-4, 15-5, 15-6, 15-8, 15-11, 16-2 … 16-11 |
| Retracting spike field | Popup `Reverse` | 2-5 |
| Shard bait | Shard + `After` | 2-8, 14-2, 14-3, 14-5, 16-7, 16-9 |
| Wired shards (every shard sets something off; the route needs all three, so the answer is how and when you take each one) | Traps with `After` = the shard, When=Now (with `Delay`) or When=Enter with a Zone elsewhere on the route | 15-1 … 15-5, 15-11 |
| Heavy basket (a shard arms an invisible slow or ice zone further on) | Rule `Speed` / `Ice` with `After` = the shard | 15-4, 15-5 |
| Windfall (spike balls drop from the trees and the ground decides where they roll: a step up stops one, a notch swallows it, a ledge drops it onto the road below, a roof shelters you except at its ends, ground you break sends it away) | Saw `Drop` + `Dir`, set off by zones or `After` | 15-6 … 15-11 |
| The tide (a set piece repeats honestly two or three times, then one repeat that looks the same breaks the move the habit trained; later repeats may be honest again) | Any traps, repeated in identical set pieces; the broken repeat differs only in its hidden trap or its timing | 16-1 … 16-5 |
| The fog (fog banks between lanterns of clear air: everything that kills inside a bank is in view from the light before you go in; inside you see only a small circle and cross from memory. A bank can be there from the start or roll in on a zone, a shard or a lantern, and the way back through one need not match the way out) | Rule `effect: 'dark'` banks (a `Gadget` with `Json`), with the hazards they hide placed in view of the clear air before them | 16-6 … 16-11 |
| The exhibit (sealed display cases built of rock hold exact copies of the stretch ahead; the copy plays as you come near, or only while you stand still in front of it, and the real stretch does exactly what it showed) | Copies of the real traps in sealed hollows, set off by a zone on the route (When=Enter or Stop, `After` + `Delay` for chains) | 17-1 … 17-5 |
| The forgery (some display cases lie: they show a trap the real stretch does not have, leave one out, play it on the wrong beat or the wrong way round; every forged case has the same tell, a chipped top-left frame corner, and genuine cases have clean corners) | Exhibit copies built to differ from the real traps, in a case whose frame has its outer top-left tile cut out (2 tiles thick there, so it stays sealed) | 17-6 … 17-11 |
| The hush (jumping is noise: a jump made inside a reading room, a stretch under a roof, wakes its trap; every reading room has a quiet way in plain sight, a drop, a spring, a lift, a ferry, a way under; in 18-4 and 18-5 the open loud section is the opposite, walking or standing on its floor wakes it and the jump is right) | Any trap with When=Jump and a `Zone` over the room (a spring bounce is not a jump); loud floors with When=Enter, Stop or Land | 18-1 … 18-5 |
| The last warning (a reading room forgives its first jump, or its first two: each forgiven jump wakes something harmless on screen as a warning, the next jump wakes the real trap; count your jumps. In 18-9 a jump in one room shows its warning in the room below and spends that room's allowance. In 18-11 lamp niches in the roof show how many jumps a room forgives; no niche, no forgiveness) | Warning: any trap with When=Jump and the room's `Zone`. Real trap: When=Jump, the same `Zone`, `After` = the warning (it is armed only once the warning turns active, so put a `Delay` on an instant pop-up warning and list the real trap before it). Two warnings in a chain forgive two jumps | 18-6 … 18-11 |
| Chain reaction (each trap sets off the next, 3 to 20 links) | Any traps linked with `After`, When=Now or Enter, with a `Delay` | 14-1 … 14-5, 14-11 |
| The favor (the trap is the way: a sinking floor is the lift, a hidden block the step, a slab the bridge; a wall opens once the trap beside it has gone off). It must last, come back, or kill if missed, so nobody gets stuck | Mover `MoveY`/`MoveX` (with `Back` + `Cycle` to return), HiddenBlock, Mover `Disguise`=Ceiling that stops level with the floor, wall Mover with `After` | 14-6 … 14-11 |
| Rising lava | Lava | 2-11, 6-7, 6-9, 6-10, 6-11, 9-6 … 9-11, 14-7, 14-11 |
| The pour (the metal comes up in steps: after a catwalk falls, a row at a time behind you, or only while you stand still) | Several Lava traps with rising `StopRow`, `After`, `Delay`, When=Enter / Stop | 9-6 … 9-11 |
| Free-fall elevator | Mover `ThenFall` | 2-11, 12-2 |
| Springs: honest, sideways, runaway, mimic | Pad | 3-1 … 3-4, 3-11, 12-3, 12-8 … 12-11, 13-2, 13-3, 13-7, 13-10, 13-11, 16-5 |
| Warps: shortcut-into-spikes, momentum, bad warp, loop, door warp | Portal, Door `WarpTo` | 3-6 … 3-11, 6-3, 6-5, 13-9, 13-10 |
| Ice, freeze | Rule `Ice`, `Freeze` | 4-4, 4-5, 4-11, 8-1 … 8-5, 8-11, 12-3 |
| Diving rocket that leads you | Rocket `Dir`=Down `Aim` | 2-6, 2-7, 5-11, 8-6, 8-7, 8-10, 8-11, 12-2, 12-4, 13-2, 13-5 |
| Falling sky (the ceiling collapses behind you) | Collapse on the ceiling rows | 8-8, 8-11, 12-2, 12-5, 12-7, 12-10, 12-11 |
| Floor rises when you wait | Mover When=Stop | Secret |
| Honest pistons (machines on a visible beat you ride or dodge) | Mover `Cycle` (`Back`, `BackSpeed`), When=Now | 9-1 … 9-5, 9-11 |
| Visible saws (spinner / half-buried runner) | SawPath | 5-1, 12-5 |
| Shadow (keep moving, never turn back) | Shadow | 7-1, 7-3, 7-5, 7-11 |
| Swap blocks (count your jumps) | SwapBlock | 7-6, 7-8, 7-9, 7-10, 7-11 |
| Spike wall (no time to think) | SpikeWall | 7-2, 7-4, 7-5, 7-11 |
| Runaway shard (it hops onto the trap) | Shard `Hops` | 7-7, 7-9, 7-11 |

## Twenty newer traps
These work in the engine, have Stage Builder tools, and each has a test room in `scripts/retro-trap-tests.mjs`. In LDtk each one is a `Gadget` entity whose `Json` field holds the trap as JSON (`kind` below); where the entity sits sets its position. Used in story stages so far: pendulum blade (10-1, 10-4, 10-5, 10-8, 10-9, 10-11); fire bar (10-2, 10-4, 10-5, 10-11); bouncing saw (10-3, 10-4, 10-5, 10-11); crawler (10-5); slam gate (10-3, 10-4, 10-5, 13-4, 13-5, 13-11); vanishing tiles (10-8, 10-10, 10-11, 16-1, 16-2, 16-3); bubble lift (10-9); liar flag (10-10, 10-11, 13-6, 13-10, 13-11); key and lock (10-7, 10-11); button (10-6, 10-8, 10-10, 10-11, 13-3); quicksand (11-1, 11-5); conveyor (11-2, 11-5, 13-8, 13-10, 13-11); gravity well (11-3, 11-5); lag zone (11-4); blackout zone (11-5, 11-11, 16-6 … 16-11); pendulum blade also in 11-4.

| Trap | `kind` and main fields | What it does | Looks like before it acts |
|---|---|---|---|
| Pendulum blade | `pendulum`: `at` (pivot under a ceiling), `len`, `swing`, `period`, `phase` | A crescent blade swings on a chain. Pass under while it is out to one side | Visible |
| Fire bar | `firebar`: `at` (a ground block), `len`, `speed` (turns per second), `dir` | A bar of fireballs turns round its block | Visible |
| Bouncing saw | `bouncer`: `at`, `vel` [across, down] in tiles per second | A saw that bounces off walls, floor and ceiling | Visible |
| Crawler | `crawler`: `rect` (the block), `speed`, `dir`, `phase` | A saw that crawls round the outline of its block, underneath too | Visible |
| Mortar | `mortar`: `at`, `period`, `flight`, `arc`; `targets` (cells) or aimed | Lobs bombs at where you stand when it fires (or at fixed cells). A blinking mark shows where each will land. The bomb and its blast kill | Visible |
| Storm cloud | `cloud`: `at`, `period`, `warn`, `speed` | Follows you, stops for `warn` seconds with red eyes, then strikes straight down. Nothing shows where the bolt will land | Visible |
| Seeker | `seeker`: `at`, `speed` | Flies at you, but only while you move or are in the air. Stand still and it freezes | Visible (eye shut) |
| Gravity well | `well`: `at`, `radius`, `pull` | Drags you sideways toward it and bends your jumps toward its core. The core kills | Visible |
| Vanishing tiles | `countdown`: `rect`, `life` (seconds, default 0.9), `back` | Each tile is gone `life` seconds after you first step on it. No number or shake is shown | Ground |
| Quicksand | `sand`: `rect` | You move at half speed and sink; you die when your head goes under. You can always hop out | Visible |
| Conveyor | `belt`: `rect` (one row), `speed` (minus = left), `show` (the way the arrows point) | Carries you while you stand on it. With `show` opposite to `speed` the arrows lie | Visible (a lying one looks honest) |
| Shy block | `shy`: `rect` | Solid only while you face away from its middle | A block with eyes, or a dashed outline |
| Bubble lift | `bubble`: `at`, `rise`, `speed`, `hold`, `period` | Rises when you stand on it, shakes for `hold` seconds at the top, pops, and comes back | Visible |
| Slam gate | `gate`: `rect` (the doorway), `speed` | A shutter drops from the ceiling and crushes. Fast, it seals the way back; slow, it is a door to race | Nothing |
| Liar flag | `liarFlag`: `at` | A checkpoint flag, pixel for pixel. Reaching it saves nothing and sets off every trap with `After` = the flag | A checkpoint flag |
| Key and lock | `key`: `at`, `hops` | The door stays shut (padlock) until every key is picked up. With `hops` the key runs away like a runaway shard | Visible |
| Button | `button`: `at` | Stepping on it sets off every trap with `After` = the button. Good and bad buttons look the same | Visible |
| Twin | `twin`: `at` | A second you, driven by your keys with left and right swapped. Anything that kills it kills you | Visible |
| Blackout zone | `rule` with `effect: 'dark'` | Inside it you see only a small circle round yourself | Nothing |
| Lag zone | `rule` with `effect: 'lag'`, `value` (seconds, default 0.33) | Inside it your keys arrive late. A faint echo shows where they still are | Nothing |

A button or a liar flag that stands on a floor which falls or moves goes with it.

![The twenty newer traps, one test room each](traps/twenty-newer-traps.png)

## Placement rules (what makes a trap "make sense")
1. **Each trap is on the natural route.** It hits what a first-time player does: runs, jumps the visible danger, walks to the door, uses the obvious spring or warp.
2. **Each death teaches one thing.** At most one trap per ~5 tiles of route.
3. **There's always an answer you can see after one death:** jump earlier or later, hop smaller, wait, go slowly, take the other spring or warp, hold the other direction.
4. **Timing comes from the zone, not luck.** The recorded naive run must die and the solution must win (`node test.js`).
5. **Margins:** every scripted jump has a take-off window of at least 0.65 tiles, most of them more than 1.5 (`node margin.js`).
6. **Camouflage:** idle hidden traps are pixel-identical to the plain level (`index.html?camo=1` → 0 for every stage).
