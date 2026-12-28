// Dry dock: the dock's water level and the dock master's flooding and pumping, the sea chest blanks and the dock's
// cooling water, the docking list, the undocking conditions, and the events of the docking.
import { Mimic } from '../svg.js';
import { DK, dockAction, dockList, dockWater, dockDry } from '../../models/dock.js';
import { fmt } from '../../core/util.js';

export function dock(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const Dk = (s) => s.dock;
  const go = (op, arg, label) => { const why = dockAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); sim.log('ACTION ' + label, 'action'); };
  m.title('Dry Dock: Docking and Undocking', 'The ship on the blocks · the dock master floods or pumps the dock in about an hour · sea chests blanked while dry, the dock\u2019s cooling water on the sea water main · the docking list · the main engine blocked in the dock');
  // ------------------------------------------------------------------ the dock
  m.box(20, 90, 760, 310, 'THE DOCK');
  m.text(60, 118, 'water in the dock', { cls: 'vlabel' });
  m.bar(60, 124, 50, 200, { fn: (s) => Dk(s).level, min: 0, max: 1, cls: 'sw', mark: DK.afloat });
  m.dyn(60, 348, (s) => `${fmt(Dk(s).level * 100, 0)} % · ${fmt(dockWater(s), 1)} m over the keel`, { cls: 'mid' });
  m.dyn(60, 372, (s) => (!Dk(s).in ? Dk(s).undocked ? 'the ship has left the dock' : 'the ship is not in a dock' : Dk(s).fill > 0 ? 'FLOODING' : Dk(s).fill < 0 ? 'PUMPING OUT' : Dk(s).level >= DK.afloat ? 'afloat' : dockDry(s) ? 'dry on the blocks' : 'water rising on the hull'), { cls: 'mid' });
  m.button(300, 124, 180, 32, 'DOCK MASTER: FLOOD', () => go('flood', null, 'Dock master asked to flood the dock'), { active: (s) => Dk(s).fill > 0, color: 'green' });
  m.button(300, 164, 180, 32, 'DOCK MASTER: PUMP OUT', () => go('pump', null, 'Dock master asked to pump the dock out'), { active: (s) => Dk(s).fill < 0, color: 'amber' });
  m.lamp(310, 222, { label: 'ship afloat', fn: (s) => Dk(s).in && Dk(s).level >= DK.afloat });
  m.lamp(310, 246, { label: 'dock gate open', fn: (s) => !!Dk(s).gate });
  m.lamp(310, 270, { label: 'hull dry', color: 'amber', fn: (s) => dockDry(s) });
  m.lamp(310, 294, { label: 'water into the engine room (sea valves open)', color: 'red', fn: (s) => Dk(s).wet > 0.05 });
  m.text(300, 330, 'The dock master floods only with the blanks off, the sea valves shut and no work', { cls: 'note' });
  m.text(300, 346, 'open on them; the gate opens when the water inside is level. Flooding takes an hour.', { cls: 'note' });
  m.dyn(300, 376, (s) => (s.mec.blocked.includes('Ship in dry dock') ? 'main engine blocked: ship in dry dock' : 'main engine not blocked by a dock'), { cls: 'note' });
  // ------------------------------------------------------------------ sea chests and the dock's water
  m.box(800, 90, 780, 310, 'SEA CHESTS · DOCK COOLING WATER · SHORE POWER');
  for (let k = 0; k < 2; k++) {
    const id = ['high', 'low'][k], x = 820 + k * 380, v = id === 'high' ? 'swHigh' : 'swLow';
    m.text(x, 132, `${id.toUpperCase()} SEA CHEST`, { cls: 'mid' });
    m.lamp(x + 10, 156, { label: 'blank fitted', color: 'amber', fn: (s) => !!Dk(s).blanks[id] });
    m.lamp(x + 10, 180, { label: 'under water', fn: (s) => (id === 'low' ? dockWater(s) > 1.5 : dockWater(s) > 3.9) });
    m.dyn(x + 150, 184, (s) => `sea valve ${s.v[v] > 0 ? 'OPEN' : 'shut'} (sea water page)`, { cls: 'note' });
    m.button(x, 198, 150, 28, 'FIT / REMOVE BLANK', () => go('blank', id, `Sea chest blank ${sim.s.dock.blanks[id] ? 'removed' : 'fitted'}: ${id} chest`), { active: () => false });
  }
  m.text(820, 252, 'DOCK COOLING WATER (temporary hose into the sea water main, 60 m³/h at 2 bar)', { cls: 'mid' });
  m.button(820, 262, 150, 28, 'CONNECT / DISCONNECT', () => go('cw', null, `Dock cooling water ${sim.s.dock.cw ? 'disconnected' : 'connected'}`), { active: (s) => !!Dk(s).cw, color: 'green' });
  m.val(990, 282, { label: 'SEA WATER MAIN', fn: (s) => s.sw.flow, unit: 'm³/h', dec: 0, w: 110 });
  m.val(1110, 282, { label: 'PRESSURE', fn: (s) => s.sw.p, unit: 'bar', dec: 2, w: 96 });
  m.dyn(820, 326, (s) => `shore power: ${s.el.shore.cb ? `connected, ${fmt(s.el.shore.p, 0)} kW (limit 350; a big pump started on it drops the board)` : s.el.shore.avail ? 'cable connected, breaker open' : 'not connected'} · generators on the board: ${s.el.gen.filter((g) => g.cb).length}`, { cls: 'note' });
  m.dyn(820, 348, (s) => `hull protection: ${s.hp.dry ? 'no electrolyte (dry)' : s.hp.on ? 'on' : 'off'} · growth prevention: ${s.hp.mgps.on ? 'on' : 'off'} · ballast draught aft ${fmt(s.bal.dA, 1)} m`, { cls: 'note' });
  m.text(820, 372, 'Usual practice: the dock\u2019s supply carries a generator and the hotel load while the chests are dry; the own', { cls: 'note' });
  m.text(820, 388, 'sea water comes back on the low chest once it is under water, with a generator on the board before the pump.', { cls: 'note' });
  // ------------------------------------------------------------------ docking list
  m.box(20, 420, 760, 290, 'DOCKING LIST');
  for (let j = 0; j < 7; j++) {
    m.lamp(50, 452 + j * 30, { fn: (s) => (Dk(s).in || Dk(s).undocked ? dockList(s)[j].ok : false) });
    m.dyn(70, 456 + j * 30, (s) => (Dk(s).in || Dk(s).undocked ? dockList(s)[j].text : ''), { cls: 'mid' });
  }
  m.text(40, 680, 'Jobs on the maintenance page (system "Hull"), with the dock dry and the blanks on for the chests and valves.', { cls: 'note' });
  // ------------------------------------------------------------------ undocking
  m.box(800, 420, 780, 290, 'UNDOCKING');
  m.button(820, 452, 180, 32, 'LEAVE THE DOCK', () => go('leave', null, 'Ship out of the dock'), { active: (s) => !!Dk(s).undocked, color: 'green' });
  m.dyn(1020, 474, (s) => { const d = Dk(s); if (!d.in) return d.undocked ? 'out of the dock: in port, afloat' : ''; const c = []; c.push(d.level >= DK.afloat ? 'afloat' : 'not afloat'); c.push(d.gate ? 'gate open' : 'gate shut'); c.push(s.el.shore.cb ? 'shore power still on' : 'shore power off'); c.push(d.cw ? 'dock water still connected' : 'dock water off'); c.push(s.sw.flow > 50 && (s.m.swp1.on || s.m.swp2.on) ? 'own sea water' : 'no own sea water'); return c.join(' · '); }, { cls: 'note' });
  for (let j = 0; j < 7; j++) m.dyn(820, 512 + j * 26, (s) => { const l = (s.log || []).filter((x) => /^DOCK/.test(x.x)); const e = l[l.length - 7 + j]; return e ? `${fmt(e.t / 60, 0).padStart(4)} min  ${e.x.replace(/^DOCK\s+/, '')}` : ''; }, { cls: 'note' });
  // ------------------------------------------------------------------ notes
  m.box(20, 730, 1560, 150, 'NOTES');
  ['The dock is the simulator\u2019s own design on usual practice: the water level sets which chest is under water (the low chest first), the hull protection has no electrolyte while the hull', 'is dry, the main engine is blocked, shore power carries the board (350 kW). The hull work renews the coating (breakdown back to 2 %), polishes the propeller, cleans the chests and', 'strainers, overhauls the sea valves (open meanwhile: the blanks stay on and the dock master does not flood) and renews the anodes and electrodes of the hull protection.', 'Order of the undocking: list complete, blanks off, valves shut, flood, a generator on the board, the own sea water on the low chest, dock water off, hull protection on, shore off, out.'].forEach((t, i) => m.text(40, 760 + i * 20, t, { cls: 'note' }));
  return m;
}
