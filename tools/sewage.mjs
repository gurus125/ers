// Sewage treatment plant: the functions of the model; the plant in service; the discharge pump on its float
// switches; holding tank, shore connection and overboard; what goes in above the limits comes out above the
// limits; the blower stopped; the stroke of the dosing pump; every malfunction with what is seen of it;
// a repair; the cold ship; states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { STP, airFlow, oxygenAt, activityAt, effluent, chlorineDemand, coliforms, exceeded } from '../js/models/sewage.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

console.log('Functions');
{
  T('air: none with the blower stopped, all with clean diffusers, a fifth with fouled ones', airFlow(0, 0) === 0 && airFlow(1, 0) === 1 && near(airFlow(1, 1), 0.2, 1e-9));
  T('oxygen: about 2.5 mg/l with a working culture, none without air', near(oxygenAt(1, 1), 2.5, 0.05) && oxygenAt(0, 1) === 0, `${f2(oxygenAt(1, 1))} mg/l`);
  T('... rises when the bacteria stop consuming it, falls with more load', oxygenAt(1, 0.2) > 5 && oxygenAt(1, 1, 1.5) < oxygenAt(1, 1), `${f1(oxygenAt(1, 0.2))} mg/l at a fifth of the activity`);
  T('activity: follows the oxygen up to its full value, nearly none with a disinfecting cleaner', activityAt(0) === 0 && near(activityAt(STP.doFull / 2), 0.5, 1e-9) && activityAt(3) === 1 && near(activityAt(3, 1), 0.1, 1e-9));
  const good = effluent(1, 0.3), weak = effluent(0.8, 0.3), full = effluent(1, 0.85);
  T('effluent: within the limits with a working culture', exceeded({ ...good, coli: 30, cl: 0.3 }).length === 0, `BOD ${f0(good.bod)}, solids ${f0(good.tss)} mg/l`);
  T('... BOD and solids above the limits with a weak culture', weak.bod > STP.lim.bod && weak.tss > STP.lim.tss, `BOD ${f0(weak.bod)}, solids ${f0(weak.tss)} mg/l at 80 %`);
  T('... a full settling chamber carries solids over, the BOD stays', full.tss > 150 && full.bod === good.bod, `solids ${f0(full.tss)} mg/l`);
  T('chlorine demand rises with poor effluent', near(chlorineDemand(good.bod, good.tss), STP.dem0, 1e-9) && chlorineDemand(weak.bod, weak.tss) > STP.dem0 + 0.8, `${f2(chlorineDemand(weak.bod, weak.tss))} mg/l`);
  T('coliforms: a million without chlorine, below the limit with the normal residual', near(coliforms(0), 1e6, 1) && coliforms(0.35) < STP.lim.coli && coliforms(0.2) > STP.lim.coli, `${f0(coliforms(0.35))} per 100 ml`);
  T('... solids shield the bacteria, by one decade at most', near(coliforms(0, 500) / coliforms(0), 10, 1e-6) && coliforms(0, 60) > coliforms(0));
  T('the limits exceeded are named', exceeded({ tss: 40, bod: 30, coli: 500, cl: 0.6 }).join() === 'tss,bod,coli,cl' && exceeded({ tss: 20, bod: 15, coli: 30, cl: 0.6 }).join() === 'cl');
}

console.log('Plant in service');
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp, tank0 = p.clTank;
  sim.run(7200);
  T('at sea: blower and dosing pump running, discharge pump in AUTO, no alarm', s.m.sewb.on && s.m.sewd.on && !!w.sewAuto && s.al.n === 0);
  T('... steady: oxygen, culture, sludge blanket, residual chlorine', near(p.o2, 2.5, 0.05) && w.bio > 0.99 && p.bl < 0.55 && near(p.cl, 0.35, 0.02), `${f2(p.o2)} mg/l, blanket ${f2(p.bl)}, chlorine ${f2(p.cl)} mg/l`);
  T('... the dosing tank falls by the dose on the sewage', near(tank0 - p.clTank, (2 * STP.doseMax * STP.set0 * STP.in) / STP.sol, 0.005), `${f2(tank0 - p.clTank)} l in two hours`);
  T('... sludge return flowing, blower pressure normal', p.ret === 1 && near(p.pBlow, STP.pBlow, 0.01));
  sim.sewage('sample'); const r = p.smp;
  T('sample: all values within the limits', r && r.bad.length === 0 && r.tss === 20 && r.bod === 15 && r.coli < 100 && r.o2 === 2.5, r ? `solids ${r.tss}, BOD ${r.bod}, coliforms ${r.coli}, chlorine ${r.cl}, sludge ${r.sv} ml/l` : '');
  T('... written into the log', s.log.some((x) => /Sewage plant sample/.test(x.msg || x.text || JSON.stringify(x))));
}

console.log('Discharge pump, holding tank, shore connection');
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; w.sew = 2.75; const o0 = w.sewOvb;
  until(sim, (z) => z.m.sewp.on, 3600, 5); const lOn = w.sew;
  until(sim, (z) => !z.m.sewp.on, 3600, 5);
  T('AUTO: pump starts at the upper float switch and stops at the lower one', near(lOn, STP.lvlOn, 0.02) && near(w.sew, STP.lvlOff, 0.02), `${f2(lOn)} → ${f2(w.sew)} m³`);
  T('... the difference went overboard within the limits', near(w.sewOvb - o0, lOn - w.sew, 0.08) && w.sewBad === 0 && p.portOvb === 0, `${f2(w.sewOvb - o0)} m³`);
  sim.valve('sewOvbV', 0); sim.set('wst.sewAuto', 0, 'manual'); sim.motor('sewp', 'start'); sim.run(60);
  T('all ways out shut: the pump runs without flow', s.m.sewp.on && p.q === 0);
  sim.valve('sewShore', 1); sim.run(60);
  T('the shore connection takes nothing at sea', p.q === 0 && p.shore === 0);
}
{
  const sim = load('inport'), s = sim.s, w = s.wst, p = w.stp; w.sew = 2.78; const h0 = p.hold, o0 = w.sewOvb;
  T('in port: overboard valve shut', !s.v.sewOvbV);
  sim.valve('sewHoldV', 1); until(sim, (z) => z.m.sewp.on, 1800, 5); until(sim, (z) => !z.m.sewp.on, 3600, 5);
  T('... the plant pumped to the holding tank, nothing overboard', near(p.hold - h0, STP.lvlOn - STP.lvlOff, 0.08) && w.sewOvb === o0 && p.holdBad === 0, `holding tank ${f2(h0)} → ${f2(p.hold)} m³`);
  sim.set('wst.sewAuto', 0, 'manual'); sim.valve('sewHoldV', 0); sim.valve('sewSucP', 0); sim.valve('sewSucH', 1); sim.valve('sewShore', 1); sim.motor('sewp', 'start');
  const hBefore = p.hold; until(sim, (z) => z.wst.stp.hold === 0, 7200, 5); sim.run(30);
  T('... holding tank emptied to the reception facility', p.hold === 0 && near(p.shore, hBefore, 0.01) && w.sewOvb === o0 && p.q === 0, `${f2(p.shore)} m³ ashore`);
  sim.motor('sewp', 'stop'); sim.valve('sewSucH', 0); sim.valve('sewSucP', 1); sim.valve('sewShore', 0); sim.valve('sewOvbV', 1); w.sew = 2.0; sim.motor('sewp', 'start'); sim.run(120);
  T('... effluent overboard in port is counted on its own', near(p.portOvb, (STP.pump * 120) / 3600, 0.005) && w.sewBad === 0, `${f2(p.portOvb)} m³`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; p.hold = STP.hold - 0.05; w.sew = 2.0;
  sim.valve('sewOvbV', 0); sim.valve('sewHoldV', 1); sim.set('wst.sewAuto', 0, 'manual'); sim.motor('sewp', 'start'); sim.run(300);
  T('holding tank full: no more flow, level high alarm', near(p.hold, STP.hold, 1e-6) && p.q === 0 && al(s, 'SEW-HOLD-LH'));
}
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; sim.fault('sew_dose', 1); sim.run(1800); w.sew = 2.0; p.hold = 0; p.holdBad = 0;
  sim.valve('sewOvbV', 0); sim.valve('sewHoldV', 1); sim.set('wst.sewAuto', 0, 'manual'); sim.motor('sewp', 'start'); sim.run(600); sim.motor('sewp', 'stop');
  T('effluent above the limits pumped to the holding tank: nothing unlawful yet', near(p.hold, 0.5, 0.01) && near(p.holdBad, p.hold, 1e-6) && w.sewBad === 0, `${f2(p.hold)} m³ held`);
  sim.fault('sew_dose', 0); sim.run(3600); sim.sewage('sample');
  T('... dosing restored: the plant is within the limits again after an hour', p.smp.bad.length === 0 && p.bad === 0, `chlorine ${p.smp.cl} mg/l, coliforms ${p.smp.coli}`);
  sim.valve('sewHoldV', 0); sim.valve('sewSucP', 0); sim.valve('sewSucH', 1); sim.valve('sewOvbV', 1); sim.motor('sewp', 'start'); sim.run(900);
  T('... the held effluent pumped overboard counts as above the limits', p.hold === 0 && near(w.sewBad, 0.5, 0.01), `${f2(w.sewBad)} m³`);
}

console.log('Blower stopped');
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; sim.motor('sewb', 'stop'); sim.run(300);
  T('aeration failure alarm, no sludge return', al(s, 'SEW-AIR') && p.ret === 0 && p.pBlow < 0.01);
  sim.run(3300); sim.sewage('sample');
  T('after an hour: no oxygen, culture suffering, effluent above the limits', p.smp.o2 < 0.1 && w.bio < 0.85 && p.smp.bad.includes('tss') && p.smp.bad.includes('bod') && p.smp.bad.includes('coli'), `culture ${f0(100 * w.bio)} %, solids ${p.smp.tss}, BOD ${p.smp.bod}`);
  sim.motor('sewb', 'start'); const t0 = s.t; until(sim, (z) => !z.wst.stp.bad, 6 * 3600, 30);
  T('blower started again: hours until the effluent is within the limits', !p.bad && s.t - t0 > 3600 && s.t - t0 < 5 * 3600, `${f1((s.t - t0) / 3600)} h`);
}

console.log('Dosing');
{
  const sim = load('sea'), s = sim.s, p = s.wst.stp;
  for (let k = 0; k < 7; k++) sim.sewage('dose+'); sim.run(2400); sim.sewage('sample');
  T('stroke raised to 61 %: residual chlorine above its limit', near(p.set, 0.61, 1e-9) && p.smp.bad.join() === 'cl', `${p.smp.cl} mg/l`);
  for (let k = 0; k < 11; k++) sim.sewage('dose-'); sim.run(3000); sim.sewage('sample');
  T('stroke lowered to 39 %: no residual, coliforms above the limit', near(p.set, 0.39, 1e-9) && p.smp.bad.join() === 'coli', `${p.smp.cl} mg/l, ${p.smp.coli} per 100 ml`);
  for (let k = 0; k < 4; k++) sim.sewage('dose+'); p.clTank = 0.001; sim.run(2400);
  T('dosing tank empty: alarm, no chlorine', p.clTank === 0 && al(s, 'SEW-CL-LL') && p.cl < 0.02);
  sim.sewage('refill'); sim.run(3000);
  T('tank filled: alarm cleared, residual back', p.clTank > 24.9 && !al(s, 'SEW-CL-LL') && near(p.cl, 0.35, 0.02) && !p.bad, `${f2(p.cl)} mg/l`);
}

console.log('Malfunctions');
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; sim.fault('sew_diff', 1); sim.run(5400); sim.sewage('sample');
  T('diffusers fouled: blower pressure high alarm, oxygen low, effluent above the limits', al(s, 'SEW-BLOW-PH') && near(p.pBlow, STP.pBlow + STP.pFoul, 0.01) && p.smp.o2 < 1 && p.smp.bad.includes('bod'), `${f2(p.pBlow)} bar, ${p.smp.o2} mg/l, BOD ${p.smp.bod}`);
  for (let k = 0; k < 27; k++) sim.sewage('dose+'); sim.run(2400); sim.sewage('sample');
  T('... full stroke brings the coliforms down for the time being, BOD and solids stay', p.set === 1 && !p.smp.bad.includes('coli') && p.smp.bad.includes('bod') && p.smp.bad.includes('tss'), `${p.smp.cl} mg/l, ${p.smp.coli} per 100 ml, BOD ${p.smp.bod}`);
  // the repair: blower stopped and locked off for the work
  sim.motor('sewb', 'stop'); sim.run(5); sim.set('m.sewb.iso', 1, 'Aeration blower isolated and locked off');
  sim.set('mt.req', 'start:sewdiff', 'Permit to work signed'); sim.set('mt.rate', 60, null); until(sim, (z) => z.mt.hist.some((r) => r.id === 'sewdiff' && r.res === 'done'), 7200, 10);
  sim.set('m.sewb.iso', 0, 'Isolation removed'); sim.motor('sewb', 'start'); sim.run(900);
  T('... diffusers cleaned: pressure normal, oxygen rising', !s.f.sew_diff && near(p.pBlow, STP.pBlow, 0.01) && p.o2 > 2, `${f2(p.o2)} mg/l`);
}
{
  const sim = load('sea'), s = sim.s, p = s.wst.stp; sim.fault('sew_diff', 0.5); sim.run(3600);
  T('diffusers half fouled: pressure alarm as an early warning, effluent still within the limits', al(s, 'SEW-BLOW-PH') && !p.bad && p.o2 > STP.doFull, `${f2(p.pBlow)} bar, ${f2(p.o2)} mg/l`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; sim.fault('sew_ret', 1); p.bl = 0.66; sim.run(3600); sim.sewage('sample');
  T('sludge return blocked: no flow in the sight glass, solids carried over, BOD normal', p.ret === 0 && p.smp.bad.includes('tss') && !p.smp.bad.includes('bod') && p.smp.o2 > 2, `solids ${p.smp.tss} mg/l, settled sludge ${p.smp.sv} ml/l`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; sim.fault('sew_toxic', 1); sim.run(3600); sim.sewage('sample');
  T('disinfecting cleaner: oxygen higher than normal with BOD and solids above the limits', p.smp.o2 > 2.8 && p.smp.bad.includes('bod') && p.smp.bad.includes('tss') && s.al.n === 0, `${p.smp.o2} mg/l, BOD ${p.smp.bod}`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp, t0 = p.clTank; sim.fault('sew_dose', 1); sim.run(2400); sim.sewage('sample');
  T('dosing pump diaphragm: pump running, tank level standing, only the coliforms above the limit', s.m.sewd.on && p.clTank === t0 && p.smp.bad.join() === 'coli' && s.al.n === 0, `${p.smp.coli} per 100 ml`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wst; sim.fault('sew_float', 1); w.sew = 3.55; sim.run(3600);
  T('float switch stuck: pump not started in AUTO, level high alarm', !s.m.sewp.on && al(s, 'SEW-LH'), `${f2(w.sew)} m³`);
  sim.motor('sewp', 'start'); sim.run(600);
  T('... started by hand: the level falls', w.sew < 3.2);
}
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; sim.fault('sew_sludge', 1); p.bl = 0.62; sim.run(5400); sim.sewage('sample');
  T('settling chamber full: settled sludge high, solids above the limit with return flow and normal BOD', p.ret === 1 && p.smp.sv > 150 + 700 * STP.blCarry && p.smp.bad.includes('tss') && !p.smp.bad.includes('bod'), `${p.smp.sv} ml/l, solids ${p.smp.tss}`);
  T('... the poor effluent has used up the chlorine: coliforms above the limit as well', p.smp.bad.includes('coli') && p.smp.cl < 0.1);
}
{
  const sim = load('sea'), s = sim.s, w = s.wst, p = w.stp; sim.fault('sew_block', 1); w.sew = 2.79; sim.run(1800);
  T('overboard line blocked: pump running without flow', s.m.sewp.on && p.q === 0 && w.sew > 2.8);
  sim.valve('sewHoldV', 1); sim.run(600);
  T('... the holding tank still takes the effluent', p.q > 2.9 && p.toHold > 0.4);
}
{
  const sim = load('sea'), s = sim.s; sim.fault('trip_sewd', 1); sim.run(2400);
  T('dosing pump tripped: alarm, no residual chlorine', !s.m.sewd.on && al(s, 'TRIP-SEWD') && s.wst.stp.cl < 0.02);
}

console.log('Cold ship and older states');
{
  const c = load('cold'), s = c.s; c.run(600);
  T('cold ship: plant out of service, no alarm of the plant', !s.m.sewb.on && !s.m.sewd.on && !['SEW-AIR', 'SEW-BLOW-PH', 'SEW-CL-LL', 'SEW-HOLD-LH', 'SEW-LH'].some((a) => al(s, a)) && s.wst.stp.bad === 1);
  const sim = load('sea'); const j = JSON.parse(sim.snapshot()); delete j.wst.stp; delete j.m.sewd; for (const v of ['sewSucP', 'sewSucH', 'sewHoldV', 'sewShore']) delete j.v[v];
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(600); const p = old.s.wst.stp;
  T('a state saved by an older version: plant in service with dosing, within the limits', !!p && old.s.m.sewd.on && !!old.s.v.sewSucP && !p.bad && near(p.cl, 0.35, 0.02) && old.s.al.n === 0, p ? `chlorine ${f2(p.cl)} mg/l` : '');
}

console.log(fails ? `\n${fails} check(s) failed` : '\nsewage treatment plant: all checks passed');
process.exit(fails ? 1 : 0);
