# Retro stages: how to edit them

All 111 stages (Worlds 1–10 plus the secret "?") are designed in **LDtk** and run on the retro engine in `js/retro/`.

| File | What it is |
|---|---|
| `impossible-levels.ldtk` | The LDtk project. One column of levels per world. Ground is an auto-tiled IntGrid (value 1–9 = Dusk/Ember/Toxic/Frost/Dawn/Mirage/Echo/Storm/Foundry tiles). Every trap is an entity with fields. |
| `tileset-retro.png` | The 16px tileset LDtk uses (ground auto-tiles per world, plus editor icons for traps). |
| `prototype.html` | Standalone reference build of all stages. Open it in a browser: E = show traps, R = restart, `?camo=1` = camouflage check. |
| `../../js/retro/levels.js` | Generated from the LDtk file. **Don't hand-edit.** |
| `../../js/retro/solutions.js` | The recorded winning run and careless runs for every stage. |
| `../../docs/retro/` | Trap catalog, list of all stages, and the design brief. |

## Workflow
1. Open `impossible-levels.ldtk` in LDtk and edit a stage: paint ground, move or add trap entities, set their fields.
2. Save, then run:
   ```bash
   npm run retro-levels   # LDtk -> js/retro/levels.js
   npm run retro-check    # every stage: winning run wins, careless runs die, jump windows >= 0.9 tiles
   ```
3. If you changed a stage's route, update its entry in `js/retro/solutions.js` (the conditions are positions and events, e.g. `['x>=16.3', 'RJ']`, so small layout changes usually still pass).

## Rules every stage keeps
- **Looks easy, isn't:** the door is in view, the route looks simple, and 2–4 hidden traps sit on the natural route (6–9 in a Hell Gate).
- **Hidden until it fires:** idle traps are drawn exactly like plain ground or not at all. When one fires, it always shakes and clicks for 0.12 s first, so every death is readable.
- **Fair once known:** each stage has a recorded winning run, and every jump in it has at least 0.9 tiles of slack.
- **Shards:** 3 per stage, placed on the winning route (2-8's third shard is bait).
- The game draws its **own player sprite and door**. The white box and door inside `prototype.html` and the tileset are placeholders.

## Entities (see `docs/retro/LEVEL_DEVIL_TRAP_CATALOG.md`)
`Player`, `Door` (Path / OnCeiling / WarpTo), `FakeDoor`, `Spike`, `Checkpoint`, `Zone` (trigger area), `Mover`, `Collapse`, `Popup` (spikes or flames), `HiddenBlock`, `Saw`, `SawPath`, `Pad`, `Portal`, `Shard`, `Rule` (mirror, ice, auto-jump, freeze, gravity, flip), `GravityClock`, `Lava`.
Every trap has `When` / `Zone` / `After` / `Delay` fields for its trigger.
