Each round does ONE thing: either A. fix the site or B. add a stage. Pick A when anything in step A2 is clearly weak (a failing test, a score that dropped, a broken layout). Otherwise pick B. Never do both in one round.

Rules for every round:

Never push to main. One branch and one PR per round.
Merging. A PR may be merged by the loop only when it is a normal round (A, or one B half-world of stages in a hidden world) and npm test passed and Lighthouse did not drop. Never merge a PR that is a new trap kind, or anything touching copy, design style or pricing: open it as a draft, add the label needs-owner, put the question at the top of the PR, then stop the loop until the owner answers. Never merge or close a PR labelled needs-owner, and never remove that label yourself.
Never change the design style, copy, or pricing without asking.
Only keep a change if npm test passes AND Lighthouse stayed the same or went up.
Log every round (kept or reverted) in improvements.log: date, track, branch, before/after numbers, and one line on why.

npm test means npm run retro-check (until a test script exists in package.json). It checks that every stage can be won, that every recorded careless run dies, and that every jump has a take-off window of at least 0.9 tiles.

A. Fix the site
Start the dev server (npm start) and run Lighthouse and npm test. Save the scores to improvements.log.
Pick the ONE weakest area (slow page, low accessibility score, broken layout, failing test, bad SEO tag).
Create a branch improve/<short-name>, make a small focused fix.
Re-run Lighthouse + tests. Only keep the change if tests pass AND the score went up or stayed the same.
If it got worse, revert it and note why in improvements.log.
If it's better, commit and open a PR describing the before/after numbers.
B. Add a stage
How stages are structured (don't break this)
Every world has exactly 11 stages: Door 1 (5 stages), Door 2 (5 stages), then a Hell Gate (1). The level map, the shard total and the site copy all assume this. Never add a 12th stage to an existing world.
New stages go into a new world (W5, then W6…), placed before the secret Void, built half a world per round, in order (owner's decision, 2026-12-05): one round builds Door 1 (<n>-1 to <n>-5), the next builds Door 2 and the Hell Gate (<n>-6 to <n>-11), and the round after that launches the world. If a half is already partly built, the round finishes that half.
A world stays hidden from players until all 11 stages are merged. Keep it behind a flag (e.g. HIDDEN_WORLDS in js/levels.js), so the map, the stage list and the shard total never show a half-built world.
Starting a new world does not need the owner (owner's decision, 2026-12-05). The loop picks the name, the colour palette and the one idea each door is about, in the game's existing style (same palette roles as the other worlds in js/data/worldPalettes.js, same tile art style). Write that proposal in docs/retro/WORLD_<n>_PROPOSAL.md as part of the world's first stage PR (<n>-1), then keep building one stage per round. The world stays hidden behind HIDDEN_WORLDS until its launch.
Launching a world does not need the owner either (owner's decision, 2026-12-05). Launch it in its own round (branch launch/world-<n>-<name>) right after its 11th stage is merged, the way World 5 was launched (PR #33): take it out of HIDDEN_WORLDS, add its map tab, keep story order, raise the shard total (SHARDS_TO_UNLOCK_VOID in js/progress.js and the title screen) by 33, and make sure players who already opened the secret stage keep it. The only copy it may change is the world and stage counts and shard totals (index.html meta, Open Graph, JSON-LD and page text, faq.html, README) plus one new world card with a screenshot and a short line in the game's voice; all other copy still needs the owner. Merge only if npm test passes, Lighthouse did not drop, and a browser check of old saves, story order, the secret stage, dailies and the builder passes; after the deploy, repeat that check on pawive.com and log it.
Because a world stays hidden until launch, merging its stages one at a time is safe: players never see a half-built world.
Where things live
Stage design: design/retro/impossible-levels.ldtk (LDtk 1.5). Levels are named W<world>_<n>. Traps are entities (Mover, Collapse, Popup, Saw, Rocket, FakeDoor, DoorRun, Pad, Portal, Rule, Lava, …) with When / Zone / Delay fields. The full list and what each does: docs/retro/LEVEL_DEVIL_TRAP_CATALOG.md.
Build the game data: npm run retro-levels (writes js/retro/levels.js; never edit that file by hand).
Winning route and careless runs: js/retro/solutions.js, one entry per stage: { solution: [...], naive: [[...], ...] } (input scripts, see scriptPlayer in js/retro/engine.js).
Stage list and patterns: docs/retro/STAGE_LIST.md.
Steps
Run npm test and Lighthouse, and save the numbers to improvements.log.
Create one branch for the half: stage/<world>-door<k>-<short-name> (e.g. stage/6-door11-mirage).
Design the half's stages in the LDtk project, one after another, each following the rules below.
npm run retro-levels, then add each stage's winning route and at least 2 careless runs to js/retro/solutions.js.
npm test must pass, including every new stage: the route wins, every careless run dies to a trap, every jump window is at least 0.9 tiles, and the route collects all 3 shards.
Play each one in the browser with the recorded route (retroAutoplay) and take a screenshot of each stage before anything fires. Check that no hidden trap is visible.
Re-run Lighthouse. It must stay the same or go up.
If a stage fails and can't be fixed in this round, leave that stage out (the next round finishes the half) and log why. Commit each stage on its own, then open one PR for the half: per stage, its idea in one line, the screenshot, the jump windows, and how each careless run dies.
What makes a good stage
Every new stage follows STAGE_DESIGN.md (long multi-screen route, design order, difficulty rules) and must pass the layout checks in npm run retro-check (owner's decision, 2026-12-09); where a line below conflicts with STAGE_DESIGN.md (e.g. "a flat layout", "short: 5–15 seconds"), STAGE_DESIGN.md wins.
It looks easy. A flat, calm, readable layout. The danger is hidden.
One new idea per stage, building on the door's theme. Don't repeat a previous stage's exact trick.
Hidden traps are truly hidden: before they fire they look exactly like plain ground or empty air, with no difference in pixels.
Fair once you know. Every trap gives its short spring moment before it moves. A player who has seen the trick once can beat it, with every jump window at least 0.9 tiles (more is better).
Contact is pixel-exact. If a trap's pixels touch the character, they die. Don't place shards or the route right on top of a trap's pixels.
3 shards per stage, on or right next to the winning route. One can be bait if the stage's idea is about greed.
Short: about 5–15 seconds for someone who knows the trick.
A title (2–3 words, uppercase) and a hint line in the game's voice (lowercase, dry: "the floor is safe. probably.").
The 11th stage of a world is its Hell Gate: harder, and it combines the world's two door ideas.
Use the game's existing trap kinds. A brand-new trap kind is a design change: show a mockup and ask first.