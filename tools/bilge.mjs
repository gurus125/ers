// Bilge system: the pump and suction functions; pumping one well, several wells, an empty well left open;
// clogged strainers and their cleaning; a broken valve spindle; the level switch; a leaking pump gland and
// the fill rate; flooding and the emergency suction; the holding tank full; states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { BLG, lineR, pumpSuction } from '../js/models/bilge.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const wells = (sim, a, b, c) => { const x = sim.s.blg; x.wFwd = a; x.wAftP = b; x.wAftS = c; x.prev = [a, b, c]; };

// ---------------------------------------------------------------- functions
const one = pumpSuction([lineR(0)], 0), two = pumpSuction([lineR(0), lineR(0)], 0), clog = pumpSuction([lineR(1)], 0), air = pumpSuction([lineR(0)], 1);
T('clean suction: full stroke at about half a bar of vacuum', one.q === BLG.q && one.vac > 0.3 && one.vac < 0.6 && !one.cav, `${f2(one.vac)} bar`);
T('two suctions in parallel: less vacuum, the flow shared equally', two.q === BLG.q && two.vac < one.vac && near(two.share[0], 0.5, 1e-9), `${f2(two.vac)} bar`);
T('clogged strainer: the pump cavitates at its vacuum limit and delivers less', clog.cav === 1 && near(clog.vac, BLG.vacMax, 1e-9) && clog.q < 0.6 * BLG.q, `${f1(clog.q)} m³/h`);
T('an open suction to an empty well: air, hardly any vacuum, a tenth of the water', air.air === 1 && air.vac === BLG.vacAir && near(air.q, BLG.q * BLG.airWater, 1e-9));
T('no suction open: no delivery, full vacuum', pumpSuction([], 0).q === 0 && pumpSuction([], 0).vac > BLG.vacMax);

// ---------------------------------------------------------------- pumping
{
  const a = load('sea'), s = a.s, b = s.blg; wells(a, 0.3, 0.3, 1.5); const h0 = b.hold;
  a.valve('blgAftS', 1); a.motor('blgp', 'start'); a.run(600);
  T('aft starboard well pumped alone: full stroke into the holding tank', near(b.q, BLG.q, 0.01) && near(b.hold - h0, BLG.q / 6, 0.03) && near(b.wAftS, 1.5 - BLG.q / 6 + (BLG.leak / 6), 0.03) && !b.air, `${f2(b.wAftS)} m³ left, ${f2(b.vac)} bar`);
  a.run(1100);
  T('... run dry: air in the suction, alarm after a minute, the pump runs light', b.air === 1 && b.wAftS < BLG.dry + BLG.reprime && al(s, 'BLGP-AIR') && s.m.blgp.lf < 1);
  const c = load('sea'), C = c.s.blg; wells(c, 0.02, 1.0, 1.0); c.valve('blgFwd', 1); c.valve('blgAftP', 1); c.motor('blgp', 'start'); c.run(600);
  T('empty forward well left open with aft port: aft port hardly goes down', C.air === 1 && C.wAftP > 0.9, `${f2(C.wAftP)} m³ after 10 min`);
  c.valve('blgFwd', 0); c.run(600);
  T('... forward suction shut: aft port pumped at full stroke', !C.air && C.wAftP < 0.2, `${f2(C.wAftP)} m³`);
  const d = load('sea'), D = d.s.blg; wells(d, 1, 1, 1); D.hold = BLG.hold - 0.1; d.valve('blgAftS', 1); d.motor('blgp', 'start'); d.run(600);
  T('holding tank full: nothing more pumped', near(D.hold, BLG.hold, 1e-9) && D.wAftS > 0.9);
}
// ---------------------------------------------------------------- strainers, valve, level switch
{
  const a = load('sea'), s = a.s, b = s.blg; wells(a, 0.3, 1.2, 0.3); a.fault('blg_str2', 1); a.valve('blgAftP', 1); a.motor('blgp', 'start'); a.run(120);
  T('aft port strainer clogged: vacuum alarm, delivery well below the stroke', al(s, 'BLGP-VAC') && b.cav === 1 && b.q < 3, `${f1(b.q)} m³/h at ${f2(b.vac)} bar`);
  a.motor('blgp', 'stop'); a.run(5); a.set('m.blgp.iso', 1, 'isolated'); a.set('mt.rate', 60, null); a.set('mt.req', 'start:blgstr2', 'Permit to work signed');
  let t = 0; while (t < 3600 && !s.mt.hist.some((r) => r.id === 'blgstr2')) { a.run(30); t += 30; }
  a.set('m.blgp.iso', 0, 'removed'); a.motor('blgp', 'start'); a.run(60);
  T('... strainer cleaned under a permit: full stroke again', s.mt.hist.some((r) => r.id === 'blgstr2' && r.res === 'done') && !s.f.blg_str2 && b.str[1] < 0.001 && near(b.q, BLG.q, 0.01));
  const c = load('sea'), C = c.s; wells(c, 1.0, 0.3, 0.3); c.fault('blg_valve', 1); c.valve('blgFwd', 1); c.motor('blgp', 'start'); c.run(300);
  T('forward valve spindle broken: valve shown open, nothing lifted, full vacuum', C.v.blgFwd === 1 && C.blg.q === 0 && C.blg.wFwd >= 1.0 && C.blg.vac > BLG.vacMax);
  const e = load('sea'), E = e.s; wells(e, 0.3, 0.3, 2.0); e.fault('blg_float', 1); e.run(60);
  const f = load('sea'), F = f.s; wells(f, 0.3, 0.3, 2.0); f.run(60);
  T('level switch stuck: no high level alarm at 2 m³, the sound switch gives it', !al(E, 'BLG-AFTS') && al(F, 'BLG-AFTS'));
}
// ---------------------------------------------------------------- leaks and fill rates
{
  const a = load('sea'), s = a.s, b = s.blg; a.run(7200);
  T('normal service: each well fills at a few tens of litres an hour', b.rate.every((r) => r > 0.01 && r < 0.06), b.rate.map((r) => (r * 1000).toFixed(0) + ' l/h').join(', '));
  a.fault('blg_gland', 1); a.run(7200);
  T('No.1 sea water pump gland leaking: aft starboard fill rate about 0.6 m³/h', near(b.rate[2], BLG.gland + BLG.leak, 0.06), `${(b.rate[2] * 1000).toFixed(0)} l/h`);
  a.motor('swp2', 'start'); a.run(20); a.motor('swp1', 'stop'); a.run(7200);
  T('... changed over to No.2: the rate falls to a tenth of the leak', b.rate[2] < 0.15 && !s.m.swp1.on, `${(b.rate[2] * 1000).toFixed(0)} l/h`);
}
// ---------------------------------------------------------------- flooding
{
  const a = load('sea'), s = a.s, b = s.blg; a.fault('bilge_flood', 0.8); a.valve('blgAftS', 1); a.motor('blgp', 'start'); a.run(900);
  T('flooding at 20 m³/h: the bilge pump cannot keep up, water above the tank top', b.flood > 0 && al(s, 'BLG-FLOOD'), `${f1(b.flood)} m³ above the tank top`);
  a.valve('blgEmerg', 1); a.run(300);
  T('... emergency suction through the sea water pump: well and tank top cleared, overboard counted', b.flood === 0 && b.wAftS < 0.5 && b.ovbEmerg > 3, `${f1(b.ovbEmerg)} m³ overboard`);
}
// ---------------------------------------------------------------- older states
{
  const sim = load('sea'), j = JSON.parse(JSON.stringify(sim.s)); delete j.blg.str; delete j.blg.rate; delete j.blg.prev;
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(600);
  T('state saved by an older version: strainers and fill rates added, plant runs on', Array.isArray(old.s.blg.str) && old.s.blg.rate.length === 3 && Number.isFinite(old.s.blg.wAftS));
}
console.log(fails ? `\n${fails} check(s) failed` : '\nbilge system: all checks passed');
process.exit(fails ? 1 : 0);
