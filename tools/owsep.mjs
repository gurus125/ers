// Oily water separator and 15 ppm alarm: the separation as functions, a discharge at sea, the
// holding tank (stirred, settled, nearly empty), the oil dome with probes and oil discharge, the
// coalescer and the empty separator, the oil content meter (test, flushing, sample, fouled cell,
// failure), the three-way valve, emulsion, dilution, discharge in port, the recorder, states
// saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { OW, coalEta, coalDp, outletPpm, suctionPpm } from '../js/models/owsep.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.rate', 60, null); sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const logged = (s, re) => s.log.some((e) => re.test(e.x || ''));
const sea = (pre, hold = 14) => { const sim = load('sea'); sim.s.blg.hold = hold; if (pre) pre(sim.s.ows, sim); sim.run(5); return sim; };
const start = (sim, ovb = 1) => { sim.motor('owsp', 'start'); sim.valve('owsOvb', ovb, 'OWS overboard discharge valve'); };
const lock = (sim) => { sim.motor('owsp', 'stop'); sim.valve('owsOvb', 0, 'OWS overboard discharge valve'); sim.run(3); sim.set('m.owsp.iso', 1, 'Oily Water Separator Pump: isolated and locked off'); sim.run(1); };
const unlock = (sim) => { sim.set('m.owsp.iso', 0, 'Oily Water Separator Pump: lock removed'); sim.run(1); };
const test = (sim) => { sim.set('ows.test', OW.testT, '15 ppm alarm: test'); };
const ops = (s, k) => s.orb.ops.filter((x) => x.k === k);

// ------------------------------------------------------------------ functions
T('coalescer: three quarters of the free oil when clean, a fifth when exhausted; pressure loss with the square of the flow and with the loading',
  coalEta(0) === OW.eta2 && coalEta(0.6) === OW.eta2 && Math.abs(coalEta(1) - OW.eta2Min) < 1e-9 && coalEta(0.8) < coalEta(0.6) && Math.abs(coalDp(OW.q, 0) - OW.dp0) < 1e-9 && Math.abs(coalDp(OW.q / 2, 0) - OW.dp0 / 4) < 1e-9 && coalDp(OW.q, 0.5) === OW.dp0 * 4,
  `${f2(coalDp(OW.q, 0))} bar clean, ${f2(coalDp(OW.q, 1))} bar loaded`);
T('outlet: settled water leaves at a few ppm; without the first stage 25 times as much; emulsified oil passes nearly unchanged',
  Math.abs(outletPpm(600, 0, 0) - 6) < 0.01 && Math.abs(outletPpm(600, 0, 0, 0) - 150) < 0.01 && outletPpm(0, 100, 0) === 85 && outletPpm(600, 0, 1) > 3 * outletPpm(600, 0, 0),
  `${f1(outletPpm(600, 0, 0))} ppm, ${f0(outletPpm(600, 0, 0, 0))} ppm, ${f0(outletPpm(0, 100, 0))} ppm of 100`);
T('suction of the holding tank: settled, stirred up, drawing the oil layer, no oil at all',
  suctionPpm(0.05, 10, 0) === OW.cSettled && suctionPpm(0.05, 10, 500) === OW.cSettled + 500 && suctionPpm(0.05, 0.25, 0) > 50000 && suctionPpm(0, 10, 500) === 0 && suctionPpm(0.01, 10, 0) === OW.cSettled / 2,
  `${f0(suctionPpm(0.05, 10, 0))}, ${f0(suctionPpm(0.05, 10, 500))}, ${f0(suctionPpm(0.05, 0.25, 0))} ppm`);

// ------------------------------------------------------------------ a discharge at sea
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; const h0 = b.hold, v0 = b.ovb;
  T('ready for service: full of water, sample valve open, flushing and filling shut, three-way valve to the tank', o.fill === 1 && s.v.owsSmp === 1 && !s.v.owsFlush && !s.v.owsFill && o.tw === 0 && b.ppm < 0.5 && s.al.n === 0);
  start(sim); sim.run(30);
  T('pump started, overboard valve open: within half a minute overboard at the capacity of the pump', o.qOvb === OW.q && o.tw === 1 && o.st === 0 && b.ppm > 4 && b.ppm < 10, `${f1(b.ppm)} ppm`);
  let lo = 99, hi = 0; for (let i = 0; i < 570; i++) { sim.run(1); lo = Math.min(lo, b.ppm); hi = Math.max(hi, b.ppm); }
  T('ten minutes: 0.42 m³ overboard and out of the tank, reading steady well below the limit, no alarm', Math.abs(b.ovb - v0 - OW.q / 6) < 0.02 && Math.abs(h0 - b.hold - (b.ovb - v0)) < 0.002 && lo > 4 && hi < 10 && s.al.n === 0, `${f3(b.ovb - v0)} m³, ${f1(lo)} to ${f1(hi)} ppm`);
  T('pressure loss of the coalescer as for its loading', Math.abs(o.dp - coalDp(OW.q, o.coal)) < 0.02 && o.dp < 0.6, `${f2(o.dp)} bar`);
  sim.valve('owsOvb', 0, 'OWS overboard discharge valve'); const h1 = b.hold; sim.run(60);
  T('overboard valve shut: the water returns to the tank', o.qOvb === 0 && o.qRec === OW.q && Math.abs(b.hold - h1) < 1e-6);
  sim.motor('owsp', 'stop'); sim.run(40);
  T('stopped: no flow, reading falls to zero, valve to the tank', o.q === 0 && b.ppm < 0.5 && o.tw === 0);
  const codes = o.rec.map((r) => r.s).join(' ');
  T('recorder: recirculating, overboard, recirculating, stopped, with time and reading', /^recirc overboard( overboard)* recirc stop$/.test(codes) && o.rec.every((r) => Number.isFinite(r.c) && Number.isFinite(r.p)), codes);
}

// ------------------------------------------------------------------ holding tank
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; b.wFwd = 2; b.wAftP = 2; b.wAftS = 2; start(sim); sim.run(120); const p0 = b.ppm, oil0 = o.oilH, in0 = b.toHold || 0;
  for (const v of ['blgFwd', 'blgAftP', 'blgAftS']) sim.valve(v, 1); sim.motor('blgp', 'start'); sim.run(600);
  T('wells pumped into the tank during the discharge: the suction draws more oil, the reading rises but stays below the limit', o.cIn > 950 && b.ppm > p0 + 2.5 && b.ppm < OW.limit && o.st === 0 && Math.abs(b.qIn - 5) < 0.01, `${f1(p0)} → ${f1(b.ppm)} ppm, suction ${f0(o.cIn)} ppm`);
  T('... and the water brings its oil with it', Math.abs(o.oilH - oil0 - ((b.toHold - in0) * OW.oilBilge - (OW.q * 600 / 3600) * 0.001)) < 0.002 && o.oilH > oil0, `${f1((o.oilH - oil0) * 1000)} l more on top`);
  const c = sea((q) => { q.coal = 0.7; }), C = c.s; C.blg.wFwd = 2; C.blg.wAftP = 2; C.blg.wAftS = 2; start(c); c.run(120);
  for (const v of ['blgFwd', 'blgAftP', 'blgAftS']) c.valve(v, 1); c.motor('blgp', 'start');
  const t1 = until(c, (z) => al(z, 'OWS-15'), 900, 1); const v1 = C.blg.ovb; c.run(60);
  T('the same with a loaded coalescer: 15 ppm alarm, the water is returned', t1 > 30 && C.ows.st === 1 && C.ows.tw === 0 && C.ows.qRec === OW.q && Math.abs(C.blg.ovb - v1) < 0.005, `after ${f0(t1)} s at ${f1(C.blg.ppm)} ppm`);
  c.motor('blgp', 'stop'); const t2 = until(c, (z) => z.ows.qOvb > 0, 3600, 5);
  T('... until the tank has settled', t2 > 120 && t2 < 2700 && C.ows.stir < 500, `${f0(t2 / 60)} min after the bilge pump was stopped`);
}
{
  const sim = sea((q) => { q.oilH = 0.3; }, 1.3), s = sim.s, o = s.ows, b = s.blg; start(sim);
  const t = until(sim, (z) => z.ows.st === 1, 1800, 1); sim.run(120);
  T('tank nearly empty: the suction reaches the oil layer, alarm, nothing more goes overboard', t > 300 && b.hold - o.oilH < OW.layer + 0.02 && b.hold - o.oilH > 0.35 && o.qOvb === 0 && o.cIn > 2000 && !b.illegal, `after ${f0(t / 60)} min with ${f2(b.hold)} m³ left, ${f0(o.cIn)} ppm at the suction`);
  const e = sea(null, 0.25); start(e); e.run(60);
  T('float switch: no suction from an empty tank', e.s.ows.q === 0 && e.s.blg.hold === 0.25 && e.s.blg.ppm < 0.5);
}

// ------------------------------------------------------------------ oil dome
{
  const sim = sea((q) => { q.oilH = 0.3; q.dome = 0.0395; }, 0.78), s = sim.s, o = s.ows, b = s.blg; const sl0 = s.fo.sludge; start(sim);
  const t1 = until(sim, (z) => z.ows.oilOut === 1, 600, 0.5); sim.run(5);
  T('dome full to the upper probe: oil discharge opens, the water outlet is shut', t1 >= 0 && o.qOil === OW.q && o.qOvb === 0 && o.qRec === 0, `after ${f0(t1)} s`);
  const t2 = until(sim, (z) => z.ows.oilOut === 0, 200, 0.5);
  T('... until the lower probe sees water: about 32 l to the sludge tank in under a minute', t2 > 30 && t2 < 60 && o.dome <= OW.domeLo + 1e-6 && Math.abs(s.fo.sludge - sl0 - (OW.domeHi - OW.domeLo)) < 0.012, `${f0(t2 + 5)} s, sludge tank +${f0((s.fo.sludge - sl0) * 1000)} l`);
}
{
  const sim = sea((q) => { q.oilH = 0.3; q.dome = 0.056; }, 0.78), s = sim.s, o = s.ows, b = s.blg; sim.fault('ows_probe', 1); start(sim);
  const t = until(sim, (z) => z.ows.dome >= 0.95 * OW.dome, 900, 1); const c0 = o.coal; sim.run(240);
  T('probe fouled: no oil discharge, the dome fills completely and the oil goes on into the coalescer', t >= 0 && o.oilOut === 0 && o.coal > c0 + 0.02 && b.ppm > 100 && o.st === 1 && o.qOvb === 0, `dome ${f0(o.dome * 1000)} l, ${f0(b.ppm)} ppm, coalescer ${f0(c0 * 100)} → ${f0(o.coal * 100)} %`);
  T('... a failure of the equipment for the Oil Record Book', ops(s, 'fail').length === 1);
  sim.set('ows.man', 1, 'Separator: oil discharge by hand'); const sl = s.fo.sludge; sim.run(90);
  T('oil discharged by hand: dome empty', o.dome < 0.001 && s.fo.sludge > sl + 0.05, `sludge tank +${f0((s.fo.sludge - sl) * 1000)} l`);
  sim.run(60);
  T('... and left open: bilge water runs to the sludge tank', o.qOil === OW.q && s.fo.sludge > sl + 0.09);
  sim.set('ows.man', 0, 'Separator: oil discharge by hand');
  T('probe: job refused with the pump in service', refused(sim, 'owsprobe'));
  lock(sim); T('... probes cleaned with the pump locked off', job(sim, 'owsprobe') && !s.f.ows_probe);
}
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; sim.fault('ows_oilv', 1); start(sim); sim.run(30); const sl = s.fo.sludge, v0 = b.ovb, h0 = b.hold; sim.run(600);
  T('oil discharge valve leaking: part of the flow runs to the sludge tank, less goes overboard', Math.abs(o.qOil - OW.leak * OW.q) < 1e-9 && Math.abs(s.fo.sludge - sl - (OW.leak * OW.q) / 6) < 0.02 && Math.abs(b.ovb - v0 - ((1 - OW.leak) * OW.q) / 6) < 0.01 && Math.abs(h0 - b.hold - OW.q / 6) < 0.01, `sludge tank +${f0((s.fo.sludge - sl) * 1000)} l in ten minutes`);
  lock(sim); T('... valve overhauled', job(sim, 'owsoilv') && !s.f.ows_oilv);
}

// ------------------------------------------------------------------ coalescer, empty separator
{
  const sim = sea((q) => { q.coal = 1; }), s = sim.s, o = s.ows, b = s.blg; start(sim); sim.run(90);
  T('coalescer exhausted: pressure loss alarm, oil content above the limit with a settled tank, water returned', o.dp > OW.dpAl && al(s, 'OWS-DP') && b.ppm > OW.limit && o.st === 1 && o.qOvb === 0, `${f2(o.dp)} bar, ${f1(b.ppm)} ppm`);
  T('... which is a failure of the equipment', (sim.run(40), ops(s, 'fail').length === 1));
  T('renewal refused with the pump in service', refused(sim, 'ows'));
  lock(sim);
  T('coalescer renewed: clean, and the separator is left empty', job(sim, 'ows') && o.coal === 0 && o.fill === 0 && o.dome === 0);
  unlock(sim); const v0 = b.ovb, h0 = b.hold; start(sim); sim.run(120);
  T('started empty: nothing at the outlet while bilge water fills both stages, and it is logged', o.qOvb === 0 && o.qRec === 0 && o.fill > 0.1 && o.fill < 0.3 && b.hold < h0 - 0.05 && logged(s, /without being filled with clean water/), `${f0(o.fill * 100)} % full`);
  const t = until(sim, (z) => z.ows.fill >= 1, 1200, 1); sim.run(60);
  T('... twelve minutes later it delivers, with the new coalescer already a quarter loaded', t > 400 && t < 700 && Math.abs(o.coal - OW.soil) < 0.02 && b.ovb > v0, `${f0((t + 120) / 60)} min, loading ${f0(o.coal * 100)} %`);
}
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; start(sim); sim.run(60); const d0 = o.dp; sim.fault('ows_fail', 1); sim.run(60);
  T('coalescer element torn: oil content far above the limit with a pressure loss below that of a clean element', b.ppm > 40 && o.dp < 0.6 * d0 && o.dp < OW.dp0 * 1.1 && o.st === 1 && o.qOvb === 0, `${f0(b.ppm)} ppm, ${f2(d0)} → ${f2(o.dp)} bar`);
  lock(sim); T('... renewed', job(sim, 'ows') && !s.f.ows_fail);
}
{
  const sim = sea((q) => { q.coal = 0; q.fill = 0; q.dome = 0; }), s = sim.s, o = s.ows, b = s.blg; sim.valve('owsFill', 1, 'Clean water filling valve');
  const t = until(sim, (z) => z.ows.fill >= 1, 1200, 1); sim.valve('owsFill', 0, 'Clean water filling valve'); start(sim); sim.run(60);
  T('filled with clean water first (ten minutes): clean coalescer, lowest oil content', Math.abs(t - (OW.vessel / OW.fill) * 3600) < 5 && o.coal < 0.01 && o.qOvb === OW.q && b.ppm < 9 && !logged(s, /without being filled/), `${f0(t / 60)} min, ${f1(b.ppm)} ppm`);
}

// ------------------------------------------------------------------ 15 ppm alarm
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; test(sim); sim.run(OW.testT + 5);
  T('test with the pump stopped: proves nothing and is not counted', o.testN === 0 && !o.testFail);
  start(sim); sim.run(60); const v0 = b.ovb; test(sim); sim.run(8);
  T('test with the pump running: alarm, three-way valve to the tank within 8 s', o.st === 1 && o.tw === 0 && o.qRec === OW.q && al(s, 'OWS-15') && o.testN === 1 && logged(s, /went to recirculation/));
  sim.run(OW.testT);
  T('... and back to overboard when the test is over; next to nothing went overboard meanwhile', o.st === 0 && o.tw === 1 && b.ovb - v0 < 0.02 && o.rec.some((r) => r.s === 'test'), `${f0((b.ovb - v0) * 1000)} l`);
  const v1 = b.ovb; sim.valve('owsFlush', 1, 'Flushing water valve'); sim.run(40);
  T('flushing water in the cell: status FLUSHING, reading about zero, water returned to the tank', o.st === 3 && b.ppm < 1 && o.tw === 0 && b.ovb - v1 < 0.005 && !b.illegal, `${f1(b.ppm)} ppm`);
  sim.valve('owsFlush', 0, 'Flushing water valve'); sim.run(30);
  T('flushing shut: reading and discharge return', o.st === 0 && b.ppm > 4 && o.qOvb === OW.q);
  sim.valve('owsSmp', 0, 'Sample valve'); sim.run(OW.noSample + 12);
  T('sample valve shut: FAULT, alarm, water returned to the tank', o.st === 2 && al(s, 'OWS-OCM') && o.tw === 0 && o.qOvb === 0 && ops(s, 'fail').length === 0);
  sim.valve('owsSmp', 1, 'Sample valve'); sim.run(20);
  T('sample valve open again: back in service', o.st === 0 && o.qOvb === OW.q);
  const c0 = o.cell; sim.run(3600);
  T('an hour of service leaves a little dirt in the cell', o.cell > c0 + 0.003 && o.cell < c0 + 0.01, `${f3(c0)} → ${f3(o.cell)}`);
}
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; start(sim); sim.run(60); sim.fault('ocm_fail', 1); sim.run(20);
  T('oil content meter failed: FAULT, no reading, nothing overboard, entry needed in the Oil Record Book', o.st === 2 && b.ppm < 3 && o.qOvb === 0 && al(s, 'OWS-OCM') && ops(s, 'fail').length === 1);
  lock(sim); T('... cell renewed and calibrated', job(sim, 'ocm') && !s.f.ocm_fail && o.cell === 0);
}
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; start(sim); sim.run(60); const p0 = b.ppm; sim.fault('ocm_dirty', 0.6);
  const t = until(sim, (z) => z.ows.st === 1, 600, 1); sim.run(30);
  T('measuring cell fouled: the reading climbs with a settled tank and a good separator until the alarm comes', t > 10 && b.ppm > OW.limit && o.c < 8 && o.qOvb === 0, `${f1(p0)} → ${f1(b.ppm)} ppm with ${f1(o.c)} ppm in the water`);
  sim.valve('owsFlush', 1, 'Flushing water valve'); sim.run(60);
  T('zero check with flushing water: the reading does not fall to zero', b.ppm > 5 && b.ppm < 9 && o.st === 3, `${f1(b.ppm)} ppm on clean water`);
  sim.set('ows.cleanT', OW.cleanT, '15 ppm alarm: measuring cell opened for cleaning'); sim.run(20);
  T('cell opened for cleaning: out of service', o.st === 2 && o.tw === 0);
  sim.run(OW.cleanT);
  T('cleaned with the brush: zero on flushing water', o.cell === 0 && !s.f.ocm_dirty && b.ppm < 0.5 && logged(s, /cleaned with the brush/), `${f1(b.ppm)} ppm`);
  sim.valve('owsFlush', 0, 'Flushing water valve'); sim.run(40);
  T('... and the discharge goes on at the true reading', o.st === 0 && o.qOvb === OW.q && Math.abs(b.ppm - o.c) < 1.2, `${f1(b.ppm)} ppm`);
}

// ------------------------------------------------------------------ three-way valve
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; sim.fault('ows_3way', 1); start(sim, 0); sim.run(30); test(sim); sim.run(OW.testT + 2);
  T('valve sticking, found by the test with the overboard valve shut: alarm but the valve stays to overboard', o.testFail === 1 && o.testN === 0 && o.tw === 1 && logged(s, /did NOT leave the overboard position/) && b.ovb === 0 && !b.illegal);
  T('... position alarm, and a failure for the Oil Record Book', logged(s, /OWS-3W/) && ops(s, 'fail').length === 1);
  T('overhaul refused with the pump in service', refused(sim, 'ows3w'));
  lock(sim); T('valve overhauled with pump locked off and overboard valve shut', job(sim, 'ows3w') && !s.f.ows_3way && o.testFail === 0);
  unlock(sim); start(sim, 0); sim.run(30); test(sim); sim.run(10);
  T('test after the repair: the valve changes over', o.testN === 1 && o.tw === 0);
}
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; sim.fault('ows_3way', 1); start(sim); sim.run(60); o.stir = 2500;
  const t = until(sim, (z) => z.blg.illegal, 120, 0.5);
  T('valve sticking, not tested: when the tank is stirred up, water above 15 ppm goes overboard', t >= OW.grace && t < 60 && o.bad === 'ppm' && o.tw === 1 && o.st === 1 && o.oilOvb > 0 && logged(s, /above 15 ppm is going overboard/), `violation after ${f0(t)} s, ${f0(o.c)} ppm`);
  const q = sea(), Q = q.s; q.fault('ows_3way', 1); start(q); q.run(60); Q.ows.stir = 2500; until(q, (z) => z.ows.st === 1, 60, 0.5); q.run(4); q.valve('owsOvb', 0, 'OWS overboard discharge valve'); q.run(120);
  T('overboard valve shut within seconds of the alarm: no violation', !Q.blg.illegal && Q.ows.qOvb === 0 && al(Q, 'OWS-3W'));
  const w = sea(), W = w.s; start(w); w.run(60); W.ows.stir = 2500; w.run(180);
  T('the same with a working valve: alarm, water returned, no violation', W.ows.st === 1 && W.ows.tw === 0 && !W.blg.illegal && W.ows.oilOvb < 0.01 && ops(W, 'fail').length === 0, `${f1(W.ows.oilOvb * 1000)} ml of oil above the limit before the valve had moved`);
}

// ------------------------------------------------------------------ emulsion, dilution, port
{
  const sim = sea(), s = sim.s, o = s.ows, b = s.blg; sim.fault('blg_emul', 0.5); sim.run(1500); start(sim); sim.run(600);
  T('cleaning chemicals in the bilge water: far above 15 ppm with tank, coalescer and cell in order; nothing goes overboard', b.ppm > 60 && o.st === 1 && b.ovb === 0 && o.stir < 10 && o.dp < 0.6, `${f0(b.ppm)} ppm`);
  T('... not a failure of the equipment', ops(s, 'fail').length === 0);
  sim.fault('blg_emul', 0); sim.run(3600);
  T('an emulsion does not settle in an hour', b.ppm > 50 && b.ovb === 0, `${f0(b.ppm)} ppm`);
}
{
  const sim = sea((q) => { q.coal = 1; }), s = sim.s, o = s.ows, b = s.blg; start(sim); sim.run(90); const p0 = b.ppm;
  sim.valve('owsFill', 1, 'Clean water filling valve'); sim.run(60);
  T('clean water let in to bring the reading down: it does, the water goes overboard, and it is recorded as dilution', b.ppm < OW.limit - 3 && b.ppm < 0.6 * p0 && o.qOvb > 0 && b.illegal === 1 && o.bad === 'dilution' && logged(s, /dilution of the effluent/), `${f1(p0)} → ${f1(b.ppm)} ppm at the meter`);
}
{
  const sim = load('inport'), s = sim.s; s.blg.hold = 14; sim.run(5); start(sim); sim.run(60);
  T('discharge in port: violation', s.blg.illegal === 1 && s.ows.bad === 'port' && s.blg.ovb > 0);
}

// ------------------------------------------------------------------ recorder, older states
{
  const sim = sea(), s = sim.s, o = s.ows; start(sim); for (let i = 0; i < 70; i++) { sim.valve('owsFlush', i % 2 ? 0 : 1, 'Flushing water valve'); sim.run(12); }
  T('recorder keeps the last 60 entries', o.rec.length === OW.recMax && o.rec.at(-1).c >= o.rec[0].c);
  const w = sea(); start(w); w.run(1900);
  T('... and writes one every ten minutes in service', w.s.ows.rec.filter((r) => r.s === 'overboard').length === 4, w.s.ows.rec.map((r) => r.s).join(' '));
}
{
  const j = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')), q = j.s || j;
  delete q.ows; delete q.v.owsSmp; delete q.v.owsFlush; delete q.v.owsFill; q.blg.hold = 12;
  const sim = new Sim(); sim.restore(JSON.stringify(j)); const s = sim.s;
  T('a state saved by an older version gets the separator ready for service', !!s.ows && s.ows.fill === 1 && s.v.owsSmp === 1 && s.v.owsFlush === 0 && s.ows.oilH > 0);
  start(sim); sim.run(300);
  T('... and discharges as before', s.blg.ovb > 0.18 && s.blg.ppm < 10 && s.al.n === 0, `${f2(s.blg.ovb)} m³ in five minutes at ${f1(s.blg.ppm)} ppm`);
}
console.log(fails ? `\n${fails} check(s) failed` : '\noily water separator: all checks passed');
process.exit(fails ? 1 : 0);
