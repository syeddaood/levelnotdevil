// Generated from design/levels.json — 45 stages (44 numbered + secret "?") plus 2 bonus stages.
// grid: 40x22.5 tiles @ 32px source scale; in-game we render at 24px/tile (see TILE in config.js).

export const WORLDS = [
  {
    "id": "dusk",
    "name": "Dusk",
    "levels": "1-11",
    "theme": "classic trick traps",
    "fx": "dust"
  },
  {
    "id": "ember",
    "name": "Ember",
    "levels": "12-22",
    "theme": "lava and fire, crumbling platforms",
    "fx": "embers"
  },
  {
    "id": "toxic",
    "name": "Toxic",
    "levels": "23-33",
    "theme": "bounce pads and acid",
    "fx": "spores"
  },
  {
    "id": "frost",
    "name": "Frost",
    "levels": "34-44",
    "theme": "ice (slippery), wind, snow",
    "fx": "snow",
    "ice": true
  },
  {
    "id": "void",
    "name": "Void",
    "levels": "?",
    "theme": "reversed gravity; unlocked by collecting all 132 shards",
    "fx": "void"
  }
];

export const LEVELS_DATA = [
 {
  "index": 1,
  "world": "dusk",
  "num": "1-1",
  "title": "FIRST BAD IDEA",
  "hint": "the floor is safe. probably.",
  "blocks": [
   [
    0,
    8,
    13,
    22
   ],
   [
    9,
    12,
    19,
    22
   ],
   [
    13,
    39,
    13,
    22
   ]
  ],
  "plats": [
   [
    18,
    21,
    9
   ],
   [
    29,
    31,
    8
   ],
   [
    10,
    12,
    16
   ]
  ],
  "spikes": [
   [
    9,
    12,
    19
   ]
  ],
  "pickups": [
   [
    10.9,
    14.1
   ],
   [
    19.5,
    7.4
   ],
   [
    30,
    6.4
   ]
  ],
  "player": [
   3,
   13
  ],
  "goal": [
   36,
   13
  ],
  "trap": {
   "type": "popup_spikes",
   "name": "POP-UP SPIKES",
   "desc": "spikes shoot up right before the door",
   "zone": [
    32,
    11,
    4,
    2
   ],
   "ghostSpikes": [
    [
     32,
     35,
     13
    ]
   ]
  }
 },
 {
  "index": 2,
  "world": "dusk",
  "num": "1-2",
  "title": "TRUST ISSUES",
  "hint": "solid ground is a suggestion",
  "blocks": [
   [
    0,
    39,
    15,
    22
   ]
  ],
  "plats": [
   [
    8,
    10,
    11
   ],
   [
    25,
    28,
    11
   ]
  ],
  "spikes": [
   [
    30,
    31,
    15
   ]
  ],
  "pickups": [
   [
    9,
    9.4
   ],
   [
    17.5,
    13
   ],
   [
    26.5,
    9.4
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   37,
   15
  ],
  "trap": {
   "type": "fake_floor",
   "name": "FAKE FLOOR",
   "desc": "these 6 tiles drop away into spikes",
   "zone": [
    15,
    15,
    6,
    7
   ],
   "arrow": [
    18,
    16.5,
    18,
    20.5
   ],
   "ghostSpikes": [
    [
     15,
     20,
     22
    ]
   ]
  }
 },
 {
  "index": 3,
  "world": "dusk",
  "num": "1-3",
  "title": "OVER HERE",
  "hint": "the exit has commitment issues",
  "blocks": [
   [
    0,
    6,
    16,
    22
   ],
   [
    7.0,
    13.0,
    13,
    22
   ],
   [
    17.0,
    23.0,
    16,
    22
   ],
   [
    27.0,
    36.0,
    11,
    22
   ]
  ],
  "spikes": [
   [
    7,
    9,
    22
   ],
   [
    14.0,
    16.0,
    22
   ],
   [
    24.0,
    26.0,
    22
   ]
  ],
  "pickups": [
   [
    8,
    12.5
   ],
   [
    15.0,
    10
   ],
   [
    25.0,
    10.5
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   21.0,
   16
  ],
  "trap": {
   "type": "runaway_door",
   "name": "RUNAWAY DOOR",
   "desc": "get close and the door slides to the far ledge",
   "zone": [
    17.0,
    13,
    7,
    3
   ],
   "arrow": [
    22.0,
    12.5,
    32.5,
    8.5
   ],
   "ghostGoal": [
    33.0,
    11
   ]
  }
 },
 {
  "index": 4,
  "world": "dusk",
  "num": "1-4",
  "title": "LOOK UP",
  "hint": "what goes up stays up. mostly.",
  "blocks": [
   [
    0,
    39,
    16,
    22
   ]
  ],
  "ceil": [
   [
    14,
    22,
    0,
    4
   ]
  ],
  "plats": [
   [
    5,
    7,
    12
   ],
   [
    30,
    33,
    12
   ]
  ],
  "spikes": [
   [
    26,
    27,
    16
   ]
  ],
  "pickups": [
   [
    6,
    10.4
   ],
   [
    18,
    13.5
   ],
   [
    31.5,
    10.4
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   37,
   16
  ],
  "trap": {
   "type": "falling_ceiling",
   "name": "FALLING CEILING",
   "desc": "the slab drops when you walk under it",
   "zone": [
    14,
    5,
    9,
    11
   ],
   "arrow": [
    18,
    5.5,
    18,
    11.5
   ],
   "ghostBlocks": [
    [
     14,
     22,
     12,
     15
    ]
   ]
  }
 },
 {
  "index": 5,
  "world": "dusk",
  "num": "1-5",
  "title": "THIN AIR",
  "hint": "jump carefully. or don't.",
  "blocks": [
   [
    0,
    9,
    14,
    22
   ],
   [
    12.5,
    19.5,
    14,
    22
   ],
   [
    25.0,
    34.0,
    14,
    22
   ]
  ],
  "spikes": [
   [
    10,
    13.0,
    22
   ],
   [
    20.5,
    25.5,
    22
   ]
  ],
  "plats": [
   [
    10.0,
    11.0,
    11
   ],
   [
    22.5,
    23.5,
    11
   ]
  ],
  "pickups": [
   [
    10.5,
    9.4
   ],
   [
    16.0,
    12.5
   ],
   [
    23.0,
    9.4
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   31.0,
   14
  ],
  "trap": {
   "type": "invisible_block",
   "name": "INVISIBLE BLOCK",
   "desc": "a hidden block appears mid-jump and bonks you down",
   "zone": [
    10,
    7,
    3,
    3
   ],
   "ghostBlocks": [
    [
     10.0,
     10.0,
     8,
     8
    ]
   ]
  }
 },
 {
  "index": 6,
  "world": "dusk",
  "num": "1-6",
  "title": "TWO DOORS",
  "hint": "choose wisely",
  "blocks": [
   [
    0,
    12,
    15,
    22
   ],
   [
    13,
    26,
    17,
    22
   ],
   [
    26.5,
    38.5,
    15,
    22
   ]
  ],
  "plats": [
   [
    29.5,
    32.5,
    11
   ],
   [
    33.5,
    37.5,
    7
   ]
  ],
  "spikes": [
   [
    16,
    18,
    17
   ]
  ],
  "decoys": [
   [
    24,
    17
   ]
  ],
  "pickups": [
   [
    20,
    15
   ],
   [
    31.0,
    8.4
   ],
   [
    14,
    13
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   35.5,
   7
  ],
  "trap": {
   "type": "fake_door",
   "name": "FAKE DOOR",
   "desc": "this door is a mouth. the real exit is up top",
   "zone": [
    23,
    14,
    3,
    3
   ]
  }
 },
 {
  "index": 7,
  "world": "dusk",
  "num": "1-7",
  "title": "DON'T LOOK BACK",
  "hint": "the bridge only goes one way",
  "blocks": [
   [
    0,
    5,
    14,
    22
   ],
   [
    34,
    39,
    14,
    22
   ]
  ],
  "crumble": [
   [
    6,
    33,
    14
   ]
  ],
  "spikes": [
   [
    6,
    33,
    22
   ]
  ],
  "pickups": [
   [
    12,
    12
   ],
   [
    20,
    11
   ],
   [
    28,
    12
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   36,
   14
  ],
  "trap": {
   "type": "collapsing_bridge",
   "name": "COLLAPSING BRIDGE",
   "desc": "each tile falls 0.4s after you step off it",
   "zone": [
    6,
    14,
    28,
    2
   ],
   "arrow": [
    8,
    17,
    31,
    17
   ],
   "params": {
    "fallDelay": 0.4
   }
  }
 },
 {
  "index": 8,
  "world": "dusk",
  "num": "1-8",
  "title": "PERSONAL SPACE",
  "hint": "the walls are friendly. too friendly.",
  "blocks": [
   [
    0,
    39,
    16,
    22
   ]
  ],
  "ceil": [
   [
    14,
    19,
    0,
    9
   ]
  ],
  "spikes": [
   [
    20,
    23,
    16
   ]
  ],
  "plats": [
   [
    8,
    11,
    12
   ],
   [
    27,
    30,
    12
   ]
  ],
  "pickups": [
   [
    9.5,
    10.4
   ],
   [
    16.5,
    14.5
   ],
   [
    28.5,
    10.4
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   36,
   16
  ],
  "trap": {
   "type": "sliding_wall",
   "name": "SLIDING WALL",
   "desc": "the pillar slides right and shoves you onto spikes",
   "zone": [
    14,
    10,
    6,
    6
   ],
   "arrow": [
    17,
    13,
    23,
    13
   ],
   "ghostBlocks": [
    [
     18,
     23,
     10,
     15
    ]
   ]
  }
 },
 {
  "index": 9,
  "world": "dusk",
  "num": "1-9",
  "title": "SHINY THING",
  "hint": "it's just a shard. relax.",
  "blocks": [
   [
    0,
    10,
    13,
    22
   ],
   [
    11,
    28,
    17,
    22
   ],
   [
    29,
    39,
    13,
    22
   ]
  ],
  "plats": [
   [
    14,
    16,
    13
   ],
   [
    23,
    25,
    13
   ]
  ],
  "pickups": [
   [
    19.5,
    15.5
   ],
   [
    15,
    11.4
   ],
   [
    24,
    11.4
   ]
  ],
  "player": [
   2,
   13
  ],
  "goal": [
   36,
   13
  ],
  "trap": {
   "type": "spike_ball_drop",
   "name": "SPIKE BALL",
   "desc": "grab the low shard and a spiked ball drops on it",
   "zone": [
    18,
    14,
    3,
    3
   ],
   "arrow": [
    19.75,
    5,
    19.75,
    13
   ],
   "ghostOrbs": [
    [
     19.75,
     4,
     44
    ]
   ]
  }
 },
 {
  "index": 10,
  "world": "dusk",
  "num": "1-10",
  "title": "LEFT IS RIGHT",
  "hint": "your hands will lie to you",
  "blocks": [
   [
    0,
    8,
    15,
    22
   ],
   [
    9.0,
    13.0,
    12,
    22
   ],
   [
    14.0,
    18.0,
    9,
    22
   ],
   [
    22.0,
    33.0,
    13,
    22
   ]
  ],
  "spikes": [
   [
    9,
    11,
    22
   ],
   [
    14.0,
    16.0,
    22
   ],
   [
    19.0,
    21.0,
    22
   ]
  ],
  "pickups": [
   [
    10,
    12
   ],
   [
    15.0,
    8
   ],
   [
    20.0,
    8.5
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   30.0,
   13
  ],
  "trap": {
   "type": "mirror_zone",
   "name": "MIRROR ZONE",
   "desc": "inside the box, left and right swap",
   "zone": [
    10.0,
    4,
    15,
    8
   ]
  }
 },
 {
  "index": 11,
  "world": "dusk",
  "num": "1-11",
  "boss": true,
  "title": "THE CEILING IS LOWERING",
  "hint": "run.",
  "blocks": [
   [
    0,
    39,
    17,
    22
   ]
  ],
  "ceil": [
   [
    14,
    39,
    0,
    2
   ]
  ],
  "plats": [
   [
    10,
    13,
    13
   ],
   [
    22,
    25,
    12
   ]
  ],
  "spikes": [
   [
    16,
    17,
    17
   ],
   [
    29,
    30,
    17
   ]
  ],
  "pickups": [
   [
    11.5,
    11.4
   ],
   [
    23.5,
    10.4
   ],
   [
    34,
    15.5
   ]
  ],
  "player": [
   2,
   17
  ],
  "goal": [
   37,
   17
  ],
  "trap": {
   "type": "crushing_ceiling",
   "name": "CRUSHING CEILING",
   "desc": "the whole ceiling drops 1 tile per second",
   "zone": [
    14,
    3,
    26,
    2
   ],
   "arrow": [
    27,
    3.5,
    27,
    10
   ],
   "params": {
    "tilesPerSecond": 1
   }
  }
 },
 {
  "index": 12,
  "world": "ember",
  "num": "2-1",
  "title": "THE FLOOR IS A BAD IDEA",
  "hint": "keep climbing",
  "blocks": [
   [
    0,
    5,
    16,
    22
   ],
   [
    18.0,
    21.0,
    10,
    22
   ],
   [
    22.0,
    27.0,
    7,
    22
   ]
  ],
  "pools": [
   [
    6,
    17.0,
    19
   ],
   [
    22.0,
    27.0,
    19
   ]
  ],
  "crumble": [
   [
    5.5,
    7.5,
    14
   ],
   [
    8.0,
    10.0,
    12
   ]
  ],
  "moving": [
   {
    "c": 12.0,
    "r": 11,
    "t": [
     10.0,
     17.0
    ],
    "dir": "h"
   }
  ],
  "spikes": [
   [
    20.0,
    20.0,
    10
   ]
  ],
  "pickups": [
   [
    6.5,
    12.4
   ],
   [
    13.2,
    9.4
   ],
   [
    25.5,
    6
   ]
  ],
  "goal": [
   25.0,
   7
  ],
  "player": [
   2,
   16
  ],
  "trap": {
   "type": "rising_lava",
   "name": "RISING LAVA",
   "desc": "the lava climbs 1 tile every 2 seconds",
   "zone": [
    6,
    15,
    18,
    4
   ],
   "arrow": [
    9.5,
    18.5,
    9.5,
    15.5
   ],
   "params": {
    "secondsPerTile": 2
   }
  }
 },
 {
  "index": 13,
  "world": "ember",
  "num": "2-2",
  "title": "GEYSER SEASON",
  "hint": "the lava is just resting",
  "blocks": [
   [
    0,
    7,
    15,
    22
   ],
   [
    23.5,
    30.5,
    15,
    22
   ]
  ],
  "pools": [
   [
    8,
    24.5,
    18
   ]
  ],
  "plats": [
   [
    7.0,
    9.0,
    14
   ],
   [
    9.5,
    11.5,
    12
   ],
   [
    15.5,
    17.5,
    14
   ],
   [
    20.5,
    22.5,
    12
   ]
  ],
  "pickups": [
   [
    8.0,
    12.4
   ],
   [
    10.5,
    10.4
   ],
   [
    21.5,
    10.4
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   27.5,
   15
  ],
  "trap": {
   "type": "lava_geyser",
   "name": "LAVA GEYSER",
   "desc": "lava erupts through the 3rd platform as you land",
   "zone": [
    15.5,
    6,
    3,
    12
   ],
   "arrow": [
    17.0,
    17.5,
    17.0,
    7
   ]
  }
 },
 {
  "index": 14,
  "world": "ember",
  "num": "2-3",
  "title": "DOMINO EFFECT",
  "hint": "touch one, touch all",
  "blocks": [
   [
    0,
    5,
    12,
    22
   ],
   [
    31.0,
    35.0,
    12,
    22
   ]
  ],
  "pools": [
   [
    6,
    30.0,
    19
   ]
  ],
  "crumble": [
   [
    7,
    9,
    13
   ],
   [
    12,
    14,
    11
   ],
   [
    14.5,
    16.5,
    13
   ],
   [
    19.5,
    21.5,
    11
   ],
   [
    24.5,
    26.5,
    13
   ],
   [
    27.0,
    29.0,
    11
   ]
  ],
  "pickups": [
   [
    13.5,
    9.4
   ],
   [
    21.0,
    9.4
   ],
   [
    28.5,
    9.4
   ]
  ],
  "player": [
   2,
   12
  ],
  "goal": [
   33.0,
   12
  ],
  "trap": {
   "type": "chain_collapse",
   "name": "CHAIN COLLAPSE",
   "desc": "touch the first platform and they all start falling",
   "zone": [
    7,
    10,
    27,
    5
   ],
   "arrow": [
    8,
    15.5,
    29.0,
    15.5
   ]
  }
 },
 {
  "index": 15,
  "world": "ember",
  "num": "2-4",
  "title": "SCATTERED SHOWERS",
  "hint": "it's raining. fire.",
  "blocks": [
   [
    0,
    13,
    15,
    22
   ],
   [
    18,
    39,
    15,
    22
   ]
  ],
  "pools": [
   [
    14,
    17,
    17
   ]
  ],
  "plats": [
   [
    15,
    16,
    12
   ]
  ],
  "orbs": [
   [
    8,
    8,
    30
   ],
   [
    22,
    4,
    30
   ],
   [
    30,
    9,
    30
   ]
  ],
  "pickups": [
   [
    15.5,
    10.4
   ],
   [
    25,
    13
   ],
   [
    33,
    13
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   37,
   15
  ],
  "trap": {
   "type": "shifty_fireball",
   "name": "SHIFTY FIREBALL",
   "desc": "the middle fireball column jumps sideways as you pass",
   "zone": [
    21,
    2,
    9,
    13
   ],
   "arrow": [
    22,
    6.5,
    28,
    6.5
   ],
   "ghostOrbs": [
    [
     28.5,
     4,
     30
    ]
   ]
  }
 },
 {
  "index": 16,
  "world": "ember",
  "num": "2-5",
  "title": "TRUST THE LAVA",
  "hint": "the safe path is the obvious one. right?",
  "blocks": [
   [
    0,
    6,
    14,
    22
   ],
   [
    29.0,
    35.0,
    14,
    22
   ]
  ],
  "pools": [
   [
    7,
    30.5,
    17
   ]
  ],
  "plats": [
   [
    7.5,
    22.5,
    10
   ]
  ],
  "pickups": [
   [
    10.5,
    15.4
   ],
   [
    18.5,
    15.4
   ],
   [
    26.5,
    15.4
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   32.0,
   14
  ],
  "trap": {
   "type": "cool_lava",
   "name": "COOL LAVA",
   "desc": "the bridge burns up. the lava below is safe to walk",
   "zone": [
    7.5,
    9,
    16,
    2
   ],
   "arrow": [
    15.5,
    11.5,
    15.5,
    16
   ]
  }
 },
 {
  "index": 17,
  "world": "ember",
  "num": "2-6",
  "title": "FLAME ON",
  "hint": "wait for it",
  "blocks": [
   [
    0,
    39,
    16,
    22
   ]
  ],
  "ceil": [
   [
    13,
    30,
    0,
    6
   ]
  ],
  "plats": [
   [
    4,
    6,
    12
   ],
   [
    33,
    35,
    12
   ]
  ],
  "pickups": [
   [
    5,
    10.4
   ],
   [
    21,
    14.5
   ],
   [
    34,
    10.4
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   37,
   16
  ],
  "trap": {
   "type": "flame_jets",
   "name": "FLAME JETS",
   "desc": "jets fire down in rhythm. the last one fires early",
   "zone": [
    25,
    7,
    4,
    9
   ],
   "ghostOrbs": [
    [
     16,
     10,
     26
    ],
    [
     21.5,
     10,
     26
    ],
    [
     27,
     10,
     26
    ]
   ],
   "params": {
    "interval": 1.5
   }
  }
 },
 {
  "index": 18,
  "world": "ember",
  "num": "2-7",
  "title": "SINKING FEELING",
  "hint": "the ride ends early",
  "blocks": [
   [
    0,
    5,
    13,
    22
   ],
   [
    34,
    39,
    13,
    22
   ]
  ],
  "pools": [
   [
    6,
    33,
    19
   ]
  ],
  "moving": [
   {
    "c": 7,
    "r": 13,
    "t": [
     6,
     33
    ],
    "dir": "h"
   }
  ],
  "plats": [
   [
    18,
    20,
    9
   ]
  ],
  "pickups": [
   [
    19,
    7.4
   ],
   [
    13,
    11.4
   ],
   [
    27,
    11.4
   ]
  ],
  "player": [
   2,
   13
  ],
  "goal": [
   37,
   13
  ],
  "trap": {
   "type": "diving_platform",
   "name": "DIVING PLATFORM",
   "desc": "halfway across, the platform sinks into the lava",
   "zone": [
    18,
    12,
    6,
    7
   ],
   "arrow": [
    21,
    13.5,
    21,
    18.5
   ]
  }
 },
 {
  "index": 19,
  "world": "ember",
  "num": "2-8",
  "title": "HOT FEET",
  "hint": "don't stand still",
  "blocks": [
   [
    0,
    39,
    15,
    22
   ]
  ],
  "plats": [
   [
    8,
    11,
    11
   ],
   [
    17,
    20,
    8
   ],
   [
    26,
    29,
    11
   ]
  ],
  "spikes": [
   [
    13,
    14,
    15
   ],
   [
    23,
    24,
    15
   ]
  ],
  "pickups": [
   [
    9.5,
    9.4
   ],
   [
    18.5,
    6.4
   ],
   [
    27.5,
    9.4
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   37,
   15
  ],
  "trap": {
   "type": "hot_floor",
   "name": "HOT FLOOR",
   "desc": "the ground turns to lava 2s after you touch it",
   "zone": [
    5,
    14,
    28,
    2
   ],
   "params": {
    "delay": 2
   }
  }
 },
 {
  "index": 20,
  "world": "ember",
  "num": "2-9",
  "title": "TOO GOOD TO BE TRUE",
  "hint": "free shard!",
  "blocks": [
   [
    0,
    10,
    14,
    22
   ],
   [
    11.0,
    22.0,
    11,
    22
   ],
   [
    26.0,
    36.0,
    14,
    22
   ]
  ],
  "pools": [
   [
    11,
    13,
    19
   ],
   [
    23.0,
    25.0,
    19
   ]
  ],
  "plats": [
   [
    15.0,
    18.0,
    7
   ]
  ],
  "pickups": [
   [
    16.5,
    5.4
   ],
   [
    12,
    12.5
   ],
   [
    24.0,
    12.5
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   33.0,
   14
  ],
  "trap": {
   "type": "shard_bomb",
   "name": "SHARD BOMB",
   "desc": "the top shard explodes and clears the platform",
   "zone": [
    14.0,
    3,
    6,
    5
   ],
   "ghostOrbs": [
    [
     16.75,
     5.6,
     80
    ]
   ]
  }
 },
 {
  "index": 21,
  "world": "ember",
  "num": "2-10",
  "title": "HIGH TIDE",
  "hint": "the lava has places to be",
  "blocks": [
   [
    0,
    39,
    17,
    22
   ]
  ],
  "plats": [
   [
    6,
    9,
    13
   ],
   [
    14,
    17,
    10
   ],
   [
    22,
    25,
    13
   ],
   [
    30,
    33,
    10
   ]
  ],
  "pickups": [
   [
    7.5,
    11.4
   ],
   [
    15.5,
    8.4
   ],
   [
    31.5,
    8.4
   ]
  ],
  "player": [
   2,
   17
  ],
  "goal": [
   37,
   17
  ],
  "trap": {
   "type": "lava_wave",
   "name": "LAVA WAVE",
   "desc": "a wave of lava sweeps the floor right to left",
   "zone": [
    0,
    15,
    40,
    2
   ],
   "arrow": [
    37,
    14.5,
    5,
    14.5
   ]
  }
 },
 {
  "index": 22,
  "world": "ember",
  "num": "2-11",
  "boss": true,
  "title": "MAGMA WORM",
  "hint": "it's under you",
  "blocks": [
   [
    0,
    8,
    16,
    22
   ],
   [
    9.0,
    17.0,
    13,
    22
   ],
   [
    21.0,
    28.0,
    16,
    22
   ],
   [
    29.5,
    33.5,
    12,
    22
   ]
  ],
  "pools": [
   [
    9,
    11,
    19
   ],
   [
    18.0,
    20.0,
    19
   ],
   [
    29.0,
    31.0,
    19
   ]
  ],
  "plats": [
   [
    13.0,
    15.0,
    9
   ]
  ],
  "pickups": [
   [
    10,
    14
   ],
   [
    14.0,
    7.4
   ],
   [
    30.0,
    14
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   31.5,
   12
  ],
  "trap": {
   "type": "magma_worm",
   "name": "MAGMA WORM",
   "desc": "a lava worm chases you through the ground",
   "zone": [
    0,
    17,
    40,
    5
   ],
   "arrow": [
    3,
    19.5,
    28.0,
    19.5
   ],
   "ghostOrbs": [
    [
     6,
     19.5,
     48
    ]
   ]
  }
 },
 {
  "index": 23,
  "world": "toxic",
  "num": "3-1",
  "title": "BOUNCE RESPONSIBLY",
  "hint": "pads launch you. the ceiling bites",
  "blocks": [
   [
    0,
    7,
    17,
    22
   ],
   [
    13.0,
    21.0,
    17,
    22
   ],
   [
    27.0,
    36.0,
    17,
    22
   ],
   [
    10,
    13,
    10,
    11
   ],
   [
    23.0,
    27.0,
    11,
    12
   ]
  ],
  "pools": [
   [
    8,
    13,
    18
   ],
   [
    22.0,
    28.0,
    18
   ]
  ],
  "spikes": [
   [
    16.0,
    17.0,
    17
   ]
  ],
  "pads": [
   [
    6,
    17
   ],
   [
    20.0,
    17
   ]
  ],
  "ceil": [
   [
    15.0,
    28.0,
    0,
    3
   ]
  ],
  "spikesDown": [
   [
    17.0,
    26.0,
    4
   ]
  ],
  "pickups": [
   [
    11.3,
    8.3
   ],
   [
    25.2,
    9.3
   ],
   [
    18.5,
    14.5
   ]
  ],
  "goal": [
   33.0,
   17
  ],
  "player": [
   2,
   17
  ],
  "checkpoint": [
   14.0,
   17
  ],
  "trap": {
   "type": "dropping_spikes",
   "name": "DROPPING SPIKES",
   "desc": "the ceiling spikes drop 2 tiles when you bounce",
   "zone": [
    15.0,
    4,
    14,
    3
   ],
   "arrow": [
    22.0,
    4.6,
    22.0,
    6.6
   ]
  }
 },
 {
  "index": 24,
  "world": "toxic",
  "num": "3-2",
  "title": "WRONG WAY",
  "hint": "pads have opinions",
  "blocks": [
   [
    0,
    9,
    16,
    22
   ],
   [
    10.5,
    17.5,
    12,
    22
   ],
   [
    24.5,
    32.5,
    16,
    22
   ]
  ],
  "pools": [
   [
    10,
    16,
    18
   ],
   [
    18.5,
    23.5,
    18
   ]
  ],
  "pads": [
   [
    8,
    16
   ],
   [
    16.5,
    12
   ]
  ],
  "plats": [
   [
    12,
    14,
    9
   ]
  ],
  "pickups": [
   [
    13,
    7.4
   ],
   [
    13.5,
    10
   ],
   [
    21.5,
    13
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   29.5,
   16
  ],
  "trap": {
   "type": "sideways_pad",
   "name": "SIDEWAYS PAD",
   "desc": "the 2nd pad fires you sideways into the acid",
   "zone": [
    15.5,
    10,
    3,
    3
   ],
   "arrow": [
    17.5,
    11,
    22.0,
    17
   ]
  }
 },
 {
  "index": 25,
  "world": "toxic",
  "num": "3-3",
  "title": "DRIP",
  "hint": "something is leaking",
  "blocks": [
   [
    0,
    15,
    15,
    22
   ],
   [
    20,
    39,
    15,
    22
   ]
  ],
  "ceil": [
   [
    14,
    34,
    0,
    4
   ]
  ],
  "pools": [
   [
    16,
    19,
    17
   ]
  ],
  "plats": [
   [
    16,
    19,
    11
   ]
  ],
  "pickups": [
   [
    10,
    13
   ],
   [
    17.5,
    9.4
   ],
   [
    28,
    13
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   37,
   15
  ],
  "trap": {
   "type": "acid_drips",
   "name": "ACID DRIPS",
   "desc": "drops fall on a beat. the 4th one is off-beat",
   "zone": [
    28,
    5,
    3,
    10
   ],
   "arrow": [
    29.5,
    6,
    29.5,
    14
   ],
   "ghostOrbs": [
    [
     17,
     7,
     14
    ],
    [
     21,
     8,
     14
    ],
    [
     25,
     7,
     14
    ],
    [
     29.5,
     9,
     14
    ]
   ]
  }
 },
 {
  "index": 26,
  "world": "toxic",
  "num": "3-4",
  "title": "FICKLE SPRING",
  "hint": "it moved. you didn't.",
  "blocks": [
   [
    0,
    10,
    16,
    22
   ],
   [
    16.0,
    26.0,
    9,
    22
   ]
  ],
  "pools": [
   [
    11,
    19.5,
    18
   ]
  ],
  "plats": [
   [
    11.0,
    13.0,
    13
   ],
   [
    13.5,
    15.5,
    11
   ]
  ],
  "pads": [
   [
    9,
    16
   ],
   [
    12.0,
    13
   ]
  ],
  "pickups": [
   [
    12.0,
    10
   ],
   [
    14.5,
    9.4
   ],
   [
    13,
    14
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   22.0,
   9
  ],
  "trap": {
   "type": "runaway_pad",
   "name": "RUNAWAY PAD",
   "desc": "after one bounce the pad slides 3 tiles left",
   "zone": [
    11.0,
    11,
    3,
    3
   ],
   "arrow": [
    12.5,
    12,
    13,
    12
   ]
  }
 },
 {
  "index": 27,
  "world": "toxic",
  "num": "3-5",
  "title": "BAD AIR",
  "hint": "hold your breath",
  "blocks": [
   [
    0,
    39,
    14,
    22
   ]
  ],
  "plats": [
   [
    8,
    11,
    10
   ],
   [
    17,
    20,
    7
   ],
   [
    26,
    29,
    10
   ]
  ],
  "spikes": [
   [
    13,
    15,
    14
   ],
   [
    23,
    24,
    14
   ]
  ],
  "pickups": [
   [
    9.5,
    8.4
   ],
   [
    18.5,
    5.4
   ],
   [
    27.5,
    8.4
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   37,
   14
  ],
  "trap": {
   "type": "spore_cloud",
   "name": "SPORE CLOUD",
   "desc": "a gas cloud grows and fills the low path",
   "zone": [
    12,
    9,
    14,
    5
   ],
   "ghostOrbs": [
    [
     19,
     11.5,
     130
    ]
   ]
  }
 },
 {
  "index": 28,
  "world": "toxic",
  "num": "3-6",
  "title": "MIMIC",
  "hint": "pads don't have teeth. usually.",
  "blocks": [
   [
    0,
    8,
    17,
    22
   ],
   [
    9.0,
    17.0,
    14,
    22
   ],
   [
    20.0,
    32.0,
    10,
    22
   ]
  ],
  "pools": [
   [
    9,
    12,
    19
   ],
   [
    18.0,
    20.5,
    19
   ]
  ],
  "pads": [
   [
    7,
    17
   ],
   [
    15.0,
    14
   ]
  ],
  "plats": [
   [
    17.5,
    19.5,
    12
   ]
  ],
  "pickups": [
   [
    10.5,
    13
   ],
   [
    18.5,
    10.4
   ],
   [
    25.0,
    8.4
   ]
  ],
  "player": [
   2,
   17
  ],
  "goal": [
   29.0,
   10
  ],
  "trap": {
   "type": "mimic_pad",
   "name": "MIMIC PAD",
   "desc": "the 2nd pad bites. jump over it",
   "zone": [
    14.0,
    12,
    3,
    3
   ]
  }
 },
 {
  "index": 29,
  "world": "toxic",
  "num": "3-7",
  "title": "UPWARD MOBILITY",
  "hint": "the acid is coming. bounce.",
  "blocks": [
   [
    0,
    6,
    18,
    22
   ],
   [
    18.0,
    24.0,
    5,
    22
   ]
  ],
  "pools": [
   [
    7,
    21.0,
    19
   ]
  ],
  "plats": [
   [
    7.0,
    9.0,
    15
   ],
   [
    10.0,
    12.0,
    12
   ],
   [
    13.0,
    15.0,
    9
   ],
   [
    16.0,
    18.0,
    6
   ]
  ],
  "pads": [
   [
    8.0,
    15
   ],
   [
    11.0,
    12
   ],
   [
    14.0,
    9
   ],
   [
    17.0,
    6
   ]
  ],
  "pickups": [
   [
    11.0,
    12
   ],
   [
    14.0,
    9
   ],
   [
    17.0,
    6
   ]
  ],
  "player": [
   2,
   18
  ],
  "goal": [
   21.0,
   5
  ],
  "trap": {
   "type": "rising_acid",
   "name": "RISING ACID",
   "desc": "the acid rises 1 tile per second",
   "zone": [
    0,
    14,
    33,
    5
   ],
   "arrow": [
    15.0,
    18.5,
    15.0,
    15
   ],
   "params": {
    "tilesPerSecond": 1
   }
  }
 },
 {
  "index": 30,
  "world": "toxic",
  "num": "3-8",
  "title": "SQUEEZE",
  "hint": "each bounce costs you",
  "blocks": [
   [
    0,
    39,
    17,
    22
   ]
  ],
  "ceil": [
   [
    8,
    32,
    0,
    2
   ]
  ],
  "spikesDown": [
   [
    8,
    32,
    3
   ]
  ],
  "pads": [
   [
    12,
    17
   ],
   [
    20,
    17
   ],
   [
    28,
    17
   ]
  ],
  "plats": [
   [
    14,
    16,
    10
   ],
   [
    22,
    24,
    10
   ]
  ],
  "pickups": [
   [
    15,
    8.4
   ],
   [
    23,
    8.4
   ],
   [
    33,
    15.5
   ]
  ],
  "player": [
   2,
   17
  ],
  "goal": [
   37,
   17
  ],
  "trap": {
   "type": "lowering_ceiling",
   "name": "LOWERING CEILING",
   "desc": "every bounce drops the ceiling 1 tile",
   "zone": [
    8,
    3,
    25,
    3
   ],
   "arrow": [
    20,
    3.6,
    20,
    6.4
   ]
  }
 },
 {
  "index": 31,
  "world": "toxic",
  "num": "3-9",
  "title": "STICKY SITUATION",
  "hint": "slow down. no, really.",
  "blocks": [
   [
    0,
    39,
    15,
    22
   ]
  ],
  "plats": [
   [
    12,
    15,
    11
   ],
   [
    24,
    27,
    11
   ]
  ],
  "spikes": [
   [
    33,
    33,
    15
   ]
  ],
  "pickups": [
   [
    13.5,
    9.4
   ],
   [
    25.5,
    9.4
   ],
   [
    20,
    13
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   37,
   15
  ],
  "trap": {
   "type": "sticky_floor_jets",
   "name": "STICKY FLOOR",
   "desc": "half speed on this strip while acid jets fire",
   "zone": [
    16,
    13,
    16,
    3
   ],
   "ghostOrbs": [
    [
     18,
     13.5,
     22
    ],
    [
     22,
     13.5,
     22
    ],
    [
     29,
     13.5,
     22
    ]
   ],
   "params": {
    "speedMultiplier": 0.5
   }
  }
 },
 {
  "index": 32,
  "world": "toxic",
  "num": "3-10",
  "title": "SNAP",
  "hint": "vines are strong. this one isn't.",
  "blocks": [
   [
    0,
    8,
    12,
    22
   ],
   [
    21.5,
    29.5,
    12,
    22
   ]
  ],
  "pools": [
   [
    9,
    26.5,
    18
   ]
  ],
  "ceil": [
   [
    14,
    23.5,
    0,
    2
   ]
  ],
  "plats": [
   [
    14,
    15,
    13
   ],
   [
    20.5,
    21.5,
    13
   ]
  ],
  "pickups": [
   [
    14.5,
    11.4
   ],
   [
    20,
    9
   ],
   [
    21.0,
    11.4
   ]
  ],
  "player": [
   2,
   12
  ],
  "goal": [
   26.5,
   12
  ],
  "trap": {
   "type": "snapping_vine",
   "name": "SNAPPING VINE",
   "desc": "swing on the vine. it snaps halfway across",
   "zone": [
    18,
    3,
    4,
    9
   ],
   "arrow": [
    20,
    3.2,
    20,
    10
   ]
  }
 },
 {
  "index": 33,
  "world": "toxic",
  "num": "3-11",
  "boss": true,
  "title": "TOXIC BLOOM",
  "hint": "it's not a flower",
  "blocks": [
   [
    0,
    39,
    16,
    22
   ]
  ],
  "plats": [
   [
    6,
    9,
    12
   ],
   [
    14,
    17,
    9
   ],
   [
    22,
    25,
    12
   ]
  ],
  "pads": [
   [
    11,
    16
   ],
   [
    19,
    16
   ]
  ],
  "orbs": [
   [
    32,
    13,
    70
   ]
  ],
  "pickups": [
   [
    7.5,
    10.4
   ],
   [
    15.5,
    7.4
   ],
   [
    23.5,
    10.4
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   37,
   16
  ],
  "trap": {
   "type": "toxic_bloom",
   "name": "TOXIC BLOOM",
   "desc": "the plant spits spores where you're about to land",
   "zone": [
    29,
    10,
    6,
    6
   ],
   "arrow": [
    30,
    12,
    22,
    7
   ],
   "ghostOrbs": [
    [
     27,
     10,
     16
    ],
    [
     24,
     8.5,
     16
    ],
    [
     21,
     7.5,
     16
    ]
   ]
  }
 },
 {
  "index": 34,
  "world": "frost",
  "num": "4-1",
  "title": "MOMENTUM IS FOREVER",
  "hint": "ice doesn't stop when you do",
  "blocks": [
   [
    0,
    10,
    15,
    22
   ],
   [
    15.5,
    23.5,
    15,
    22
   ],
   [
    29.5,
    38.5,
    15,
    22
   ]
  ],
  "moving": [
   {
    "c": 12,
    "r": 13,
    "t": [
     11,
     15.5
    ],
    "dir": "h"
   },
   {
    "c": 25.5,
    "r": 12,
    "t": [
     8,
     16
    ],
    "dir": "v"
   }
  ],
  "spikes": [
   [
    22.5,
    22.5,
    15
   ]
  ],
  "ceil": [
   [
    15,
    28.5,
    0,
    1
   ]
  ],
  "spikesDown": [
   [
    16.5,
    21.5,
    2
   ]
  ],
  "pickups": [
   [
    13.2,
    11
   ],
   [
    26.7,
    9.6
   ],
   [
    19.1,
    6
   ]
  ],
  "goal": [
   35.5,
   15
  ],
  "player": [
   2,
   15
  ],
  "checkpoint": [
   19.5,
   15
  ],
  "trap": {
   "type": "icicle_drop",
   "name": "ICICLE DROP",
   "desc": "icicles fall as you pass under them",
   "zone": [
    16.5,
    2,
    6,
    12
   ],
   "arrow": [
    19.5,
    3,
    19.5,
    13
   ]
  }
 },
 {
  "index": 35,
  "world": "frost",
  "num": "4-2",
  "title": "EDGE CASE",
  "hint": "stay away from the edge",
  "blocks": [
   [
    0,
    9,
    12,
    22
   ],
   [
    14,
    22,
    15,
    22
   ],
   [
    24.0,
    36.0,
    11,
    22
   ]
  ],
  "spikes": [
   [
    10,
    13,
    22
   ],
   [
    23,
    24.5,
    22
   ]
  ],
  "plats": [
   [
    22.5,
    23.5,
    13
   ]
  ],
  "pickups": [
   [
    11.5,
    10
   ],
   [
    18,
    13
   ],
   [
    23.0,
    11.4
   ]
  ],
  "player": [
   2,
   12
  ],
  "goal": [
   33.0,
   11
  ],
  "trap": {
   "type": "snow_cornice",
   "name": "SNOW CORNICE",
   "desc": "the last 2 tiles of the first ledge snap off",
   "zone": [
    8,
    11,
    2,
    3
   ],
   "arrow": [
    9,
    14.5,
    11,
    20
   ]
  }
 },
 {
  "index": 36,
  "world": "frost",
  "num": "4-3",
  "title": "POND",
  "hint": "it's frozen solid. definitely.",
  "blocks": [
   [
    0,
    8,
    14,
    22
   ],
   [
    31,
    39,
    14,
    22
   ]
  ],
  "pools": [
   [
    9,
    30,
    16
   ]
  ],
  "plats": [
   [
    9,
    30,
    14
   ],
   [
    18,
    20,
    9
   ]
  ],
  "pickups": [
   [
    15,
    12.4
   ],
   [
    19,
    7.4
   ],
   [
    27,
    12.4
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   36,
   14
  ],
  "trap": {
   "type": "thin_ice",
   "name": "THIN ICE",
   "desc": "the pond cracks 3 tiles in. freezing water below",
   "zone": [
    12,
    13,
    19,
    4
   ]
  }
 },
 {
  "index": 37,
  "world": "frost",
  "num": "4-4",
  "title": "DOWNHILL",
  "hint": "what goes down keeps going",
  "blocks": [
   [
    0,
    8,
    17,
    22
   ],
   [
    8.5,
    14.5,
    15,
    22
   ],
   [
    15.0,
    21.0,
    13,
    22
   ],
   [
    21.5,
    27.5,
    11,
    22
   ],
   [
    28.0,
    37.0,
    9,
    22
   ]
  ],
  "spikes": [
   [
    11.5,
    11.5,
    15
   ]
  ],
  "pickups": [
   [
    11.5,
    13
   ],
   [
    18.0,
    11
   ],
   [
    24.5,
    9
   ]
  ],
  "player": [
   2,
   17
  ],
  "goal": [
   34.0,
   9
  ],
  "trap": {
   "type": "snowball",
   "name": "SNOWBALL",
   "desc": "a snowball rolls down the steps, doubling in size",
   "zone": [
    8.5,
    6,
    24,
    10
   ],
   "arrow": [
    31.0,
    7.5,
    8.5,
    14
   ],
   "ghostOrbs": [
    [
     32.0,
     7,
     44
    ]
   ]
  }
 },
 {
  "index": 38,
  "world": "frost",
  "num": "4-5",
  "title": "MELTDOWN",
  "hint": "don't get comfortable",
  "blocks": [
   [
    0,
    6,
    13,
    22
   ],
   [
    27.5,
    33.5,
    13,
    22
   ]
  ],
  "spikes": [
   [
    7,
    26.5,
    22
   ]
  ],
  "plats": [
   [
    6.0,
    8.0,
    12
   ],
   [
    11.0,
    13.0,
    10
   ],
   [
    13.5,
    15.5,
    12
   ],
   [
    18.5,
    20.5,
    10
   ],
   [
    23.5,
    25.5,
    12
   ]
  ],
  "pickups": [
   [
    12.0,
    8.4
   ],
   [
    19.5,
    8.4
   ],
   [
    14.5,
    10.4
   ]
  ],
  "player": [
   2,
   13
  ],
  "goal": [
   30.5,
   13
  ],
  "trap": {
   "type": "melting_ice",
   "name": "MELTING ICE",
   "desc": "each platform melts 1 second after you land",
   "zone": [
    6.0,
    9,
    23,
    4
   ],
   "params": {
    "delay": 1
   }
  }
 },
 {
  "index": 39,
  "world": "frost",
  "num": "4-6",
  "title": "GUSTY",
  "hint": "hold onto something",
  "blocks": [
   [
    0,
    10,
    14,
    22
   ],
   [
    15.5,
    21.5,
    14,
    22
   ],
   [
    27.0,
    38.0,
    14,
    22
   ]
  ],
  "spikes": [
   [
    11,
    14.5,
    22
   ],
   [
    22.5,
    26.5,
    22
   ]
  ],
  "plats": [
   [
    11.5,
    13.5,
    10
   ]
  ],
  "pickups": [
   [
    12.5,
    8.4
   ],
   [
    18.5,
    12.4
   ],
   [
    24.5,
    11
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   35.0,
   14
  ],
  "trap": {
   "type": "wind_gust",
   "name": "WIND GUST",
   "desc": "a gust blows you left over the 2nd gap",
   "zone": [
    21.5,
    6,
    7,
    8
   ],
   "arrow": [
    27.5,
    9,
    22.0,
    9
   ]
  }
 },
 {
  "index": 40,
  "world": "frost",
  "num": "4-7",
  "title": "U-TURN",
  "hint": "the ride has a mind of its own",
  "blocks": [
   [
    0,
    5,
    14,
    22
   ],
   [
    34,
    39,
    14,
    22
   ]
  ],
  "spikes": [
   [
    6,
    33,
    22
   ]
  ],
  "moving": [
   {
    "c": 7,
    "r": 14,
    "t": [
     6,
     33
    ],
    "dir": "h"
   }
  ],
  "plats": [
   [
    19,
    21,
    9
   ]
  ],
  "pickups": [
   [
    20,
    7.4
   ],
   [
    13,
    12.4
   ],
   [
    28,
    12.4
   ]
  ],
  "player": [
   2,
   14
  ],
  "goal": [
   36,
   14
  ],
  "trap": {
   "type": "reversing_platform",
   "name": "REVERSING PLATFORM",
   "desc": "halfway across it reverses and speeds up",
   "zone": [
    17,
    13,
    6,
    3
   ],
   "arrow": [
    22,
    16.5,
    10,
    16.5
   ]
  }
 },
 {
  "index": 41,
  "world": "frost",
  "num": "4-8",
  "title": "KNOCK KNOCK",
  "hint": "one of these walls is lying",
  "blocks": [
   [
    0,
    39,
    16,
    22
   ],
   [
    14,
    15,
    5,
    15
   ],
   [
    26,
    27,
    5,
    15
   ]
  ],
  "spikes": [
   [
    30,
    31,
    16
   ]
  ],
  "pickups": [
   [
    14.5,
    3.4
   ],
   [
    21,
    14.5
   ],
   [
    26.5,
    3.4
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   36,
   16
  ],
  "trap": {
   "type": "fake_wall",
   "name": "FAKE WALL",
   "desc": "the first wall breaks into spikes. the second is the way",
   "zone": [
    13,
    5,
    7,
    11
   ],
   "ghostSpikes": [
    [
     16,
     19,
     16
    ]
   ]
  }
 },
 {
  "index": 42,
  "world": "frost",
  "num": "4-9",
  "title": "AVALANCHE",
  "hint": "listen for the rumble",
  "blocks": [
   [
    0,
    10,
    16,
    22
   ],
   [
    10.5,
    19.5,
    14,
    22
   ],
   [
    20.0,
    29.0,
    12,
    22
   ],
   [
    29.5,
    37.5,
    10,
    22
   ]
  ],
  "plats": [
   [
    5,
    7,
    11
   ],
   [
    14.5,
    16.5,
    9
   ]
  ],
  "pickups": [
   [
    6,
    9.4
   ],
   [
    15.5,
    7.4
   ],
   [
    25.0,
    10
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   34.5,
   10
  ],
  "trap": {
   "type": "avalanche",
   "name": "AVALANCHE",
   "desc": "snow pours down from the top right",
   "zone": [
    20.0,
    2,
    19,
    8
   ],
   "arrow": [
    36.5,
    3.5,
    22.0,
    9.5
   ],
   "ghostOrbs": [
    [
     34.5,
     5,
     32
    ],
    [
     30.5,
     6.5,
     26
    ],
    [
     27.0,
     8,
     20
    ]
   ]
  }
 },
 {
  "index": 43,
  "world": "frost",
  "num": "4-10",
  "title": "CHILL OUT",
  "hint": "keep moving",
  "blocks": [
   [
    0,
    39,
    15,
    22
   ]
  ],
  "plats": [
   [
    7,
    10,
    11
   ],
   [
    14,
    17,
    8
   ],
   [
    21,
    24,
    11
   ],
   [
    28,
    31,
    8
   ]
  ],
  "spikes": [
   [
    11,
    13,
    15
   ],
   [
    18,
    20,
    15
   ],
   [
    25,
    27,
    15
   ]
  ],
  "pickups": [
   [
    8.5,
    9.4
   ],
   [
    15.5,
    6.4
   ],
   [
    29.5,
    6.4
   ]
  ],
  "player": [
   2,
   15
  ],
  "goal": [
   37,
   15
  ],
  "trap": {
   "type": "freeze_timer",
   "name": "FREEZE TIMER",
   "desc": "stand still for 2 seconds and you freeze solid",
   "zone": [
    0,
    13,
    40,
    3
   ],
   "params": {
    "stillSeconds": 2
   }
  }
 },
 {
  "index": 44,
  "world": "frost",
  "num": "4-11",
  "boss": true,
  "title": "ICE CRUSHER",
  "hint": "the room is shrinking",
  "blocks": [
   [
    0,
    39,
    16,
    22
   ]
  ],
  "ceil": [
   [
    14,
    39,
    0,
    2
   ]
  ],
  "plats": [
   [
    8,
    11,
    11
   ],
   [
    18,
    21,
    8
   ],
   [
    28,
    31,
    11
   ]
  ],
  "pickups": [
   [
    9.5,
    9.4
   ],
   [
    19.5,
    6.4
   ],
   [
    29.5,
    9.4
   ]
  ],
  "player": [
   2,
   16
  ],
  "goal": [
   37,
   16
  ],
  "trap": {
   "type": "ice_crusher",
   "name": "ICE CRUSHER",
   "desc": "ice walls close in from both edges",
   "zone": [
    0,
    7,
    40,
    9
   ],
   "arrow": [
    1,
    12,
    7,
    12
   ],
   "ghostBlocks": [
    [
     0,
     1,
     7,
     15
    ],
    [
     38,
     39,
     7,
     15
    ]
   ]
  }
 },
 {
  "index": "?",
  "world": "void",
  "num": "?",
  "title": "UP IS A BAD IDEA",
  "hint": "gravity has been reversed",
  "flipped": true,
  "ceil": [
   [
    0,
    12,
    0,
    6
   ],
   [
    16,
    27,
    0,
    5
   ],
   [
    31,
    39,
    0,
    7
   ]
  ],
  "spikesDown": [
   [
    19,
    21,
    6
   ]
  ],
  "ceilPlat": [
   [
    13,
    15,
    9
   ],
   [
    28,
    30,
    9
   ]
  ],
  "floorSpikes": true,
  "pickups": [
   [
    14,
    10.7
   ],
   [
    29,
    10.7
   ],
   [
    22,
    8
   ]
  ],
  "goal": [
   36,
   8
  ],
  "player": [
   3,
   7
  ],
  "trap": {
   "type": "gravity_flip",
   "name": "GRAVITY FLIP",
   "desc": "this zone flips gravity back mid-jump",
   "zone": [
    17,
    7,
    9,
    5
   ],
   "arrow": [
    21.5,
    8,
    21.5,
    11.5
   ]
  }
 }
];

export const BONUS_LEVELS_DATA = [
 {
  "id": "long-1",
  "num": "L-1",
  "world": "dusk",
  "title": "THE LONG WAY ROUND",
  "hint": "four screens. four bad ideas.",
  "size": {
   "cols": 160,
   "rows": 22.5
  },
  "camera": "horizontal",
  "screens": 4,
  "blocks": [
   [
    0,
    14,
    15,
    22
   ],
   [
    14.5,
    26.5,
    13,
    22
   ],
   [
    30.5,
    41.5,
    15,
    22
   ],
   [
    54.5,
    62.5,
    12,
    22
   ],
   [
    76.5,
    91.5,
    14,
    22
   ],
   [
    105.5,
    131.5,
    14,
    22
   ],
   [
    135.5,
    143.5,
    14,
    22
   ],
   [
    144.5,
    150.5,
    9,
    22
   ]
  ],
  "ceil": [
   [
    56.5,
    62.5,
    0,
    6
   ],
   [
    82.5,
    84.5,
    0,
    9
   ]
  ],
  "plats": [
   [
    18.5,
    20.5,
    9
   ],
   [
    92.5,
    94.5,
    11
   ],
   [
    95.5,
    97.5,
    8
   ],
   [
    100.5,
    102.5,
    11
   ]
  ],
  "crumble": [
   [
    42.5,
    53.5,
    15
   ]
  ],
  "moving": [
   {
    "c": 64.5,
    "r": 12,
    "t": [
     63.5,
     75.5
    ],
    "dir": "h"
   }
  ],
  "spikes": [
   [
    15,
    17,
    22
   ],
   [
    27.5,
    29.5,
    22
   ],
   [
    42.5,
    53.5,
    22
   ],
   [
    63.5,
    75.5,
    22
   ],
   [
    89.5,
    91.5,
    14
   ],
   [
    92.5,
    104.5,
    22
   ],
   [
    132.5,
    134.5,
    22
   ]
  ],
  "checkpoints": [
   [
    36.5,
    15
   ],
   [
    78.5,
    14
   ],
   [
    109.5,
    14
   ]
  ],
  "pickups": [
   [
    19.5,
    7.4
   ],
   [
    69.0,
    9.6
   ],
   [
    96.5,
    6.4
   ]
  ],
  "player": [
   3,
   15
  ],
  "goal": [
   139.5,
   14
  ],
  "traps": [
   {
    "type": "popup_spikes",
    "name": "POP-UP SPIKES",
    "desc": "section 1: spikes shoot up as you land",
    "zone": [
     22.5,
     11,
     4,
     2
    ],
    "ghostSpikes": [
     [
      22.5,
      25.5,
      13
     ]
    ]
   },
   {
    "type": "falling_ceiling",
    "name": "FALLING CEILING",
    "desc": "section 2: the slab drops right after the checkpoint",
    "zone": [
     56.5,
     7,
     7,
     5
    ],
    "arrow": [
     59.5,
     7.4,
     59.5,
     10.6
    ],
    "ghostBlocks": [
     [
      56.5,
      62.5,
      8,
      11
     ]
    ]
   },
   {
    "type": "sliding_wall",
    "name": "SLIDING WALL",
    "desc": "section 3: the pillar shoves you toward the spikes",
    "zone": [
     82.5,
     10,
     4,
     4
    ],
    "arrow": [
     84.0,
     12,
     89.0,
     12
    ],
    "ghostBlocks": [
     [
      86.5,
      88.5,
      10,
      13
     ]
    ]
   },
   {
    "type": "runaway_door",
    "name": "RUNAWAY DOOR",
    "desc": "section 4: the door escapes up to the high ledge",
    "zone": [
     135.5,
     11,
     9,
     3
    ],
    "arrow": [
     140.5,
     10.5,
     147.0,
     5.5
    ],
    "ghostGoal": [
     147.5,
     9
    ]
   }
  ]
 },
 {
  "id": "vertical-1",
  "num": "V-1",
  "world": "ember",
  "title": "THE CHIMNEY",
  "hint": "up is the only way out. the lava agrees.",
  "size": {
   "cols": 40,
   "rows": 90
  },
  "camera": "vertical",
  "screens": 4,
  "blocks": [
   [
    0,
    1,
    0,
    89
   ],
   [
    38,
    39,
    0,
    89
   ],
   [
    2,
    37,
    86,
    87
   ],
   [
    2,
    9,
    66,
    67
   ],
   [
    30,
    37,
    45,
    46
   ],
   [
    2,
    9,
    22,
    23
   ],
   [
    24,
    37,
    5,
    6
   ]
  ],
  "ceil": [
   [
    2,
    37,
    0,
    1
   ]
  ],
  "spikesDown": [
   [
    16,
    30,
    2
   ]
  ],
  "plats": [
   [
    22,
    25,
    77
   ],
   [
    14.0,
    21.5,
    82
   ],
   [
    10.5,
    18.0,
    78
   ],
   [
    7.0,
    14.5,
    74
   ],
   [
    3.6,
    11.0,
    70
   ],
   [
    3.5,
    7.6,
    66
   ],
   [
    3.5,
    11.0,
    62
   ],
   [
    7.0,
    18.0,
    58
   ],
   [
    14.0,
    21.4,
    54
   ],
   [
    17.4,
    28.4,
    50
   ],
   [
    24.4,
    31.9,
    46
   ],
   [
    27.9,
    35.5,
    45
   ],
   [
    28.0,
    35.5,
    41
   ],
   [
    21.0,
    32.0,
    37
   ],
   [
    17.6,
    25.0,
    33
   ],
   [
    10.6,
    21.6,
    29
   ],
   [
    7.1,
    14.6,
    25
   ],
   [
    3.5,
    11.1,
    22
   ],
   [
    3.5,
    11.0,
    18
   ],
   [
    7.0,
    18.0,
    14
   ],
   [
    14.0,
    21.4,
    10
   ],
   [
    17.4,
    28.4,
    6
   ],
   [
    24.4,
    32.5,
    5
   ]
  ],
  "moving": [
   {
    "c": 21,
    "r": 40,
    "t": [
     26,
     42
    ],
    "dir": "v"
   }
  ],
  "pools": [
   [
    2,
    37,
    88
   ]
  ],
  "checkpoints": [
   [
    4,
    66
   ],
   [
    33,
    45
   ],
   [
    4,
    22
   ]
  ],
  "pickups": [
   [
    9.0,
    72.4
   ],
   [
    23.0,
    35.4
   ],
   [
    16.0,
    11.4
   ]
  ],
  "player": [
   5,
   86
  ],
  "goal": [
   33,
   5
  ],
  "traps": [
   {
    "type": "rising_lava_global",
    "name": "RISING LAVA",
    "desc": "starts when you leave the floor. 1 tile every 1.5s. On respawn at a checkpoint, lava resets to 8 rows below that checkpoint",
    "zone": [
     2,
     80,
     36,
     8
    ],
    "arrow": [
     36,
     86.5,
     36,
     81
    ],
    "params": {
     "secondsPerTile": 1.5,
     "resetRowsBelowCheckpoint": 8
    }
   },
   {
    "type": "false_step",
    "name": "FALSE STEP",
    "desc": "screen 4: the platform at cols 22-25 row 77 is fake. you fall through",
    "zone": [
     22,
     75,
     4,
     3
    ],
    "arrow": [
     23.5,
     77.6,
     23.5,
     84
    ]
   },
   {
    "type": "wall_flames",
    "name": "WALL FLAMES",
    "desc": "screen 3: flames burst out of the right wall across row 56-57",
    "zone": [
     26,
     55,
     12,
     3
    ],
    "arrow": [
     37.5,
     56.5,
     27,
     56.5
    ],
    "ghostOrbs": [
     [
      34,
      56.5,
      30
     ],
     [
      30.5,
      56.5,
      24
     ]
    ]
   },
   {
    "type": "freefall_elevator",
    "name": "FREE-FALL ELEVATOR",
    "desc": "screen 2: when the elevator reaches its top it drops straight down fast",
    "zone": [
     20,
     25,
     6,
     4
    ],
    "arrow": [
     25.5,
     27,
     25.5,
     40
    ]
   },
   {
    "type": "spiked_ceiling_drop",
    "name": "SPIKED CEILING",
    "desc": "screen 1: the ceiling drops 2 tiles as you reach the exit ledge",
    "zone": [
     16,
     2,
     15,
     3
    ],
    "arrow": [
     31.5,
     2.6,
     31.5,
     4.6
    ],
    "ghostBlocks": [
     [
      16,
      30,
      3,
      3
     ]
    ]
   }
  ]
 }
];
