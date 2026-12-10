// Test stages for trap kinds that no story stage uses yet (shadow, swap blocks, spike wall, runaway shard,
// and the twenty newer traps).
// scripts/retro-check.mjs runs them like story stages: the route wins and collects the shard, every careless run
// dies, every jump window is wide enough. Not shown to players.
const box = (cols = 40, extra = []) => [[0, 0, cols - 1, 1], [0, 2, 0, 14], [cols - 1, 2, cols - 1, 14], [0, 15, cols - 1, 21], ...extra];
const base = (o) => ({ id: o.id, title: o.title, hint: '', door: 'TEST', world: o.world || 'dusk', vertical: false, cols: o.cols || 40, rows: 22,
  solids: box(o.cols || 40, o.solidsAdd || []), holes: o.holes || [], spikes: o.spikes || [], traps: o.traps || [], checkpoints: [], player: [2, 14], goal: o.goal || [36, 14] });
const pit = (c0, c1) => ({ holes: [[c0, 15, c1, 16]], spikes: Array.from({ length: c1 - c0 + 1 }, (_, i) => [c0 + i, 16, 'up']) });

export const TRAP_TESTS = {
  // SHADOW: wakes up as you pass col 8 and replays you 1 s behind. Grab the high shard with a running jump and
  // jump the pit without stopping; stopping under the shard, or before the pit, lets your shadow catch you.
  shadow: {
    def: base({ id: 'T-SH', title: 'SHADOW', ...pit(20, 21), traps: [
      { id: 'sh', kind: 'shadow', lag: 1, trig: { when: 'enter', zone: [8, 8, 1, 7] } },
      { id: 's1', kind: 'shard', at: [12, 12] }] }),
    solution: [[0, 'R'], ['x>=10.6', 'RJ'], ['+0.3', 'R'], ['x>=18.6', 'RJ'], ['+0.3', 'R']],
    naive: [
      [[0, 'R'], ['x>=10.6', 'RJ'], ['+0.3', 'R'], ['x>=17', ''], ['+1.2', 'R'], ['x>=18.6', 'RJ'], ['+0.3', 'R']],   // stops at the pit to think
      [[0, 'R'], ['x>=11.4', ''], ['+0.4', 'J'], ['+0.6', ''], ['+0.4', 'R'], ['x>=18.6', 'RJ'], ['+0.3', 'R']]        // stops under the shard and jumps straight up
    ]
  },
  // SWAP BLOCKS: B solid after odd jumps, A after even ones. Blocks alternate B, A, B, A over a spike pit.
  swap: {
    def: base({ id: 'T-SW', title: 'SWAP', world: 'dawn', ...pit(11, 32), traps: [
      { id: 'b1', kind: 'swap', rect: [12, 12, 3, 1], set: 'b' }, { id: 'a1', kind: 'swap', rect: [17, 12, 3, 1], set: 'a' },
      { id: 'b2', kind: 'swap', rect: [22, 12, 3, 1], set: 'b' }, { id: 'a2', kind: 'swap', rect: [27, 12, 3, 1], set: 'a' },
      { id: 's1', kind: 'shard', at: [28, 11] }] }),
    solution: [[0, 'R'], ['x>=9.6', 'RJ'], ['+0.3', 'R'], ['x>=13.6', 'RJ'], ['+0.3', 'R'], ['x>=18.7', 'RJ'], ['+0.3', 'R'], ['x>=23.8', 'RJ'], ['+0.3', 'R'], ['x>=28.7', 'RJ'], ['+0.3', 'R']],
    naive: [
      [[0, 'R'], ['x>=5', 'RJ'], ['+0.3', 'R'], ['x>=9.6', 'RJ'], ['+0.3', 'R'], ['x>=13.6', 'RJ'], ['+0.3', 'R'], ['x>=18.7', 'RJ'], ['+0.3', 'R']],  // an idle hop first spoils the count
      [[0, 'R'], ['x>=9.6', 'RJ'], ['+0.3', 'R'], ['ground', ''], ['+0.3', 'J'], ['+0.3', ''], ['ground', 'R'], ['x>=13.6', 'RJ'], ['+0.3', 'R'], ['x>=18.7', 'RJ'], ['+0.3', 'R']]  // hops in place on a block
    ]
  },
  // SPIKE WALL: comes in from the left 1 s after the start at 5.5 tiles/s and stops at col 52. Waiting at the
  // start, or stopping before the pit to line up the jump, lets it catch you.
  wall: {
    def: base({ id: 'T-WA', title: 'WALL', world: 'frost', cols: 60, goal: [56, 14], ...pit(30, 31), traps: [
      { id: 'w', kind: 'wall', col: -1, stop: 52, speed: 5.5, trig: { when: 'now', delay: 1 } },
      { id: 's1', kind: 'shard', at: [40, 14] }] }),
    solution: [[0, 'R'], ['x>=28.6', 'RJ'], ['+0.3', 'R']],
    naive: [
      [[0, ''], ['+2.5', 'R'], ['x>=28.6', 'RJ'], ['+0.3', 'R']],                 // takes a moment at the start
      [[0, 'R'], ['x>=26', ''], ['+3.5', 'R'], ['x>=28.6', 'RJ'], ['+0.3', 'R']]       // stops before the pit to line up the jump
    ]
  },
  // RUNAWAY SHARD: hops from col 14 to col 22 when you get close, right over a floor that drops when you land on it.
  runaway: {
    def: base({ id: 'T-RS', title: 'RUNAWAY', world: 'toxic', traps: [
      { id: 's1', kind: 'shard', at: [14, 13], hops: [[22, 11]] },
      { id: 'f', kind: 'mover', rect: [21, 15, 3, 7], look: 'ground', fall: true, trig: { when: 'land' } }] }),
    solution: [[0, 'R'], ['x>=19.4', 'RJ'], ['+0.3', 'R']],
    naive: [
      [[0, 'R']],                                                               // chases it along the floor
      [[0, 'R'], ['x>=20.6', ''], ['+1', 'R']]                                  // walks onto the spot where it landed
    ]
  },

  // ---- the twenty newer traps ----------------------------------------------------------------
  // PENDULUM BLADE: swings under a low ceiling and sweeps the floor around col 18. Wait for it to pass, then run.
  pendulum: {
    def: base({ id: 'T-PE', title: 'PENDULUM', solidsAdd: [[10, 2, 27, 7]], traps: [{ id: 'p', kind: 'pendulum', at: [18, 8], len: 6, swing: 55, period: 3.2, phase: 0 }] }),
    solution: [[0, 'R'], ['x>=12.6', ''], ['p.x<=16.5', ''], ['p.x>=21.6', 'R']],
    naive: [[[0, 'R']]]                                                          // runs straight under it
  },
  // FIRE BAR: five fireballs turn round a block two tiles above the floor. Wait until the bar has swept past, then run under.
  firebar: {
    def: base({ id: 'T-FB', title: 'FIRE BAR', world: 'ember', solidsAdd: [[18, 12, 18, 12]], traps: [{ id: 'f', kind: 'firebar', at: [18, 12], len: 5, speed: 0.3, phase: 4 }] }),
    solution: [[0, 'R'], ['x>=14', ''], [3.2, 'R']],
    naive: [[[0, 'R']]]                                                          // runs straight into it
  },
  // BOUNCING SAW: bounces between floor and ceiling in the column you have to cross. Go as it rises.
  bouncer: {
    def: base({ id: 'T-BS', title: 'BOUNCER', world: 'toxic', traps: [{ id: 'b', kind: 'bouncer', at: [18, 3], vel: [0, 6] }] }),
    solution: [[0, 'R'], ['x>=14.5', ''], ['b.y>=12.6', ''], ['b.y<=11.6', 'R']],
    naive: [[[0, 'R']]]                                                          // runs straight under it
  },
  // CRAWLER: circles a block that stands over spikes. Climb on only after it has gone round to the underside.
  crawler: {
    def: base({ id: 'T-CR', title: 'CRAWLER', world: 'frost', solidsAdd: [[16, 12, 20, 13]], spikes: [16, 17, 18, 19, 20, 21, 22].map(c => [c, 14, 'up']),
      traps: [{ id: 'c', kind: 'crawler', rect: [16, 12, 5, 2], speed: 4, phase: 10 }] }),
    solution: [[0, 'R'], ['x>=13.4', ''], ['c.y<=12.1', ''], ['c.y>=13.9', 'RJ'], ['+0.25', 'R'], ['x>=19.6', 'RJ'], ['+0.3', 'R']],
    naive: [
      [[0, 'R'], ['x>=13.6', 'RJ'], ['+0.25', 'R'], ['x>=19.6', 'RJ'], ['+0.3', 'R']],   // climbs on without looking
      [[0, 'R']]                                                                 // walks under the block
    ]
  },
  // MORTAR: every bomb is aimed at where you stand when it is fired. Keep moving; stop to line up the pit and one lands on you.
  mortar: {
    def: base({ id: 'T-MO', title: 'MORTAR', world: 'foundry', ...pit(20, 21), goal: [34, 14], traps: [{ id: 'm', kind: 'mortar', at: [37, 14], period: 1.2, flight: 1.0, arc: 6 }] }),
    solution: [[0, 'R'], ['x>=18.6', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R'], ['x>=14', ''], ['+2.6', 'R'], ['x>=18.6', 'RJ'], ['+0.3', 'R']]]   // stops before the pit to think
  },
  // STORM CLOUD: follows you and strikes where it hangs. Keep moving; stand still and it catches up.
  cloud: {
    def: base({ id: 'T-CL', title: 'CLOUD', world: 'storm', ...pit(20, 21), traps: [{ id: 'cl', kind: 'cloud', at: [4, 4], period: 1.7, warn: 0.55, speed: 6 }] }),
    solution: [[0, 'R'], ['x>=18.6', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R'], ['x>=14', ''], ['+2.8', 'R'], ['x>=18.6', 'RJ'], ['+0.3', 'R']]]   // stops before the pit to think
  },
  // SEEKER: sits in your path and comes at you only while you move. Jump it.
  seeker: {
    def: base({ id: 'T-SE', title: 'SEEKER', world: 'echo', traps: [{ id: 's', kind: 'seeker', at: [24, 14], speed: 3.4 }] }),
    solution: [[0, 'R'], ['x>=16.65', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R']], [[0, 'R'], ['x>=10', ''], ['+2', 'R']]]                  // runs into it; waits for it to leave (it never does)
  },
  // COUNTDOWN TILES: a bridge that looks like ground. Each tile is gone 0.9 s after you step on it: do not stop.
  countdown: {
    def: base({ id: 'T-CD', title: 'COUNTDOWN', world: 'dawn', holes: [[14, 15, 25, 21]], traps: [{ id: 'cd', kind: 'countdown', rect: [14, 15, 12, 1], life: 0.9 }] }),
    solution: [[0, 'R']],
    naive: [[[0, 'R'], ['x>=18', ''], ['+1.2', 'R']], [[0, 'R'], ['x>=18', ''], ['+0.1', 'J'], ['+0.3', ''], ['+0.6', 'R']]]   // stops on the bridge; hops in place on it
  },
  // QUICKSAND: you sink while you stand in it and die when your head goes under. Keep hopping.
  sand: {
    def: base({ id: 'T-QS', title: 'QUICKSAND', world: 'mirage', traps: [{ id: 'q', kind: 'sand', rect: [14, 15, 8, 3] }] }),
    solution: [[0, 'R'], ['x>=12', 'RJ'], ...Array.from({ length: 30 }, (_, i) => ['+0.06', i % 2 ? 'RJ' : 'R'])],
    naive: [[[0, 'R']], [[0, 'R'], ['x>=12.6', 'RJ'], ['+0.4', 'R']]]            // wades in; takes one big jump into the middle
  },
  // CONVEYOR: the first belt carries you the way its arrows point. The second one's arrows lie: it carries you back into the spike.
  belt: {
    def: base({ id: 'T-CB', title: 'CONVEYOR', world: 'foundry', spikes: [[14, 14, 'up']], traps: [
      { id: 'b1', kind: 'belt', rect: [6, 15, 8, 1], speed: 5 }, { id: 'b2', kind: 'belt', rect: [15, 15, 8, 1], speed: -6, show: 1 }] }),
    solution: [[0, 'R'], ['x>=11.5', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R']], [[0, 'R'], ['x>=11.5', 'RJ'], ['+0.3', 'R'], ['ground', ''], ['+3', 'R']]]   // runs into the spike; lands on the second belt and lets it carry him
  },
  // SHY BLOCK: solid only while you look away from it. Its near half drops you; land on the far half, past its middle.
  shy: {
    def: base({ id: 'T-SY', title: 'SHY BLOCK', world: 'frost', holes: [[16, 15, 23, 21]], traps: [{ id: 'sh', kind: 'shy', rect: [18, 15, 4, 1] }] }),
    solution: [[0, 'R'], ['x>=14.9', 'RJ'], ['+0.3', 'R'], ['x>=20.6', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R']], [[0, 'R'], ['x>=13', 'RJ'], ['+0.3', 'R']]]              // walks off the edge; lands on the near half, looking at it
  },
  // BUBBLE LIFT: floats over a gap, carries you up to the ledge, then pops. Step off at the top.
  bubble: {
    def: base({ id: 'T-BU', title: 'BUBBLE', world: 'dawn', holes: [[19, 15, 21, 21]], solidsAdd: [[22, 10, 38, 14]], goal: [36, 9],
      traps: [{ id: 'bu', kind: 'bubble', at: [20, 14], rise: 5.3, speed: 3, hold: 0.6, period: 1.5 }] }),
    solution: [[0, 'R'], ['x>=16.8', 'RJ'], ['+0.15', 'R'], ['ground', ''], ['bu.y<=9.3', 'R']],
    naive: [
      [[0, 'R'], ['x>=16.8', 'RJ'], ['+0.15', 'R'], ['ground', '']],             // rides it until it pops
      [[0, 'R']]                                                                 // walks into the gap
    ]
  },
  // SLAM GATE: one gate slams behind you as you enter, the far one is already closing, and the floor between them gives way.
  gate: {
    def: base({ id: 'T-GA', title: 'SLAM GATE', world: 'ember', solidsAdd: [[10, 2, 30, 8]], traps: [
      { id: 'g1', kind: 'gate', rect: [14, 9, 1, 6], speed: 45, trig: { when: 'enter', zone: [16, 9, 1, 6] } },
      { id: 'g2', kind: 'gate', rect: [24, 9, 1, 6], speed: 4, trig: { when: 'enter', zone: [16, 9, 1, 6] } },
      { id: 'f', kind: 'mover', rect: [15, 15, 9, 7], look: 'ground', fall: true, trig: { when: 'enter', zone: [16, 9, 1, 6], delay: 1.8 } }] }),
    solution: [[0, 'R']],
    naive: [[[0, 'R'], ['x>=17', ''], ['+0.8', 'R']]]                            // stops when the gate slams behind him
  },
  // LIAR FLAG: looks like a checkpoint. Reaching it drops the floor it stands on: be in the air when you pass it.
  liarFlag: {
    def: base({ id: 'T-LF', title: 'LIAR FLAG', world: 'toxic', traps: [
      { id: 'flag', kind: 'liarFlag', at: [20, 14] },
      { id: 'f', kind: 'mover', rect: [18, 15, 6, 7], look: 'ground', fall: true, trig: { when: 'now', after: 'flag' } }] }),
    solution: [[0, 'R'], ['x>=19', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R']]]                                                          // runs to the flag
  },
  // KEY AND LOCK: the door stays shut until you hold the key, and the key hops away over a floor that drops. Catch it in the air.
  key: {
    def: base({ id: 'T-KY', title: 'KEY', traps: [
      { id: 'k', kind: 'key', at: [14, 13], hops: [[22, 11]] },
      { id: 'f', kind: 'mover', rect: [21, 15, 3, 7], look: 'ground', fall: true, trig: { when: 'land' } }] }),
    solution: [[0, 'R'], ['x>=19.4', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R']]]                                                          // chases it along the floor
  },
  // DON'T-PRESS BUTTON: the first button opens the wall. The second looks the same and drops the floor: jump it.
  button: {
    def: base({ id: 'T-BT', title: 'BUTTON', world: 'mirage', traps: [
      { id: 'A', kind: 'button', at: [13, 14] }, { id: 'B', kind: 'button', at: [23, 14] },
      { id: 'wall', kind: 'mover', rect: [18, 10, 1, 5], look: 'ground', move: [0, 5], speed: 7, trig: { when: 'now', after: 'A' } },
      { id: 'f', kind: 'mover', rect: [21, 15, 6, 7], look: 'ground', fall: true, trig: { when: 'now', after: 'B' } }] }),
    solution: [[0, 'R'], ['x>=15.5', ''], ['+0.9', 'R'], ['x>=21.3', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R'], ['x>=15.5', ''], ['+0.9', 'R']]]                          // presses the second one too
  },
  // TWIN: a second you on the far side, mirrored. A spike on its side kills you both: jump where nothing is in your way.
  twin: {
    def: base({ id: 'T-TW', title: 'TWIN', world: 'echo', goal: [20, 14], spikes: [[16, 14, 'up'], [30, 14, 'up']], traps: [{ id: 'tw', kind: 'twin', at: [37, 14] }] }),
    solution: [[0, 'R'], ['x>=7.4', 'RJ'], ['+0.3', 'R'], ['x>=14.4', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R'], ['x>=14.4', 'RJ'], ['+0.3', 'R']]]                        // only jumps the spike on his own side
  },
  // BLACKOUT: the lights go out between cols 10 and 30. The spikes inside are ordinary ones.
  dark: {
    def: base({ id: 'T-DK', title: 'BLACKOUT', world: 'toxic', spikes: [[16, 14, 'up'], [24, 14, 'up']], traps: [{ id: 'dk', kind: 'rule', rect: [10, 2, 20, 13], effect: 'dark', trig: { when: 'now' } }] }),
    solution: [[0, 'R'], ['x>=14.4', 'RJ'], ['+0.3', 'R'], ['x>=22.4', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R']]]                                                          // runs on in the dark
  },
  // LAG ZONE: inside it your keys arrive 0.33 s late, so press jump about three tiles early.
  lag: {
    def: base({ id: 'T-LG', title: 'LAG ZONE', world: 'echo', spikes: [[20, 14, 'up']], traps: [{ id: 'lg', kind: 'rule', rect: [6, 2, 28, 13], effect: 'lag', value: 0.33, trig: { when: 'now' } }] }),
    solution: [[0, 'R'], ['x>=15.4', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R'], ['x>=18.4', 'RJ'], ['+0.3', 'R']]]                        // presses jump where he normally would
  },
  // GRAVITY WELL: sits in the mouth of a pit and drags you toward it. Run and jump without stopping; stand near it and you slide in.
  well: {
    def: base({ id: 'T-GW', title: 'GRAVITY WELL', world: 'storm', holes: [[19, 15, 21, 21]], traps: [{ id: 'w', kind: 'well', at: [20, 15], radius: 5.5, pull: 140 }] }),
    solution: [[0, 'R'], ['x>=18.05', 'RJ'], ['+0.3', 'R']],
    naive: [[[0, 'R'], ['x>=15.5', ''], ['+3', 'R']]]                            // stops near the edge to think
  }
};
