// Voyage and energy efficiency: fuel and carbon account, carbon intensity indicators, hull and
// propeller reference, trim, voyage reports and the just-in-time passage plan.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { VOY, fuelFlows, fuelSums, fuelOnBoard, indicators, ciiRequired, ciiRating, cargoMass, passagePlan, fuelAtSpeed } from '../js/models/voyage.js';
import { hullFactors, trimOpt, settle, speedAt, powerAt } from '../js/models/ship.js';

const IC = readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8');
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(74)} ${info}`); };
const fresh = () => { const sim = new Sim(); sim.restore(IC); return sim; };
const finite = (o, path = 's') => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && !Number.isFinite(v)) return path + '.' + k; if (v && typeof v === 'object') { const r = finite(v, path + '.' + k); if (r) return r; } } return ''; };

// ---------------- carbon intensity indicator ----------------
{
  const ref = VOY.ciiA * VOY.dwt ** -VOY.ciiC;
  T('reference line of a 50 000 dwt tanker', Math.abs(ref - 7.137) < 0.01, ref.toFixed(3) + ' g CO2/(dwt nm)');
  T('required CII 2023 is 5 % and 2026 is 11 % below the reference', Math.abs(ciiRequired(2023) / ref - 0.95) < 1e-9 && Math.abs(ciiRequired(2026) / ref - 0.89) < 1e-9, `${ciiRequired(2023).toFixed(3)} / ${ciiRequired(2026).toFixed(3)}`);
  T('required CII falls every year to 2030', [2024, 2025, 2026, 2027, 2028, 2029, 2030].every((y) => ciiRequired(y) < ciiRequired(y - 1)), ciiRequired(2030).toFixed(3));
  const r = ciiRequired(2026);
  T('rating boundaries 0.82 / 0.93 / 1.08 / 1.28 of the required value', [0.81, 0.83, 0.92, 0.94, 1.07, 1.09, 1.27, 1.29].map((k) => ciiRating(k * r, 2026)).join('') === 'ABBCCDDE');
}

// ---------------- fuel and carbon account ----------------
{
  const sim = fresh(), s = sim.s;
  sim.run(60);
  T('departure report on file at full away, counters at zero', s.voy.rep.length === 1 && s.voy.rep[0].k === 'dep' && s.voy.dist < 0.3);
  const rob0 = fuelOnBoard(s), q0 = fuelSums(s.voy), d0 = s.voy.dist, sl0 = s.fo.sludge;
  sim.run(1800);
  const rob1 = fuelOnBoard(s), q1 = fuelSums(s.voy);
  const burned = q1.all - q0.all, drawn = (rob0.hfo + rob0.mdo - rob1.hfo - rob1.mdo) * 1000 - (s.fo.sludge - sl0) * 950;
  T('fuel counted at the consumers equals the fall of the tank contents', Math.abs(burned / drawn - 1) < 0.03, `${burned.toFixed(0)} kg burned, ${drawn.toFixed(0)} kg out of the tanks`);
  T('carbon dioxide from the fuel mass: 3.114 t/t heavy fuel, 3.206 t/t diesel oil', Math.abs(s.voy.co2 - (q1.hfo * 3.114 + q1.mdo * 3.206)) < 1e-6 * s.voy.co2, `${(s.voy.co2 / 1000).toFixed(2)} t`);
  const i = indicators(s.voy, cargoMass(s));
  T('distance by the speed log, mean speed and slip of the passage', Math.abs(s.voy.dist - d0 - (s.ship.kn * 1800) / 3600) < 0.05 && Math.abs(i.kn - s.ship.kn) < 0.05 && Math.abs(i.slip - s.ship.slip) < 0.3, `${i.kn.toFixed(2)} kn, slip ${i.slip.toFixed(1)} %`);
  T('AER and EEOI of the passage agree with the present values at steady speed', Math.abs(i.aer / s.voy.aer - 1) < 0.02 && Math.abs(i.eeoi / s.voy.eeoi - 1) < 0.02, `AER ${i.aer.toFixed(2)}, EEOI ${i.eeoi.toFixed(2)}`);
  T('loaded at sea speed: rating B or C of the year 2026', 'BC'.includes(ciiRating(s.voy.aer, 2026)), ciiRating(s.voy.aer, 2026));
  T('specific consumption of the period equals the engine read-out', Math.abs(i.sfoc - s.me.sfoc) < 1.5, `${i.sfoc.toFixed(1)} / ${s.me.sfoc.toFixed(1)} g/kWh`);
  // grades
  const f = fuelFlows(s);
  T('main engine on heavy fuel, generator on diesel oil', f.meH > 0.3 && f.meD < 0.01 * f.meH && f.dgD > 0.02 && f.dgH === 0);
  s.fo.eng.x = 0.4; s.fo.dgSel = 1; s.fo.blrSel = 1; s.stm.mFuel = 0.01;
  const g = fuelFlows(s);
  T('blend at the engine, generators on the loop and boiler on heavy fuel are split by grade', Math.abs(g.meD / (g.meH + g.meD) - 0.4) < 1e-9 && Math.abs(g.dgD / (g.dgH + g.dgD) - 0.4) < 1e-9 && g.blH === 0.01 && g.blD === 0);
}
{
  const sim = fresh(), s = sim.s;
  sim.incin('start'); sim.run(120);
  T('incinerator burner counted as diesel oil', s.voy.inD > 0.05 && fuelFlows(s).inD > 0, `${s.voy.inD.toFixed(2)} kg`);
  sim.edg('start'); sim.run(120);
  T('emergency generator counted as diesel oil', s.voy.edD > 0.05, `${s.voy.edD.toFixed(2)} kg`);
  T('all values finite', !finite(s), finite(s));
}

// ---------------- hull and propeller against the clean ship ----------------
{
  const sim = fresh(), s = sim.s;
  sim.run(900);
  T('clean ship at sea speed lies on her reference curve', s.voy.steady === 1 && Math.abs(s.voy.sLoss) < 0.3 && Math.abs(s.voy.pEx) < 1, `speed ${s.voy.sLoss.toFixed(2)} %, power ${s.voy.pEx.toFixed(2)} %`);
  const rf = hullFactors(s).draft, p = s.voy.pProp * 1000;
  T('speed and power functions are each other\'s inverse', Math.abs(powerAt(speedAt(p, rf), rf) / p - 1) < 1e-9);
  T('reference power follows the cube of the speed', Math.abs(powerAt(6, rf) / powerAt(3, rf) - 8) < 1e-9);
  const slip0 = s.ship.slip, kn0 = s.ship.kn, perNm0 = s.voy.perNm, aer0 = s.voy.aer;
  // slow steaming
  sim.set('mec.fine', -12, 'Speed fine setting'); sim.run(2400);
  T('slow steaming at 100 rpm: fuel per mile at least 15 % lower, rating A', s.voy.perNm < 0.85 * perNm0 && ciiRating(s.voy.aer, 2026) === 'A', `${perNm0.toFixed(1)} -> ${s.voy.perNm.toFixed(1)} kg/nm, AER ${aer0.toFixed(2)} -> ${s.voy.aer.toFixed(2)}`);
  T('still on the reference curve at the lower speed', s.voy.steady === 1 && Math.abs(s.voy.pEx) < 1, `${s.voy.pEx.toFixed(2)} %`);
  // shaft generator instead of the diesel generator
  const co2a = s.voy.co2h, fDa = s.voy.fD;
  sim.sgen('on'); sim.sgen('close'); sim.run(60); for (let i = 0; i < 3; i++) if (s.el.gen[i].cb) sim.gen(i, 'stop');
  sim.run(1500);
  T('shaft generator instead of the diesel generator: diesel oil saved, less carbon dioxide', s.el.sg.cb && s.voy.fD < 0.1 * fDa && s.voy.co2h < co2a, `MDO ${fDa.toFixed(0)} -> ${s.voy.fD.toFixed(0)} kg/h, CO2 ${co2a.toFixed(0)} -> ${s.voy.co2h.toFixed(0)} kg/h`);
  void slip0; void kn0;
}
{
  const sim = fresh(), s = sim.s;
  sim.run(600); const slip0 = s.ship.slip, kn0 = s.ship.kn;
  sim.fault('hull_foul', 0.5); settle(s); sim.run(900);
  T('fouled hull: more power for the speed, speed loss, higher slip', s.voy.pEx > 12 && s.voy.sLoss < -4 && s.ship.slip > slip0 + 2, `power +${s.voy.pEx.toFixed(1)} %, speed ${s.voy.sLoss.toFixed(1)} %, slip ${slip0.toFixed(1)} -> ${s.ship.slip.toFixed(1)} %`);
  T('settle() puts the ship at her steady speed for the hull condition', Math.abs(s.ship.kn - kn0) > 0.4 && s.voy.steady === 1, `${kn0.toFixed(2)} -> ${s.ship.kn.toFixed(2)} kn`);
  sim.fault('hull_foul', 0); sim.fault('prop_foul', 0.5); settle(s); sim.run(900);
  T('rough propeller: more power at the same revolutions, slip unchanged', s.voy.pEx > 8 && Math.abs(s.ship.slip - slip0) < 0.4, `power +${s.voy.pEx.toFixed(1)} %, slip ${s.ship.slip.toFixed(1)} %`);
}

// ---------------- trim ----------------
{
  const sim = fresh(), s = sim.s;
  sim.run(600); const kn0 = s.ship.kn;
  T('loaded ship of the initial condition is at her best trim', hullFactors(s).trim < 1e-4 && Math.abs(trimOpt(s.bal.draft) + 0.1) < 1e-9, `trim ${s.bal.trim.toFixed(2)} m`);
  T('best trim in ballast is by the stern', trimOpt(7) > 0.8 && trimOpt(8.75) > trimOpt(10));
  s.bal.t.fpt = 900; sim.run(1500);
  const hf = hullFactors(s);
  T('one metre by the head costs about 2 % of resistance and speed', Math.abs(s.bal.trim - trimOpt(s.bal.draft)) > 1 && hf.trim > 0.02 && hf.trim < 0.03 && s.ship.kn < kn0 - 0.05 && s.voy.pEx > 1.5, `trim ${s.bal.trim.toFixed(2)} m, +${(hf.trim * 100).toFixed(1)} %, ${kn0.toFixed(2)} -> ${s.ship.kn.toFixed(2)} kn`);
  s.bal.t.fpt = 1500; s.bal.t.apt = 0; s.bal.t.w1p = s.bal.t.w1s = 2500; sim.run(5);
  T('added resistance by trim is limited to 15 %', hullFactors(s).trim === 0.15, `trim ${s.bal.trim.toFixed(2)} m`);
}

// ---------------- voyage reports ----------------
{
  const sim = fresh(), s = sim.s;
  sim.run(1200); sim.set('voy.req', 'noon', 'Voyage report: Noon'); sim.run(1);
  const r = s.voy.rep.at(-1);
  T('noon report: period, distance, speed and fuel by consumer and grade agree', r.k === 'noon' && Math.abs(r.dist - r.kn * r.run) < 0.08 && Math.abs(r.me + r.dg + r.bl + r.ot - r.hfo - r.mdo) < 0.3 && Math.abs(r.h - 1200 / 3600) < 0.01, `${r.dist} nm, ${r.kn} kn, ${r.hfo} kg HFO, ${r.mdo} kg MDO`);
  T('report carries tank contents, draught, trim and the rating of the period', r.robH > 500 && r.robD > 50 && r.draft > 10 && 'ABC'.includes(r.rate) && r.rate !== '', `${r.robH} t HFO, ${r.robD} t MDO, rating ${r.rate}`);
  sim.run(600); sim.set('voy.req', 'arr', 'Voyage report: Arrival'); sim.run(1);
  const a = s.voy.rep.at(-1);
  T('next report covers only the period since the last one', a.k === 'arr' && Math.abs(a.h - 601 / 3600) < 0.01 && a.dist < r.dist, `${a.dist} nm in ${a.h} h`);
  s.clock = 43200 - 5; sim.run(10);
  T('noon report taken automatically at 12:00 on passage', s.voy.rep.length === 3 || (s.voy.rep.length === 4 && s.voy.rep.at(-1).k === 'noon'), `${s.voy.rep.length} reports`);
  sim.run(3000); s.clock = 43200 - 5; sim.run(10);
  T('... once a mile has been made since the last report', s.voy.rep.length === 4 && s.voy.rep.at(-1).k === 'noon');
  sim.set('voy.req', 'dep', 'Voyage report: Departure'); sim.run(1);
  T('departure report sets the passage counters to zero and keeps the reports', s.voy.dist < 0.01 && s.voy.co2 < 5 && s.voy.rep.length === 5 && s.voy.rep.at(-1).k === 'dep');
  for (let k = 0; k < 70; k++) { sim.set('voy.req', 'noon', null); sim.run(0.05); }
  T('at most 60 reports are kept', s.voy.rep.length === VOY.reports);
  T('reports are in the event log', s.log.some((l) => /REPORT Noon report/.test(l.x)) && s.log.some((l) => /REPORT Departure report/.test(l.x)));
}

// ---------------- just-in-time arrival ----------------
{
  const sim = fresh(), s = sim.s;
  sim.run(600);
  T('no passage plan without distance and time', passagePlan(s) === null);
  sim.set('voy.toGo', 130, 'Distance to go'); sim.set('voy.eta', s.t + 10 * 3600, 'Required arrival'); sim.run(10);
  const p = passagePlan(s);
  T('required speed is distance to go over time left', Math.abs(p.req - s.voy.toGo / ((s.voy.eta - s.t) / 3600)) < 1e-9 && Math.abs(p.req - 13) < 0.05, `${p.req.toFixed(2)} kn, about ${p.rpm.toFixed(0)} rpm`);
  T('at full speed the ship is early and the required speed saves fuel', p.late < -1 && p.fuelReq < p.fuelNow - 1.5, `${(-p.late * 60).toFixed(0)} min early, ${p.fuelNow.toFixed(1)} t against ${p.fuelReq.toFixed(1)} t`);
  const est = fuelAtSpeed(s, s.ship.kn);
  T('fuel estimate at the present speed agrees with the present consumption', Math.abs(est.all / (s.voy.fH + s.voy.fD) - 1) < 0.02, `${est.all.toFixed(0)} / ${(s.voy.fH + s.voy.fD).toFixed(0)} kg/h`);
  sim.set('mec.fine', Math.round(p.rpm) - 115, 'Speed fine setting'); sim.run(2400);
  const p2 = passagePlan(s), f2 = s.voy.fH + s.voy.fD;
  T('at the revolutions proposed the ship arrives within 10 minutes of the booked time', s.voy.steady === 1 && Math.abs(p2.late) * 60 < 10, `${(p2.late * 60).toFixed(0)} min`);
  T('consumption at the required speed was predicted within 3 %', Math.abs((p.fuelReq * 1000) / ((s.voy.eta - s.t) / 3600 + 2410 / 3600) / f2 - 1) < 0.03, `${((p.fuelReq * 1000) / 10).toFixed(0)} kg/h predicted, ${f2.toFixed(0)} kg/h measured`);
  const d = s.voy.toGo; sim.run(600);
  T('distance to go counts down with the distance made good', Math.abs(d - s.voy.toGo - (s.ship.kn * 600) / 3600) < 0.02);
  sim.set('voy.toGo', 0.02, 'Distance to go'); sim.run(30);
  T('end of the passage is recorded', s.voy.toGo === 0 && s.log.some((l) => /End of the passage/.test(l.x)));
}

// ---------------- older snapshots ----------------
{
  const j = JSON.parse(IC); delete j.voy; delete j.igg.mf; delete j.wst.inc.mf;
  const sim = new Sim(); sim.restore(j); sim.run(60);
  T('state saved before this release gets its voyage account on loading', !!sim.s.voy && sim.s.voy.co2 > 50 && !finite(sim.s.voy));
}
console.log(fails ? `\n${fails} check(s) failed` : '\nvoyage and energy efficiency: all checks passed');
process.exit(fails ? 1 : 0);
