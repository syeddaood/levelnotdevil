// Test stages for trap kinds that no story stage uses yet (shadow, swap blocks, spike wall, runaway shard).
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
  }
};
