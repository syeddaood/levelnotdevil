# Proposal: five new trap kinds

The game already has every classic Level Devil trap, plus about ten of its own. These five are new kinds the engine can't build yet. Each one follows the rules in `LEVEL_DEVIL_TRAP_CATALOG.md`: it is on the natural route, one death teaches it, after that there is a visible answer, and the stage checker can prove both.

The pictures are mockups drawn with the game's own renderer and real world colours. The new trap is drawn on top, and the labels are only for this page.

## 1. Shadow

![Shadow mockup](traps/shadow.png)

A copy of you, in the hazard colour, appears where you were one second ago and replays your exact moves, one second behind. Touching it kills you.

- **Before it fires:** nothing. It appears after a short flicker, the same spring moment every trap has.
- **The answer:** keep moving forward. Turning back, waiting, or going back for a shard walks you into it.
- **Pairs well with:** a shard behind you, a door that runs back toward you, a hidden block you have to bump twice.
- **LDtk fields:** `Lag` (seconds, default 1.0), `Lasts` (seconds, or until the stage ends), and the usual `When` / `Zone` / `After` / `Delay`.

## 2. Runaway shard

![Runaway shard mockup](traps/runaway-shard.png)

A shard that hops away when you get close, usually onto a floor that drops as you follow it.

- **Before it fires:** an ordinary shard.
- **The answer:** come at it from the other side, wait for it to finish hopping, or leave it. Its last hop always lands somewhere you can reach safely.
- **LDtk fields:** a list of `Hops` (tiles to move each time) on the existing `Shard`, triggered by `Zone`. It can also be the `After` target for other traps, as shards already are.

## 3. Paper spikes

![Paper spikes mockup](traps/paper-spikes.png)

Spikes that look exactly like real spikes but do nothing. You jump them, as you should, and land on the real trap past them. The safe way is to walk straight through.

- **Before it fires:** real spikes, pixel for pixel. That's the trick.
- **The answer:** after one death, walk through.
- **Risk:** this is the only one that makes every spike in the game a maybe. I'd keep it to two or three stages in one world, never next to real spikes on the same screen, and always with the trap past them so that jumping still gets punished.
- **LDtk fields:** a `Paper` flag on a spike row.

## 4. Chase wall

![Chase wall mockup](traps/chase-wall.png)

A wall of spikes slides in from the left edge and keeps coming at a steady speed until a set column. It's rising lava turned sideways, for the wide stages.

- **Before it fires:** off screen, the way lava starts below the screen.
- **The answer:** don't stop. A jump you could time at your leisure now has to be taken on the first try.
- **LDtk fields:** `Speed`, `StopAt` (column), `When` / `Zone` / `Delay`. It mirrors the existing `Lava` fields.

## 5. Swap blocks

![Swap blocks mockup](traps/swap-blocks.png)

Two sets of floating blocks. One set is solid and the other is only an outline. Every jump swaps them.

- **Before it fires:** fully visible. This is an honest trap, like the flame jets: the danger is in counting your jumps. Then a stage can break the count, for example with a spring that bounces you (an extra jump you didn't press).
- **The answer:** count. Don't jump on a block you still need.
- **LDtk fields:** `SwapBlock` entities with a `Set` (A or B), and the first set that's solid.

## What building them involves

For each trap:
- The engine kind, with pixel-exact contact and the usual spring moment.
- Its drawing, plus a check that a hidden trap is pixel-identical to the plain stage before it fires (the camouflage test).
- Support in the stage checker, so that the recorded route wins and every careless run dies.
- A tool in the stage builder.
- A row in `LEVEL_DEVIL_TRAP_CATALOG.md`.

None of this changes existing stages. New stages that use them would go into a World 7, built the usual way: half a world per round, hidden until launch.

**Suggested order:** Shadow and Swap blocks first, since they are the most different from what's already in the game. Then Chase wall and Runaway shard. Paper spikes last, or not at all.
