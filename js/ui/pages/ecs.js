// Engine control system of the electronically controlled main engine: the two operating panels and the control
// network, the two power supplies with their batteries, the controllers (engine control units, one per cylinder,
// the auxiliary and interface units) with what each failure does, and the alarms of the system.
import { Mimic } from '../svg.js';
import { ECS, AB } from '../../models/ecs.js';
import { fmt } from '../../core/util.js';

export function ecs(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const E = (s) => s.ecs, act = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
  m.title('ME-C Engine Control System: Controllers, Redundancy, Power Supplies', 'Two engine control units (one in control, one hot stand-by) · one cylinder control unit per cylinder · four auxiliary control units · two interface units · two operating panels on a redundant network · two 24 V DC supplies with batteries');
  // ------------------------------------------------------------------ operating panels and network
  m.box(20, 90, 760, 182, 'MAIN OPERATING PANELS AND CONTROL NETWORK');
  for (let i = 0; i < 2; i++) {
    const x = 40 + i * 210;
    m.lamp(x + 10, 128, { label: `MOP-${AB[i]} healthy`, fn: (s) => !!E(s).mop[i].ok });
    m.button(x, 148, 150, 30, `USE MOP-${AB[i]}`, () => { if (!sim.s.ecs.mop[i].ok) return ui.toast(`Main operating panel ${AB[i]} has failed`, 'bad'); sim.set('ecs.mopSel', i, `ME main operating panel ${AB[i]} in use`); }, { active: (s) => E(s).mopSel === i, color: 'green' });
  }
  m.dyn(40, 206, (s) => (E(s).mopOk ? `panel ${AB[E(s).mopSel]} in use, the other stands by` : `NO OPERATING PANEL: panel ${AB[E(s).mopSel]} ${E(s).mop[E(s).mopSel].ok ? 'without network' : 'failed'} - take the other`), { cls: 'mid', w: 392 });
  m.lamp(470, 128, { label: 'control network A', fn: (s) => !!E(s).net[0].ok });
  m.lamp(470, 156, { label: 'control network B', fn: (s) => !!E(s).net[1].ok });
  m.text(440, 206, 'EMS PC: PMI and auto-tuning (operating panel page)', { cls: 'note' });
  m.dyn(40, 236, (s) => `local operating panel on the engine: ${E(s).lopOk ? 'available' : 'NOT available (no engine control unit)'} · bridge control: ${E(s).bridgeOk ? 'available' : 'LOST (both interface units)'} · control location: ${s.mec.loc.toUpperCase()}`, { cls: 'note' });
  // ------------------------------------------------------------------ power supplies
  m.box(800, 90, 780, 182, 'POWER SUPPLIES A AND B · 24 V DC · UPS WITH BATTERIES');
  const psTags = [['ME-ECS-PSA-OUT', 'ME-ECS-PSA-AC', 'ME-ECS-PSA-BATT', 'ME-ECS-PSA-LOW'], ['ME-ECS-PSB-OUT', 'ME-ECS-PSB-AC', 'ME-ECS-PSB-BATT', 'ME-ECS-PSB-LOW']];
  for (let i = 0; i < 2; i++) {
    const x = 820 + i * 385, k = AB[i], p = (s) => E(s).ps[i];
    m.text(x, 132, `SUPPLY ${k} · from the ${i ? 'emergency' : 'main'} switchboard`, { cls: 'mid' });
    m.button(x, 142, 60, 26, 'AC ON', () => sim.set(`ecs.ps.${i}.sw`, 1, `ME control power supply ${k}: AC input ON`), { active: (s) => !!p(s).sw, color: 'green' });
    m.button(x + 66, 142, 60, 26, 'AC OFF', () => sim.set(`ecs.ps.${i}.sw`, 0, `ME control power supply ${k}: AC input OFF (test)`), { active: (s) => !p(s).sw, color: 'amber' });
    m.lamp(x + 160, 155, { label: 'AC power', fn: (s) => !!p(s).ac });
    m.lamp(x + 160, 179, { label: 'UPS on battery', color: 'amber', fn: (s) => !!p(s).onBatt });
    m.lamp(x + 160, 203, { label: 'batteries not available', color: 'red', fn: (s) => !p(s).batt });
    m.val(x, 194, { label: 'OUTPUT', fn: (s) => p(s).v, unit: 'V', dec: 1, alarm: psTags[i] });
    m.text(x + 110, 228, 'battery', { cls: 'vlabel' });
    m.bar(x + 110, 232, 120, 12, { fn: (s) => p(s).soc, min: 0, max: 1, horiz: true, warn: (s) => p(s).soc < ECS.socLow });
    m.dyn(x + 240, 243, (s) => `${fmt(p(s).soc * 100, 0)} %`, { cls: 'mid' });
    m.dyn(x, 262, (s) => (p(s).onBatt ? `on battery for ${fmt(p(s).tBatt / 60, 0)} min, lasts about ${ECS.battMin} min from full` : p(s).out ? 'on AC, batteries on float' : 'OUTPUT DEAD'), { cls: 'note' });
  }
  // ------------------------------------------------------------------ controllers
  m.box(20, 292, 1560, 296, 'CONTROLLERS');
  for (let i = 0; i < 2; i++) {
    const x = 40 + i * 200;
    m.lamp(x + 10, 330, { label: `ECU ${AB[i]} healthy`, fn: (s) => !!E(s).ecu[i].ok });
    m.dyn(x, 360, (s) => (!E(s).ecu[i].ok ? 'FAILED' : E(s).act === i ? 'IN CONTROL' : 'hot stand-by'), { cls: 'mid' });
  }
  m.button(40, 376, 180, 30, 'CHANGE-OVER BY HAND', () => { const e = sim.s.ecs, o = 1 - e.act; if (!e.ecu[o].ok) return ui.toast(`Engine control unit ${AB[o]} is not healthy`, 'bad'); sim.set('ecs.act', o, `ME engine control unit ${AB[o]} put in control by hand`); }, { active: () => false });
  m.dyn(40, 428, (s) => `change-overs since the start: ${E(s).nCo}`, { cls: 'note' });
  m.text(40, 464, 'Published design: no single failure of the system stops the engine; any controller', { cls: 'note' });
  m.text(40, 480, 'is replaced with the engine running (jobs "ECS: ..." on the maintenance page).', { cls: 'note' });
  for (let i = 0; i < ECS.z; i++) {
    const x = 480 + i * 115;
    m.lamp(x + 10, 330, { label: `CCU ${i + 1}`, fn: (s) => !!E(s).ccu[i].ok });
    m.dyn(x, 360, (s) => (!E(s).ccu[i].ok ? 'FAILED' : E(s).ccu[i].cut ? 'cyl. cut out' : s.me.cyl[i].cut ? 'cut out by hand' : 'in operation'), { cls: 'note' });
  }
  for (let i = 0; i < 4; i++) {
    const x = 480 + i * 275;
    m.lamp(x + 10, 404, { label: `ACU ${i + 1}`, fn: (s) => !!E(s).acu[i].ok });
    m.text(x, 432, ['blower 1 · start-up pump 1 · main pump 1', 'blower 2 · start-up pump 2 · main pump 2', 'main pump 3 · scavenge air control', 'exhaust gas bypass valve'][i], { cls: 'note' });
  }
  for (let i = 0; i < 2; i++) m.lamp(490 + i * 160, 474, { label: `EICU ${i + 1} (interface)`, fn: (s) => !!E(s).eicu[i].ok });
  m.lamp(850, 474, { label: 'LOP available', fn: (s) => !!E(s).lopOk });
  m.lamp(1030, 474, { label: 'bridge control available', fn: (s) => !!E(s).bridgeOk });
  m.lamp(1280, 474, { label: 'system alive', fn: (s) => !!E(s).alive && !E(s).dead });
  m.dyn(480, 512, (s) => (E(s).dead ? (E(s).power ? `CONTROLLERS STARTING UP: ${fmt(E(s).boot, 0)} s` : 'CONTROL SYSTEM DEAD: both power supplies lost') : !E(s).alive ? 'NO ENGINE CONTROL UNIT: the engine has stopped' : `engine control unit ${AB[E(s).act]} in control · ${E(s).ccu.filter((c) => c.cut).length} cylinder(s) cut out by the system · ${E(s).acu.filter((c) => !c.ok).length} auxiliary unit(s) failed`), { cls: 'mid' });
  m.dyn(480, 542, (s) => `cylinder cut out: the governor holds the speed with the others, index ${fmt(s.me.idx, 0)} % - bring the order down until the liner temperatures are back inside their limit`, { cls: 'note' });
  m.dyn(480, 564, (s) => (E(s).acu.some((c) => !c.ok) ? `auxiliary unit failed: its blower and start-up pump are not started by the system, its main pump stands on zero stroke (${fmt(s.hps.p, 0)} bar hydraulic)` : 'all auxiliary units healthy: blowers, hydraulic pumps and bypass valve under control'), { cls: 'note' });
  // ------------------------------------------------------------------ alarms and events
  m.box(20, 608, 1560, 276, 'ALARMS OF THE CONTROL SYSTEM · EVENTS');
  const tags = [['ME-ECS-SD', 'control system failed - shut down'], ['ME-ECS-ECU', 'engine control unit failed'], ['ME-ECS-CCU', 'cylinder control unit failed'], ['ME-ECS-ACU', 'auxiliary control unit failed'], ['ME-ECS-EICU', 'interface unit failed'], ['ME-ECS-BRG', 'bridge control not available'], ['ME-ECS-NET', 'one control network failed'], ['ME-ECS-MOP', 'main operating panel failed'],
    ['ME-ECS-PSA-AC', 'supply A: AC failed, on battery'], ['ME-ECS-PSA-LOW', 'supply A: battery low'], ['ME-ECS-PSA-BATT', 'supply A: batteries not available'], ['ME-ECS-PSA-OUT', 'supply A: output failed'], ['ME-ECS-PSB-AC', 'supply B: AC failed, on battery'], ['ME-ECS-PSB-LOW', 'supply B: battery low'], ['ME-ECS-PSB-BATT', 'supply B: batteries not available'], ['ME-ECS-PSB-OUT', 'supply B: output failed']];
  tags.forEach(([tag, text], j) => m.lamp(50 + Math.floor(j / 8) * 330, 640 + (j % 8) * 28, { label: `${tag}  ${text}`, color: 'red', fn: (s) => act(s, tag) }));
  for (let j = 0; j < 8; j++) m.dyn(740, 644 + j * 28, (s) => { const l = (s.log || []).filter((x) => /ME control system/.test(x.x)); const e = l[l.length - 8 + j]; return e ? `${fmt(e.t / 60, 0).padStart(4)} min  ${e.x.replace('ME control system: ', '')}` : ''; }, { cls: 'note' });
  return m;
}
