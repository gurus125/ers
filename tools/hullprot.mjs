// Checks of the hull protection: the cathodic protection at sea (potentials at the set point, currents against
// the demand, the coated-hull current density in the published band), the propeller through the earthing device,
// a failed control electrode and the auxiliary one, an anode open, the rectifier failed, the controller stuck
// (over-protection and coating damage), manual mode, fresh water at the voltage limit, alongside, the readings
// log, the marine growth prevention (dosing to the flow, the anodes consumed, growth without the dose, the
// renewal job under its permit), states saved by earlier releases.  node tools/hullprot.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { HP, waterRho, jBare, takeReadings } from '../js/models/hullprot.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const job = (sim, id, max = 1500) => { sim.set('mt.req', 'start:' + id, null); return until(sim, (s) => done(s, id), max, 5); };

console.log('Cathodic protection at sea');
{
  const sim = load('sea'), s = sim.s, h = s.hp; sim.run(3600);
  const dens = (h.total / h.area) * 1000;
  T('both zones in automatic within 20 mV of the set point after an hour, no alarm', h.z.every((z) => Math.abs(z.e - HP.eSet) < 0.02) && s.al.n === 0, h.z.map((z) => f3(z.e)).join(' / '));
  T('currents follow the demand: the aft zone (propeller, rudder) the larger; the coated hull in the published band of 15-45 mA/m2', h.z.every((z) => Math.abs(z.i / z.demand - 1) < 0.3) && h.z[1].i > h.z[0].i && dens > 15 && dens < 45, `${f0(h.z[0].i)} + ${f0(h.z[1].i)} A, ${f1(dens)} mA/m2 at ${f1(s.ship.kn)} kn, breakdown ${f1(h.fc * 100)} %`);
  T('bare-steel density by speed: the published bands (150 at rest, 220-450 between 1 and 10 m/s, 450 above)', jBare(0.5) === 150 && jBare(5.5) > 300 && jBare(5.5) < 340 && jBare(12) === 450);
  T('sea water 35 ppt at 20 C: 0.25 ohm m; 3 ppt brackish about ten times more', Math.abs(waterRho(35, 20) - 0.25) < 0.01 && waterRho(3, 20) > 2 && waterRho(3, 20) < 3.5, `${f2(waterRho(3, 20))} ohm m`);
  T('propeller protected through the earthing device: its potential near the aft zone, shaft to hull below 40 mV', Math.abs(h.eProp - h.z[1].e) < 0.02 && s.sft.mV < 40 && h.prop > 0.9, `${f3(h.eProp)} V, ${f0(s.sft.mV)} mV`);
  takeReadings(s); sim.run(60); takeReadings(s);
  T('daily readings logged: current, voltage, both electrodes of each zone, the shaft reading', h.log.length === 2 && h.log[1].z[0].e.length === 2 && h.log[1].z[1].i > 0 && typeof h.log[1].mV === 'number');
  sim.fault('sh_earth', 1); const tP = until(sim, (q) => al(q, 'HP-PROP'), 1800, 5);
  T('brushes worn: the propeller falls to its corrosion potential, alarmed within ten minutes of the reading rising', tP > 0 && tP < 900 && h.eProp > -0.70 && h.prop < 0.1, `${f0(tP)} s, ${f3(h.eProp)} V at ${f0(s.sft.mV)} mV`);
  job(sim, 'earthing'); sim.run(900);
  T('earthing device overhauled: the propeller back under protection, alarm gone', h.eProp < -0.8 && !al(s, 'HP-PROP'), `${f3(h.eProp)} V`);
}
console.log('Failures of the aft zone');
{
  const sim = load('sea'), s = sim.s, h = s.hp, z = h.z[1]; sim.run(1200); const i0 = z.i;
  sim.fault('iccp_ref2', 1); sim.run(30);
  T('primary electrode lost: output regulated to zero, the electrode reads FAIL, alarm', z.i < 5 && z.refOk[0] === 0 && z.eRef[0] === 0 && al(s, 'HP-AFT-REF'), `${f0(z.i)} A`);
  const tU = until(sim, (q) => al(q, 'HP-AFT-UNDER'), 3600, 10);
  T('without current the hull drifts to its corrosion potential: under-protection alarm within the hour, the propeller too', tU > 0 && z.e > HP.eUnder && al(s, 'HP-PROP'), `${f0(tU)} s, ${f3(z.e)} V`);
  sim.set('hp.z.1.ctl', 1, null); const tR = until(sim, (q) => Math.abs(q.hp.z[1].e - HP.eSet) < 0.02, 3600, 10);
  T('auxiliary electrode made controlling: the current comes back and the zone is at the set point within the hour, alarms cleared', tR > 0 && z.i > 0.8 * i0 && !al(s, 'HP-AFT-UNDER') && !al(s, 'HP-PROP'), `${f0(tR)} s, ${f0(z.i)} A`);
  sim.set('hp.z.1.on', 0, null); const tJ = job(sim, 'iccpref2'); sim.set('hp.z.1.on', 1, null); sim.set('hp.z.1.ctl', 0, null); sim.run(600);
  T('electrode renewed afloat with the zone off; back in control on electrode 1', tJ > 0 && z.refOk[0] === 1 && z.ctl === 0 && z.i > 10 && !al(s, 'HP-AFT-REF'), `${f0(tJ)} s`);
  sim.fault('iccp_anode2', 1); sim.run(600);
  T('one anode open: the other carries the zone alone with the same current, alarm', z.anodes[1] === 0 && z.iA[1] === 0 && z.iA[0] > 0.8 * z.demand && al(s, 'HP-AFT-ANODE'), `P ${f0(z.iA[0])} A, S ${f0(z.iA[1])} A for a demand of ${f0(z.demand)} A`);
  sim.set('mt.req', 'start:iccpanode2', null); sim.run(1);
  T('the anode job refused at sea (divers, in port, zone off)', !s.mt.jobs.length && s.log.some((l) => /permit refused/.test(l.x)));
  sim.fault('iccp_anode2', 0); sim.fault('iccp_tr2', 1); sim.run(60);
  T('rectifier failed: no current to the zone, alarm', z.i < 2 && al(s, 'HP-AFT-TR'));
  sim.set('hp.z.1.on', 0, null); job(sim, 'iccptr2'); sim.set('hp.z.1.on', 1, null); sim.run(300);
  T('rectifier repaired with the zone off: current back', z.trOk === 1 && z.i > 20 && !al(s, 'HP-AFT-TR'), `${f0(z.i)} A`);
}
console.log('Over-protection, manual mode, fresh water, alongside');
{
  const sim = load('sea'), s = sim.s, h = s.hp, z = h.z[0]; sim.run(600); const fc0 = h.fc;
  sim.fault('iccp_ctrl1', 1); const tO = until(sim, (q) => al(q, 'HP-FWD-OVER'), 3600, 10); sim.run(1800);
  T('controller stuck at full output: the zone beyond -1.10 V within the hour, over-protection alarm, coating breakdown growing by the day', tO > 0 && z.e < HP.eOver && z.i > 0.9 * HP.iMax && h.fc > fc0 + 0.0005, `${f0(tO)} s, ${f3(z.e)} V, breakdown ${f2(fc0 * 100)} -> ${f2(h.fc * 100)} %`);
  sim.set('hp.z.0.auto', 0, null); sim.set('hp.z.0.iSet', 70, null); sim.run(2400);
  T('manual at 70 A: the zone back inside the band, alarm gone', Math.abs(z.i - 70) < 2 && z.e > HP.eOver && z.e < HP.eUnder && !al(s, 'HP-FWD-OVER'), `${f3(z.e)} V`);
  sim.set('hp.z.0.on', 0, null); job(sim, 'iccpctrl1'); sim.set('hp.z.0.on', 1, null); sim.set('hp.z.0.auto', 1, null); sim.run(1800);
  T('controller repaired, automatic again at the set point', Math.abs(z.e - HP.eSet) < 0.02 && !s.f.iccp_ctrl1, `${f3(z.e)} V`);
  sim.set('env.salinity', 1, null); const tL = until(sim, (q) => al(q, 'HP-AFT-LIM') || al(q, 'HP-FWD-LIM'), 3600, 10); sim.run(600);
  T('fresh water (1 ppt): the anode circuits need more than the rectifier gives - output at the voltage limit, the hull short of its potential, alarm', tL > 0 && h.z.some((x) => x.lim === 1 && x.v > HP.vMax - 0.5) && h.z.some((x) => x.e > HP.eSet + 0.03), h.z.map((x) => `${f0(x.i)} A ${f1(x.v)} V ${f3(x.e)} V`).join(' | '));
  sim.set('env.salinity', 35, null); sim.run(1800);
  T('back in sea water: limits off, potentials at the set point', h.z.every((x) => !x.lim && Math.abs(x.e - HP.eSet) < 0.02));
  const b = load('inport'), B = b.s; b.run(1800);
  T('in port alongside: the demand 30 % above what the still-water density gives, the zones holding the set point', B.hp.alongside === 1 && Math.abs(B.hp.z[0].demand / ((B.hp.area * HP.zones[0].share * 150 * B.hp.fc) / 1000) - HP.quay) < 0.01 && B.hp.z.every((x) => Math.abs(x.e - HP.eSet) < 0.03), `${f0(B.hp.z[0].demand)} + ${f0(B.hp.z[1].demand)} A`);
  b.set('hp.divers', 1, null); b.set('hp.on', 0, null); b.run(2400);
  T('system off for the divers: the hull drifts towards its corrosion potential, no current anywhere', B.hp.z.every((x) => x.i < 1 && x.e > -0.75));
  b.set('hp.on', 1, null); b.run(1800);
  T('on again: both zones repolarised within half an hour', B.hp.z.every((x) => Math.abs(x.e - HP.eSet) < 0.03));
}
console.log('Marine growth prevention');
{
  const sim = load('sea'), s = sim.s, m = s.hp.mgps; sim.run(300); const c = m.chest[1];
  T('low sea chest in use at sea: copper anode current for 2 ppb in the flow drawn, the aluminium anode at a third', c.inUse === 1 && Math.abs(c.ppb - 2) < 0.1 && c.iCu > 0.3 && c.iCu < 3 && Math.abs(c.iAl / c.iCu - HP.mgps.alShare) < 0.01 && m.chest[0].inUse === 0, `${f2(c.iCu)} A at ${f0(c.flow)} m3/h`);
  const cu0 = c.cu; sim.run(3600);
  T('an hour of dosing consumes copper by Faraday: 1.18 g per Ah', Math.abs((cu0 - c.cu) / (c.iCu * HP.mgps.cuRate) - 1) < 0.05, `${f1(cu0 - c.cu)} g in an hour at ${f2(c.iCu)} A`);
  sim.set('hp.mgps.set', 3, null); sim.run(120);
  T('set point 3 ppb: the current follows', Math.abs(c.ppb - 3) < 0.15, `${f2(c.ppb)} ppb, ${f2(c.iCu)} A`);
  sim.set('hp.mgps.auto', 0, null); sim.set('hp.mgps.iSet', 0.5, null); sim.run(120);
  T('manual 0.5 A: the dose falls with it', Math.abs(c.iCu - 0.5) < 0.02 && c.ppb < 1.5, `${f2(c.ppb)} ppb`);
  sim.set('hp.mgps.iSet', 0, null); sim.run(60); T('manual current turned down to nothing: no dosing', c.iCu < 0.02 && c.ppb < 0.1, `${f2(c.iCu)} A`);
  sim.set('hp.mgps.auto', 1, null); sim.set('hp.mgps.set', 2, null); sim.set('env.tSea', 30, null); const fl0 = s.f.sw_str_low || 0; sim.run(7200);
  T('warm water with the dose: no growth in the strainer', (s.f.sw_str_low || 0) - fl0 < 1e-4);
  sim.fault('mgps_anode2', 1); const tA = until(sim, (q) => al(q, 'MGPS-LOW'), 600, 5); sim.run(3600 * 4);
  T('copper anode of the chest in use without contact: dosing gone, alarm within two minutes, growth settling in the strainer (warm water, four hours)', tA > 0 && tA < 150 && c.ppb < 0.1 && (s.f.sw_str_low || 0) - fl0 > 0.003, `fouling +${f3((s.f.sw_str_low || 0) - fl0)} in 4 h`);
  sim.set('mt.req', 'start:mgpsanode2', null); sim.run(1); const refused = !s.mt.jobs.length;
  sim.valve('swHigh', 1); sim.valve('swLow', 0); sim.set('hp.mgps.on', 0, null); sim.run(30); const tJ = job(sim, 'mgpsanode2'); sim.set('hp.mgps.on', 1, null); sim.valve('swLow', 1); sim.valve('swHigh', 0); sim.run(300);
  T('renewal refused with the chest in use; done with the high chest carrying the sea water and the system off; dosing back on the low chest', refused && tJ > 0 && c.cu > HP.mgps.cuMass - 5 && Math.abs(c.ppb - 2) < 0.15 && !al(s, 'MGPS-LOW'), `${f0(tJ)} s, refused ${refused}, copper ${f0(c.cu)} g, ${f2(c.ppb)} ppb, alarm ${al(s, 'MGPS-LOW')}, in use ${c.inUse}, fault ${s.f.mgps_anode2}`);
  sim.set('hp.mgps.chest.1.cu', 2000, null); sim.run(120);
  T('anode below 10 %: renewal alarm', al(s, 'MGPS-ANODE'));
  sim.fault('mgps_panel', 1); sim.run(300);
  T('panel failed: no dosing', c.iCu < 0.01 && al(s, 'MGPS-LOW'));
}
console.log('States saved by earlier releases');
{
  const sim = new Sim(); const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.hp; delete st.env.salinity;
  sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(600);
  T('a state without the hull protection gets it: system on in automatic, sea water, the zones polarising, no alarm', !!s.hp && s.hp.on === 1 && s.env.salinity === 35 && s.hp.z.every((z) => z.auto && z.i > 10) && !al(s, 'HP-FWD-TR'));
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
