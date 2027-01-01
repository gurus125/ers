// Dry-docking: the ship on the blocks of a dock, the water of the dock flooded or pumped by the dock master, the
// sea chest blanks fitted while the hull is dry, the dock's temporary cooling water, the hull work of the docking
// list, and the undocking.
//
//  Usual practice, the simulator's own design: the dock master floods or pumps the dock in about an hour and
//  opens the gate when the water inside stands level with the harbour; the sea chests are blanked from outside
//  while the hull is dry so that the sea valves can be opened for overhaul - a flooding with that work open puts
//  the dock's water into the engine room; a temporary dock cooling water supply (60 m3/h at 2 bar into the sea
//  water main) keeps a generator and the hotel services cooled while the chests are dry; the low sea chest is
//  the first one under water as the dock fills, the high chest needs water above it (cooling.js); the hull
//  protection has no electrolyte while the hull is dry (hullprot.js); the main engine is blocked in the dock
//  (mecontrol.js); shore power carries the board (electrical.js). The work of the docking list: the coating
//  renewed, the propeller polished, the sea chests and strainers cleaned, the sea valves overhauled, the anodes
//  and electrodes of the hull protection and the growth prevention renewed (maint.js).
import { clamp, sat01 } from '../core/util.js';

export const DK = { fillT: 3600, cwFlow: 60, cwP: 2.0, afloat: 0.98, dryBelow: 1.5, leak: 0.03 };

export function initDock(s) { s.dock = { in: 0, level: 1, fill: 0, blanks: { high: 0, low: 0 }, cw: 0, gate: 0, flooded: 0, undocked: 0, wet: 0 }; }
export function upgradeDock(s) { if (!s.dock) initDock(s); }

/** Water over the keel [m]: the dock's level while in the dock, else the draught. */
export const dockWater = (s) => (s.dock && s.dock.in ? s.dock.level * s.bal.dA : s.bal.dA);
/** Is there water at the sea chests? In a dock: over the low chest (its centre 1.2 m above the keel), and one of the chests without its blank. */
export const chestWet = (s) => !s.dock || !s.dock.in || (dockWater(s) > 1.5 && !(s.dock.blanks.low && s.dock.blanks.high));
/** The hull out of the water. */
export const dockDry = (s) => !!(s.dock && s.dock.in && dockWater(s) < DK.dryBelow);
/** The job that leaves the sea valves open. */
export const valveWorkOpen = (s) => !!(s.mt && s.mt.jobs.some((j) => j.id === 'dockvalves'));

export function stepDock(s, dt, log) {
  const d = s.dock; if (!d || !d.in) return;
  s.env.inPort = 1;
  if (d.fill) {
    d.level = clamp(d.level + (d.fill * dt) / DK.fillT, 0, 1);
    if (d.fill > 0 && d.level >= 1) { d.fill = 0; d.gate = 1; d.flooded = 1; log('DOCK   Dock flooded level with the harbour: the ship is afloat, the gate is opened', 'event'); }
    if (d.fill < 0 && d.level <= 0) { d.fill = 0; log('DOCK   Dock pumped dry', 'event'); }
  }
  // the dock's water through sea valves open for their overhaul: into the engine room bilge
  if (dockWater(s) > 1.0 && valveWorkOpen(s) && !(d.blanks.low && d.blanks.high)) {
    s.blg.wAftP += DK.leak * dt; s.blg.wAftS += DK.leak * dt; d.wet += 2 * DK.leak * dt;
    if (d.wet > 0.05 && !d.wetLogged) { d.wetLogged = 1; log('DOCK   WATER INTO THE ENGINE ROOM through the sea valves open for overhaul', 'alarm'); }
  }
}

/** The dock master's and the crew's actions; '' when done, else why not. */
export function dockAction(s, op, arg) {
  const d = s.dock; if (!d.in) return 'the ship is not in a dock';
  const dry = dockDry(s);
  if (op === 'flood') {
    if (d.fill > 0) return 'flooding already';
    if (d.blanks.high || d.blanks.low) return 'the dock master wants the sea chest blanks off before the flooding';
    if (s.v.swHigh > 0 || s.v.swLow > 0) return 'the dock master wants the sea valves shut before the flooding';
    if (valveWorkOpen(s)) return 'work on the sea valves in progress: the valves are open';
    d.fill = 1; return '';
  }
  if (op === 'pump') { if (d.level <= 0) return 'the dock is dry'; if (d.undocked) return 'the ship has left'; d.fill = -1; d.gate = 0; return ''; }
  if (op === 'blank') {
    const b = arg === 'high' ? 'high' : 'low';
    if (!dry) return 'the hull is in the water: blanks are fitted and removed with the dock dry';
    if (d.fill) return 'the dock is being flooded or pumped';
    if (d.blanks[b] && valveWorkOpen(s)) return 'the sea valves are open for their overhaul: the blanks stay on';
    d.blanks[b] = d.blanks[b] ? 0 : 1; return '';
  }
  if (op === 'cw') { d.cw = d.cw ? 0 : 1; return ''; }
  if (op === 'leave') {
    if (d.level < DK.afloat) return 'the ship is not afloat';
    if (!d.gate) return 'the dock gate is shut';
    if (s.el.shore.cb) return 'shore power still connected';
    if (d.cw) return 'the dock cooling water still connected';
    if (!(s.sw.flow > 50 && (s.m.swp1.on || s.m.swp2.on))) return 'no sea water on the ship\u2019s own pumps';
    d.in = 0; d.undocked = 1; d.gate = 0; return '';
  }
  return 'unknown action';
}
/** The docking list: what is done and what is left. */
export function dockList(s) {
  const f = s.f, hp = s.hp, m = s.mt, done = (id) => m.hist.some((r) => r.id === id && r.res === 'done');
  return [
    { text: 'Hull coating renewed (coating breakdown back to 2 %)', ok: hp.fc <= 0.025 },
    { text: 'Propeller polished, hull growth removed', ok: !(f.prop_foul > 0) && !(f.hull_foul > 0) },
    { text: 'Sea chests and strainers cleaned', ok: !(f.sw_str_low > 0) && !(f.sw_str_high > 0) },
    { text: 'Sea valves overhauled', ok: done('dockvalves') },
    { text: 'Hull protection: anodes and reference electrodes renewed', ok: !['iccp_ref1', 'iccp_ref2', 'iccp_anode1', 'iccp_anode2'].some((id) => f[id] > 0) },
    { text: 'Growth prevention: anodes renewed', ok: hp.mgps.chest.every((c) => c.cu > 0.9 * 40000) },
    { text: 'Sea chest blanks removed, sea valves shut', ok: !s.dock.blanks.high && !s.dock.blanks.low && !(s.v.swHigh > 0) && !(s.v.swLow > 0) },
  ];
}
