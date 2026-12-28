// Hull protection: the impressed current cathodic protection with its two zones (rectifier, anodes, reference
// electrodes, controller), the propeller through the shaft earthing device, the readings log, and the marine
// growth prevention system of the sea chests.
import { Mimic } from '../svg.js';
import { HP, takeReadings } from '../../models/hullprot.js';
import { SFT } from '../../models/shaft.js';
import { fmt } from '../../core/util.js';

export function hullprot(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const H = (s) => s.hp, Zn = (s, k) => s.hp.z[k];
  m.title('Hull Protection: Impressed Current Cathodic Protection, Shaft Earthing, Marine Growth Prevention', 'Two zones, each a rectifier with two anodes and two reference electrodes · protected at −0.80 V or more negative vs Ag/AgCl, −1.10 V the limit (published) · copper dosing of the sea chest in use');
  // ------------------------------------------------------------------ ICCP
  m.box(20, 90, 1000, 430, 'IMPRESSED CURRENT CATHODIC PROTECTION');
  m.button(40, 118, 110, 28, 'SYSTEM ON', () => sim.set('hp.on', 1, 'ICCP system ON'), { active: (s) => !!H(s).on, color: 'green' });
  m.button(156, 118, 110, 28, 'SYSTEM OFF', () => sim.set('hp.on', 0, 'ICCP system OFF'), { active: (s) => !H(s).on, color: 'amber' });
  m.dyn(290, 137, (s) => (H(s).divers ? 'DIVERS IN THE WATER: the system must be OFF' : H(s).on ? `total ${fmt(H(s).total || 0, 0)} A` : 'system off: the hull drifts to its corrosion potential within the hour'), { cls: 'mid' });
  const TAGS = [{ tr: ['HP-FWD-TR'], lim: ['HP-FWD-LIM'], e: ['HP-FWD-UNDER', 'HP-FWD-OVER', 'HP-FWD-REF'] }, { tr: ['HP-AFT-TR'], lim: ['HP-AFT-LIM'], e: ['HP-AFT-UNDER', 'HP-AFT-OVER', 'HP-AFT-REF'] }];
  for (let k = 0; k < 2; k++) {
    const x = 40 + k * 490, z = (s) => Zn(s, k), Zc = ['FWD', 'AFT'][k], T = TAGS[k];
    m.text(x, 172, `${HP.zones[k].name} ZONE`, { cls: 'mid' });
    m.button(x, 180, 70, 26, 'ON', () => sim.set(`hp.z.${k}.on`, 1, `ICCP ${HP.zones[k].name.toLowerCase()} zone ON`), { active: (s) => !!z(s).on, color: 'green' });
    m.button(x + 74, 180, 70, 26, 'OFF', () => sim.set(`hp.z.${k}.on`, 0, `ICCP ${HP.zones[k].name.toLowerCase()} zone OFF`), { active: (s) => !z(s).on, color: 'amber' });
    m.button(x + 160, 180, 70, 26, 'AUTO', () => sim.set(`hp.z.${k}.auto`, 1, `ICCP ${HP.zones[k].name.toLowerCase()} zone AUTO (potential control)`), { active: (s) => !!z(s).auto, color: 'green' });
    m.button(x + 234, 180, 80, 26, 'MANUAL', () => sim.set(`hp.z.${k}.auto`, 0, `ICCP ${HP.zones[k].name.toLowerCase()} zone MANUAL (set current)`), { active: (s) => !z(s).auto, color: 'amber' });
    m.button(x + 330, 180, 36, 26, '−10', () => sim.set(`hp.z.${k}.iSet`, Math.max(0, sim.s.hp.z[k].iSet - 10), `ICCP ${Zc} manual current`), { active: () => false });
    m.button(x + 370, 180, 36, 26, '+10', () => sim.set(`hp.z.${k}.iSet`, Math.min(HP.iMax, sim.s.hp.z[k].iSet + 10), `ICCP ${Zc} manual current`), { active: () => false });
    m.dyn(x + 412, 198, (s) => `${z(s).iSet} A`, { cls: 'mid' });
    m.val(x, 232, { label: 'OUTPUT CURRENT', fn: (s) => z(s).i, unit: 'A', dec: 0, w: 96, alarm: T.tr });
    m.val(x + 106, 232, { label: 'VOLTAGE', fn: (s) => z(s).v, unit: 'V', dec: 1, w: 90, alarm: T.lim });
    m.val(x + 206, 232, { label: 'POTENTIAL REF 1', fn: (s) => (z(s).refOk[0] ? z(s).eRef[0] : 'FAIL'), unit: 'V', dec: 3, w: 118, alarm: T.e });
    m.val(x + 334, 232, { label: 'POTENTIAL REF 2', fn: (s) => (z(s).refOk[1] ? z(s).eRef[1] : 'FAIL'), unit: 'V', dec: 3, w: 118 });
    m.button(x, 270, 110, 26, 'CONTROL: REF 1', () => sim.set(`hp.z.${k}.ctl`, 0, `ICCP ${Zc}: reference electrode 1 controlling`), { active: (s) => z(s).ctl === 0, color: 'green' });
    m.button(x + 116, 270, 110, 26, 'CONTROL: REF 2', () => sim.set(`hp.z.${k}.ctl`, 1, `ICCP ${Zc}: reference electrode 2 (auxiliary) controlling`), { active: (s) => z(s).ctl === 1, color: 'green' });
    m.lamp(x + 250, 283, { label: 'anode P', fn: (s) => !!z(s).anodes[0] });
    m.lamp(x + 340, 283, { label: 'anode S', fn: (s) => !!z(s).anodes[1] });
    m.dyn(x, 318, (s) => `anode currents P ${fmt(z(s).iA[0], 0)} A, S ${fmt(z(s).iA[1], 0)} A · demand of the zone ${fmt(z(s).demand, 0)} A · set point ${HP.eSet.toFixed(2)} V`, { cls: 'note' });
    m.lamp(x + 10, 346, { label: 'rectifier healthy', fn: (s) => !!z(s).trOk });
    m.lamp(x + 160, 346, { label: 'electrode 1 healthy', fn: (s) => !!z(s).refOk[0] });
    m.lamp(x + 320, 346, { label: 'electrode 2 healthy', fn: (s) => !!z(s).refOk[1] });
    m.lamp(x + 10, 372, { label: 'at the voltage limit', color: 'amber', fn: (s) => !!z(s).lim });
    m.lamp(x + 160, 372, { label: 'under-protection', color: 'red', fn: (s) => z(s).e > HP.eUnder && H(s).on });
    m.lamp(x + 320, 372, { label: 'over-protection', color: 'red', fn: (s) => z(s).e < HP.eOver });
  }
  m.dyn(40, 412, (s) => `wetted hull ${fmt(H(s).area, 0)} m² · coating breakdown ${fmt(H(s).fc * 100, 1)} % · bare-steel demand ${fmt(H(s).jb, 0)} mA/m² at ${fmt(s.ship.kn || 0, 1)} kn · water ${fmt(s.env.salinity, 0)} ppt, ${fmt(s.env.tSea, 0)} °C, ${fmt(H(s).rho, 2)} Ω·m${H(s).alongside ? ' · alongside: demand +30 %' : ''}`, { cls: 'note' });
  m.dyn(40, 436, (s) => `propeller potential ${fmt(H(s).eProp, 3)} V through the earthing device: shaft to hull ${fmt(s.sft ? s.sft.mV : 0, 0)} mV (below 40 acceptable, alarm at ${SFT.mvAlarm}) · propeller ${fmt(H(s).prop * 100, 0)} % protected`, { cls: 'note' });
  m.text(40, 460, 'Published: steel protected at −0.80 V or more negative vs Ag/AgCl/sea water, −1.10 V the limit for mild steel; on a lost control electrode the output', { cls: 'note' });
  m.text(40, 476, 'is regulated to zero - the auxiliary electrode takes over; daily readings of current, voltage and potentials; switched off during diving.', { cls: 'note' });
  m.button(40, 486, 190, 28, 'TAKE DAILY READINGS', () => { takeReadings(sim.s); sim.log('ACTION ICCP daily readings taken and logged', 'action'); }, { active: () => false });
  m.dyn(244, 505, (s) => `${H(s).log.length} reading(s) in the log`, { cls: 'note' });
  // ------------------------------------------------------------------ log
  m.box(1040, 90, 540, 430, 'READINGS LOG (LAST EIGHT)');
  m.text(1056, 122, 'time      fwd: ref1 / ref2 V, A, V        aft: ref1 / ref2 V, A, V     shaft mV', { cls: 'note' });
  for (let j = 0; j < 8; j++) m.dyn(1056, 150 + j * 26, (s) => { const L = H(s).log, e = L[L.length - 8 + j]; return e ? `${fmt(e.t / 3600, 1).padStart(5)} h   ${e.z[0].e[0].toFixed(3)} / ${e.z[0].e[1].toFixed(3)}  ${String(e.z[0].i).padStart(3)} A ${e.z[0].v.toFixed(1)} V   ${e.z[1].e[0].toFixed(3)} / ${e.z[1].e[1].toFixed(3)}  ${String(e.z[1].i).padStart(3)} A ${e.z[1].v.toFixed(1)} V   ${e.mV}` : ''; }, { cls: 'note' });
  m.text(1056, 380, 'Compare with the day before: more current at the same potential is coating damage;', { cls: 'note' });
  m.text(1056, 396, 'a lower potential at the same current is a failing electrode or anode.', { cls: 'note' });
  m.dyn(1056, 424, (s) => { const L = H(s).log; if (L.length < 2) return 'no previous reading to compare'; const a = L[L.length - 2], b = L[L.length - 1]; return `change since the previous: fwd ${b.z[0].i - a.z[0].i >= 0 ? '+' : ''}${b.z[0].i - a.z[0].i} A, aft ${b.z[1].i - a.z[1].i >= 0 ? '+' : ''}${b.z[1].i - a.z[1].i} A`; }, { cls: 'mid' });
  // ------------------------------------------------------------------ MGPS
  m.box(20, 540, 1560, 340, 'MARINE GROWTH PREVENTION SYSTEM · COPPER AND ALUMINIUM ANODES IN THE SEA CHESTS');
  const M = (s) => s.hp.mgps;
  m.button(40, 568, 90, 26, 'MGPS ON', () => sim.set('hp.mgps.on', 1, 'MGPS ON'), { active: (s) => !!M(s).on, color: 'green' });
  m.button(136, 568, 90, 26, 'MGPS OFF', () => sim.set('hp.mgps.on', 0, 'MGPS OFF'), { active: (s) => !M(s).on, color: 'amber' });
  m.button(250, 568, 70, 26, 'AUTO', () => sim.set('hp.mgps.auto', 1, 'MGPS AUTO (dosing to the flow)'), { active: (s) => !!M(s).auto, color: 'green' });
  m.button(326, 568, 80, 26, 'MANUAL', () => sim.set('hp.mgps.auto', 0, 'MGPS MANUAL (set current)'), { active: (s) => !M(s).auto, color: 'amber' });
  m.button(430, 568, 36, 26, '−', () => sim.set('hp.mgps.set', Math.max(0.5, +(sim.s.hp.mgps.set - 0.5).toFixed(1)), 'MGPS dosing set point'), { active: () => false });
  m.button(470, 568, 36, 26, '+', () => sim.set('hp.mgps.set', Math.min(4, +(sim.s.hp.mgps.set + 0.5).toFixed(1)), 'MGPS dosing set point'), { active: () => false });
  m.dyn(514, 586, (s) => `set ${fmt(M(s).set, 1)} ppb copper`, { cls: 'mid' });
  m.button(680, 568, 36, 26, '−', () => sim.set('hp.mgps.iSet', Math.max(0, +((sim.s.hp.mgps.iSet || 1) - 0.5).toFixed(1)), 'MGPS manual current'), { active: () => false });
  m.button(720, 568, 36, 26, '+', () => sim.set('hp.mgps.iSet', Math.min(HP.mgps.iMax, +((sim.s.hp.mgps.iSet || 1) + 0.5).toFixed(1)), 'MGPS manual current'), { active: () => false });
  m.dyn(764, 586, (s) => `manual ${fmt(M(s).iSet || 1, 1)} A per copper anode`, { cls: 'mid' });
  for (let k = 0; k < 2; k++) {
    const x = 40 + k * 520, c = (s) => M(s).chest[k], key = k === 0 ? 'sw_str_high' : 'sw_str_low';
    m.text(x, 626, `${['HIGH', 'LOW'][k]} SEA CHEST`, { cls: 'mid' });
    m.lamp(x + 150, 621, { label: 'in use', fn: (s) => !!c(s).inUse });
    m.val(x, 652, { label: 'COPPER ANODE', fn: (s) => c(s).iCu, unit: 'A', dec: 2, w: 100 });
    m.val(x + 110, 652, { label: 'ALUMINIUM ANODE', fn: (s) => c(s).iAl, unit: 'A', dec: 2, w: 110 });
    m.val(x + 230, 652, { label: 'DOSING', fn: (s) => c(s).ppb, unit: 'ppb', dec: 2, w: 96, alarm: ['MGPS-LOW'] });
    m.val(x + 336, 652, { label: 'SEA WATER', fn: (s) => c(s).flow, unit: 'm³/h', dec: 0, w: 110 });
    m.text(x, 698, 'copper anode left', { cls: 'vlabel' });
    m.bar(x, 702, 160, 12, { fn: (s) => c(s).cu / HP.mgps.cuMass, min: 0, max: 1, horiz: true, warn: (s) => c(s).cu / HP.mgps.cuMass < HP.mgps.lifeAl });
    m.dyn(x + 168, 713, (s) => `${fmt((c(s).cu / HP.mgps.cuMass) * 100, 0)} %`, { cls: 'mid' });
    m.text(x + 230, 698, 'aluminium anode left', { cls: 'vlabel' });
    m.bar(x + 230, 702, 160, 12, { fn: (s) => c(s).al / HP.mgps.alMass, min: 0, max: 1, horiz: true, warn: (s) => c(s).al / HP.mgps.alMass < HP.mgps.lifeAl });
    m.dyn(x + 398, 713, (s) => `${fmt((c(s).al / HP.mgps.alMass) * 100, 0)} %`, { cls: 'mid' });
    m.dyn(x, 744, (s) => `strainer fouling ${fmt((s.f[key] || 0) * 100, 0)} % (sea water page) · ${c(s).inUse ? (c(s).ppb >= HP.growth.dose ? 'growth held off by the dose' : 'growth settling: dose short') : 'chest not in use'}`, { cls: 'note' });
  }
  m.text(40, 790, 'Dosing by Faraday: 1.18 g of copper per ampere-hour, about 2 ppb in the flow drawn (vendor practice); without it growth settles in the strainers, twice as fast in water above 25 °C.', { cls: 'note' });
  m.text(40, 808, 'Anodes renewed with the chest isolated and the system off (jobs on the maintenance page); the other chest carries the sea water meanwhile.', { cls: 'note' });
  m.dyn(40, 836, (s) => (M(s).on && !(s.el.bus.live) ? 'MGPS without power (switchboard dead)' : s.f.mgps_panel ? 'MGPS CONTROL PANEL FAILED' : ''), { cls: 'mid' });
  return m;
}
