// Water treatment, laboratory and fuel cleanliness: mass balances of the boiler water, sea water
// contamination and its repair, oxygen and scavenger, dosing, cooling water inhibitor, insolubles
// of the system oil, cat fines through tanks and purifiers, laboratory tests.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { ALARM_BY_TAG } from '../js/core/alarms.js';
import { JOB_BY_ID } from '../js/models/maint.js';
import { CHEM, LIMITS, SAMPLES, samplesOf, o2Feed, coolPh, loVisc40, blrCond, scavStroke } from '../js/models/chem.js';
import { ScenarioEngine, SCENARIOS } from '../js/core/scenarios.js';
import { CONDITIONS } from '../js/core/custom.js';

const load = (ic) => readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(84)} ${info}`); };
const fresh = (ic = 'sea') => { const sim = new Sim(); sim.restore(load(ic)); return sim; };
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f0 = (x) => x.toFixed(0);
const logged = (sim, re) => sim.s.log.some((l) => re.test(l.x));
const alarm = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const test = (sim, id) => { sim.set('chem.req', 'test:' + id, 'Sample'); sim.run(CHEM.testTime + 3); return sim.s.chem.res.filter((r) => r.id === id).at(-1); };

// ---------------- definitions ----------------
{
  T('every limit belongs to a determinand of its sample point', Object.entries(LIMITS).every(([id, l]) => SAMPLES[id] && Object.keys(l).every((k) => SAMPLES[id][1].some((d) => d[0] === k))));
  T('malfunctions, alarm and repair jobs of the release exist', !!FAULT_BY_ID.cond_leak && !!FAULT_BY_ID.fo_catfines && !!ALARM_BY_TAG['BLR-SAL'] && JOB_BY_ID.condleak.fix.includes('cond_leak') && !!JOB_BY_ID.descale);
  T('oxygen solubility of the feed: 9.1 mg/kg at 20 °C, 1.8 mg/kg at 88 °C', Math.abs(o2Feed(20) - 9.1) < 0.01 && Math.abs(o2Feed(88) - 1.8) < 0.05 && o2Feed(60) < o2Feed(40), `${f2(o2Feed(20))} / ${f2(o2Feed(88))}`);
  T('laboratory conditions are offered by the exercise editor', CONDITIONS.filter((c) => c.grp === 'Laboratory').length >= 7);
}

// ---------------- sea passage, plant in order ----------------
{
  const sim = fresh(), s = sim.s, b = s.chem.blr; sim.run(600);
  b.dose = Math.round(scavStroke(s)); b.n2h4 = 0.15;
  const cl0 = b.cl, M0 = s.stm.mw; let inCl = 0;
  for (let i = 0; i < 3600; i++) { inCl += (s.stm.feed / 3600) * s.chem.hw.cl; sim.run(1); }
  const dCl = b.cl * s.stm.mw - cl0 * M0;
  T('chloride balance of the boiler: content rises by what the feed brings in (no blow-down)', Math.abs(dCl - inCl) < 0.03 * inCl + 50, `feed ${f0(inCl / 1000)} g, boiler +${f0(dCl / 1000)} g in 1 h`);
  T('one hour at sea: boiler water stays within the limits, no salinity alarm', Object.entries(LIMITS.blr).every(([k, [lo, hi]]) => b[k] >= lo && b[k] <= hi) && s.chem.hw.cl < 10 && !alarm(s, 'BLR-SAL'), `Cl ${f1(b.cl)} alk ${f1(b.alk)} PO4 ${f1(b.po4)} scavenger ${f2(b.n2h4)} ppm, condensate ${f1(s.chem.hw.cl)} ppm`);
  T('clean feed concentrates slowly: chlorides rise by less than 5 ppm an hour', b.cl > cl0 && b.cl - cl0 < 5, `+${f2(b.cl - cl0)} ppm`);
  T('scavenger stroke found for the state holds the reserve', Math.abs(b.n2h4 - 0.15) < 0.03 && b.o2 === 0, `${b.dose} % stroke, reserve ${f2(b.n2h4)} ppm`);
  T('cooling water and system oil unchanged in an hour of normal service', Math.abs(s.chem.ht.no2 - 1450) < 1 && Math.abs(s.chem.lt.no2 - 1350) < 1 && Math.abs(s.lo.insol - 0.4) < 0.02 && Math.abs(coolPh(s.chem.ht) - 9.07) < 0.05, `insolubles ${f2(s.lo.insol)} %, jacket water pH ${f2(coolPh(s.chem.ht))}`);

  // blow-down
  const r0 = { cl: b.cl, alk: b.alk, po4: b.po4 }, lv = [];
  sim.valve('blrBlow', 1); for (let i = 0; i < 60; i++) { sim.run(60); lv.push(s.stm.level); }
  const k = b.cl / r0.cl;
  T('blow-down open for an hour: about 1 t leaves, the feed control holds the level', s.chem.bdTotal > 850 && s.chem.bdTotal < 1250 && Math.min(...lv) > 35 && Math.max(...lv) < 75, `${f0(s.chem.bdTotal)} kg, level ${f0(Math.min(...lv))}–${f0(Math.max(...lv))} %`);
  T('blow-down lowers chlorides, alkalinity and phosphate together', k < 0.85 && k > 0.6 && b.alk / r0.alk < 0.9 && b.po4 / r0.po4 < 0.9, `Cl ×${f2(k)}, alk ×${f2(b.alk / r0.alk)}, PO4 ×${f2(b.po4 / r0.po4)}`);
  sim.valve('blrBlow', 0); sim.run(30);
  T('blow-down valve shut: no flow', !(s.stm.bd > 0));

  // dosing
  sim.run(900);                                                  // the water content settles after the blow-down
  const a0 = b.alk, p0 = b.po4, Md = s.stm.mw;
  sim.set('chem.req', 'dose:alk:2', 'Dosing'); sim.run(1); sim.set('chem.req', 'dose:po4:2', 'Dosing'); sim.run(1);
  const pend = s.chem.pend.alk; sim.run(900);
  // what the product brought is in the water: content x concentration after, less the same before
  const ea = (2 * CHEM.kAlk) / s.stm.mw, ep = (2 * CHEM.kPo4) / s.stm.mw, da = b.alk - (a0 * Md) / s.stm.mw, dp = b.po4 - (p0 * Md) / s.stm.mw;
  T('2 kg of each product: mixed in within 15 minutes, reserve up by the dose over the water content', pend > 1.9 && s.chem.pend.alk < 0.01 && Math.abs(da - ea) < 0.12 * ea && Math.abs(dp - ep) < 0.12 * ep, `alk +${f1(da)} (${f1(ea)}), PO4 +${f1(dp)} (${f1(ep)}) ppm`);
  T('chemicals used are on record and in the event log', s.chem.used.alk === 2 && s.chem.used.po4 === 2 && logged(sim, /LAB {4}Chemical added: 2 kg of alkalinity/));
  sim.set('chem.req', 'dose:acid:5', 'x'); sim.run(1); sim.set('chem.req', 'dose:alk:-3', 'x'); sim.run(1); sim.set('chem.req', 'dose:alk:900', 'x'); sim.run(1);
  T('unknown product and negative quantity ignored, one addition limited to 50', s.chem.used.alk === 52 && !('acid' in s.chem.pend));
}

// ---------------- sea water in the condensate ----------------
{
  const sim = fresh(), s = sim.s, b = s.chem.blr; sim.run(60);
  const r0 = { cl: b.cl, alk: b.alk, po4: b.po4 };
  sim.fault('cond_leak', 0.8); let tAl = 0;
  for (let i = 0; i < 600; i++) { sim.run(1); if (!tAl && alarm(s, 'BLR-SAL')) tAl = i + 1; }
  T('leaking condenser tube: salinity alarm of the hotwell within 3 minutes', tAl > 20 && tAl < 180, `${tAl} s, condensate ${f0(s.chem.hw.cl)} ppm after 10 min`);
  sim.run(3000);
  T('one hour of contaminated feed: boiler chlorides up, alkalinity and phosphate used by the hardness', b.cl > r0.cl + 40 && b.alk < r0.alk - 10 && b.po4 < r0.po4 - 1.5, `Cl ${f0(r0.cl)} → ${f0(b.cl)}, alk ${f0(r0.alk)} → ${f0(b.alk)}, PO4 ${f1(r0.po4)} → ${f1(b.po4)} ppm`);
  const dCl = b.cl - r0.cl, used = r0.po4 - b.po4;
  T('phosphate used in proportion to the sea water taken in (0.63 g per 19 g of chloride)', Math.abs(used / dCl - CHEM.seaPo4 / CHEM.seaCl) < 0.012, `${f2((1000 * used) / dCl)} mg PO4 per g Cl`);
  T('conductivity follows the salt content', blrCond(b) > blrCond(r0) + 100, `${f0(blrCond(r0))} → ${f0(blrCond(b))} µS/cm`);
  // no phosphate: scale
  b.po4 = 0; const q0 = s.stm.p; sim.run(1800);
  T('phosphate reserve gone: the hardness forms scale', b.scale > 0.002 && b.po4 === 0, `scale index ${b.scale.toFixed(3)} after 30 min`);
  b.scale = 0.6; JOB_BY_ID.descale.done(s);
  T('cleaning the water side removes the scale', b.scale === 0 && q0 > 0);
  // carry-over with a very high salt content
  b.cl = 1400; sim.run(5);
  T('very high salt content: foaming and carry-over', b.carry > 0.9, `carry-over index ${f2(b.carry)}`);
}
{
  // repair
  const sim = fresh(), s = sim.s; sim.run(30); sim.fault('cond_leak', 0.8); sim.run(300);
  sim.set('mt.req', 'start:condleak', 'Permit'); sim.run(2);
  const refused = s.stm.dump > 0 ? s.mt.jobs.length === 0 : true;
  sim.set('fo.spBunk', 60, 'sp'); sim.set('fo.spSett', 85, 'sp'); let n = 0; while (s.stm.dump > 0 && n++ < 900) sim.run(1);
  sim.set('mt.req', 'start:condleak', 'Permit'); sim.run(2);
  const started = s.mt.jobs.some((j) => j.id === 'condleak');
  sim.valve('hwDrain', 1); sim.run(240); sim.valve('hwDrain', 0); const lvl = s.stm.hw.level; sim.run(600);
  const c1 = s.chem.hw.cl; sim.run(300);
  T('permit for the condenser: refused with the steam dump open, issued with the dump shut', refused && started, `dump shut after ${n} s`);
  T('condenser shut for the work: no more sea water, draining and make-up dilute the hotwell', s.chem.hw.cl < c1 && c1 < 200 && lvl < 0.45, `hotwell level ${f2(lvl)} after draining, condensate ${f0(c1)} → ${f0(s.chem.hw.cl)} ppm`);
  n = 0; while (s.mt.jobs.length && n++ < 2400) sim.run(1);
  sim.run(2700);
  T('tube plugged: malfunction removed, condensate clean again, alarm clears', !s.f.cond_leak && s.chem.hw.cl < 13 && !alarm(s, 'BLR-SAL'), `condensate ${f1(s.chem.hw.cl)} ppm 45 min after the work`);
}

// ---------------- oxygen ----------------
{
  const sim = fresh(), s = sim.s, b = s.chem.blr; sim.run(300); b.dose = Math.round(scavStroke(s)); b.n2h4 = 0.15; sim.run(600);
  const hold = b.n2h4, c0 = b.corr;
  for (let i = 0; i < 2400; i++) { s.stm.hw.t = 45; sim.run(1); }
  T('cold hotwell (45 °C): three times the oxygen, scavenger reserve used up, oxygen passes into the boiler', s.chem.hw.o2 > 6 && b.n2h4 === 0 && b.o2 > 1 && b.corr > c0, `feed ${f1(s.chem.hw.o2)} mg/kg, reserve ${f2(hold)} → ${f2(b.n2h4)} ppm, ${f1(b.o2)} mg/kg unbound`);
  const need = scavStroke(s);
  T('stroke needed with the cold hotwell is beyond the pump: the hotwell must be heated', need >= 100, `${f0(need)} %`);
  sim.run(21600);                                                // the condensate needs hours to warm the hotwell through
  T('hotwell hot again: the reserve returns with the normal stroke', b.n2h4 > 0.03 && b.o2 === 0 && s.stm.hw.t > 80, `hotwell ${f0(s.stm.hw.t)} °C, reserve ${f2(b.n2h4)} ppm`);
  sim.set('chem.blr.dose', 0, 'stroke'); sim.run(7200);
  T('scavenger pump at zero: reserve gone within two hours', b.n2h4 === 0 && b.o2 > 0.5);
}

// ---------------- cooling water ----------------
{
  const sim = fresh(), s = sim.s, w = s.chem.ht; sim.run(30);
  const n0 = w.no2, ph0 = coolPh(w);
  sim.fault('jw_gas', 1); sim.run(1800);
  T('combustion gas in the jacket water: nitrite used up, pH falling', w.no2 < n0 - 80 && coolPh(w) < ph0 - 0.5, `nitrite ${f0(n0)} → ${f0(w.no2)} ppm, pH ${f1(ph0)} → ${f1(coolPh(w))}`);
  delete s.f.jw_gas; sim.run(600);                                   // the gas still in the water goes on using inhibitor for some minutes
  const n1 = w.no2; sim.set('chem.req', 'dose:ht:6', 'Dosing'); sim.run(900);
  const exp = (6 * CHEM.kNo2) / (CHEM.vHt * 1000);
  T('6 l of inhibitor to the jacket water: nitrite up by 200 ppm', Math.abs(w.no2 - n1 - exp) < 5, `+${f0(w.no2 - n1)} ppm`);
  const l = s.chem.lt, m0 = l.no2, cl0 = l.cl;
  s.lt.exp = 0.3; sim.valve('ltMake', 1); sim.run(400); sim.valve('ltMake', 0);
  const dil = 1 - (0.7 * CHEM.tankLt) / CHEM.vLt;
  T('make-up after a loss of LT water dilutes inhibitor and chlorides', Math.abs(l.no2 / m0 - dil) < 0.02 && l.cl < cl0 && s.lt.exp > 0.99, `nitrite ${f0(m0)} → ${f0(l.no2)} ppm (×${f2(dil)} expected)`);
  l.no2 = 600; const k0 = l.corr; sim.run(3600);
  T('nitrite below 1000 ppm: corrosion exposure counted', l.corr > k0 + 0.3 && s.chem.ht.corr === 0, `${f2(l.corr)} h`);
}

// ---------------- system oil ----------------
{
  const sim = fresh(), s = sim.s; sim.run(30);
  const on = s.lo.purOk && s.lo.purT > 75; sim.run(7200); const a = s.lo.insol;
  sim.motor('lopur', 'stop'); sim.run(7200); const b = s.lo.insol;
  T('insolubles in balance with the purifier in service, rising with the purifier stopped', !!on && Math.abs(a - 0.4) < 0.03 && b > a + 0.012, `${f2(a)} % after 2 h in service, ${a.toFixed(3)} → ${b.toFixed(3)} % in 2 h stopped`);
  const v0 = loVisc40(s); s.lo.insol = 1.5;
  T('viscosity rises with the insolubles', loVisc40(s) > v0 + 25, `${f0(v0)} → ${f0(loVisc40(s))} cSt at 40 °C`);
}

// ---------------- cat fines ----------------
{
  const run = (set, heat = 1) => { const sim = fresh(), s = sim.s; sim.run(5); s.fo.sett.cat = 60; sim.set('fo.purSet', set, 'x'); if (!heat) sim.valve('stmPur', 0); sim.run(heat ? 300 : 1500); return { out: s.fo.pur[0].cat / s.fo.sett.cat, flow: s.fo.pur[0].flow, t: s.fo.pur[0].tFeed }; };
  const full = run(2.3), half = run(1.15), low = run(0.6), cold = run(0.6, 0);
  T('purifier at full throughput lets about 30 % of the cat fines through', Math.abs(full.out - 0.3) < 0.02 && Math.abs(full.flow - 2.3) < 0.01, `${f0(100 * full.out)} % at ${f1(full.flow)} m³/h`);
  T('lower throughput, more time in the bowl: 16 % at half, 11 % at the lowest setting', half.out < 0.18 && low.out < 0.12 && low.out < half.out, `${f0(100 * half.out)} % / ${f0(100 * low.out)} %`);
  T('feed heater off: the cold oil is three times as thick, more than twice as much passes', cold.out > 2 * low.out && cold.t < 85, `${f0(100 * cold.out)} % passes at ${f0(cold.t)} °C`);
  const out = (() => { const sim = fresh(); sim.run(5); sim.set('fo.purSet', 9, 'x'); sim.run(60); const a = sim.s.fo.pur[0].flow; sim.set('fo.purSet', 0.1, 'x'); sim.run(60); return [a, sim.s.fo.pur[0].flow]; })();
  T('throughput setting limited to the range of the feed pump', Math.abs(out[0] - 2.3) < 0.01 && Math.abs(out[1] - 0.6) < 0.01, `${f1(out[0])} / ${f1(out[1])} m³/h`);

  const sim = fresh(), s = sim.s; sim.run(5);
  const c0 = s.fo.sett.cat; sim.fault('fo_catfines', 0.8); sim.run(3600);
  T('contaminated bunkers: cat fines in the settling tank rise towards 85 mg/kg', s.fo.sett.cat > 75 && s.fo.sett.cat < 86 && c0 < 30, `${f0(c0)} → ${f0(s.fo.sett.cat)} mg/kg`);
  const s0 = s.fo.serv.cat; sim.run(3600);
  T('the service tank follows slowly: it holds a day of fuel', s.fo.serv.cat > s0 && s.fo.serv.cat < s0 + 4, `${f1(s0)} → ${f1(s.fo.serv.cat)} mg/kg in 1 h`);
  // wear
  delete s.f.fo_catfines; s.fo.serv.cat = 40; sim.run(3600); s.fo.serv.cat = 40;
  const w0 = s.f.fpw1 || 0, l0 = s.f.liner1 || 0, e0 = s.fo.eng.cat; sim.run(3600);
  T('40 mg/kg in the service tank reaches the engine', e0 > 35 && e0 <= 40.5, `${f1(e0)} mg/kg at the engine`);
  T('abrasive fuel wears fuel pumps and, more slowly, liners', s.f.fpw1 > w0 + 0.05 && s.f.liner1 > l0 + 0.015 && s.f.fpw1 - w0 > 2.5 * (s.f.liner1 - l0), `fuel pump 1 +${f2(s.f.fpw1 - w0)}, liner 1 +${(s.f.liner1 - l0).toFixed(3)} in 1 h`);
  const sim2 = fresh(); sim2.run(4800);
  T('fuel within the limit of the engine: no wear', !sim2.s.f.fpw1 && !sim2.s.f.liner1 && sim2.s.fo.eng.cat < 15, `${f1(sim2.s.fo.eng.cat)} mg/kg at the engine`);
  for (let k = 1; k <= 20; k++) { sim.set('fo.sel', k / 20, 'x'); sim.run(150); } sim.run(1200);
  const w1 = s.f.fpw1; sim.run(1800);
  T('engine changed over to diesel oil: clean fuel, wear stops', s.fo.eng.cat < 3 && s.f.fpw1 === w1, `${f1(s.fo.eng.cat)} mg/kg at the engine`);
  const d0 = s.fo.sett.cat; s.fo.sett.cat = 70; sim.valve('foSettDrain', 1); sim.run(1800); sim.valve('foSettDrain', 0);
  T('draining the settling tank takes settled fines out', s.fo.sett.cat < 68.5 && d0 > 0, `70 → ${f1(s.fo.sett.cat)} mg/kg in 30 min`);
}

// ---------------- laboratory ----------------
{
  const sim = fresh(), s = sim.s; sim.run(5);
  sim.set('chem.req', 'test:blr', 'Sample'); sim.run(CHEM.testTime - 5);
  const early = s.chem.res.length, busy = s.chem.test.id;
  sim.set('chem.req', 'test:hw', 'Sample'); sim.run(10);
  T('a test takes three minutes; one sample at a time', early === 0 && busy === 'blr' && s.chem.res.length === 1 && s.chem.res[0].id === 'blr' && !s.chem.test.id);
  let ok = true, grid = true;
  for (const id of samplesOf(s)) {
    const r = test(sim, id);
    const tr = id === 'blr' ? { ...s.chem.blr, cond: blrCond(s.chem.blr) } : id === 'hw' ? { cl: s.chem.hw.cl, o2: s.chem.hw.o2, oil: s.stm.oilCont, t: s.stm.hw.t } : id === 'ht' || id === 'lt' ? { ...s.chem[id], ph: coolPh(s.chem[id]) } : id === 'lo' ? { water: s.lo.water, insol: s.lo.insol, visc: loVisc40(s) } : id === 'pur' ? { water: 0, cat: s.fo.pur[0].cat } : id === 'drain' ? { bn: s.lo.drBn, fe: s.lo.drFe } : { water: s.fo[id].water * 100, cat: s.fo[id].cat, rho: s.fo[id].rho };
    for (const [k, , , , res] of SAMPLES[id][1]) {
      if (id === 'pur' && k === 'water') continue;
      if (Math.abs(r.v[k] - tr[k]) > 0.025 * Math.abs(tr[k]) + 0.51 * res + 0.02) { ok = false; console.log('     ', id, k, r.v[k], tr[k]); }
      if (Math.abs(r.v[k] / res - Math.round(r.v[k] / res)) > 1e-6) grid = false;
    }
  }
  T('results of all nine sample points: true value within the reading error and resolution of the kit', ok && s.chem.res.length === 10);
  T('results are multiples of the resolution of the kit', grid);
  T('samples and results are in the event log', logged(sim, /LAB {4}Sample taken: Boiler water/) && logged(sim, /LAB {4}Result Boiler water: P-alkalinity \d+ ppm CaCO3, Chlorides \d+ ppm/));
  const a = fresh(), b = fresh(); a.run(5); b.run(5);
  T('the same run gives the same reading on every station', JSON.stringify(test(a, 'blr').v) === JSON.stringify(test(b, 'blr').v));
  sim.motor('hpur1', 'stop'); sim.run(5); const n = s.chem.res.length; sim.set('chem.req', 'test:pur', 'Sample'); sim.run(5);
  T('no sample after the purifiers when none is delivering', !s.chem.test.id && s.chem.res.length === n && logged(sim, /LAB {4}No sample/));
  sim.set('chem.req', 'test:nowhere', 'x'); sim.run(2); sim.set('chem.req', 'rubbish', 'x'); sim.run(2);
  T('unknown requests are ignored', !s.chem.test.id && s.chem.req === '');
  for (let i = 0; i < 125; i++) { s.chem.res.push({ t: s.t, c: s.clock, id: 'hw', v: { cl: 4, o2: 1.8, oil: 0, t: 88 } }); }
  test(sim, 'hw');
  T('the test log is limited in length', s.chem.res.length <= 121);
}

// ---------------- older states, exercises ----------------
{
  const old = JSON.parse(load('sea')), st = old.s || old;
  delete st.chem; delete st.lo.insol; delete st.v.blrBlow; delete st.v.hwDrain; delete st.fo.purSet;
  for (const k of ['bunkP', 'bunkS', 'sett', 'serv']) delete st.fo[k].cat;
  const sim = new Sim(); sim.restore(JSON.stringify(old)); sim.run(120); const s = sim.s;
  T('state saved before this release is completed on loading', !!s.chem && s.fo.sett.cat > 20 && s.fo.purSet === 2.3 && s.v.blrBlow === 0 && s.lo.insol > 0.39 && Number.isFinite(s.fo.eng.cat) && Number.isFinite(s.chem.blr.cl));
  for (const id of ['boilerwater', 'catfines']) {
    const sc = SCENARIOS.find((x) => x.id === id);
    const run = fresh(sc.ic), eng = new ScenarioEngine(run); eng.start(id); run.run(sc.minutes * 60 + 5);
    const r = eng.score();
    T(`exercise "${id}": a trainee who does nothing scores 0 %`, !!run.s.scn.ended && r.pct === 0, `score ${r.pct} %`);
  }
}

console.log(fails ? `\n${fails} check(s) failed` : '\nwater treatment and laboratory: all checks passed');
process.exit(fails ? 1 : 0);
