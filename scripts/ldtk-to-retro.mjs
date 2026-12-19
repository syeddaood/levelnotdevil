// Converts design/retro/impossible-levels.ldtk into the stage data the retro engine reads.
// Used by scripts/retro-build-levels.mjs (npm run retro-levels).
import fs from 'fs';
export function convert(project) {
  const P = typeof project === 'string' ? JSON.parse(fs.readFileSync(project, 'utf8')) : project;
  return P.levels.map(L => {
    const f = Object.fromEntries(L.fieldInstances.map(x => [x.__identifier, x.__value]));
    const ground = L.layerInstances.find(l => l.__identifier === 'Ground');
    const ents = L.layerInstances.find(l => l.__identifier === 'Entities').entityInstances;
    const cols = ground.__cWid, rows = ground.__cHei, T = ground.__gridSize;
    const val = (e, n) => { const x = e.fieldInstances.find(x => x.__identifier === n); return x ? x.__value : null; };
    const pts = (e, n) => (val(e, n) || []).map(p => [p.cx, p.cy]);
    const byIid = Object.fromEntries(ents.map(e => [e.iid, e]));
    const rect = e => [e.__grid[0], e.__grid[1], Math.round(e.width / T), Math.round(e.height / T)];
    const solids = [];   // any non-zero IntGrid value is ground (the value only picks the world's tiles)
    for (let r = 0; r < rows; r++) { let c = 0; while (c < cols) { if (ground.intGridCsv[r * cols + c] > 0) { let c2 = c; while (c2 + 1 < cols && ground.intGridCsv[r * cols + c2 + 1] > 0) c2++; solids.push([c, r, c2, r]); c = c2 + 1; } else c++; } }
    const trig = e => {
      const z = val(e, 'Zone'), a = val(e, 'After');
      const t = { when: (val(e, 'When') || 'Now').toLowerCase() };
      if (z) t.zone = rect(byIid[z.entityIid]);
      if (a) { const r = byIid[a.entityIid]; t.after = val(r, 'Name') || 'door';
        // a door that both runs (Path) and warps (WarpTo) makes two traps; After on it means the warp, the later of the two
        if (r.__identifier === 'Door' && pts(r, 'Path').length && pts(r, 'WarpTo').length && val(r, 'WarpTimes')) t.after += '-warp'; }
      if (val(e, 'Delay')) t.delay = val(e, 'Delay');
      if (t.when === 'stop') t.stop = val(e, 'Stop');
      return t;
    };
    const st = { id: f.Id, title: f.Title, hint: f.Hint, door: f.DoorName, world: (f.World || 'Dusk').toLowerCase(), vertical: !!f.Vertical,
      cols, rows, solids, holes: [], spikes: [], traps: [], checkpoints: [] };
    for (const e of ents) {
      const [c, r] = e.__grid, name = val(e, 'Name'), pattern = val(e, 'Pattern') || undefined;
      const push = t => { if (pattern) t.pattern = pattern; st.traps.push(t); };
      switch (e.__identifier) {
        case 'Player': st.player = [c, r]; break;
        case 'Spike': st.spikes.push([c, r, (val(e, 'Dir') || 'Up').toLowerCase()]); break;
        case 'Checkpoint': st.checkpoints.push([c, r + 1]); break;
        case 'Door': {
          if (val(e, 'OnCeiling')) { st.goal = [c, r]; st.goalCeil = true; } else st.goal = [c, r + 1];
          const path = pts(e, 'Path'); if (path.length) push({ id: name || 'door', kind: 'doorRun', path, speed: val(e, 'Speed'), trig: trig(e) });
          const warp = pts(e, 'WarpTo'); if (warp.length && val(e, 'WarpTimes')) push({ id: path.length ? (name || 'door') + '-warp' : name || 'door', kind: 'doorWarp', to: warp[0], times: val(e, 'WarpTimes'), trig: { when: 'touch' } });
          break;
        }
        case 'FakeDoor': push({ id: name, kind: 'fakeDoor', at: [c, r + 1], trig: { when: 'touch' } }); break;
        case 'Mover': {
          const rc = rect(e), mx = val(e, 'MoveX') || 0, my = val(e, 'MoveY') || 0;
          if (my < 0 && rc[1] + rc[3] >= rows) rc[3] += -my;            // rising ground keeps its base off-screen
          const t = { id: name, kind: 'mover', rect: rc, look: val(e, 'Disguise') === 'Ceiling' ? 'ceiling' : 'ground', trig: trig(e) };
          if (val(e, 'Fall')) t.fall = true; else { t.move = [mx, my]; t.speed = val(e, 'Speed'); }
          if (val(e, 'Back')) { t.back = val(e, 'Back'); t.backSpeed = val(e, 'BackSpeed'); }
          if (val(e, 'Cycle')) { t.cycle = val(e, 'Cycle'); t.backSpeed = val(e, 'BackSpeed'); }
          if (val(e, 'ThenFall')) t.thenFall = val(e, 'ThenFall');
          push(t); break;
        }
        case 'Collapse': push({ id: name, kind: 'collapse', rect: rect(e), rate: val(e, 'Rate'), trig: trig(e) }); break;
        case 'Popup': {
          const t = { id: name, kind: 'popup', rect: rect(e), dir: (val(e, 'Dir') || 'Up').toLowerCase(), trig: trig(e) };
          if (val(e, 'Style') === 'Flame') t.style = 'flame';
          if (val(e, 'Nozzle')) t.nozzle = true;
          if (val(e, 'PeriodOn')) { t.period = [val(e, 'PeriodOn'), val(e, 'PeriodOff')]; t.phase = val(e, 'Phase') || 0; }
          if (val(e, 'Burst')) t.burst = val(e, 'Burst');
          if (val(e, 'Reverse')) { t.reverse = true; if (val(e, 'Back')) t.back = val(e, 'Back'); }
          if (val(e, 'Instant')) t.instant = true;   // no spring moment: out the instant it fires
          push(t); break;
        }
        case 'HiddenBlock': push({ id: name, kind: 'hblock', rect: rect(e), trig: { when: 'bump' } }); break;
        case 'Saw': { const d = val(e, 'Dir'); push({ id: name, kind: 'saw', at: [c, r], dir: d === 'Right' ? 1 : d === 'Left' ? -1 : 0, speed: val(e, 'Speed'), drop: !!val(e, 'Drop'), trig: trig(e) }); break; }
        case 'Rocket': { const t = { id: name, kind: 'rocket', at: [c, r], dir: (val(e, 'Dir') || 'Left').toLowerCase(), speed: val(e, 'Speed'), trig: trig(e) }; if (val(e, 'Aim')) t.aim = true; push(t); break; }
        case 'SawPath': push({ id: name, kind: 'sawPath', path: pts(e, 'Path'), speed: val(e, 'Speed'), pause: val(e, 'Pause'), half: !!val(e, 'Half'), big: !!val(e, 'Big') }); break;
        case 'Pad': {
          const t = { id: name, kind: 'pad', at: [c, r], power: val(e, 'Power') };
          const d = val(e, 'Dir'); if (d === 'Left' || d === 'Right') t.dir = d.toLowerCase();
          if (val(e, 'Mimic')) t.mimic = true;
          const path = pts(e, 'Path'); if (path.length) { t.path = path; t.speed = val(e, 'MoveSpeed'); t.trig = trig(e); }
          push(t); break;
        }
        case 'Portal': { const t = { id: name, kind: 'portal', a: [c, r + 1], b: pts(e, 'Exit')[0] }; if (val(e, 'Loops')) { t.loops = val(e, 'Loops'); t.loopTo = pts(e, 'LoopTo')[0]; } push(t); break; }
        case 'Shard': { const t = { id: name, kind: 'shard', at: [c, r] }; const hops = pts(e, 'Hops'); if (hops.length) t.hops = hops; push(t); break; }
        case 'Shadow': { const t = { id: name, kind: 'shadow', lag: val(e, 'Lag') || 1, trig: trig(e) }; if (val(e, 'Lasts')) t.lasts = val(e, 'Lasts'); push(t); break; }
        case 'SwapBlock': push({ id: name, kind: 'swap', rect: rect(e), set: val(e, 'SetB') ? 'b' : 'a' }); break;
        case 'SpikeWall': push({ id: name, kind: 'wall', col: val(e, 'StartCol') ?? -1, stop: val(e, 'StopCol'), speed: val(e, 'Speed'), trig: trig(e) }); break;
        case 'Rule': {
          const eff = { Mirror: 'mirror', MirrorFlip: 'mirrorFlip', Ice: 'ice', AutoJump: 'autojump', Freeze: 'freeze', Gravity: 'gravity', Flip: 'flip', Speed: 'speed' }[val(e, 'Effect')];
          const t = { id: name, kind: 'rule', rect: rect(e), effect: eff, trig: trig(e) }; if (eff === 'freeze' || eff === 'speed') t.value = val(e, 'Value');
          push(t); break;
        }
        case 'Gadget': {   // the newer traps: settings as JSON, position from where the entity sits
          const t = { id: name, ...JSON.parse(val(e, 'Json')) };
          if (t.at) t.at = [c, r];
          if (t.rect) t.rect = rect(e);
          push(t); break;
        }
        case 'GravityClock': push({ id: name, kind: 'gclock', period: val(e, 'Period'), trig: trig(e) }); break;
        case 'Lava': push({ id: name, kind: 'lava', row: val(e, 'StartRow'), stop: val(e, 'StopRow'), speed: val(e, 'Speed'), trig: trig(e) }); break;
      }
    }
    return st;
  });
}
