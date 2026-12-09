// Boiler combustion: air ratio and flue gas, furnace heat balance, firing rates, servomotor,
// air setting, fuel temperature and change-over, soot, malfunctions and repairs, raising steam.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { BLR, lamSet, o2Dry, co2Dry, coPpm, smokeNo, unburnt, atomPoor, furnace } from '../js/models/boiler.js';
import { STM } from '../js/models/steam.js';
import { JOB_BY_ID } from '../js/models/maint.js';
import { hfg, CP_W } from '../js/core/props.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 6 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
/** In port with the boiler firing; on residual fuel if asked for. */
const port = (hfo = 1) => { const sim = load('inport'); if (hfo) { sim.set('fo.blrSel', 1, 'Boiler fuel selector HFO'); sim.run(240); } return sim; };
/** Burner on hand control at a firing rate, settled. */
const hand = (sim, rate, sec = 180) => { sim.set('stm.brn.auto', 0, 'AUTO'); sim.set('stm.brn.manLoad', rate, 'Firing rate'); sim.run(sec); return sim.s.stm.cmb; };
const off = (sim) => { sim.set('stm.brn.sw', 0, 'Burner'); until(sim, (s) => s.stm.brn.state === 'off', 120, 1); };
const on = (sim) => { sim.set('stm.brn.sw', 1, 'Burner'); until(sim, (s) => s.stm.brn.state === 'fire', 120, 1); };

// ---------------------------------------------------------------- the relations
{
  T('air a kilogram of fuel needs: 13.8 kg for residual fuel, 14.5 kg for distillate', BLR.hfo.aSt === 13.8 && BLR.mdo.aSt === 14.5);
  T('oxygen in the flue gas: none at λ 1, 3.4 % at 1.18, 5.7 % at 1.35, rising with the air', o2Dry(1) === 0 && Math.abs(o2Dry(1.18) - 3.4) < 0.1 && Math.abs(o2Dry(1.35) - 5.7) < 0.1 && o2Dry(2) > o2Dry(1.5), `${f1(o2Dry(1.18))} / ${f1(o2Dry(1.35))} / ${f1(o2Dry(2))} %`);
  T('carbon dioxide: the maximum of the fuel at λ 1, diluted by excess air, less again when air is short', Math.abs(co2Dry(1, 15.9) - 15.9) < 0.01 && co2Dry(1.35, 15.9) < 12 && co2Dry(0.9, 15.9) < 15.9, `${f1(co2Dry(1, 15.9))} / ${f1(co2Dry(1.35, 15.9))} / ${f1(co2Dry(0.9, 15.9))} %`);
  T('CO: next to nothing with enough air, hundreds of ppm at λ 1.1, thousands at 1.0; more with oil that is not atomised', coPpm(1.2) < 60 && coPpm(1.1) > 150 && coPpm(1.1) < 500 && coPpm(1.0) > 3000 && coPpm(1.3, 0.7) > 2 * coPpm(1.3), `${f0(coPpm(1.2))} / ${f0(coPpm(1.1))} / ${f0(coPpm(1.0))} ppm`);
  T('smoke: the number of the fuel with enough air, black when it is short, and with oil that is not atomised whatever the air', smokeNo(1.3) === BLR.hfo.smoke && smokeNo(1.3, 0, BLR.mdo) < smokeNo(1.3) && smokeNo(1.05) > 5 && smokeNo(0.95) === 9 && smokeNo(1.3, 0.7) > 5, `${f1(smokeNo(1.3))} / ${f1(smokeNo(1.05))} / ${f1(smokeNo(1.3, 0.7))}`);
  T('unburnt fuel: none with enough air, at least what the missing air cannot burn', unburnt(1.2) < 0.001 && unburnt(0.9) > 0.09 && unburnt(1.3, 1) > 0.03, `${f1(unburnt(0.9) * 100)} % at λ 0.9`);
  T('the linkage gives more excess air at low fire', lamSet(0.25) === BLR.lam25 && lamSet(1) === BLR.lam100 && lamSet(0.6) < BLR.lam25 && lamSet(0.6) > BLR.lam100 && lamSet(0.1) === BLR.lam25);
  T('atomising: good below about 20 cSt, poor at 50 cSt, worse with a worn atomiser', atomPoor(16) === 0 && atomPoor(50) > 0.6 && atomPoor(50) < 0.8 && atomPoor(16, 1) === 0.8 && atomPoor(200) === 1);
  const mF = BLR.qFuel / BLR.hfo.lhv, r = furnace(mF, 1.18, BLR.hfo, 40, 170, 0.05), lo = furnace(0.25 * mF, 1.35, BLR.hfo, 40, 170, 0.05);
  T('furnace at full fire: 84 to 88 % of the fuel heat to the water, uptake 300 to 350 °C; the parts add up to the fuel heat', r.eff > 0.84 && r.eff < 0.88 && r.tStack > 300 && r.tStack < 350 && Math.abs(r.eff + r.lossStack + r.lossUnb - 1) < 1e-9, `${f1(r.eff * 100)} % + ${f1(r.lossStack * 100)} % + ${f1(r.lossUnb * 100)} %, ${f0(r.tStack)} °C, flame ${f0(r.tAd)} °C`);
  T('at low fire the same surfaces cool less gas: lower uptake temperature, better efficiency', lo.tStack < r.tStack - 80 && lo.eff > r.eff + 0.03, `${f0(lo.tStack)} °C, ${f1(lo.eff * 100)} %`);
  let best = 0, lb = 0; for (let l = 0.9; l <= 2; l += 0.01) { const e = furnace(mF, l, BLR.hfo, 40, 170, 0.05).eff; if (e > best) { best = e; lb = l; } }
  const e16 = furnace(mF, 1.6, BLR.hfo, 40, 170, 0.05).eff, e10 = furnace(mF, 0.95, BLR.hfo, 40, 170, 0.05).eff;
  T('efficiency over the air ratio: best a little above λ 1, falling slowly with more air and steeply with less', lb > 1.01 && lb < 1.12 && r.eff - e16 > 0.03 && r.eff - e16 < 0.07 && best - e10 > 0.05, `best ${f1(best * 100)} % at λ ${f2(lb)}, ${f1(e16 * 100)} % at 1.6, ${f1(e10 * 100)} % at 0.95`);
  const so = furnace(mF, 1.18, BLR.hfo, 40, 170, 0.55);
  T('soot on the tubes: uptake 40 to 90 K hotter, two to five per cent of the fuel', so.tStack - r.tStack > 40 && so.tStack - r.tStack < 90 && r.eff - so.eff > 0.02 && r.eff - so.eff < 0.05, `+${f0(so.tStack - r.tStack)} K, −${f1((r.eff - so.eff) * 100)} %`);
}

// ---------------------------------------------------------------- the boiler in service
{
  const sim = load('inport'), s = sim.s, st = s.stm, c = st.cmb; sim.run(600);
  T('in port on diesel oil in AUTO: 4 to 7 % oxygen, no CO, no smoke, no alarm of the combustion', st.brn.state === 'fire' && c.o2 > 4 && c.o2 < 7 && c.co < 60 && c.smoke < 2 && !['BLR-O2-L', 'BLR-SMOKE', 'BLR-UPT-TH', 'BLR-FO-TL'].some((k) => al(s, k)), `firing rate ${f0(st.brn.load * 100)} %, λ ${f2(c.lam)}, O2 ${f1(c.o2)} %, uptake ${f0(c.tStack)} °C, ${f1(c.eff * 100)} %`);
  T('fuel flow from the valve position; heat to the water = fuel heat × efficiency', Math.abs(st.mFuel - (st.brn.load * BLR.qFuel) / BLR.mdo.lhv) < 1e-6 && Math.abs(c.q - st.mFuel * BLR.mdo.lhv * c.eff) < 1, `${f0(st.mFuel * 3600)} kg/h, ${f0(c.q / 1000)} kW`);
  const h = hfg(st.t), out = st.evap * h + (st.feed / 3600) * CP_W * (st.t - st.hw.t) + 900 * (st.t - s.env.tER);
  T('the heat from the furnace is the heat of the steam made, of the feed water warmed and of the shell (within 5 %)', Math.abs(c.q - out) < 0.05 * c.q, `${f0(c.q / 1000)} kW against ${f0(out / 1000)} kW`);
  const R = [0.3, 0.5, 0.75, 1].map((x) => { const k = hand(sim, x); return { o2: k.o2, t: k.tStack, e: k.eff, sm: k.smoke }; });
  T('by hand from 30 to 100 %: oxygen falls, uptake temperature rises, efficiency falls, no smoke', R.every((r, i) => i === 0 || (r.o2 < R[i - 1].o2 && r.t > R[i - 1].t && r.e < R[i - 1].e)) && R.every((r) => r.sm < 2) && R[0].t < 230 && R[3].t > 300, R.map((r) => `${f1(r.o2)} % / ${f0(r.t)} °C / ${f1(r.e * 100)} %`).join(' · '));
  hand(sim, 0.3); sim.set('stm.brn.manLoad', 1, 'Firing rate'); let n = 0, smax = 0, o2min = 21; while (st.brn.load < 0.999 && n < 600) { sim.run(0.5); n++; smax = Math.max(smax, c.smoke); o2min = Math.min(o2min, c.o2); }
  T('the servomotor takes the burner from low to full fire in about twenty seconds, the air keeps up: no puff of smoke', n * 0.5 > 17 && n * 0.5 < 25 && smax < 2.5 && o2min > 2.5, `${f1(n * 0.5)} s, smoke at most ${f1(smax)}, O2 at least ${f1(o2min)} %`);
  T('purging: air through the furnace, no fuel', (() => { off(sim); sim.set('stm.brn.sw', 1, 'Burner'); sim.run(15); return st.brn.state === 'purge' && c.air > 0.8 && st.mFuel === 0; })(), `${f0(c.air * 3600)} kg/h`);
}

// ---------------------------------------------------------------- the air setting
{
  const sim = port(1), s = sim.s, c = s.stm.cmb, base = { ...hand(sim, 1) };
  sim.set('stm.cmb.trim', -0.15, 'Trim'); sim.run(120); const lo = { o2: c.o2, co: c.co, sm: c.smoke, e: c.eff, a1: al(s, 'BLR-O2-L'), a2: al(s, 'BLR-SMOKE') };
  sim.set('stm.cmb.trim', 0.3, 'Trim'); sim.run(120); const hi = { o2: c.o2, sm: c.smoke, e: c.eff, a: al(s, 'BLR-O2-L') || al(s, 'BLR-SMOKE') };
  T('residual fuel at full fire as set: 3 to 5 % oxygen, smoke of the fuel only', base.o2 > 3 && base.o2 < 5 && base.smoke < 2.5 && base.co < 100, `O2 ${f1(base.o2)} %, CO ${f0(base.co)} ppm, smoke ${f1(base.smoke)}, ${f1(base.eff * 100)} %`);
  T('air taken away with the trim: oxygen gone, CO, smoke, both alarms', lo.o2 < 1.5 && lo.co > 500 && lo.sm > 5 && lo.a1 && lo.a2, `O2 ${f1(lo.o2)} %, CO ${f0(lo.co)} ppm, smoke ${f1(lo.sm)}`);
  T('too much air: nothing to see and no alarm, but more than two per cent of the fuel', hi.o2 > 7.5 && hi.sm < 2.5 && !hi.a && base.eff - hi.e > 0.02, `O2 ${f1(hi.o2)} %, ${f1(hi.e * 100)} % against ${f1(base.eff * 100)} %`);
  sim.set('stm.cmb.trim', 5, 'Trim'); sim.run(30); const top = c.lam; sim.set('stm.cmb.trim', -5, 'Trim'); sim.run(30);
  T('the trim is held between its stops; the flame holds at both', Math.abs(top / c.lam - (1 + BLR.trimMax) / (1 + BLR.trimMin)) < 0.02 && s.stm.brn.state === 'fire', `λ ${f2(c.lam)} to ${f2(top)}`);
}

// ---------------------------------------------------------------- fuel at the burner
{
  const sim = load('inport'), s = sim.s, c = s.stm.cmb; sim.run(120); const tM = c.tFuel, vM = c.visc;
  sim.set('fo.blrSel', 1, 'Boiler fuel selector HFO'); let smax = 0, vmax = 0; for (let i = 0; i < 240; i++) { sim.run(1); smax = Math.max(smax, c.smoke); vmax = Math.max(vmax, c.visc); }
  T('diesel oil is burnt as it comes', tM < 45 && vM < 6, `${f0(tM)} °C, ${f1(vM)} cSt`);
  T('change-over to residual fuel while firing: the heater brings it to 125 °C as it arrives, no lock-out, no smoke', s.stm.brn.state === 'fire' && c.tFuel > 120 && c.visc < 20 && vmax < 30 && smax < 3 && !al(s, 'BLR-FO-TL'), `${f0(c.tFuel)} °C, ${f0(c.visc)} cSt, at most ${f0(vmax)} cSt and smoke ${f1(smax)} on the way`);
  const so0 = c.soot; sim.run(3600); const dGood = c.soot - so0;
  sim.set('stm.cmb.htr', 0, 'Heater'); sim.run(300); const cold = { t: c.tFuel, v: c.visc, sm: c.smoke, o2: c.o2, co: c.co, a1: al(s, 'BLR-FO-TL'), a2: al(s, 'BLR-SMOKE') };
  T('heater switched off: fuel at tank temperature, too viscous for a fine spray, smoke and CO with normal oxygen, two alarms', Math.abs(cold.t - s.fo.serv.t) < 3 && cold.v > 35 && cold.sm > 5 && cold.o2 > 3 && cold.co > 60 && cold.a1 && cold.a2, `${f0(cold.t)} °C, ${f0(cold.v)} cSt, smoke ${f1(cold.sm)}, O2 ${f1(cold.o2)} %`);
  const so1 = c.soot; sim.run(3600); const dBad = c.soot - so1;
  T('a smoking flame leaves soot on the tubes several times faster', dBad > 4 * dGood && dGood > 0, `${(dGood * 100).toFixed(2)} % an hour clean, ${(dBad * 100).toFixed(2)} % smoking`);
  sim.set('stm.cmb.htr', 1, 'Heater'); sim.set('stm.cmb.tFoSp', 300, 'Set point'); sim.run(200); const hot = c.tFuel; sim.set('stm.cmb.tFoSp', 125, 'Set point');
  T('heater on again: back to a fine spray; the set point is limited to 150 °C', hot > 145 && hot <= 150.01 && c.smoke < 3, `${f0(hot)} °C`);
  // a service tank that is nearly cold and no heater: no flame
  off(sim); s.fo.serv.t = 77; sim.set('stm.cmb.htr', 0, 'Heater'); sim.set('stm.brn.auto', 0, 'AUTO'); sim.set('stm.brn.sw', 1, 'Burner'); sim.run(150);
  T('residual fuel at 77 °C and no heater: the burner does not light, lock-out names the reason', s.stm.brn.state === 'lockout' && /too cold/.test(s.stm.brn.trip), s.stm.brn.trip);
}

// ---------------------------------------------------------------- malfunctions and repairs
{
  const ref = { ...hand(port(1), 1) };
  const healthy = (sim) => { const k = hand(sim, 1); return k.o2 > 3 && k.o2 < 5 && k.smoke < 2.5 && k.co < 100 && k.tStack < ref.tStack + 5 && k.eff > ref.eff - 0.005; };   // the boiler is cooler after the work: it takes a little more of the heat
  const repair = (sim, id) => { const early = (sim.set('mt.req', 'start:' + id, 'Permit to work signed'), sim.run(5), sim.s.mt.jobs.some((j) => j.id === id)); off(sim); const ok = job(sim, id); on(sim); return ok && !early; };
  {
    const sim = port(1), s = sim.s, c = s.stm.cmb; sim.fault('blr_damper', 0.5); const lo = { ...hand(sim, 0.3) }, hi = { ...hand(sim, 1) }, a = al(s, 'BLR-O2-L') && al(s, 'BLR-SMOKE');
    sim.set('stm.cmb.trim', 0.22, 'Trim'); sim.run(120); const tr = { o2: c.o2, sm: c.smoke };
    T('air damper linkage slipped: at full fire no oxygen, CO and smoke with alarms; at low fire it still burns clean', hi.o2 < 1 && hi.co > 1000 && hi.smoke > 5 && a && lo.o2 > 2 && lo.smoke < 4, `full fire: O2 ${f1(hi.o2)} %, CO ${f0(hi.co)} ppm, smoke ${f1(hi.smoke)}; low fire: O2 ${f1(lo.o2)} %, smoke ${f1(lo.smoke)}`);
    T('  more air with the trim stops the smoke for the moment', tr.o2 > 2.5 && tr.sm < 3, `O2 ${f1(tr.o2)} %, smoke ${f1(tr.sm)}`);
    T('  linkage reset under a permit (refused while the burner is on), trim back to zero: as before', repair(sim, 'blrdamp') && c.trim === 0 && healthy(sim));
  }
  {
    const sim = port(1), s = sim.s; sim.fault('blr_atom', 1); const k = { ...hand(sim, 1) };
    T('worn atomiser: smoke and CO with normal oxygen and the fuel at its temperature; less heat to the water', k.smoke > 5 && k.co > 100 && k.o2 > 3 && k.tFuel > 120 && ref.eff - k.eff > 0.02 && al(s, 'BLR-SMOKE') && !al(s, 'BLR-O2-L') && !al(s, 'BLR-FO-TL'), `smoke ${f1(k.smoke)}, CO ${f0(k.co)} ppm, O2 ${f1(k.o2)} %, ${f1(k.eff * 100)} %`);
    T('  atomiser renewed: as before', repair(sim, 'blratom') && healthy(sim));
  }
  {
    const sim = port(1), s = sim.s; sim.fault('blr_fo_htr', 1); const k = { ...hand(sim, 1) };
    T('fuel heater failed: fuel at tank temperature although the heater is switched on, smoke, fuel temperature alarm', !!k.htr && k.tFuel < 100 && k.visc > 35 && k.smoke > 5 && al(s, 'BLR-FO-TL'), `${f0(k.tFuel)} °C, ${f0(k.visc)} cSt, smoke ${f1(k.smoke)}`);
    sim.set('fo.blrSel', 0, 'Boiler fuel selector MDO'); sim.run(180); const d = s.stm.cmb;
    T('  on diesel oil the boiler burns clean without the heater', d.smoke < 2 && d.visc < 6 && !al(s, 'BLR-FO-TL'), `smoke ${f1(d.smoke)}`);
    sim.set('fo.blrSel', 1, 'Boiler fuel selector HFO'); sim.run(120);
    T('  element renewed: as before', repair(sim, 'blrhtr') && healthy(sim));
  }
  {
    const sim = port(1), s = sim.s; sim.fault('blr_burner_foul', 1); const k = { ...hand(sim, 1) }, fuel = s.stm.mFuel;
    T('fouled nozzle: 60 % of the fuel at a fully open valve, the air for all of it: oxygen above 9 %, less heat', Math.abs(fuel / (BLR.qFuel / BLR.hfo.lhv) - 0.6) < 0.01 && k.o2 > 9 && k.smoke < 2.5 && k.q < 0.62 * ref.q, `${f0(fuel * 3600)} kg/h, O2 ${f1(k.o2)} %, ${f0(k.q / 1000)} kW against ${f0(ref.q / 1000)} kW`);
    T('  burner cleaned: as before', repair(sim, 'burner') && healthy(sim));
  }
  {
    const sim = port(1), s = sim.s, c = s.stm.cmb; sim.fault('blr_tube_foul', 1); const k = { ...hand(sim, 1, 300) };
    T('fouled heating surfaces: uptake more than 80 K hotter at full fire with alarm, oxygen unchanged, four per cent of the fuel or more', k.tStack - ref.tStack > 80 && al(s, 'BLR-UPT-TH') && Math.abs(k.o2 - ref.o2) < 0.3 && ref.eff - k.eff > 0.04, `${f0(k.tStack)} °C against ${f0(ref.tStack)} °C, ${f1(k.eff * 100)} % against ${f1(ref.eff * 100)} %`);
    c.soot = 0.6; JOB_BY_ID.blrwash.done(s);
    T('  water washing is the job for it and takes the soot grown in service away as well', JOB_BY_ID.blrwash.fix.includes('blr_tube_foul') && c.soot < 0.05);
  }
  {
    const sim = port(1), s = sim.s; hand(sim, 1); sim.fault('blr_damper', 1); sim.set('stm.cmb.trim', -0.2, 'Trim'); sim.run(30);
    T('no air to speak of: the flame goes out, lock-out', s.stm.brn.state === 'lockout' && /no air/.test(s.stm.brn.trip), s.stm.brn.trip);
  }
}

// ---------------------------------------------------------------- raising steam, stand-by at sea, a day of firing, older states
{
  const sim = load('power'), s = sim.s, c = s.stm.cmb; sim.motor('bfw1', 'start'); sim.set('stm.brn.auto', 1, 'AUTO'); sim.set('stm.brn.sw', 1, 'Burner');
  sim.run(300); const tCold = c.tStack, eCold = c.eff; const t6 = until(sim, (x) => x.stm.p > 6, 3 * 3600, 5);
  T('raising steam from cold: a cold boiler takes more of the heat (uptake cooler, efficiency higher); 6 bar within the hour', tCold < 250 && eCold > 0.88 && t6 > 900 && t6 < 3600 && !al(s, 'BLR-SMOKE') && !al(s, 'BLR-O2-L'), `after 5 min ${f0(tCold)} °C and ${f1(eCold * 100)} %; 6 bar after ${f0((t6 + 300) / 60)} min`);
}
{
  const sim = load('sea'), s = sim.s, c = s.stm.cmb; sim.run(1800);
  T('at sea the burner stands by on the economiser: no fuel, air in the uptake, no alarm of the combustion', s.stm.mFuel === 0 && c.o2 > 20.5 && c.smoke < 0.1 && !['BLR-O2-L', 'BLR-SMOKE', 'BLR-UPT-TH', 'BLR-FO-TL'].some((k) => al(s, k)), `uptake ${f0(c.tStack)} °C`);
}
{
  const sim = port(1), s = sim.s, c = s.stm.cmb, so = c.soot, t0 = c.tStack; let alarms = 0;
  for (let i = 0; i < 96; i++) { sim.run(900); if (['BLR-O2-L', 'BLR-SMOKE', 'BLR-UPT-TH', 'BLR-FO-TL', 'BLR-TRIP'].some((k) => al(s, k))) alarms++; }
  T('a day in port on residual fuel in AUTO: no alarm, a little soot', alarms === 0 && c.soot - so > 0.002 && c.soot - so < 0.03 && s.stm.brn.state !== 'lockout', `soot +${((c.soot - so) * 100).toFixed(1)} %, steam ${f2(s.stm.p)} bar`);
}
{
  const a = port(1); a.run(300); const snap = JSON.parse(a.snapshot()); delete snap.stm.cmb;
  const b = new Sim(); b.restore(JSON.stringify(snap)); const ok0 = !!b.s.stm.cmb; b.run(600);
  T('a state saved by an older version is taken over; the boiler goes on firing', ok0 && b.s.stm.brn.state === 'fire' && b.s.stm.cmb.o2 > 3 && b.s.stm.cmb.o2 < 7.5 && Math.abs(b.s.stm.p - 7) < 0.4, `O2 ${f1(b.s.stm.cmb.o2)} %, ${f2(b.s.stm.p)} bar`);
  T('constants of the steam plant and of the burner agree', STM.qBurner === BLR.qFuel);
}

console.log(fails ? `${fails} check(s) FAILED` : 'boiler combustion: all checks passed');
process.exit(fails ? 1 : 0);
