// Generated from design/trap-components.json. Each entry describes a shared
// trap component's idle ("tell") and active ("sprung") art: imitates,
// tell, active, size. Drawn per-world from the active palette — nothing
// here is a hardcoded color. See js/props.js for the renderer.

export const TRAP_COMPONENTS = {
 "fakeFloor": {
  "size": [
   32,
   32
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "imitates": "Tile/Top",
  "tell": "hairline crack (terrain/shade) from the edge strip down, plus a 2px gap in the terrain/edge strip",
  "active": "tile splits in two halves that drop, with small debris"
 },
 "popSpikes": {
  "size": [
   32,
   16
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "imitates": "plain surface",
  "tell": "three 6x2 dark slits (ui/panel) in the top edge of the surface",
  "active": "two actor/hazard spikes shoot up (same shape as Hazard/Spikes) with motion ticks. Rotate 180 for ceiling spikes."
 },
 "slab": {
  "size": [
   96,
   64
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "imitates": "ceiling block",
  "tell": "a row of dull teeth (terrain/shade) along the underside, two rivets",
  "active": "outline and teeth turn actor/hazard, speed lines above; it drops straight down"
 },
 "spikeBall": {
  "size": [
   40,
   40
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "imitates": "a hanging lantern",
  "tell": "plain round 'lantern' (terrain/fill, terrain/edge rim) on a dashed chain",
  "active": "spikes out (actor/hazard star), chain released, it falls"
 },
 "saw": {
  "size": [
   48,
   48
  ],
  "variants": [
   "Kind=Visible",
   "Kind=Hidden"
  ],
  "tell": "Hidden = a slot in the floor with one hazard tooth peeking out",
  "active": "Visible = spinning actor/hazard saw. Can chase or follow a path."
 },
 "portal": {
  "size": [
   32,
   64
  ],
  "variants": [
   "Kind=In",
   "Kind=Out",
   "Kind=Bad out"
  ],
  "tell": "In = solid terrain/edge ring with an arrow. Out = dashed ring. Bad out = dashed ring with three actor/hazard sparks inside.",
  "active": "warp; player keeps velocity through it"
 },
 "fakeDoor": {
  "size": [
   48,
   72
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "imitates": "Goal (exit door)",
  "tell": "a tiny 4x2 actor/hazard glint near the top of the door",
  "active": "frame turns actor/hazard and becomes a mouth with teeth top and bottom"
 },
 "runawayDoor": {
  "size": [
   48,
   72
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "imitates": "Goal (it IS the real exit)",
  "tell": "two small feet (actor/player) under the door",
  "active": "legs out, speed lines; moves to its destination then stops and works as the exit"
 },
 "mimicPad": {
  "size": [
   32,
   16
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "imitates": "Pad/Bounce",
  "tell": "one actor/hazard pixel inside the spring",
  "active": "jaws (actor/hazard zigzag teeth) snap shut"
 },
 "flameJet": {
  "size": [
   32,
   32
  ],
  "activeSize": [
   32,
   128
  ],
  "variants": [
   "State=Idle",
   "State=Active"
  ],
  "tell": "a small glowing ember (terrain/edge) under the nozzle",
  "active": "actor/hazard flame column ~3.5 tiles long with a lighter core. Ceiling-mounted by default; rotate for walls."
 },
 "zone": {
  "size": "resizable",
  "variants": [
   "Kind=Mirror",
   "Kind=Gravity",
   "Kind=Forced jump",
   "Kind=Freeze"
  ],
  "tell": "intentionally visible: faint terrain/edge tint (8%), dashed border, centered icon (mirror arrows, up/down arrows, double chevron, snowflake)",
  "active": "while the player is inside: Mirror swaps left/right, Gravity flips gravity, Forced jump makes the player jump nonstop, Freeze freezes the player if they stand still 1s"
 }
};

