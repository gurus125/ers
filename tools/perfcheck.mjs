// Main engine realism checks: readings at sea against typical figures of a 500 mm bore low-speed
// two-stroke engine, agreement with the stored shop-trial curves, and the direction of the
// deviations with a fouled turbocharger and a worn piston ring.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { shopRef } from '../js/core/perf.js';

const ic = () => { const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); return sim; };
let bad = 0;
const ok = (name, cond, obs) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name.padEnd(62)} ${obs}`); if (!cond) bad++; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const read = (s) => ({ idx: s.me.idx, sfoc: s.me.sfoc, pScav: s.me.pScav - s.env.pAmb, tc: s.me.tcRpm, pComp: mean(s.me.cyl.map((c) => c.pcomp)), pMax: mean(s.me.cyl.map((c) => c.pmax)), tExh: mean(s.me.cyl.map((c) => c.texh)), tTcIn: s.me.tExh, tTcOut: s.me.tTcOut });

// 1. rated speed with the clean, loaded ship: the propeller runs 5 % light, so the engine is at 86 % load
//    (typical values of engines of this size at 85-90 % load)
{
  const sim = ic(), s = sim.s; s.mec.cancelLim = 0; sim.bridge(9); sim.telegraph(9); s.mec.fine = 5;
  sim.motor('scrp2', 'start'); sim.run(4000);                         // above 85 % load one wash water pump does not keep the discharge of the scrubber above its pH limit
  const r = read(s), kgkWh = (s.me.mGas * 3600) / (s.me.power / 1000), qF = s.me.mFuel * s.fo.eng.lhv;
  const inR = (v, a, b) => v >= a && v <= b;
  ok('120 rpm: load 84-89 % (light running margin 4-6 %)', Math.abs(s.me.rpm - 120) < 0.6 && inR(s.me.load, 84, 89), `${s.me.load.toFixed(1)} %, margin ${(100 * (Math.cbrt(100 / s.me.load) - 1)).toFixed(1)} %`);
  ok('scavenge pressure 2.2-2.9 bar g', inR(r.pScav, 2.2, 2.9), r.pScav.toFixed(2));
  ok('compression pressure 115-135 bar', inR(r.pComp, 115, 135), r.pComp.toFixed(0));
  ok('maximum pressure 140-152 bar', inR(r.pMax, 140, 152), r.pMax.toFixed(0));
  ok('exhaust after cylinders 340-420 C', inR(r.tExh, 340, 420), r.tExh.toFixed(0));
  ok('exhaust after turbocharger 220-270 C', inR(r.tTcOut, 220, 270), r.tTcOut.toFixed(0));
  ok('specific exhaust gas amount 7.2-8.8 kg/kWh', inR(kgkWh, 7.2, 8.8), kgkWh.toFixed(1));
  ok('brake thermal efficiency 47-50.5 %', inR((100 * s.me.power) / qF, 47, 50.5), ((100 * s.me.power) / qF).toFixed(1));
  ok('heat to scavenge air cooler 13-18 % of fuel heat', inR((100 * s.me.qSac) / qF, 13, 18), ((100 * s.me.qSac) / qF).toFixed(1));
  ok('heat to jacket water 6-9 %, to lubricating oil 3-5.5 %', inR((100 * s.me.qJw) / qF, 6, 9) && inR((100 * s.me.qLo) / qF, 3, 5.5), `${((100 * s.me.qJw) / qF).toFixed(1)} / ${((100 * s.me.qLo) / qF).toFixed(1)}`);
  const t = s.me.cyl.map((c) => c.texh), spread = Math.max(...t) - Math.min(...t);
  ok('cylinders differ slightly (exhaust spread 5-25 C)', inR(spread, 5, 25), spread.toFixed(0) + ' C');
  ok('no alarms', s.al.n === 0, String(s.al.n));
}
// 2. the stored reference curves belong to the present model
{
  const sim = ic(), s = sim.s; sim.run(900);
  const r = read(s), p = s.me.power / 1000;
  const d = { pScav: r.pScav - shopRef('pScav', p), tc: r.tc - shopRef('tc', p), pMax: r.pMax - shopRef('pMax', p), tExh: r.tExh - shopRef('tExh', p), sfoc: r.sfoc - shopRef('sfoc', p) };
  ok('NAV. FULL agrees with shoptrial.js (else: node tools/shoptest.mjs --write)', Math.abs(d.pScav) < 0.06 && Math.abs(d.tc) < 250 && Math.abs(d.pMax) < 3 && Math.abs(d.tExh) < 10 && Math.abs(d.sfoc) < 2, `dPscav ${d.pScav.toFixed(2)} dTC ${d.tc.toFixed(0)} dPmax ${d.pMax.toFixed(1)} dTexh ${d.tExh.toFixed(0)} dSFOC ${d.sfoc.toFixed(1)}`);
  // 3. fouled turbine: less air, hotter exhaust
  sim.fault('tc_turb_foul', 0.8); sim.run(1500);
  const f = read(s), pf = s.me.power / 1000;
  ok('fouled turbine: scavenge pressure and TC speed below reference', f.pScav - shopRef('pScav', pf) < -0.1 && f.tc - shopRef('tc', pf) < -300, `${(f.pScav - shopRef('pScav', pf)).toFixed(2)} bar, ${(f.tc - shopRef('tc', pf)).toFixed(0)} rpm`);
  ok('fouled turbine: exhaust temperature above reference', f.tExh - shopRef('tExh', pf) > 10, '+' + (f.tExh - shopRef('tExh', pf)).toFixed(0) + ' C');
}
{
  const sim = ic(), s = sim.s; sim.fault('ring2', 0.7); sim.run(900);
  const c = s.me.cyl, others = mean(c.filter((_, i) => i !== 1).map((x) => x.pcomp));
  ok('worn rings cylinder 2: compression pressure clearly below the others', c[1].pcomp < 0.9 * others, `${c[1].pcomp.toFixed(0)} vs ${others.toFixed(0)} bar`);
}
console.log(bad ? `${bad} engine check(s) failed` : 'engine performance checks passed');
process.exit(bad ? 1 : 0);
