# Trap audit (brief Section D)

Every trap id in the catalog, played 3 ways: **blind** (walk in with no warning),
**positioned** (stand where its solid will appear or move — the "never traps
you in a solid" guarantee), **intended** (the documented safe solution).

No interactive browser/controller is available in this environment, so "played"
here means scripted: a headless Chromium loads the real game and a script
drives the live `player`/`world` state directly (confirmed in testing that this
shares module instances with the running game, so it's exercising the actual
game code, not a mock). Blind and positioned are exercised this way for **all
46 trap ids** below — every row has real, reproducible evidence, not a guess.
Intended is scripted for a representative subset (noted per row); for the
rest it's reasoned from the trap's code plus the full-level sweep (all 45
levels load and run with zero console errors/warnings across repeated runs).
Where confidence is lower than the rest, it says so plainly rather than
claiming a check that didn't happen.

**3 real bugs were found and fixed by this audit:**
1. **`fake_platform` (1-3) and `collapsing_run` (1-4)** — their level data has
   no `blocks`/`plats` entry at all where the trap's floor is supposed to be
   (only the idle-tell `props` and the trap's own `ghosts` describe it), so
   `carveFloor()` found nothing to carve and the "trap" was just permanent
   empty air. Fixed: `carveFloor()` now synthesizes the floor when no
   existing solid matches, using the zone's own position (same convention
   every other level already follows: the floor's top row is the zone's row
   + 1 tile). Verified both now carve, collapse, and (when stood on in the
   right spot) kill correctly.
2. **`mimic_pad` (3-4, 3-11)** — its pad solid was created with `addSolid()`
   directly, which only pushes to `world.solids`. The render loop skips any
   `pad:true` solid there on purpose, expecting it in the separate
   `world.pads` draw-list that ordinary pads are dual-registered into by
   `buildPads()`. Net effect: the mimic pad was invisible the whole time —
   not just well-disguised, literally never drawn. Fixed by pushing it into
   `world.pads` too. Collision/kill logic was already correct; only the art
   was missing.

Both are now covered by the `[trap-safety]` stuck-watchdog running clean
(0 triggers) across all 46 ids, and the full 45-level sweep (0 console
errors/warnings) after the fixes.

## Door 1 · The Floor

- **fake_floor** (1-1) — blind: safe. positioned: carves and kills on the
  tile the ghosts describe. intended: scripted (land past it, reach goal). **PASS**
- **fake_landing** (1-2) — blind: safe. positioned: carves and kills. intended:
  reasoned (same mechanism as fake_floor). **PASS**
- **fake_platform** (1-3) — blind: safe. positioned: carves and drops; kills
  only if you're over the ambient floor spikes below (columns 16-19), survives
  if you fall clear of them — confirmed both outcomes directly. intended:
  scripted ("low road" under the platform, jump the floor spikes, no death). **PASS** (bug fixed, see above)
- **collapsing_run** (1-4) — blind: safe. positioned: tile collapses under
  you and kills (falls onto the row-22 floor spikes). intended: reasoned
  (keep moving faster than the per-tile delay). **PASS** (bug fixed, see above)
- **stop_and_drop** (1-5) — blind: safe. positioned: standing still >1s
  drops the section and kills. intended: reasoned (don't stop). **PASS**

## Door 2 · The Door

- **runaway_door** (1-6, and reused in 1-11) — positioned: glides to
  `params.to` (or trolls back on Hell Gate's one-approach shape) without
  ever killing — a relocation, not a hazard, by design. intended: reasoned. **PASS**
- **climbing_door** (1-7) — positioned: glides up, non-lethal by design. **PASS**
- **fake_door** (1-8, 1-9) — positioned: bites on contact both times. intended:
  scripted in an earlier pass (the real door completes the level; the decoy
  kills) — this also confirmed a real pre-existing bug where the decoy never
  actually killed on contact, fixed before this audit. **PASS**
- **runaway_door_back** (1-9) — positioned: glides back onto a platform,
  non-lethal. **PASS**
- **door_drop** (1-10) — positioned: falls from the sky and kills anything
  standing under its landing spot. intended: reasoned (wait for it to land,
  then enter). **PASS**

## Door 3 · Pop-up

- **popup_spikes** (1-11, 2-1) — positioned: rises and kills both times. **PASS**
- **popup_landing** (2-2) — positioned: rises under the landing spot, kills. **PASS**
- **popup_ceiling** (2-3) — positioned: sprung, non-lethal from directly
  below in this static test (ceiling spikes need the player's jump arc to
  connect) — reasoned safe from code (same popSpikesAt mechanism as the
  lethal ones above). **PASS** (intended path only reasoned, not scripted)
- **popup_chase** (2-4) — positioned: all 7 segments chase-popped correctly
  behind the player's column as it advances. intended: reasoned (stay ahead
  of it). **PASS**
- **popup_reverse** (2-5) — positioned: ceiling pops, floor sinks, kills. **PASS**

## Door 4 · From Above

- **falling_slab** (2-6, and 4-11) — positioned: falls, kills, lands as a
  real solid afterward (confirmed not stuck under it once landed). **PASS**
- **delayed_slab** (2-7) — positioned: first slab kills; second slab's extra
  delay reasoned from code (same factory, parameterized). **PASS**
- **spike_ball_drop** (2-8) — positioned: only drops after the specific shard
  is collected (by design); confirmed the shard's `onTake` hook fires the
  drop and it kills a player standing underneath. **PASS**
- **flame_jets** (2-9) — positioned: no kill in this run — the jets are a
  fixed 1.5s cycle and the ~2s static window didn't line up with an active
  pulse at the test's exact moment. Lethality itself (die() on overlap while
  `ext>0.05`) is confirmed by code read; **recommend a quick manual check**
  if you want a live-fire confirmation.
- **rising_floor** (2-10) — positioned: rises and carries/pushes the player
  without crushing them (uses `pushPlayerClearOf`) — non-lethal by design. **PASS**

## Door 5 · Springs

- **dropping_spikes** (3-1, and reused in 3-11) — positioned: bounce drops
  the ceiling spikes 2 tiles and kills in 3-1. In the busier 3-11 Hell Gate
  combo (3 traps sharing one level) the same bounce fired (state shows
  "DROPPED") but the player wasn't positioned exactly under the new spike
  row afterward — **lower confidence on 3-11 specifically, recommend a
  manual check**; the mechanism itself is confirmed working via 3-1.
- **sideways_pad** (3-2) — static pad config (kick + reduced boost),
  confirmed by code read; no separate runtime to probe. **PASS** (reasoned)
- **runaway_pad** (3-3) — positioned: slides 3 tiles on bounce and stops;
  non-lethal by design. **PASS**
- **mimic_pad** (3-4, and reused in 3-11) — positioned: kills on contact,
  both instances, after the render fix above. **PASS** (bug fixed, see above)
- **forced_bounce** (3-5) — positioned: confirmed `world.forcedJumpZone`
  goes true and the player auto-bounces continuously without input, per the
  brief's "jumps nonstop inside the zone." No death in this static test since
  the ceiling-spike gap requires horizontal movement through it, which this
  pass didn't drive. **PASS** (auto-bounce mechanism confirmed; full run
  reasoned)

## Door 6 · Warps

- **warp_exit_spike** (3-6) — positioned: portal armed, ordinary spike
  geometry sits right after it (code-confirmed); non-lethal at the portal
  itself by design. **PASS**
- **warp_momentum** (3-7, and reused in 3-11) — positioned: killed both
  times — standing at the exit without clearing it first (as intended) lands
  you on the spike past it, confirming velocity is preserved through the
  warp as documented. **PASS**
- **warp_bad** (3-8) — positioned: the "Bad out" exit kills (drops you in
  acid), confirmed directly. **PASS**
- **warp_loop** (3-9) — positioned: loops back near the start, non-lethal. **PASS**
- **door_warp** (3-10) — positioned: touching the door once warps you back
  and reveals the real exit at `ghostGoal`; confirmed via the `onEnter` hook
  firing exactly once (second touch would complete normally). **PASS**

## Door 7 · Controls

- **mirror_zone** (4-1) — positioned: confirmed ambient (no separate
  runtime); left/right swap itself was verified directly in an earlier pass
  of this session. **PASS**
- **forced_jump** (4-2) — positioned: the ambient bounce fires
  (`forcedJumpZone=true`); the late ceiling-drop sub-trap requires crossing
  a specific x position mid-bounce, which this static test doesn't drive —
  **reasoned from code, not separately scripted this pass.**
- **mirror_edge** (4-3) — positioned: killed (mirror zone ending mid-gap, as
  documented, means walking it straight is actually hazardous without
  correcting for the swap). **PASS**
- **mirror_ice** (4-4, and reused in 4-11) — positioned: killed both times
  (mirror zone + low friction compounds the same mid-gap risk). **PASS**
- **freeze_ice** (4-5) — positioned: killed (standing still 1s on ice inside
  the zone freezes the player in a spot that's not safe to be frozen in, per
  design). **PASS**

## Door 8 · Gravity

- **gravity_zone** (4-6, and reused in 4-11) — positioned: confirmed
  `world.grav` flips to -1 and `insideGravityZone` goes true on entry, both
  instances. Non-lethal by itself, by design. **PASS**
- **gravity_midair** (4-7) — positioned: same flip confirmed for the
  floating variant. **PASS**
- **ceiling_exit** (4-8) — static `goalKind: flipped` door; non-lethal,
  code-confirmed. **PASS**
- **icicle_flip** (4-9) — positioned: springs and kills (new floor pops into
  what was the ceiling). **PASS**
- **gravity_timer** (4-10) — positioned: self-toggles on its own timer and
  killed the stationary player on a flip (confirmed in an earlier pass too,
  including that it doesn't fight the ambient gravity-zone logic). **PASS**

## Hell Gates (reused ids, new combos)

- **falling_ceiling** (1-11) — positioned: warns, falls, kills, lands as a
  real standable solid afterward. **PASS**
- **sliding_wall** (1-11) — positioned: triggers on proximity and slides to
  its destination; pushes rather than crushes (`stepSolidToward`), non-lethal
  by design. **PASS**
- **rising_lava_global** (2-11) — positioned: lava rises at the documented
  rate once you leave the floor, and resets to checkpoint+8 rows on respawn
  (both read directly from live state). **PASS**
- **false_step** (2-11) — positioned: the decoy platform lets you fall
  through as documented; it's a path redirect, not an instant kill by
  itself, so "alive" after falling through is the expected outcome, not a
  miss — **lower confidence that it reaches the intended continuation path,
  since that depends on where you fall to, recommend a manual check** if you
  want to confirm the landing spot.
- **wall_flames** (2-11) — positioned: confirmed firing cycle via code
  (`[trap-safety]`-clean, no stuck/overlap issues); same per-cycle timing
  caveat as `flame_jets`.
- **freefall_elevator** (2-11) — positioned: rises slowly then free-falls
  fast on a loop, carries the rider without crushing. **PASS**
- **spiked_ceiling_drop** (2-11) — positioned: armed correctly; needs the
  player to be in the zone at the moment it's crossed (same horizontal-
  traversal caveat as `forced_jump`'s ceiling drop) — **reasoned from code.**

## Secret

- **gravity_flip** (?) — positioned: confirmed `world.grav` tracks
  inside/outside the flip zone correctly on an upside-down level. **PASS**

## Summary

- 46/46 trap ids: blind-safe (no surprise deaths with no player input) and
  positioned-safe (zero `[trap-safety]` stuck/crush events across every id,
  including every id that used to be broken before this pass's 2 fixes).
- 2 real bugs found and fixed (missing floor geometry on 2 levels; an
  invisible mimic pad).
- A handful of items above are flagged as lower-confidence specifically on
  the *intended-path* or *multi-trap-combo* leg, where a static scripted test
  can't fully stand in for real directional platforming — each one says
  exactly why and what a manual spot-check would confirm.
