// Stage builder: players make their own stage from the retro tiles and every
// trap the story stages use, play-test it, keep it in this browser, and share
// it as a code or link.
//
// The editor draws on the main game canvas with the game's own renderer
// (draw.js drawStagePreview), so a stage looks in the editor exactly as it will
// in play. Traps are marked with dashed outlines that only the builder shows.
// A stage is saved in the same JSON format as the story stages (js/retro/levels.js)
// and runs on the same engine via meta.custom (see play.js retroLoad).
//
// A stage can only be shared once its maker has cleared it, so every shared
// stage is winnable.

import { Engine as E } from './engine.js';
import { K, retroAutoplayScript } from './play.js';
import { drawStagePreview } from './draw.js';
import { meta, player, world } from '../state.js';
import { getTheme } from '../theme.js';
import { ctx, showMsg, hideMsg } from '../ui.js';
import { W, H } from '../config.js';
import { resetPlayer } from '../world.js';
import { showTitleScreen, hideTitleScreen } from '../titleScreen.js';

const T = E.T;
const ROWS = 22;
const STORE = 'til-builder-v1';
const WORLDS = [['dusk', 'DUSK'], ['ember', 'EMBER'], ['toxic', 'TOXIC'], ['frost', 'FROST'], ['dawn', 'DAWN'], ['mirage', 'MIRAGE'], ['echo', 'ECHO'], ['storm', 'STORM'], ['foundry', 'FOUNDRY'], ['clockwork', 'CLOCKWORK'], ['marsh', 'MARSH'], ['cavern', 'CAVERN'], ['labyrinth', 'LABYRINTH'], ['carnival', 'CARNIVAL'], ['orchard', 'ORCHARD'], ['harbor', 'HARBOR'], ['museum', 'MUSEUM'], ['library', 'LIBRARY'], ['void', 'VOID']];
const WIDTHS = [40, 60, 80];
const TOP = 46, BOTTOM = 124;                     // toolbar heights, in canvas px (of 540)
const MAX_STAGES = 30;

// ---- the stage being edited ---------------------------------------------------

function blankDoc(cols = 40) {
  const d = {
    key: 'S' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
    name: 'MY STAGE', hint: '', world: 'dusk', cols, rows: ROWS,
    grid: new Array(cols * ROWS).fill(0), spikes: {}, traps: [], checkpoints: [],
    player: [2, 14], goal: [cols - 4, 14], verified: false, n: 0
  };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < cols; c++)
    if (r < 2 || r >= 15 || c === 0 || c === cols - 1) d.grid[r * cols + c] = 1;
  return d;
}

const solid = (d, c, r) => (c < 0 || c >= d.cols || r < 0) ? 1 : (r >= d.rows ? 0 : d.grid[r * d.cols + c]);
const inside = (d, c, r) => c >= 0 && c < d.cols && r >= 0 && r < d.rows;
const clone = o => JSON.parse(JSON.stringify(o));

/** Editor doc -> stage JSON (the format js/retro/levels.js uses). */
function toDef(d) {
  const solids = [];
  for (let r = 0; r < d.rows; r++) {
    let c = 0;
    while (c < d.cols) {
      if (!d.grid[r * d.cols + c]) { c++; continue; }
      const c0 = c; while (c < d.cols && d.grid[r * d.cols + c]) c++;
      solids.push([c0, r, c - 1, r]);
    }
  }
  const spikes = Object.entries(d.spikes).map(([k, dir]) => { const [c, r] = k.split(',').map(Number); return [c, r, dir]; });
  return {
    id: 'custom', title: d.name || 'MY STAGE', hint: d.hint || '', door: '', world: d.world, vertical: false,
    cols: d.cols, rows: d.rows, solids, holes: [], spikes, traps: clone(d.traps), checkpoints: clone(d.checkpoints),
    player: [...d.player], goal: [...d.goal]
  };
}

/** Stage JSON -> editor doc. */
function fromDef(def, key) {
  const d = blankDoc(def.cols);
  d.key = key || d.key; d.name = def.title || 'MY STAGE'; d.hint = def.hint || ''; d.world = def.world || 'dusk';
  d.grid.fill(0);
  for (const s of def.solids) for (let r = s[1]; r <= s[3]; r++) for (let c = s[0]; c <= s[2]; c++) if (inside(d, c, r)) d.grid[r * d.cols + c] = 1;
  for (const h of (def.holes || [])) for (let r = h[1]; r <= h[3]; r++) for (let c = h[0]; c <= h[2]; c++) if (inside(d, c, r)) d.grid[r * d.cols + c] = 0;
  d.spikes = {}; for (const [c, r, dir] of def.spikes) d.spikes[c + ',' + r] = dir;
  d.traps = clone(def.traps); d.checkpoints = clone(def.checkpoints || []);
  d.player = [...def.player]; d.goal = [...def.goal];
  d.n = d.traps.length + 1;
  return d;
}

// ---- share codes -----------------------------------------------------------------
// TIL1.<base64url of deflate-raw JSON>; TIL0. is plain JSON for browsers without CompressionStream.

const KINDS = new Set(['mover', 'collapse', 'popup', 'hblock', 'saw', 'rocket', 'fakeDoor', 'doorRun', 'doorWarp', 'pad', 'portal', 'lava', 'gclock', 'rule', 'shard', 'shadow', 'swap', 'wall',
  'pendulum', 'firebar', 'bouncer', 'crawler', 'mortar', 'cloud', 'seeker', 'well', 'countdown', 'sand', 'belt', 'shy', 'bubble', 'gate', 'liarFlag', 'key', 'button', 'twin']);
const WHENS = new Set(['enter', 'land', 'jump', 'stop', 'now', 'touch', 'bump']);
const EFFECTS = new Set(['mirror', 'ice', 'autojump', 'gravity', 'freeze', 'speed', 'dark', 'lag']);

function b64url(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64url(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, ch => ch.charCodeAt(0)); }
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

export async function encodeStage(def) {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, ...def }));
  if (typeof CompressionStream === 'undefined') return 'TIL0.' + b64url(json);
  return 'TIL1.' + b64url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeStage(code) {
  code = String(code || '').trim();
  const m = code.match(/(TIL[01])\.([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('That is not a stage code.');
  try {
    let bytes = unb64url(m[2]);
    if (m[1] === 'TIL1') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    return sanitize(JSON.parse(new TextDecoder().decode(bytes)));
  } catch (e) { throw new Error('That stage code is broken or cut short.'); }
}

/** A stage from a code is untrusted: keep only known fields with sane numbers. */
function sanitize(def) {
  const num = (v, lo, hi) => { v = Number(v); if (!Number.isFinite(v)) throw new Error('Broken stage code.'); return Math.max(lo, Math.min(hi, v)); };
  const cols = num(def.cols, 20, 120) | 0, rows = num(def.rows, 10, 40) | 0;
  const cell = a => [num(a[0], -2, cols + 2) | 0, num(a[1], -2, rows + 50) | 0];
  const rect = a => [...cell(a), num(a[2], 1, cols) | 0, num(a[3], 1, rows + 2) | 0];
  const out = {
    id: 'custom', title: String(def.title || 'CUSTOM STAGE').slice(0, 24).toUpperCase(), hint: String(def.hint || '').slice(0, 60),
    door: '', world: WORLDS.some(w => w[0] === def.world) ? def.world : 'dusk', vertical: false, cols, rows,
    solids: (def.solids || []).slice(0, 4000).map(s => [num(s[0], 0, cols) | 0, num(s[1], 0, rows) | 0, num(s[2], 0, cols) | 0, num(s[3], 0, rows) | 0]),
    holes: [], spikes: (def.spikes || []).slice(0, 2000).map(s => [...cell(s), ['up', 'down', 'left', 'right'].includes(s[2]) ? s[2] : 'up']),
    traps: [], checkpoints: (def.checkpoints || []).slice(0, 5).map(cell), player: cell(def.player || [2, 14]), goal: cell(def.goal || [cols - 4, 14])
  };
  for (const t of (def.traps || []).slice(0, 80)) {
    if (!KINDS.has(t.kind)) continue;
    const o = { id: String(t.id || 't').slice(0, 12), kind: t.kind };
    for (const k of ['rect']) if (t[k]) o[k] = rect(t[k]);
    for (const k of ['at', 'a', 'b', 'to']) if (t[k]) o[k] = cell(t[k]);
    if (t.path) o.path = t.path.slice(0, 8).map(cell);
    if (t.move) o.move = [num(t.move[0], -cols, cols), num(t.move[1], -rows, rows)];
    if (t.period) o.period = typeof t.period === 'number' ? num(t.period, 0.5, 10) : [num(t.period[0], 0.1, 5), num(t.period[1], 0.1, 5)];
    if ((t.kind === 'shard' || t.kind === 'key') && Array.isArray(t.hops)) o.hops = t.hops.slice(0, 4).map(cell);
    if (Array.isArray(t.vel)) o.vel = [num(t.vel[0], -14, 14), num(t.vel[1], -14, 14)];
    if (t.swing != null) o.swing = num(t.swing, 10, 85);
    if (t.pull != null) o.pull = num(t.pull, 20, 400);
    if (t.kind === 'swap') o.set = t.set === 'b' ? 'b' : 'a';
    for (const k of ['speed', 'backSpeed', 'back', 'cycle', 'thenFall', 'rate', 'power', 'burst', 'phase', 'row', 'stop', 'value', 'times', 'dir', 'lag', 'lasts', 'col',
      'len', 'flight', 'arc', 'warn', 'life', 'show', 'rise', 'hold', 'radius'])
      if (t[k] != null && typeof t[k] !== 'string') o[k] = num(t[k], -60, 60);
    if (typeof t.dir === 'string') o.dir = ['up', 'down', 'left', 'right'].includes(t.dir) ? t.dir : 'up';
    for (const k of ['fall', 'drop', 'reverse', 'nozzle', 'mimic', 'aim']) if (t[k]) o[k] = true;
    if (t.look) o.look = t.look === 'ceiling' ? 'ceiling' : 'ground';
    if (t.style === 'flame') o.style = 'flame';
    if (t.kind === 'rule') { if (!EFFECTS.has(t.effect)) continue; o.effect = t.effect; }
    if (t.kind === 'lava') o.row = num(t.row, 0, rows + 50);
    const g = t.trig || {};
    o.trig = { when: WHENS.has(g.when) ? g.when : (['key', 'button', 'liarFlag'].includes(t.kind) ? 'touch' : 'now') };   // those three wait to be touched
    if (g.zone) o.trig.zone = rect(g.zone);
    if (g.delay) o.trig.delay = num(g.delay, 0, 30);
    if (g.stop) o.trig.stop = num(g.stop, 0.1, 10);
    if (typeof g.after === 'string') o.trig.after = g.after.slice(0, 12);   // fires only after that trap (a button, a liar flag)
    out.traps.push(o);
  }
  E.build(clone(out));          // throws on anything the engine can't load
  return out;
}

// ---- saved stages (this browser) -------------------------------------------------------

function loadStore() {
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && Array.isArray(s.stages)) return s; } catch (e) { /* fresh */ }
  return { stages: [], last: null };
}
function saveStore(st) { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch (e) { toast('Could not save: browser storage is full or off.'); } }
function saveDoc() {
  const st = loadStore(); const d = B.doc;
  const rec = { key: d.key, name: d.name, world: d.world, verified: d.verified, updated: Date.now(), def: toDef(d) };
  const i = st.stages.findIndex(s => s.key === d.key);
  if (i >= 0) st.stages[i] = rec; else st.stages.unshift(rec);
  st.stages = st.stages.slice(0, MAX_STAGES); st.last = d.key;
  saveStore(st);
}
function loadDoc(key) {
  const rec = loadStore().stages.find(s => s.key === key);
  if (!rec) return null;
  const d = fromDef(rec.def, rec.key); d.verified = !!rec.verified; return d;
}

// ---- tools -------------------------------------------------------------------------------

const zoneAbove = (c, r, w) => { const zr = Math.max(0, r - 7); return [Math.max(0, c), zr, w, Math.max(1, r - zr)]; };
function floorRow(d, c, r) { for (let y = r; y < d.rows; y++) if (solid(d, c, y)) return y; return d.rows; }
function extendDown(d, c, r, w, h) {
  const full = y => { for (let i = 0; i < w; i++) if (!solid(d, c + i, y)) return false; return true; };
  while (r + h < d.rows && full(r + h)) h++;
  return h;
}
function anySolid(d, c, r, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (solid(d, c + i, r + j)) return true; return false; }
function airDir(d, c, r) {
  if (solid(d, c, r + 1)) return 'up';
  if (solid(d, c, r - 1)) return 'down';
  if (solid(d, c - 1, r)) return 'right';
  if (solid(d, c + 1, r)) return 'left';
  return 'up';
}

// place: paint (drag over cells), cell (click), rect (drag a box), two (two clicks)
// hidden: the trap looks like nothing / plain ground until it fires (the builder marks it)
const TOOLS = {
  select:   { label: 'SELECT', place: 'cell', tip: 'Click a trap to change its settings or trigger area.' },
  ground:   { label: 'GROUND', place: 'paint', tip: 'Drag to paint ground. Start on ground to erase instead.' },
  erase:    { label: 'ERASE', place: 'paint', tip: 'Drag to remove ground, spikes, traps, shards and flags.' },
  spikes:   { label: 'SPIKES', place: 'paint', tip: 'Visible spikes. They point away from the ground next to them.' },
  start:    { label: 'START', place: 'cell', tip: 'Where the player starts.' },
  door:     { label: 'DOOR', place: 'cell', tip: 'The exit door.' },
  shard:    { label: 'SHARD', place: 'cell', tip: 'Up to 3 optional shards.' },
  flag:     { label: 'CHECKPOINT', place: 'cell', tip: 'Respawn flag (up to 3).' },

  fall:     { label: 'FALLING FLOOR', place: 'rect', hidden: 1, tip: 'Drag over ground. It drops away when you walk on it.' },
  collapse: { label: 'CRUMBLING RUN', place: 'rect', hidden: 1, tip: 'Drag over a long stretch of ground. It falls column by column behind you.' },
  slide:    { label: 'SLIDING FLOOR', place: 'rect', hidden: 1, tip: 'Drag over ground. It slides away just before you reach it.' },
  rise:     { label: 'TRAITOR LIFT', place: 'rect', hidden: 1, tip: 'Drag a platform. It lifts you when you land, then drops.' },
  crusher:  { label: 'CRUSHER', place: 'rect', hidden: 1, tip: 'Drag over the ceiling. It slams down when you pass under.' },
  hblock:   { label: 'HIDDEN BLOCK', place: 'rect', hidden: 1, tip: 'Drag in the air. Invisible until you bonk your head on it.' },

  popup:    { label: 'POP-UP SPIKES', place: 'rect', hidden: 1, tip: 'Drag along the floor. Spikes shoot up when you get close.' },
  hide:     { label: 'SHY SPIKES', place: 'rect', hidden: 0, tip: 'Visible spikes that sink when you get close, then come back.' },
  saw:      { label: 'ROLLING SAW', place: 'cell', hidden: 1, tip: 'Click next to a wall. A saw rolls out when you walk by.' },
  ball:     { label: 'FALLING SPIKE BALL', place: 'cell', hidden: 1, tip: 'Click under the ceiling. It drops when you come near.' },
  burst:    { label: 'FLAME TRAP', place: 'cell', hidden: 1, tip: 'Click on the floor. Fire bursts up when you walk over it.' },
  rocket:   { label: 'ROCKET', place: 'cell', hidden: 1, tip: 'Click next to a wall. A rocket flies out at body height when you walk by. Jump it.' },
  diver:    { label: 'DIVING ROCKET', place: 'cell', hidden: 1, tip: 'Click under the ceiling. It dives where the player is heading. Stop to dodge it.' },
  jet:      { label: 'FLAME JET', place: 'cell', hidden: 0, tip: 'Click on the floor. A visible jet that fires on a rhythm.' },

  fakedoor: { label: 'FAKE DOOR', place: 'cell', hidden: 1, tip: 'Looks exactly like the door. It bites.' },
  rundoor:  { label: 'RUNAWAY DOOR', place: 'cell', hidden: 1, tip: 'Click where the door runs to when you get close.' },
  warpdoor: { label: 'TROLL DOOR', place: 'cell', hidden: 1, tip: 'Click where the door sends you the first time you touch it.' },

  pad:      { label: 'SPRING', place: 'cell', hidden: 0, tip: 'A spring pad that throws you up.' },
  mimic:    { label: 'BITING SPRING', place: 'cell', hidden: 1, tip: 'Looks like a spring. It bites.' },
  portal:   { label: 'PORTAL', place: 'two', hidden: 0, tip: 'Click the entrance, then the exit.' },
  lava:     { label: 'RISING LAVA', place: 'cell', hidden: 0, tip: 'Click the row where the lava stops rising.' },
  wall:     { label: 'SPIKE WALL', place: 'cell', hidden: 0, tip: 'Click the column where the wall stops. It slides in from the left 2 s after the start.' },
  shadow:   { label: 'SHADOW', place: 'cell', hidden: 1, tip: 'Click where it wakes up. From then on a copy of you follows 1 s behind. Touching it kills.' },
  swapa:    { label: 'SWAP BLOCK A', place: 'rect', hidden: 0, tip: 'Drag in the air. Solid at the start; every jump swaps A and B.' },
  swapb:    { label: 'SWAP BLOCK B', place: 'rect', hidden: 0, tip: 'Drag in the air. Solid after your first jump, then every other one.' },
  runshard: { label: 'RUNAWAY SHARD', place: 'two', hidden: 0, tip: 'Click the shard, then where it hops to when you get close.' },
  gclock:   { label: 'GRAVITY CLOCK', place: 'cell', hidden: 1, tip: 'Click where it starts. Gravity flips every 2 s after that.' },

  pendulum: { label: 'PENDULUM BLADE', place: 'cell', hidden: 0, tip: 'Click under a ceiling. A blade swings from it on a chain, just above the floor.' },
  firebar:  { label: 'FIRE BAR', place: 'cell', hidden: 0, tip: 'Click a block of ground. A bar of fireballs turns round it.' },
  bouncer:  { label: 'BOUNCING SAW', place: 'cell', hidden: 0, tip: 'Click in the air. A saw that bounces off walls, floor and ceiling.' },
  crawler:  { label: 'CRAWLER', place: 'rect', hidden: 0, tip: 'Drag over a block of ground. A saw crawls round its outline.' },
  mortar:   { label: 'MORTAR', place: 'cell', hidden: 0, tip: 'Click the floor. It lobs bombs at where the player stands. A mark shows where each will land.' },
  cloud:    { label: 'STORM CLOUD', place: 'cell', hidden: 0, tip: 'Click in the sky. It follows the player and strikes straight down every 2 s.' },
  seeker:   { label: 'SEEKER', place: 'cell', hidden: 0, tip: 'Click where it waits. It hunts the player, but only moves while the player moves.' },
  well:     { label: 'GRAVITY WELL', place: 'cell', hidden: 0, tip: 'Click where its core sits. It drags the player toward it. The core kills.' },

  vanish:   { label: 'VANISHING TILES', place: 'rect', hidden: 1, tip: 'Drag over ground. Each tile is gone a moment after you step on it.' },
  sand:     { label: 'QUICKSAND', place: 'rect', hidden: 0, tip: 'Drag over ground. You sink while you stand in it. Hop to stay up.' },
  belt:     { label: 'CONVEYOR', place: 'rect', hidden: 0, tip: 'Drag along the top of the ground. It carries you the way its arrows point.' },
  beltliar: { label: 'LYING CONVEYOR', place: 'rect', hidden: 1, tip: 'Drag along the top of the ground. Its arrows point one way; it carries you the other.' },
  shy:      { label: 'SHY BLOCK', place: 'rect', hidden: 0, tip: 'Drag a block. It is solid only while the player looks away from it.' },
  bubble:   { label: 'BUBBLE LIFT', place: 'cell', hidden: 0, tip: 'Click where it floats. It carries you up when you stand on it, then pops.' },
  gate:     { label: 'SLAM GATE', place: 'cell', hidden: 1, tip: 'Click in a doorway under a ceiling. A gate slams down once you are past it.' },

  liarflag: { label: 'LIAR FLAG', place: 'cell', hidden: 1, tip: 'Click the floor. Looks like a checkpoint flag. Reach it and the floor under it drops.' },
  key:      { label: 'KEY', place: 'cell', hidden: 0, tip: 'The door stays locked until the player picks up every key.' },
  runkey:   { label: 'RUNAWAY KEY', place: 'two', hidden: 0, tip: 'Click the key, then where it hops to when you get close.' },
  button:   { label: 'BUTTON', place: 'two', hidden: 0, tip: 'Click the floor for the button, then click the trap it sets off. That trap waits for the button.' },
  twin:     { label: 'TWIN', place: 'cell', hidden: 0, tip: 'Click where it stands. A second you that copies your moves in mirror. If it dies, you die.' },

  mirror:   { label: 'MIRROR ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. Left and right swap inside it.', effect: 'mirror' },
  ice:      { label: 'ICE ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. Everything is slippery inside it.', effect: 'ice' },
  bounce:   { label: 'BOUNCE ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. You jump nonstop inside it.', effect: 'autojump' },
  upside:   { label: 'UPSIDE-DOWN ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. Gravity points up inside it.', effect: 'gravity' },
  freeze:   { label: 'DON\'T-STOP ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. Stand still for 1 s inside it and you die.', effect: 'freeze', value: 1 },
  turbo:    { label: 'TURBO ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. You run much faster inside it.', effect: 'speed', value: 1.7 },
  dark:     { label: 'BLACKOUT ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. Inside it the player sees only a small circle around themselves.', effect: 'dark' },
  lag:      { label: 'LAG ZONE', place: 'rect', hidden: 1, tip: 'Drag an area. Inside it your keys arrive a third of a second late.', effect: 'lag', value: 0.33 }
};

const GROUPS = [
  ['BUILD', ['select', 'ground', 'erase', 'spikes', 'start', 'door', 'shard', 'flag']],
  ['FLOORS', ['fall', 'collapse', 'slide', 'rise', 'crusher', 'hblock']],
  ['SPIKES & FIRE', ['popup', 'hide', 'saw', 'ball', 'rocket', 'diver', 'burst', 'jet']],
  ['DOORS', ['fakedoor', 'rundoor', 'warpdoor']],
  ['SPRINGS & MORE', ['pad', 'mimic', 'portal', 'lava', 'gclock']],
  ['CHASERS & BLOCKS', ['shadow', 'wall', 'swapa', 'swapb', 'runshard']],
  ['MOVING HAZARDS', ['pendulum', 'firebar', 'bouncer', 'crawler', 'mortar', 'cloud', 'seeker', 'well']],
  ['TRICK FLOORS', ['vanish', 'sand', 'belt', 'beltliar', 'shy', 'bubble', 'gate']],
  ['LIARS', ['liarflag', 'key', 'runkey', 'button', 'twin']],
  ['INVISIBLE ZONES', ['mirror', 'ice', 'bounce', 'upside', 'freeze', 'turbo', 'dark', 'lag']]
];

/** Builds the trap for a tool from a click (a = {c, r}) or a box (a = {c, r, w, h}). Returns a trap or an error string. */
function makeTrap(tool, d, a) {
  const { c, r } = a; let w = a.w || 1, h = a.h || 1;
  const zr = zoneAbove(c, r, w);
  switch (tool) {
    case 'fall':
      if (!anySolid(d, c, r, w, 1)) return 'Drag over the ground.';
      h = extendDown(d, c, r, w, 1);
      return { kind: 'mover', rect: [c, r, w, h], look: 'ground', fall: true, trig: { when: 'enter', zone: zr } };
    case 'collapse':
      if (!anySolid(d, c, r, w, 1)) return 'Drag over the ground.';
      h = extendDown(d, c, r, w, 1);
      return { kind: 'collapse', rect: [c, r, w, h], rate: 7.5, trig: { when: 'enter', zone: zoneAbove(c, r, 1) } };
    case 'slide':
      if (!anySolid(d, c, r, w, 1)) return 'Drag over the ground.';
      h = extendDown(d, c, r, w, 1);
      return { kind: 'mover', rect: [c, r, w, h], look: 'ground', move: [w, 0], speed: 14, trig: { when: 'enter', zone: zoneAbove(Math.max(1, c - 3), r, 2) } };
    case 'rise':
      return { kind: 'mover', rect: [c, r, w, 1], look: 'ground', move: [0, -3], speed: 5, thenFall: 1, trig: { when: 'land' } };
    case 'crusher': {
      let fl = d.rows; for (let i = 0; i < w; i++) fl = Math.min(fl, floorRow(d, c + i, r + h));
      const dy = fl - (r + h);
      if (dy < 2) return 'Leave room under the crusher.';
      return { kind: 'mover', rect: [c, r, w, h], look: 'ceiling', move: [0, dy], speed: 26, back: 0.5, backSpeed: 8, cycle: 0.9,
        trig: { when: 'enter', zone: [Math.max(1, c - 3), r + h, 2, dy] } };
    }
    case 'hblock':
      return { kind: 'hblock', rect: [c, r, w, 1], trig: { when: 'bump' } };
    case 'popup': case 'hide': {
      const dir = airDir(d, c, r);
      const t = { kind: 'popup', rect: [c, r, w, 1], dir, trig: { when: 'enter', zone: [Math.max(1, c - 3), Math.max(0, r - 6), 3, Math.min(7, r + 1)] } };
      if (dir === 'down') t.trig.zone = [Math.max(1, c - 3), r, 3, Math.max(1, floorRow(d, c, r) - r)];
      if (tool === 'hide') { t.reverse = true; t.back = 3; }
      return t;
    }
    case 'saw': {
      let left = 0, right = 0; while (!solid(d, c - left - 1, r)) left++; while (!solid(d, c + right + 1, r)) right++;
      const dir = right >= left ? 1 : -1;
      return { kind: 'saw', at: [c, r], dir, speed: 7, drop: false,
        trig: { when: 'enter', zone: [Math.max(1, Math.min(d.cols - 3, c + dir * 10)), Math.max(0, r - 6), 2, 7] } };
    }
    case 'ball': {
      const fl = floorRow(d, c, r);
      return { kind: 'saw', at: [c, r], dir: 0, speed: 0, drop: true, trig: { when: 'enter', zone: [Math.max(1, c - 3), r, 2, Math.max(1, fl - r)] } };
    }
    case 'rocket': {
      let left = 0, right = 0; while (!solid(d, c - left - 1, r)) left++; while (!solid(d, c + right + 1, r)) right++;
      const dir = right >= left ? 'right' : 'left', sx = dir === 'right' ? 1 : -1;
      return { kind: 'rocket', at: [c, r], dir, speed: 6.5,
        trig: { when: 'enter', zone: [Math.max(1, Math.min(d.cols - 3, c + sx * 14)), Math.max(0, r - 6), 1, 7] } };
    }
    case 'diver': {
      const fl = floorRow(d, c, r);
      return { kind: 'rocket', at: [c, r], dir: 'down', speed: 12, aim: true, trig: { when: 'enter', zone: [Math.max(1, c - 6), Math.max(0, r), 1, Math.max(1, fl - r)] } };
    }
    case 'burst': case 'jet': {
      const down = !solid(d, c, r + 1) && solid(d, c, r - 1);
      const rect = down ? [c, r, 1, 4] : [c, Math.max(0, r - 3), 1, Math.min(4, r + 1)];
      if (tool === 'jet') return { kind: 'popup', rect, dir: down ? 'down' : 'up', style: 'flame', nozzle: true, period: [0.9, 1.1], phase: 0, trig: { when: 'now' } };
      return { kind: 'popup', rect, dir: down ? 'down' : 'up', style: 'flame', burst: 0.8, trig: { when: 'enter', zone: [Math.max(1, c - 2), Math.max(0, r - 6), 1, 7] } };
    }
    case 'fakedoor': return { kind: 'fakeDoor', at: [c, r], trig: { when: 'touch' } };
    case 'rundoor': {
      const [gc, gr] = d.goal;
      return { kind: 'doorRun', path: [[c, r]], speed: 8, trig: { when: 'enter', zone: [Math.max(1, Math.min(d.cols - 3, gc - 6)), Math.max(0, gr - 6), 2, 7] } };
    }
    case 'warpdoor': return { kind: 'doorWarp', to: [c, r], times: 1, trig: { when: 'touch' } };
    case 'pad': return { kind: 'pad', at: [c, r], power: 12 };
    case 'mimic': return { kind: 'pad', at: [c, r], power: 12, mimic: true };
    case 'lava': return { kind: 'lava', row: d.rows + 1, stop: r, speed: 1.6, trig: { when: 'now', delay: 2 } };
    case 'gclock': return { kind: 'gclock', period: 2, trig: { when: 'enter', zone: [c, 0, 1, d.rows] } };
    case 'wall': return { kind: 'wall', col: -1, stop: c, speed: 4, trig: { when: 'now', delay: 2 } };
    case 'shadow': return { kind: 'shadow', lag: 1, trig: { when: 'enter', zone: [c, 0, 1, d.rows] } };
    case 'swapa': case 'swapb':
      if (anySolid(d, c, r, w, h)) return 'Drag in the air, not over ground.';
      return { kind: 'swap', rect: [c, r, w, h], set: tool === 'swapb' ? 'b' : 'a' };
    case 'pendulum': {
      if (solid(d, c, r)) return 'Click in the air under a ceiling.';
      let top = r; while (top > 0 && !solid(d, c, top - 1)) top--;
      const len = Math.min(12, floorRow(d, c, top) - top - 1);
      if (len < 3) return 'Leave more room between the ceiling and the floor.';
      return { kind: 'pendulum', at: [c, top], len, swing: 55, period: 2.8, phase: 0 };
    }
    case 'firebar':
      if (!solid(d, c, r)) return 'Click a block of ground. The bar turns round it.';
      return { kind: 'firebar', at: [c, r], len: 5, speed: 0.3, dir: 1 };
    case 'bouncer':
      if (solid(d, c, r)) return 'Click in the air.';
      return { kind: 'bouncer', at: [c, r], vel: [5, 4] };
    case 'crawler':
      if (!anySolid(d, c, r, w, h)) return 'Drag over a block of ground.';
      return { kind: 'crawler', rect: [c, r, w, h], speed: 4, dir: 1 };
    case 'mortar': {
      const fl = floorRow(d, c, r); if (solid(d, c, r) || fl >= d.rows) return 'Click in the air above a floor.';
      return { kind: 'mortar', at: [c, fl - 1], period: 1.6, flight: 1.1, arc: 6, trig: { when: 'now' } };
    }
    case 'cloud':
      if (solid(d, c, r)) return 'Click in the air.';
      return { kind: 'cloud', at: [c, r], period: 2, warn: 0.6, speed: 5, trig: { when: 'now' } };
    case 'seeker':
      if (solid(d, c, r)) return 'Click in the air.';
      return { kind: 'seeker', at: [c, r], speed: 3.4, trig: { when: 'now' } };
    case 'well': return { kind: 'well', at: [c, r], radius: 5, pull: 140 };
    case 'vanish':
      if (!anySolid(d, c, r, w, 1)) return 'Drag over the ground.';
      return { kind: 'countdown', rect: [c, r, w, h], life: 0.9 };
    case 'sand':
      if (!anySolid(d, c, r, w, 1)) return 'Drag over the ground.';
      return { kind: 'sand', rect: [c, r, w, Math.max(2, h)] };
    case 'belt': case 'beltliar': {
      if (!anySolid(d, c, r, w, 1)) return 'Drag along the top of the ground.';
      if (w < 2) return 'Drag it at least two tiles long.';
      return tool === 'belt' ? { kind: 'belt', rect: [c, r, w, 1], speed: 5 } : { kind: 'belt', rect: [c, r, w, 1], speed: -5, show: 1 };
    }
    case 'shy': return { kind: 'shy', rect: [c, r, w, h] };
    case 'bubble':
      if (solid(d, c, r)) return 'Click in the air.';
      return { kind: 'bubble', at: [c, r], rise: 5, speed: 3, hold: 0.6, period: 1.5 };
    case 'gate': {
      if (solid(d, c, r)) return 'Click in an open doorway.';
      let top = r; while (top > 0 && !solid(d, c, top - 1)) top--;
      const fl = floorRow(d, c, r);
      if (top === 0 || fl >= d.rows) return 'The gate needs a ceiling above it and a floor below.';
      return { kind: 'gate', rect: [c, top, 1, fl - top], speed: 40, trig: { when: 'enter', zone: [Math.min(d.cols - 2, c + 2), top, 1, fl - top] } };
    }
    case 'key': return solid(d, c, r) ? 'Pick an empty cell.' : { kind: 'key', at: [c, r] };
    case 'twin': {
      const fl = floorRow(d, c, r); if (solid(d, c, r) || fl >= d.rows) return 'Click in the air above a floor.';
      return { kind: 'twin', at: [c, fl - 1] };
    }
    default: {
      const tl = TOOLS[tool];
      if (tl && tl.effect) { const t = { kind: 'rule', rect: [c, r, w, h], effect: tl.effect, trig: { when: 'now' } }; if (tl.value) t.value = tl.value; return t; }
    }
  }
  return null;
}

const ONE_PER_STAGE = { lava: 1, gclock: 1, doorRun: 1, doorWarp: 1, wall: 1, shadow: 1, twin: 1 };

/** Cells a trap occupies (for hit-testing and the builder's outlines). */
function trapBoxes(d, t) {
  if (t.rect) return [t.rect];
  if (t.kind === 'portal') return [[...t.a, 1, 1], [...t.b, 1, 1]];
  if (t.kind === 'lava') return [[0, t.stop, d.cols, 1]];
  if (t.kind === 'gclock' || t.kind === 'shadow') return [t.trig.zone];
  if (t.kind === 'wall') return [[t.stop, 0, 1, d.rows]];
  if (t.kind === 'doorRun') return [[...t.path[t.path.length - 1], 1, 1]];
  if (t.kind === 'doorWarp') return [[...t.to, 1, 1]];
  if (t.at) return t.kind === 'fakeDoor' ? [[t.at[0], t.at[1] - 1, 1, 2]] : [[...t.at, 1, 1]];
  return [];
}
const inBox = (b, c, r) => c >= b[0] && c < b[0] + b[2] && r >= b[1] && r < b[1] + b[3];
const LINE_KINDS = { lava: 1, wall: 1, shadow: 1, gclock: 1 };   // shown as a whole row or column, not a body you click
/** The topmost trap or shard whose own body covers the cell, if any. */
const trapAtCell = (d, c, r) => d.traps.slice().reverse().find(t => !LINE_KINDS[t.kind] && trapBoxes(d, t).some(b => inBox(b, c, r)));

function trapLabel(t) {
  const m = { pendulum: 'PENDULUM', firebar: 'FIRE BAR', bouncer: 'BOUNCING SAW', mortar: 'MORTAR', cloud: 'CLOUD', seeker: 'SEEKER', well: 'WELL', countdown: 'VANISHES', sand: 'QUICKSAND', shy: 'SHY', bubble: 'BUBBLE', gate: 'GATE', liarFlag: 'LIAR FLAG', key: t.hops ? 'RUNAWAY KEY' : 'KEY', button: 'BUTTON', twin: 'TWIN',
    fall: 'FALL', collapse: 'CRUMBLE', rule: (t.effect || '').toUpperCase(), hblock: 'BLOCK', fakeDoor: 'FAKE', doorRun: 'RUN TO', doorWarp: 'SENDS TO', pad: t.mimic ? 'BITE' : 'SPRING', portal: 'PORTAL', lava: 'LAVA STOPS', gclock: 'GRAVITY CLOCK', shard: t.hops ? 'RUNAWAY SHARD' : 'SHARD', shadow: 'SHADOW WAKES', wall: 'WALL STOPS' };
  if (t.kind === 'swap') return t.set === 'b' ? 'SWAP B' : 'SWAP A';
  if (t.kind === 'mover') return t.fall ? 'FALL' : t.look === 'ceiling' ? 'CRUSH' : t.thenFall ? 'LIFT' : 'SLIDE';
  if (t.kind === 'popup') return t.style === 'flame' ? (t.burst ? 'FIRE' : 'JET') : t.reverse ? 'SHY' : 'POP';
  if (t.kind === 'saw') return t.drop ? 'BALL' : 'SAW';
  if (t.kind === 'rocket') return t.dir === 'down' ? 'DIVE' : 'ROCKET';
  if (t.kind === 'belt') return t.show && Math.sign(t.show) !== Math.sign(t.speed) ? 'LYING BELT' : 'BELT';
  if (t.kind === 'rule') return { autojump: 'BOUNCE', gravity: 'UPSIDE', speed: 'TURBO', freeze: 'DON\'T STOP', dark: 'BLACKOUT' }[t.effect] || t.effect.toUpperCase();
  return m[t.kind] || t.kind.toUpperCase();
}
const SEEN = { pendulum: 1, firebar: 1, bouncer: 1, crawler: 1, mortar: 1, cloud: 1, seeker: 1, well: 1, sand: 1, shy: 1, bubble: 1, key: 1, button: 1, twin: 1 };   // newer traps the player can see from the start
const isLiarBelt = t => t.kind === 'belt' && !!t.show && Math.sign(t.show) !== Math.sign(t.speed);
const isHidden = t => !(SEEN[t.kind] || (t.kind === 'belt' && !isLiarBelt(t)) || t.kind === 'portal' || t.kind === 'lava' || t.kind === 'wall' || t.kind === 'swap' || t.kind === 'shard' || (t.kind === 'pad' && !t.mimic) || (t.kind === 'popup' && (t.reverse || t.nozzle)));

// Settings shown in the panel for the selected trap: [label, path, min, max, step]
function trapFields(t) {
  const f = [];
  if (t.kind === 'mover' && !t.fall) { f.push(['MOVE ACROSS', 'move.0', -40, 40, 1], ['MOVE DOWN', 'move.1', -20, 20, 1], ['SPEED', 'speed', 1, 40, 1]); if (t.look === 'ceiling') f.push(['PAUSE', 'cycle', 0.2, 5, 0.1]); }
  if (t.kind === 'collapse') f.push(['SPEED', 'rate', 2, 20, 0.5]);
  if (t.kind === 'popup' && t.burst) f.push(['FIRE TIME', 'burst', 0.2, 5, 0.1]);
  if (t.kind === 'popup' && t.period) f.push(['ON (s)', 'period.0', 0.2, 5, 0.1], ['OFF (s)', 'period.1', 0.2, 5, 0.1], ['OFFSET (s)', 'phase', 0, 5, 0.1]);
  if (t.kind === 'popup' && t.reverse) f.push(['BACK AFTER (s)', 'back', 0.5, 20, 0.5]);
  if (t.kind === 'saw' && !t.drop) f.push(['SPEED', 'speed', 2, 20, 1], ['DIRECTION (-1 / 1)', 'dir', -1, 1, 2]);
  if (t.kind === 'doorRun') f.push(['SPEED', 'speed', 2, 30, 1]);
  if (t.kind === 'rocket') f.push(['SPEED', 'speed', 2, 24, 0.5]);
  if (t.kind === 'pad') f.push(['POWER', 'power', 4, 20, 1]);
  if (t.kind === 'lava') f.push(['SPEED', 'speed', 0.4, 6, 0.1], ['START AFTER (s)', 'trig.delay', 0, 30, 0.5]);
  if (t.kind === 'gclock') f.push(['FLIP EVERY (s)', 'period', 0.6, 8, 0.1]);
  if (t.kind === 'wall') f.push(['SPEED', 'speed', 1, 8, 0.1], ['START AFTER (s)', 'trig.delay', 0, 30, 0.5]);
  if (t.kind === 'shadow') f.push(['BEHIND YOU BY (s)', 'lag', 0.4, 3, 0.1]);
  if (t.kind === 'rule' && t.effect === 'freeze') f.push(['STILL FOR (s)', 'value', 0.3, 5, 0.1]);
  if (t.kind === 'rule' && t.effect === 'speed') f.push(['SPEED x', 'value', 0.4, 3, 0.1]);
  if (t.kind === 'rule' && t.effect === 'lag') f.push(['LATE BY (s)', 'value', 0.1, 1, 0.05]);
  if (t.kind === 'pendulum') f.push(['CHAIN LENGTH', 'len', 2, 14, 1], ['SWING (degrees)', 'swing', 20, 80, 5], ['TIME PER SWING (s)', 'period', 1, 6, 0.1], ['OFFSET (s)', 'phase', 0, 6, 0.1]);
  if (t.kind === 'firebar') f.push(['FIREBALLS', 'len', 2, 10, 1], ['TURNS PER SECOND', 'speed', 0.1, 1, 0.05], ['DIRECTION (-1 / 1)', 'dir', -1, 1, 2]);
  if (t.kind === 'bouncer') f.push(['SPEED ACROSS', 'vel.0', -12, 12, 0.5], ['SPEED DOWN', 'vel.1', -12, 12, 0.5]);
  if (t.kind === 'crawler') f.push(['SPEED', 'speed', 1, 12, 0.5], ['DIRECTION (-1 / 1)', 'dir', -1, 1, 2]);
  if (t.kind === 'mortar') f.push(['FIRES EVERY (s)', 'period', 0.6, 6, 0.1], ['FLIGHT TIME (s)', 'flight', 0.5, 3, 0.1]);
  if (t.kind === 'cloud') f.push(['STRIKES EVERY (s)', 'period', 1, 6, 0.1], ['SPEED', 'speed', 1, 8, 0.5]);
  if (t.kind === 'seeker') f.push(['SPEED', 'speed', 1, 8, 0.2]);
  if (t.kind === 'well') f.push(['REACH (tiles)', 'radius', 2, 10, 0.5], ['PULL', 'pull', 40, 300, 10]);
  if (t.kind === 'countdown') f.push(['GONE AFTER (s)', 'life', 0.2, 5, 0.1], ['BACK AFTER (s, 0 = never)', 'back', 0, 20, 0.5]);
  if (t.kind === 'belt') f.push(['SPEED (minus = left)', 'speed', -12, 12, 0.5], ['ARROWS POINT (-1 / 1)', 'show', -1, 1, 2]);
  if (t.kind === 'bubble') f.push(['RISES (tiles)', 'rise', 1, 14, 0.5], ['SPEED', 'speed', 0.5, 8, 0.5], ['POPS AFTER (s)', 'hold', 0, 3, 0.1]);
  if (t.kind === 'gate') f.push(['SPEED', 'speed', 2, 60, 1]);
  return f;
}
function trapWhens(t) {
  if (t.kind === 'mover') return ['enter', 'land', 'jump', 'stop', 'now'];
  if (['collapse', 'popup', 'saw', 'rocket', 'doorRun', 'gclock'].includes(t.kind)) return ['enter', 'jump', 'stop', 'now'];
  if (t.kind === 'lava' || t.kind === 'wall') return ['now', 'enter'];
  if (t.kind === 'shadow' || t.kind === 'gate') return ['enter', 'jump', 'stop', 'now'];
  if (['mortar', 'cloud', 'seeker'].includes(t.kind)) return ['now', 'enter'];
  return [];
}
const WHEN_LABEL = { enter: 'WHEN YOU WALK INTO THE AREA', land: 'WHEN YOU LAND ON IT', jump: 'WHEN YOU JUMP IN THE AREA', stop: 'WHEN YOU STAND STILL IN THE AREA', now: 'AS SOON AS THE STAGE STARTS' };
const getPath = (o, p) => p.split('.').reduce((v, k) => v == null ? v : v[k], o);
function setPath(o, p, val) { const ks = p.split('.'); let v = o; for (let i = 0; i < ks.length - 1; i++) { if (v[ks[i]] == null) v[ks[i]] = {}; v = v[ks[i]]; } v[ks[ks.length - 1]] = val; }

// ---- state ----------------------------------------------------------------------------

const B = {
  open: false, doc: null, S: null, dirty: true, tool: 'ground', group: 0, sel: null,
  camX: 0, view: null, hover: null, drag: null, pending: null, showTraps: true, undo: [], redo: [], toastT: 0, tabbing: false
};
let root, el = {};

export function isBuilderOpen() { return B.open; }

function snapshot() { B.undo.push(JSON.stringify(B.doc)); if (B.undo.length > 60) B.undo.shift(); B.redo = []; }
function changed() { const was = B.doc.verified; B.dirty = true; B.doc.verified = false; saveDoc(); refreshTop(); if (was) refreshList(); }
function undo(redo) {
  const from = redo ? B.redo : B.undo, to = redo ? B.undo : B.redo;
  if (!from.length) return;
  to.push(JSON.stringify(B.doc)); B.doc = JSON.parse(from.pop());
  B.sel = null; B.dirty = true; B.doc.verified = false; saveDoc(); refreshAll();
}

// ---- open / close ------------------------------------------------------------------------

function enterFullscreenShell() {
  document.getElementById('shell')?.classList.add('fullscreen-game');
  window.dispatchEvent(new Event('resize'));
}

export function openBuilder() {
  if (!root) initDom();
  if (!B.doc) { const st = loadStore(); B.doc = (st.last && loadDoc(st.last)) || blankDoc(); }
  document.getElementById('wrap')?.classList.add('on-build');   // before the resize below: fit() checks it
  enterFullscreenShell();
  meta.custom = null; meta.state = 'build'; meta.titleT = 0;
  player.hidden = false; player.dead = false; player.locked = false;
  world.chunks = []; player.particles = [];
  hideMsg();
  root.hidden = false; root.setAttribute('aria-hidden', 'false');
  el.toast.hidden = true; B.toastT = 0; B.pending = null; B.drag = null;
  B.open = true; B.dirty = true; B.tabbing = false;
  saveDoc();
  refreshAll();
}

function closeBuilder() {
  B.open = false;
  if (root) { root.hidden = true; root.setAttribute('aria-hidden', 'true'); }
  document.getElementById('wrap')?.classList.remove('on-build');
  window.dispatchEvent(new Event('resize'));
}

function backToTitle() { closeBuilder(); showTitleScreen(); }

// ---- playing a builder stage ------------------------------------------------------------

/** mode 'test': the maker's run (clearing it unlocks sharing). 'shared': a stage from a code or link. */
export function playCustom(def, mode, key) {
  closeBuilder();
  enterFullscreenShell();
  hideTitleScreen();   // a shared link starts from the title screen: close it, or it keeps the keyboard
  document.getElementById('title-screen')?.setAttribute('hidden', '');
  document.getElementById('wrap')?.classList.remove('on-title', 'on-map');
  meta.custom = {
    def, mode, key,
    lvl: { num: '★', title: def.title || 'CUSTOM STAGE', kicker: mode === 'test' ? 'TEST RUN · ESC FOR MENU' : mode === 'dev' ? 'DEV STAGE · ESC FOR MENU' : 'CUSTOM STAGE · ESC FOR MENU', hint: def.hint || '' }
  };
  meta.checkpoint = null; meta.deathsThisAttempt = 0; meta.vanishT = 0;
  resetPlayer();
}

/** main.js calls this when the player walks through the door of a builder stage. */
export function customCleared() {
  const c = meta.custom;
  if (c.mode === 'test' && B.doc && B.doc.key === c.key) { B.doc.verified = true; saveDoc(); }
  meta.state = 'custom_done'; meta.vanishT = 0;
  showMsg(c.mode === 'test' ? 'CLEARED! YOU CAN SHARE IT NOW' : 'CLEARED!', 999999);
}
/** After the "cleared" pause: back to the builder (test run) or the title screen. */
export function customDoneNext() { hideMsg(); leaveCustomStage(); }

export function leaveCustomStage() {
  const c = meta.custom; meta.custom = null; meta.checkpoint = null;
  player.hidden = false; player.locked = false; player.dead = false;
  world.chunks = []; world.retro = false;
  hideMsg();
  if (c && c.mode === 'test') openBuilder(); else showTitleScreen();
}

/** A shared stage link: #play=<code>. Called once at boot; returns true if it started one. */
export async function openSharedLink() {
  const m = location.hash.match(/^#play=(.+)$/);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  try { const def = await decodeStage(decodeURIComponent(m[1])); playCustom(def, 'shared'); return true; }
  catch (e) { showMsg('THAT STAGE LINK IS BROKEN', 2200); return false; }
}
export function hasSharedLink() { return /^#play=/.test(location.hash); }

// ---- DOM ---------------------------------------------------------------------------------

function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
    else if (k === 'class') n.className = v; else if (v != null) n.setAttribute(k, v);
  }
  for (const k of kids) n.append(k);
  return n;
}

function initDom() {
  root = document.getElementById('builder-screen');
  root.addEventListener('pointerdown', () => { B.tabbing = false; }, true);
  const btn = (label, fn, cls = '') => h('button', { type: 'button', class: 'bld-btn ' + cls, on: { click: e => { e.preventDefault(); fn(); } } }, label);

  el.name = h('input', { class: 'bld-name', maxlength: '24', 'aria-label': 'Stage name', spellcheck: 'false' });
  el.name.addEventListener('input', () => { B.doc.name = el.name.value.toUpperCase(); saveDoc(); refreshList(); });
  el.world = h('select', { class: 'bld-select', 'aria-label': 'World' }, ...WORLDS.map(([id, n]) => h('option', { value: id }, n)));
  el.world.addEventListener('change', () => { snapshot(); B.doc.world = el.world.value; changed(); });
  el.width = h('select', { class: 'bld-select', 'aria-label': 'Stage width' }, ...WIDTHS.map(w => h('option', { value: w }, w + ' WIDE')));
  el.width.addEventListener('change', () => resize(+el.width.value));
  el.list = h('select', { class: 'bld-select bld-list', 'aria-label': 'My stages' });
  el.list.addEventListener('change', () => { const d = loadDoc(el.list.value); if (d) { B.doc = d; B.undo = []; B.redo = []; B.sel = null; B.camX = 0; B.dirty = true; saveDoc(); refreshAll(); } });
  el.verified = h('span', { class: 'bld-badge' });

  const top = h('div', { class: 'bld-top' },
    btn('◀ BACK', backToTitle),
    el.name, el.world, el.width,
    h('span', { class: 'bld-sep' }),
    el.list, btn('NEW', newStage), btn('DELETE', deleteStage),
    h('span', { class: 'bld-sep' }),
    btn('UNDO', () => undo(false)),
    el.eye = btn('HIDE TRAPS', () => { B.showTraps = !B.showTraps; el.eye.textContent = B.showTraps ? 'HIDE TRAPS' : 'SHOW TRAPS'; }),
    h('span', { class: 'bld-grow' }),
    el.verified,
    btn('PLAY A CODE', playCode),
    btn('SHARE', share, 'bld-share'),
    btn('▶ TEST', test, 'bld-play'));

  el.tabs = h('div', { class: 'bld-tabs' });
  GROUPS.forEach(([name], i) => el.tabs.append(h('button', { type: 'button', class: 'bld-tab', on: { click: () => { B.group = i; refreshTray(); } } }, name)));
  el.tools = h('div', { class: 'bld-tools' });
  el.tip = h('div', { class: 'bld-tip' });
  el.scroll = h('div', { class: 'bld-scroll' }, btn('◀', () => scroll(-10)), btn('▶', () => scroll(10)));
  const tray = h('div', { class: 'bld-tray' }, h('div', { class: 'bld-tray-row' }, el.tabs, el.scroll), el.tools, el.tip);

  el.view = h('div', { class: 'bld-view' });
  el.view.addEventListener('pointerdown', onDown);
  el.view.addEventListener('pointermove', onMove);
  el.view.addEventListener('pointerup', onUp);
  el.view.addEventListener('pointercancel', () => { B.drag = null; });
  el.view.addEventListener('pointerleave', () => { B.hover = null; });
  el.view.addEventListener('contextmenu', e => e.preventDefault());
  el.view.addEventListener('wheel', e => { e.preventDefault(); scroll((e.deltaY + e.deltaX) / 40); }, { passive: false });

  el.panel = h('div', { class: 'bld-panel', hidden: '' });
  el.sharePanel = h('div', { class: 'bld-share-panel', hidden: '' });
  el.toast = h('div', { class: 'bld-toast', hidden: '' });

  root.append(top, el.view, tray, el.panel, el.sharePanel, el.toast);
}

function toast(text, ms = 2200) { if (!el.toast) return; el.toast.textContent = text; el.toast.hidden = false; B.toastT = ms; }

function refreshTop() {
  const d = B.doc;
  if (document.activeElement !== el.name) el.name.value = d.name;
  el.world.value = d.world; el.width.value = String(d.cols);
  el.verified.textContent = d.verified ? '✓ CLEARED' : 'NOT CLEARED YET';
  el.verified.classList.toggle('is-ok', d.verified);
}
function refreshList() {
  const st = loadStore();
  el.list.replaceChildren(...st.stages.map(s => h('option', { value: s.key }, (s.name || 'MY STAGE') + (s.verified ? ' ✓' : ''))));
  el.list.value = B.doc.key;
}
function refreshTray() {
  el.tabs.querySelectorAll('.bld-tab').forEach((b, i) => b.classList.toggle('is-on', i === B.group));
  el.tools.replaceChildren(...GROUPS[B.group][1].map(id => h('button', {
    type: 'button', class: 'bld-tool' + (id === B.tool ? ' is-on' : '') + (TOOLS[id].hidden ? ' is-hidden' : ''), title: TOOLS[id].tip,
    on: { click: () => {
      B.tool = id; B.pending = null; refreshTray();
      if (B.tabbing) el.tools.querySelector('.is-on')?.focus();   // refreshTray replaced the button
    } }
  }, TOOLS[id].label)));
  const tl = TOOLS[B.tool];
  el.tip.textContent = (B.pending && B.pending.mode === 'zone') ? 'Drag the area that sets the trap off. Esc to cancel.'
    : (B.pending && B.pending.mode === 'portal') ? 'Now click where the portal comes out.'
    : (B.pending && B.pending.mode === 'runshard') ? 'Now click where the shard hops to.'
    : (B.pending && B.pending.mode === 'runkey') ? 'Now click where the key hops to.'
    : (B.pending && B.pending.mode === 'button') ? 'Now click the trap this button sets off. Esc to cancel.'
    : (tl.hidden ? 'HIDDEN TRAP · ' : '') + tl.tip;
}
function refreshPanel() {
  const t = B.doc.traps.find(t => t.id === B.sel);
  if (!t) { el.panel.hidden = true; return; }
  el.panel.hidden = false;
  const kids = [h('div', { class: 'bld-panel-title' }, trapLabel(t) + (isHidden(t) ? ' · HIDDEN' : ''))];
  const whens = trapWhens(t);
  if (whens.length) {
    const s = h('select', { class: 'bld-select', 'aria-label': 'When it fires' }, ...whens.map(w => h('option', { value: w }, WHEN_LABEL[w])));
    s.value = t.trig.when;
    s.addEventListener('change', () => {
      snapshot(); t.trig.when = s.value;
      if ((s.value === 'enter' || s.value === 'jump' || s.value === 'stop') && !t.trig.zone) { const b = trapBoxes(B.doc, t)[0]; t.trig.zone = zoneAbove(b[0], b[1], b[2]); }
      if (s.value === 'stop' && !t.trig.stop) t.trig.stop = 0.6;
      changed(); refreshPanel();
    });
    kids.push(h('label', { class: 'bld-field' }, h('span', {}, 'FIRES'), s));
    if (['enter', 'jump', 'stop'].includes(t.trig.when))
      kids.push(h('button', { type: 'button', class: 'bld-btn', on: { click: () => { B.pending = { mode: 'zone', id: t.id }; refreshTray(); } } }, 'SET TRIGGER AREA'));
    if (t.kind !== 'lava') kids.push(numField('DELAY (s)', t, 'trig.delay', 0, 10, 0.1));
  }
  for (const [label, path, lo, hi, step] of trapFields(t)) kids.push(numField(label, t, path, lo, hi, step));
  kids.push(h('button', { type: 'button', class: 'bld-btn bld-danger bld-delete', on: { click: () => deleteTrap(t.id) } }, t.kind === 'shard' ? 'DELETE SHARD' : 'DELETE TRAP'));
  el.panel.replaceChildren(...kids);
}
function numField(label, t, path, lo, hi, step) {
  const inp = h('input', { type: 'number', min: lo, max: hi, step, class: 'bld-num' });
  inp.value = getPath(t, path) ?? 0;
  inp.addEventListener('change', () => {
    let v = Number(inp.value); if (!Number.isFinite(v)) v = 0;
    v = Math.max(lo, Math.min(hi, v)); if (path === 'dir' || path === 'show') v = v < 0 ? -1 : 1;
    snapshot(); setPath(t, path, v); inp.value = v; changed();
  });
  return h('label', { class: 'bld-field' }, h('span', {}, label), inp);
}
function refreshAll() {
  world.theme = getTheme(B.doc.world); world.worldId = B.doc.world;
  if (root) {
    const th = world.theme;
    for (const [k, v] of [['sky', 'bg/sky'], ['far', 'bg/far'], ['edge', 'terrain/edge'], ['text', 'ui/text'], ['muted', 'ui/muted'], ['goal', 'actor/goal'], ['hazard', 'actor/hazard'], ['panel', 'ui/panel']])
      root.style.setProperty('--b-' + k, th[v]);
  }
  refreshTop(); refreshList(); refreshTray(); refreshPanel();
  el.sharePanel.hidden = true;
}

// ---- top bar actions ----------------------------------------------------------------------

function newStage() { B.doc = blankDoc(); B.undo = []; B.redo = []; B.sel = null; B.camX = 0; B.dirty = true; saveDoc(); refreshAll(); toast('NEW STAGE'); }
function deleteStage() {
  if (!window.confirm(`Delete "${B.doc.name}"? This can't be undone.`)) return;
  const st = loadStore(); st.stages = st.stages.filter(s => s.key !== B.doc.key); st.last = st.stages[0] ? st.stages[0].key : null; saveStore(st);
  B.doc = (st.last && loadDoc(st.last)) || blankDoc(); B.undo = []; B.redo = []; B.sel = null; B.dirty = true; saveDoc(); refreshAll();
}
function resize(cols) {
  const d = B.doc; if (cols === d.cols) return;
  snapshot();
  const g = new Array(cols * ROWS).fill(0);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < cols; c++) {
    // keep the right wall; a wider stage repeats the column just inside it
    g[r * cols + c] = c === cols - 1 ? 1 : (c < d.cols - 1 ? d.grid[r * d.cols + c] : d.grid[r * d.cols + d.cols - 2]);
  }
  d.grid = g; d.cols = cols;
  const fits = b => b[0] + (b[2] || 1) <= cols - 1;
  d.traps = d.traps.filter(t => trapBoxes(d, t).every(fits));
  for (const k of Object.keys(d.spikes)) if (+k.split(',')[0] >= cols - 1) delete d.spikes[k];
  d.checkpoints = d.checkpoints.filter(fits);
  if (d.goal[0] >= cols - 1) d.goal = [cols - 4, d.goal[1]];
  if (d.player[0] >= cols - 1) d.player = [2, d.player[1]];
  B.sel = null; changed(); refreshPanel();
}
function problems() {
  const d = B.doc;
  if (solid(d, ...d.player)) return 'The start is inside the ground. Move it with START.';
  if (solid(d, ...d.goal)) return 'The door is inside the ground. Move it with DOOR.';
  return null;
}
function test() {
  const p = problems(); if (p) { toast(p, 3000); return; }
  playCustom(toDef(B.doc), 'test', B.doc.key);
}
async function share() {
  if (!B.doc.verified) { toast('Clear your own stage first (▶ TEST), then you can share it.', 3200); return; }
  B.sel = null; refreshPanel(); el.toast.hidden = true;
  const code = await encodeStage(toDef(B.doc));
  const link = location.origin + location.pathname + '#play=' + code;
  const copy = (text, what) => navigator.clipboard?.writeText(text).then(() => toast(what + ' COPIED'), () => toast('Select it and copy it by hand.'));
  const field = v => { const i = h('input', { class: 'bld-code', readonly: '' }); i.value = v; i.addEventListener('focus', () => i.select()); return i; };
  el.sharePanel.replaceChildren(
    h('div', { class: 'bld-panel-title' }, 'SHARE "' + B.doc.name + '"'),
    h('p', {}, 'Send the link. Anyone who opens it plays your stage, traps hidden.'),
    field(link), h('button', { type: 'button', class: 'bld-btn', on: { click: () => copy(link, 'LINK') } }, 'COPY LINK'),
    h('p', {}, 'Or the code, for PLAY A CODE:'),
    field(code), h('button', { type: 'button', class: 'bld-btn', on: { click: () => copy(code, 'CODE') } }, 'COPY CODE'),
    h('button', { type: 'button', class: 'bld-btn', on: { click: () => { el.sharePanel.hidden = true; } } }, 'CLOSE'));
  el.sharePanel.hidden = false;
}
async function playCode() {
  const code = window.prompt('Paste a stage code or link:');
  if (!code) return;
  try { playCustom(await decodeStage(code), 'shared'); } catch (e) { toast(e.message || 'That code is broken.', 3000); }
}

// ---- editing --------------------------------------------------------------------------------

function computeView() {
  const s = (H - TOP - BOTTOM) / (ROWS * T * K);
  const fullW = W / (K * s), w = Math.min(B.doc.cols * T, fullW);
  B.camX = Math.max(0, Math.min(B.doc.cols * T - w, B.camX));
  B.view = { s, x: Math.round((W - w * K * s) / 2), y: TOP, w, h: ROWS * T };
}
function scroll(tiles) { B.camX += tiles * T; computeView(); }

function cellAt(e) {
  const r = root.getBoundingClientRect();
  const px = (e.clientX - r.left) * W / r.width, py = (e.clientY - r.top) * H / r.height;
  const v = B.view, ax = (px - v.x) / (K * v.s) + B.camX, ay = (py - v.y) / (K * v.s);
  return [Math.floor(ax / T), Math.floor(ay / T)];
}

function onDown(e) {
  e.preventDefault(); el.view.setPointerCapture?.(e.pointerId);
  el.sharePanel.hidden = true;
  const [c, r] = cellAt(e); if (!inside(B.doc, c, r)) return;
  const right = e.button === 2;
  if (B.pending && B.pending.mode === 'zone') { B.drag = { c0: c, r0: r, c, r, zone: true }; return; }
  const tl = TOOLS[B.tool];
  if (tl.place === 'paint' || right) {
    snapshot();
    const tool = right ? 'erase' : B.tool;
    const mode = tool === 'ground' ? (solid(B.doc, c, r) ? 'erase' : 'paint') : tool === 'spikes' ? (B.doc.spikes[c + ',' + r] ? 'erase' : 'paint') : 'erase';
    B.drag = { paint: tool, mode, last: null };
    paintAt(c, r);
    return;
  }
  B.drag = { c0: c, r0: r, c, r };
}
function onMove(e) {
  const [c, r] = cellAt(e);
  B.hover = inside(B.doc, c, r) ? [c, r] : null;
  if (!B.drag) return;
  const cc = Math.max(0, Math.min(B.doc.cols - 1, c)), rr = Math.max(0, Math.min(ROWS - 1, r));
  if (B.drag.paint) paintAt(cc, rr); else { B.drag.c = cc; B.drag.r = rr; }
}
function onUp() {
  const dr = B.drag; B.drag = null; if (!dr) return;
  if (dr.paint) { B.dirty = true; changed(); return; }
  const box = { c: Math.min(dr.c0, dr.c), r: Math.min(dr.r0, dr.r), w: Math.abs(dr.c - dr.c0) + 1, h: Math.abs(dr.r - dr.r0) + 1 };
  if (dr.zone) {
    const t = B.doc.traps.find(t => t.id === B.pending.id);
    if (t) { snapshot(); t.trig.zone = [box.c, box.r, box.w, box.h]; changed(); }
    B.pending = null; refreshTray(); return;
  }
  place(B.tool, box);
}

function paintAt(c, r) {
  const d = B.doc, dr = B.drag; const key = c + ',' + r;
  if (dr.last === key) return; dr.last = key;
  const isPS = (a) => a[0] === c && a[1] === r;
  if (dr.paint === 'ground') {
    if (dr.mode === 'paint') { if (isPS(d.player) || isPS(d.goal)) return; d.grid[r * d.cols + c] = 1; delete d.spikes[key]; }
    else d.grid[r * d.cols + c] = 0;
  } else if (dr.paint === 'spikes') {
    if (dr.mode === 'erase') delete d.spikes[key];
    else if (!solid(d, c, r) && !isPS(d.player) && !isPS(d.goal)) d.spikes[key] = airDir(d, c, r);
  } else {
    if (d.spikes[key]) { delete d.spikes[key]; }
    else {
      const i = d.traps.map((t, i) => [t, i]).reverse().find(([t]) => trapBoxes(d, t).some(b => inBox(b, c, r)));
      if (i) { d.traps.splice(i[1], 1); if (B.sel === i[0].id) B.sel = null; refreshPanel(); }
      else {
        const k = d.checkpoints.findIndex(isPS);
        if (k >= 0) d.checkpoints.splice(k, 1); else d.grid[r * d.cols + c] = 0;
      }
    }
  }
  B.dirty = true;
}

function place(tool, box) {
  const d = B.doc, { c, r } = box;
  if (tool === 'select') {
    const hit = d.traps.slice().reverse().find(t => trapBoxes(d, t).some(b => inBox(b, c, r)));
    B.sel = hit ? hit.id : null; refreshPanel(); return;
  }
  // a plain click on a trap or shard that is already there opens it (settings, DELETE) instead of stacking a new one on it
  if (!B.pending && box.w === 1 && box.h === 1 && !['start', 'door', 'flag'].includes(tool)) {   // (a pending two-click tool keeps its second click)
    const hit = trapAtCell(d, c, r);
    if (hit) { B.sel = hit.id; refreshPanel(); return; }
  }
  if (tool === 'start' || tool === 'door') {
    if (solid(d, c, r)) { toast('Pick an empty cell.'); return; }
    snapshot(); if (tool === 'start') d.player = [c, r]; else d.goal = [c, r];
    delete d.spikes[c + ',' + r]; changed(); return;
  }
  if (tool === 'flag') {
    if (solid(d, c, r)) { toast('Pick an empty cell.'); return; }
    snapshot(); d.checkpoints.push([c, r]); if (d.checkpoints.length > 3) d.checkpoints.shift(); changed(); return;
  }
  if (tool === 'shard') {
    snapshot();
    const shards = d.traps.filter(t => t.kind === 'shard');
    if (shards.length >= 3) d.traps.splice(d.traps.indexOf(shards[0]), 1);
    const s = { id: 'shard' + (++d.n), kind: 'shard', at: [c, r] }; d.traps.push(s); B.sel = s.id; changed(); refreshPanel(); return;
  }
  if (tool === 'runshard') {
    if (!B.pending || B.pending.mode !== 'runshard') { B.pending = { mode: 'runshard', a: [c, r] }; refreshTray(); return; }
    const a = B.pending.a; B.pending = null; snapshot();
    const shards = d.traps.filter(t => t.kind === 'shard');
    if (shards.length >= 3) d.traps.splice(d.traps.indexOf(shards[0]), 1);
    const s = { id: 'shard' + (++d.n), kind: 'shard', at: a, hops: [[c, r]] }; d.traps.push(s); B.sel = s.id; changed(); refreshTray(); refreshPanel(); return;
  }
  if (tool === 'portal') {
    if (!B.pending || B.pending.mode !== 'portal') { B.pending = { mode: 'portal', a: [c, r] }; refreshTray(); return; }
    const a = B.pending.a; B.pending = null;
    snapshot(); const t = { id: 't' + (++d.n), kind: 'portal', a, b: [c, r] }; d.traps.push(t); B.sel = t.id; changed(); refreshTray(); refreshPanel(); return;
  }
  if (tool === 'runkey') {
    if (!B.pending || B.pending.mode !== 'runkey') { B.pending = { mode: 'runkey', a: [c, r] }; refreshTray(); return; }
    const a = B.pending.a; B.pending = null; snapshot();
    const k = { id: 't' + (++d.n), kind: 'key', at: a, hops: [[c, r]] }; d.traps.push(k); B.sel = k.id; changed(); refreshTray(); refreshPanel(); return;
  }
  if (tool === 'button') {      // first click: the button; second click: the trap that waits for it
    if (!B.pending || B.pending.mode !== 'button') {
      const fl = floorRow(d, c, r); if (solid(d, c, r) || fl >= d.rows) { toast('Click in the air above a floor.'); return; }
      B.pending = { mode: 'button', a: [c, fl - 1] }; refreshTray(); return;
    }
    const hit = trapAtCell(d, c, r);
    if (!hit || !hit.trig || ['shard', 'key', 'button', 'liarFlag'].includes(hit.kind)) { toast('Click a trap for the button to set off: a falling floor, a sliding wall, spikes...', 3000); return; }
    const a = B.pending.a; B.pending = null; snapshot();
    const b = { id: 't' + (++d.n), kind: 'button', at: a }; d.traps.push(b);
    hit.trig = { when: 'now', after: b.id }; B.sel = b.id; changed(); refreshTray(); refreshPanel(); return;
  }
  if (tool === 'liarflag') {    // the flag, and the floor under it that drops when the flag is reached
    const fl = floorRow(d, c, r); if (solid(d, c, r) || fl >= d.rows) { toast('Click in the air above a floor.'); return; }
    snapshot();
    const f = { id: 't' + (++d.n), kind: 'liarFlag', at: [c, fl - 1] };
    const c0 = Math.max(1, c - 2), w = Math.min(d.cols - 1 - c0, 5);
    d.traps.push(f, { id: 't' + (++d.n), kind: 'mover', rect: [c0, fl, w, extendDown(d, c0, fl, w, 1)], look: 'ground', fall: true, trig: { when: 'now', after: f.id } });
    B.sel = f.id; changed(); refreshPanel(); return;
  }
  const t = makeTrap(tool, d, box);
  if (!t) return;
  if (typeof t === 'string') { toast(t); return; }
  snapshot();
  if (ONE_PER_STAGE[t.kind]) d.traps = d.traps.filter(o => o.kind !== t.kind);
  t.id = 't' + (++d.n);
  d.traps.push(t); B.sel = t.id;
  changed(); refreshPanel();
}

function deleteTrap(id) { snapshot(); B.doc.traps = B.doc.traps.filter(t => t.id !== id); B.sel = null; changed(); refreshPanel(); }

export function builderKey(e) {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target && e.target.tagName);
  if (e.type !== 'keydown') return;
  if (e.key === 'Tab') B.tabbing = true;
  if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (B.pending || B.drag) { B.pending = null; B.drag = null; refreshTray(); }
    else if (!el.sharePanel.hidden) el.sharePanel.hidden = true;
    else if (B.sel) { B.sel = null; refreshPanel(); }
    else backToTitle();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(e.shiftKey); return; }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); undo(true); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && B.sel) { e.preventDefault(); deleteTrap(B.sel); return; }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); scroll(-2); return; }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); scroll(2); return; }
  // Enter tests the stage, unless the player tabbed to a button (a mouse click also leaves focus on one)
  if (e.key === 'Enter' && !(B.tabbing && e.target.matches?.('button'))) { e.preventDefault(); test(); }
}

// ---- drawing ----------------------------------------------------------------------------------

export function tickBuilder(dt) {
  if (!B.open) return;
  if (B.toastT > 0) { B.toastT -= dt * 1000; if (B.toastT <= 0) el.toast.hidden = true; }
  computeView();
  if (B.dirty || !B.S) {
    try { B.S = E.build(toDef(B.doc)); } catch (err) { console.warn('builder: stage did not build', err); }
    B.dirty = false;
  }
  const th = world.theme;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = th['ui/panel'] || th['bg/far']; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (!B.S) return;
  const v = B.view, tp = T * K;          // tp: one tile in the preview's coordinates
  ctx.save();
  drawStagePreview(B.S, B.camX, 0, v);
  const d = B.doc;
  const c0 = Math.floor(B.camX / T), c1 = Math.min(d.cols, c0 + Math.ceil(v.w / T) + 1);

  // grid
  ctx.globalAlpha = 0.12; ctx.fillStyle = th['ui/text'];
  for (let c = c0; c <= c1; c++) ctx.fillRect(c * tp, 0, 1 / v.s, ROWS * tp);
  for (let r = 0; r <= ROWS; r++) ctx.fillRect(c0 * tp, r * tp, (c1 - c0) * tp, 1 / v.s);
  ctx.globalAlpha = 1;

  ctx.font = 'bold 13px "Silkscreen", "Courier New", monospace'; ctx.textBaseline = 'top';
  const outline = (b, color, dash, label, fill) => {
    const [x, y, w, hh] = [b[0] * tp, b[1] * tp, b[2] * tp, b[3] * tp];
    if (fill) { ctx.globalAlpha = 0.18; ctx.fillStyle = color; ctx.fillRect(x, y, w, hh); ctx.globalAlpha = 1; }
    ctx.setLineDash(dash ? [6, 4] : []); ctx.lineWidth = 2 / v.s; ctx.strokeStyle = color; ctx.strokeRect(x + 1, y + 1, w - 2, hh - 2); ctx.setLineDash([]);
    if (label) { ctx.fillStyle = color; ctx.fillText(label, x + 3, y + 3); }
  };
  const line = (a, b, color) => { ctx.strokeStyle = color; ctx.lineWidth = 2 / v.s; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo((a[0] + 0.5) * tp, (a[1] + 0.5) * tp); ctx.lineTo((b[0] + 0.5) * tp, (b[1] + 0.5) * tp); ctx.stroke(); ctx.setLineDash([]); };

  if (B.showTraps) {
    for (const t of d.traps) {
      if (t.kind === 'shard') { if (t.hops) { outline([...t.hops[0], 1, 1], th['ui/text'], true, 'HOPS TO'); line(t.at, t.hops[0], th['ui/text']); } continue; }
      const sel = t.id === B.sel, col = isHidden(t) ? th['actor/hazard'] : th['ui/text'];
      trapBoxes(d, t).forEach((b, i) => outline(b, col, true, i === 0 ? trapLabel(t) : 'OUT', sel));
      if (t.kind === 'portal') line(t.a, t.b, col);
      if (t.kind === 'key' && t.hops) { outline([...t.hops[0], 1, 1], th['ui/text'], true, 'HOPS TO'); line(t.at, t.hops[0], th['ui/text']); }
      if (t.trig && t.trig.after && (sel || B.sel === t.trig.after)) { const src = d.traps.find(o => o.id === t.trig.after), bx = trapBoxes(d, t)[0]; if (src && src.at && bx) line(src.at, [bx[0] + (bx[2] - 1) / 2, bx[1]], th['actor/goal']); }
      if (sel) {
        if (t.trig && t.trig.zone && t.kind !== 'gclock') outline(t.trig.zone, th['actor/goal'], true, 'TRIGGER', true);
        if (t.kind === 'mover' && t.move) outline([t.rect[0] + t.move[0], t.rect[1] + t.move[1], t.rect[2], t.rect[3]], th['ui/muted'], true, 'MOVES TO');
        if (t.kind === 'doorRun') line(d.goal, t.path[t.path.length - 1], col);
        if (t.kind === 'doorWarp') line(d.goal, t.to, col);
      }
    }
  }
  const dr = B.drag;
  if (dr && !dr.paint) {
    const b = [Math.min(dr.c0, dr.c), Math.min(dr.r0, dr.r), Math.abs(dr.c - dr.c0) + 1, Math.abs(dr.r - dr.r0) + 1];
    outline(b, dr.zone ? th['actor/goal'] : th['ui/text'], false, null, true);
  } else if (B.hover) outline([...B.hover, 1, 1], th['ui/text'], false, null, false);
  if (B.pending && B.pending.mode === 'portal') outline([...B.pending.a, 1, 1], th['ui/text'], true, 'IN', true);
  if (B.pending && B.pending.mode === 'runshard') outline([...B.pending.a, 1, 1], th['ui/text'], true, 'SHARD', true);
  if (B.pending && B.pending.mode === 'runkey') outline([...B.pending.a, 1, 1], th['ui/text'], true, 'KEY', true);
  if (B.pending && B.pending.mode === 'button') outline([...B.pending.a, 1, 1], th['ui/text'], true, 'BUTTON', true);
  ctx.restore();
}

if (typeof window !== 'undefined') window.__builder = { B, TOOLS, place, blankDoc, refreshAll, toDef, fromDef, encodeStage, decodeStage, openBuilder, playCustom, autoplay: retroAutoplayScript };
