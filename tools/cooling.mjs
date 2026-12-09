// Sea water system and central coolers: heat transfer of a plate cooler as functions; the plant at
// sea with its heat and flow balances; warm sea, fouled plates, a blocked inlet and back-flushing;
// one cooler out of service; the sea chests at a light draught and in muddy water; the temperature
// control valve with a failed actuator and its handwheel; the jobs; old states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CC, coolerUA, coolerEff, lmtd, coolerFouling, chestCover, chestNeed } from '../js/models/cooling.js';
import { CP_W, CP_SW } from '../js/core/props.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const TAGS = ['SW-PL', 'SW-STR', 'LT-TH', 'LT-PL', 'CC-SW-TH', 'LT-TCV'];
const none = (s) => !TAGS.some((t) => al(s, t));
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const ballast = (sim) => { const s = sim.s; s.bal.cargo = 0; Object.assign(s.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); s.v.stHigh = 0; s.v.stLow = 1; sim.run(900); };
const cS = (c) => (c.q * 1025 / 3600) * CP_SW, cF = (c) => (c.qf * 990 / 3600) * CP_W;

// ------------------------------------------------------------------ functions
{
  const u0 = coolerUA(CC.qSw0, CC.qFw0, 0);
  T('one clean cooler at its design flows: k·A as designed', Math.abs(u0 - CC.ua0) < 1, `${f0(u0 / 1000)} kW/K`);
  T('less flow on either side, less k·A; nothing without flow', coolerUA(CC.qSw0 / 2, CC.qFw0) < 0.85 * u0 && coolerUA(CC.qSw0, CC.qFw0 / 2) < 0.85 * u0 && Math.abs(coolerUA(CC.qSw0 / 2, CC.qFw0) - coolerUA(CC.qSw0, CC.qFw0 / 2)) < 1 && coolerUA(0, CC.qFw0) === 0 && coolerUA(CC.qSw0, 0) === 0,
    `${f0(coolerUA(CC.qSw0 / 2, CC.qFw0) / 1000)} kW/K with half the sea water`);
  T('fouling is a layer in series: 70 % of the k·A lost when it is complete, a smaller share of it at small flows', Math.abs(coolerUA(CC.qSw0, CC.qFw0, 1) / u0 - (1 - CC.foulUa)) < 1e-6 && coolerUA(80, 80, 0.5) / coolerUA(80, 80, 0) > coolerUA(CC.qSw0, CC.qFw0, 0.5) / u0 + 0.05,
    `${f0(100 * coolerUA(CC.qSw0, CC.qFw0, 0.5) / u0)} % left at half fouling and design flows, ${f0(100 * coolerUA(80, 80, 0.5) / coolerUA(80, 80, 0))} % at a third of the flows`);
  const C = 300e3, a = coolerEff(600e3, C, C), b = coolerEff(600e3, C, C, true), c = coolerEff(600e3, C, 2 * C), d = coolerEff(600e3, C, 2 * C, true);
  T('effectiveness: counter-flow NTU/(1+NTU) with equal streams, parallel flow never above 1/(1+Cr)', Math.abs(a.eps - 2 / 3) < 1e-9 && b.eps < 0.5 && Math.abs(b.eps - (1 - Math.exp(-4)) / 2) < 1e-9 && c.eps > d.eps && d.eps < 1 / 1.5 && c.eps < 1,
    `counter-flow ${f2(a.eps)} / ${f2(c.eps)}, parallel ${f2(b.eps)} / ${f2(d.eps)}`);
  T('mean temperature difference: logarithmic, equal to the difference itself when both ends are the same', Math.abs(lmtd(45, 35, 25, 35) - 10) < 1e-6 && Math.abs(lmtd(45, 30, 25, 35) - (10 - 5) / Math.log(2)) < 1e-9 && lmtd(45, 30, 25, 35, true) < lmtd(45, 30, 25, 35) + 20 && lmtd(40, 40, 40, 40) === 0);
}

// ------------------------------------------------------------------ at sea
{
  const sim = load('sea'), s = sim.s, sw = s.sw, lt = s.lt, c = sw.c; sim.run(900);
  T('at sea: LT water at its set point, valve partly open, both coolers the same, no alarm', Math.abs(lt.tSup - s.ctl.ltT.sp) < 0.2 && lt.x > 0.15 && lt.x < 0.7 && Math.abs(c[0].kw - c[1].kw) < 1 && Math.abs(c[0].q - c[1].q) < 0.1 && none(s),
    `${f1(lt.tSup)} °C, valve ${f0(100 * lt.x)} %, ${f0(c[0].kw)} kW each`);
  T('flows: the sea water divides between the coolers, the LT water through them is the share of the valve', Math.abs(c[0].q + c[1].q - sw.flow) < 0.5 && Math.abs(c[0].qf + c[1].qf - lt.flow * lt.x) < 0.5 && Math.abs(c[0].dpS - c[1].dpS) < 1e-6,
    `${f0(sw.flow)} m3/h sea water, ${f0(c[0].qf + c[1].qf)} of ${f0(lt.flow)} m3/h LT water, ${f2(c[0].dpS)} bar across the sea water side`);
  const pPump = CC.p0 * (1 - (sw.flow / CC.qMax) ** 2);
  T('pump on its curve: pressure rise by the flow', Math.abs(sw.p - 0.3 + sw.dpStr - pPump) < 0.02, `${f2(sw.p - 0.3 + sw.dpStr)} bar at ${f0(sw.flow)} m3/h`);
  const qS = cS(c[0]) * (c[0].tSw - s.env.tSea) / 1000, qF = cF(c[0]) * (lt.tRet - c[0].tFw) / 1000, qK = c[0].ua * c[0].lmtd / 1000;
  T('one cooler three ways: flow × rise of the sea water, flow × fall of the LT water, k·A × mean temperature difference', Math.abs(qS - c[0].kw) < 0.02 * c[0].kw && Math.abs(qF - c[0].kw) < 0.02 * c[0].kw && Math.abs(qK - c[0].kw) < 0.02 * c[0].kw,
    `${f0(qS)} / ${f0(qF)} / ${f0(qK)} kW`);
  T('heat to the sea is the heat of the plant', Math.abs(c[0].kw + c[1].kw - sw.qCc / 1000) < 0.5 && Math.abs(sw.qCc - lt.q) < 0.03 * lt.q && Math.abs(sw.tOut - (s.env.tSea + sw.qCc / (cS(c[0]) + cS(c[1])))) < 0.1,
    `${f0(sw.qCc / 1000)} kW, plant ${f0(lt.q / 1000)} kW, sea water out at ${f1(sw.tOut)} °C`);
  T('clean coolers show their clean value', c[0].k > 0.999 && c[1].k > 0.999 && c[0].ua > 200e3);
  const x0 = lt.x, q0 = sw.flow; sim.motor('swp2', 'start'); sim.run(600);
  T('second sea water pump: more flow but not twice, the valve closes a little', sw.flow > q0 + 80 && sw.flow < 1.5 * q0 && lt.x < x0 + 0.005 && Math.abs(lt.tSup - s.ctl.ltT.sp) < 0.2, `${f0(q0)} -> ${f0(sw.flow)} m3/h, valve ${f0(100 * x0)} -> ${f0(100 * lt.x)} %`);
}
{
  const sim = load('sea'), s = sim.s, lt = s.lt; sim.run(600); const x0 = lt.x; s.env.tSea = 32; sim.run(1800);
  T('sea at 32 °C: the valve opens much further and still holds the set point', lt.x > x0 + 0.25 && lt.x < 0.95 && Math.abs(lt.tSup - s.ctl.ltT.sp) < 0.3 && none(s), `valve ${f0(100 * x0)} -> ${f0(100 * lt.x)} %`);
}

// ------------------------------------------------------------------ fouled plates
{
  const sim = load('sea'), s = sim.s, lt = s.lt, c = s.sw.c; sim.run(600); const r = { x: lt.x, lm: c[0].lmtd, q: s.sw.flow, dp: c[0].dpS };
  sim.fault('cc_foul', 0.8); sim.run(1800);
  T('both coolers fouled: k·A about half of the clean value at the same flows, larger temperature difference, valve further open, no alarm yet', c[0].k > 0.4 && c[0].k < 0.65 && Math.abs(c[0].k - c[1].k) < 0.01 && c[0].lmtd > r.lm + 2 && lt.x > r.x + 0.04 && Math.abs(lt.tSup - 36) < 0.3 && none(s),
    `${f0(100 * c[0].k)} % of the clean value, mean difference ${f1(r.lm)} -> ${f1(c[0].lmtd)} K, valve ${f0(100 * r.x)} -> ${f0(100 * lt.x)} %`);
  T('the deposits also narrow the passages: less sea water at a higher pressure drop', s.sw.flow < r.q - 30 && c[0].dpS > r.dp + 0.2, `${f0(r.q)} -> ${f0(s.sw.flow)} m3/h, ${f2(r.dp)} -> ${f2(c[0].dpS)} bar`);
  s.env.tSea = 32; sim.run(2400);
  T('and in warm water the valve is fully open and the LT temperature leaves its set point', lt.x > 0.99 && lt.tSup > 37.5 && lt.tSup < 42, `${f1(lt.tSup)} °C`);
  // cleaning one cooler at sea
  T('a cooler is not opened with either of its sides open', refused(sim, 'cc1') && (sim.valve('swCc1', 0, 'x'), sim.run(2), refused(sim, 'cc1')));
  sim.valve('ltCc1', 0, 'LT water to No.1 central cooler'); sim.run(600); const one = { t: lt.tSup, q2: c[1].qf, q1: c[0].qf, kw: c[1].kw };
  T('No.1 shut on both sides: all the LT water and all the heat through No.2', one.q1 === 0 && Math.abs(one.q2 - lt.flow * lt.x) < 0.5 && c[0].kw === 0 && Math.abs(c[1].kw - s.sw.qCc / 1000) < 0.5, `${f0(one.kw)} kW, LT ${f1(one.t)} °C`);
  sim.set('mt.rate', 30, null); const ok = job(sim, 'cc1'); sim.valve('swCc1', 1, 'x'); sim.valve('ltCc1', 1, 'x'); sim.run(1800); const fo = coolerFouling(s);
  T('No.1 opened and cleaned: clean value again, No.2 as it was; the plant has more than before', ok && fo[0] === 0 && Math.abs(fo[1] - 0.8) < 1e-9 && c[0].k > 0.999 && c[1].k < 0.65 && c[0].kw > c[1].kw + 200 && lt.tSup < 37.2,
    `k·A ${f0(100 * c[0].k)} % and ${f0(100 * c[1].k)} %, ${f0(c[0].kw)} and ${f0(c[1].kw)} kW, LT ${f1(lt.tSup)} °C`);
  sim.valve('swCc2', 0, 'x'); sim.valve('ltCc2', 0, 'x'); sim.run(5); const ok2 = job(sim, 'cc2'); sim.valve('swCc2', 1, 'x'); sim.valve('ltCc2', 1, 'x'); sim.run(900);
  T('then No.2: malfunction gone', ok2 && !s.f.cc_foul && c[1].k > 0.999 && Math.abs(lt.tSup - 36) < 0.3 && none(s));
}
{
  const a = load('sea'), b = load('sea'); for (const q of [a, b]) q.s.env.tSea = 30;
  a.valve('swCc1', 0, 'x'); b.valve('swCc1', 0, 'x'); b.valve('ltCc1', 0, 'x'); a.run(1800); b.run(1800);
  T('a cooler shut on the sea water side only still passes LT water, uncooled: shut both sides', a.s.lt.tCcOut > b.s.lt.tCcOut + 5 && a.s.lt.tSup > b.s.lt.tSup + 1 && Math.abs(a.s.sw.c[0].tFw - a.s.lt.tRet) < 0.5,
    `after the coolers ${f1(a.s.lt.tCcOut)} °C against ${f1(b.s.lt.tCcOut)} °C, LT supply ${f1(a.s.lt.tSup)} against ${f1(b.s.lt.tSup)} °C`);
}

// ------------------------------------------------------------------ blocked inlet, back-flushing
{
  const sim = load('sea'), s = sim.s, lt = s.lt, c = s.sw.c; s.env.tSea = 30; sim.run(900); const x0 = lt.x;
  sim.fault('cc1_plug', 0.8); sim.run(900);
  T('inlet of No.1 blocked: the same pressure drop as No.2 but a third of its flow, warm sea water outlet, k·A as clean', Math.abs(c[0].dpS - c[1].dpS) < 1e-6 && c[0].q < 0.4 * c[1].q && c[0].tSw > c[1].tSw + 4 && c[0].k > 0.999 && c[1].k > 0.999 && lt.x > x0 + 0.05,
    `${f0(c[0].q)} and ${f0(c[1].q)} m3/h at ${f2(c[0].dpS)} bar, sea water out ${f1(c[0].tSw)} and ${f1(c[1].tSw)} °C`);
  const kw0 = c[0].kw; sim.set('sw.bf.0', 1, 'Back-flushing'); sim.run(20); const par = { kw: c[0].kw, q: c[0].q };
  const tC = until(sim, (q) => !q.f.cc1_plug, 300, 1); sim.run(30); const dur = { kw: c[0].kw, kw2: c[1].kw, q: c[0].q };
  T('back-flushing: the flow of No.1 comes back within two minutes', tC > 30 && tC < 120 && dur.q > 2 * par.q, `clear after ${f0(tC + 20)} s, ${f0(par.q)} -> ${f0(dur.q)} m3/h`);
  T('while it lasts the two waters run in the same direction and the cooler takes less than its neighbour', dur.kw < dur.kw2 - 150 && s.sw.tBf > 50, `${f0(dur.kw)} against ${f0(dur.kw2)} kW`);
  sim.set('sw.bf.0', 0, 'Back-flushing'); sim.run(900);
  T('ended: both coolers the same, valve where it was', Math.abs(c[0].kw - c[1].kw) < 1 && Math.abs(lt.x - x0) < 0.02 && s.sw.tBf === 0 && none(s), `valve ${f0(100 * lt.x)} %`);
}
{
  const sim = load('sea'), s = sim.s, c = s.sw.c; s.env.tSea = 32; sim.fault('cc1_plug', 1); const tA = until(sim, (q) => al(q, 'CC-SW-TH'), 1800, 5);
  T('fully blocked in warm water: the little sea water that passes leaves above 42 °C, alarm', tA >= 0 && c[0].tSw > CC.tOutHigh && c[1].tSw < CC.tOutHigh, `${f1(c[0].tSw)} °C after ${f0(tA / 60)} min`);
  sim.valve('swCc1', 0, 'x'); sim.valve('ltCc1', 0, 'x'); sim.run(5); const ok = job(sim, 'cc1'); sim.valve('swCc1', 1, 'x'); sim.valve('ltCc1', 1, 'x'); sim.run(600);
  T('opening the cooler clears the inlet as well', ok && !s.f.cc1_plug && Math.abs(c[0].q - c[1].q) < 1 && !al(s, 'CC-SW-TH'));
}

// ------------------------------------------------------------------ sea chests
{
  const sim = load('sea'), s = sim.s, sw = s.sw; sim.valve('swHigh', 1, 'High sea suction'); sim.run(5); sim.valve('swLow', 0, 'Low sea suction'); s.env.weather = 1; sim.run(300);
  T('loaded: seven metres of water above the high chest, no air in any weather', chestCover(s) > 6 && sw.air === 0 && sw.flow > 500 && none(s), `${f1(chestCover(s))} m above it, ${f1(chestNeed(s))} m needed`);
}
{
  const sim = load('sea'), s = sim.s, sw = s.sw; ballast(sim); sim.valve('swHigh', 1, 'High sea suction'); sim.run(5); sim.valve('swLow', 0, 'Low sea suction'); sim.run(300);
  T('ballast, calm: the high chest has less than a metre of water above it, which is enough', sw.cover < 1 && sw.cover > chestNeed(s) && sw.air === 0 && sw.flow > 500, `${f2(sw.cover)} m, ${f2(chestNeed(s))} m needed`);
  s.env.weather = 0.5; sim.run(60); let lo = 9, hi = 0; for (let k = 0; k < 1200; k++) { sim.step(); lo = Math.min(lo, sw.p); hi = Math.max(hi, sw.p); }
  T('moderate sea: the pumps draw air, pressure and flow fall and swing', sw.air > 0.3 && sw.air < 0.6 && hi - lo > 0.1 && hi < 1.7 && sw.flow < 500, `air ${f0(100 * sw.air)} %, ${f2(lo)} to ${f2(hi)} bar`);
  s.env.weather = 0.9; const tA = until(sim, (q) => al(q, 'SW-PL'), 300, 1); sim.run(120);
  T('heavy sea: suction lost, pressure alarm, LT temperature rising', tA >= 0 && sw.flow < 80 && sw.air > 0.6, `${f0(sw.flow)} m3/h`);
  sim.valve('swLow', 1, 'Low sea suction'); sim.run(5); sim.valve('swHigh', 0, 'High sea suction'); sim.run(600);
  T('back on the low chest: full flow, alarm gone', sw.air < 0.01 && sw.flow > 500 && none(s) && Math.abs(s.lt.tSup - 36) < 0.5, `${f0(sw.flow)} m3/h`);
}
{
  const sim = load('sea'), s = sim.s, sw = s.sw; sim.fault('sw_mud', 1); const tA = until(sim, (q) => al(q, 'SW-STR'), 900, 1);
  T('muddy water on the low chest: its strainer takes the mud, differential pressure alarm within a few minutes', tA > 60 && tA < 400 && s.f.sw_str_low > 0.01, `after ${f0(tA)} s`);
  sim.valve('swHigh', 1, 'High sea suction'); sim.run(5); sim.valve('swLow', 0, 'Low sea suction'); sim.run(20); const f1v = s.f.sw_str_low; sim.run(600);
  T('on the high chest nothing more is added, the flow is back', s.f.sw_str_low === f1v && sw.flow > 500 && !al(s, 'SW-STR'), `${f0(sw.flow)} m3/h`);
  const ok = job(sim, 'strlow'); T('low strainer cleaned with its suction shut', ok && !s.f.sw_str_low);
  sim.valve('swLow', 1, 'Low sea suction'); sim.run(5); sim.valve('swHigh', 0, 'High sea suction'); const tB = until(sim, (q) => al(q, 'SW-STR'), 900, 1);
  T('opened again while the water is still muddy: it blocks again', tB > 60 && tB < 400);
}

// ------------------------------------------------------------------ temperature control valve
{
  const sim = load('sea'), s = sim.s, lt = s.lt; sim.run(600); const x0 = lt.x; sim.fault('lt_valve_stuck', 1); sim.run(120);
  T('actuator failed: the valve stays where it was, nothing to see at steady load', Math.abs(lt.x - x0) < 0.005 && Math.abs(lt.tSup - 36) < 0.3 && none(s));
  s.env.tSea = 30; const tA = until(sim, (q) => al(q, 'LT-TCV'), 1800, 5); sim.run(900);
  T('warmer sea: the controller asks for more, the valve does not move, the LT temperature rises; alarm for the position', tA >= 0 && Math.abs(lt.x - x0) < 0.005 && s.ctl.ltT.out > x0 + 0.2 && lt.tSup > 38, `LT ${f1(lt.tSup)} °C, order ${f0(100 * s.ctl.ltT.out)} %, valve ${f0(100 * lt.x)} %`);
  T('the actuator is not overhauled while it holds the valve', refused(sim, 'lttcv'));
  sim.set('lt.xHand', lt.x, null); sim.set('lt.hand', 1, 'Handwheel engaged'); sim.set('lt.xHand', 0.75, 'By hand'); sim.run(900);
  T('handwheel: more water through the coolers, LT temperature down again', lt.x === 0.75 && lt.tSup < 37.5 && lt.tSup > 30 && !al(s, 'LT-TCV'), `${f1(lt.tSup)} °C at ${f0(100 * lt.x)} %`);
  const ok = job(sim, 'lttcv'); sim.set('lt.hand', 0, 'Handwheel disengaged'); sim.run(900);
  T('actuator overhauled, handwheel disengaged: the controller holds the set point again', ok && !s.f.lt_valve_stuck && Math.abs(lt.tSup - 36) < 0.3 && Math.abs(lt.x - s.ctl.ltT.out) < 0.01 && none(s), `${f1(lt.tSup)} °C, valve ${f0(100 * lt.x)} %`);
}

// ------------------------------------------------------------------ old states
{
  const ref = load('sea'), old = JSON.parse(ref.snapshot()); delete old.sw.c; delete old.sw.bf; delete old.sw.air; delete old.lt.x; delete old.lt.hand; delete old.lt.xHand; delete old.v.ltCc1; delete old.v.ltCc2;
  const sim = new Sim(); sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(600);
  T('a state saved before this version: both coolers in service on both sides, plant as before', !!s.v.ltCc1 && !!s.v.ltCc2 && s.sw.c.length === 2 && s.sw.c[0].kw > 1000 && Math.abs(s.lt.tSup - 36) < 0.2 && Math.abs(s.me.rpm - 115) < 1 && none(s), `${f0(s.sw.qCc / 1000)} kW to the sea`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\ncooling: all checks passed');
process.exit(fails ? 1 : 0);
