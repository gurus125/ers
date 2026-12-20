// Checks of the ballast system and the ballast water treatment plant: tank soundings and the water over the
// bellmouths, pump and line, gravity ballasting, the plant (warm-up, dose, flow control, filter, reactor
// temperature, flush), de-ballasting to an air-bound pump, stripping with the eductor, tanks levelling out,
// overflow, organisms, exchange and the record, malfunctions and the jobs that clear them.
// node tools/ballast.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { BAL, TANK, WATER, levelOf, suctionDepth, residualFor, gMean, pumpHead, bwtsBlock } from '../js/models/ballast.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const W1 = TANK.w1p, FP = TANK.fpt;
const ready = (sim) => { sim.motor('bwts', 'start'); return until(sim, (s) => s.bal.ready, 300); };
const lineUp = (sim, ids, dir) => { for (const v of dir > 0 ? ['balSea', 'balDis'] : ['balSuc', 'balOvb']) sim.valve(v, 1); for (const id of ids) sim.valve('bal_' + id, 1); };

console.log('Tanks and the water over the bellmouths');
{
  T('No.1 wing tank: 250 m³ stand 0.41 m in the double bottom, 1250 m³ 2.50 m up the wing, full at 18 m', Math.abs(levelOf(W1, 250) - 0.413) < 0.01 && Math.abs(levelOf(W1, 1250) - 2.5) < 0.02 && Math.abs(levelOf(W1, 2500) - 18) < 0.01, `${f2(levelOf(W1, 250))} / ${f2(levelOf(W1, 1250))} / ${f2(levelOf(W1, 2500))} m`);
  T('fore peak widens upwards: full at 18 m, half full between 11 and 12.5 m', Math.abs(levelOf(FP, 1500) - 18) < 0.01 && levelOf(FP, 750) > 11 && levelOf(FP, 750) < 12.5, `half full ${f2(levelOf(FP, 750))} m`);
  T('100 m³ in No.1 wing tank: 0.17 m over the bellmouth on even keel, about 0.5 m with 3 m by the stern, nothing by the head', Math.abs(suctionDepth(W1, 100, 0) - 0.165) < 0.01 && suctionDepth(W1, 100, 3) > 0.4 && suctionDepth(W1, 100, 3) < 0.55 && suctionDepth(W1, 100, -3) === 0, `${f2(suctionDepth(W1, 100, 0))} / ${f2(suctionDepth(W1, 100, 3))} / ${f2(suctionDepth(W1, 100, -3))} m`);
  T('what a pump at full flow leaves in a wing tank: about 190 m³ on even keel, about 45 m³ with 3 m by the stern', residualFor(W1, 0) > 180 && residualFor(W1, 0) < 205 && residualFor(W1, 3) > 35 && residualFor(W1, 3) < 60, `${f0(residualFor(W1, 0))} / ${f0(residualFor(W1, 3))} m³`);
  T('pump curve: 40 m shut-off, 32 m at 500 m³/h', pumpHead(0) === 40 && Math.abs(pumpHead(500) - 32) < 0.01);
  T('UV reaching a 5 cm layer: ocean water 26 % more than the reference water, harbour water a third less', Math.abs(gMean(0.94) / gMean(0.85) - 1.26) < 0.02 && Math.abs(gMean(0.7) / gMean(0.85) - 0.68) < 0.02, `${f2(gMean(0.94) / gMean(0.85))} / ${f2(gMean(0.7) / gMean(0.85))}`);
}

console.log('Uptake in port: gravity, one pump, two pumps and the dose');
{
  const sim = load('inport'), s = sim.s, b = s.bal; b.cargo = 0.4;
  const t0 = b.t.w1p, c0 = b.c.w1p;
  const tr = ready(sim); T('plant READY between one and two and a half minutes after the lamps are switched on', tr > 60 && tr < 150, `${f0(tr)} s`); sim.run(60);
  T('in harbour water (70 % transmittance) the dose allows about 600 m³/h', b.qLim > 560 && b.qLim < 640, `${f0(b.qLim)} m³/h at ${f0(b.uvi)} % intensity`);
  lineUp(sim, ['w1p', 'w1s'], 1); sim.run(30);
  T('water runs into the empty tanks by gravity through the stopped pumps, below the flow the dose allows', b.flow > 300 && b.flow < b.qLim && b.dir > 0 && !s.m.bap1.on, `${f0(b.flow)} m³/h, main head ${f1(b.pM)} m`);
  sim.motor('bap1', 'start'); sim.run(60); const one = { q: b.flow, pD: b.pDis, pS: b.pSuc, lf: s.m.bap1.lf, fcv: b.fcv, dose: b.doseM };
  T('one pump: run out to the flow the dose allows against the low head of empty tanks, 1 to 4 bar at the discharge, 60 to 80 % of its motor rating', one.q > 540 && one.q < 620 && one.pD > 1 && one.pD < 4 && one.lf > 0.6 && one.lf < 0.8, `${f0(one.q)} m³/h, ${f2(one.pD)} bar, suction ${f2(one.pS)} bar, ${f0(100 * one.lf)} % load, dose ${f2(one.dose)}`);
  sim.motor('bap2', 'start'); sim.run(60); const two = { q: b.flow, fcv: b.fcv, dose: b.doseM, lf: s.m.bap2.lf };
  T('two pumps: the flow control valve holds the flow at what the dose allows, dose at the approved one, pumps at a low load', two.q > 560 && two.q < 640 && two.fcv < 0.6 && two.dose > 0.95 && two.dose < 1.1 && two.lf < one.lf, `${f0(two.q)} m³/h, FCV ${f0(100 * two.fcv)} %, dose ${f2(two.dose)}, ${f0(100 * two.lf)} % load`);
  sim.run(1800); const dv = b.t.w1p + b.t.w1s - 2 * t0;
  T('half an hour at the allowed flow: about 300 m³ in the two tanks, all of it recorded as treated', dv > 270 && dv < 330 && b.treated > 270 && b.untreated < 1, `${f0(dv)} m³, treated ${f0(b.treated)} m³`);
  const cExp = (t0 * c0 + (b.t.w1p - t0) * WATER[0].org * (1 - BAL.filt) * 10 ** -BAL.lr) / b.t.w1p;
  T('organisms in the tank: harbour water through the filter and the dose, mixed with what was there', Math.abs(b.c.w1p - cExp) / cExp < 0.1 && b.c.w1p > 10 && b.c.w1p < 20, `${f1(b.c.w1p)} per m³ (expected ${f1(cExp)}); after the reactor again ${f2(b.c.w1p * 10 ** -BAL.lr)}`);
  T('filter clogs with the solids of harbour water; differential pressure read', b.clog > 0.05 && b.dpF > 0.01, `clogging ${f2(b.clog)}, ${f2(b.dpF)} bar`);
  T('the plant keeps its log: an uptake in port by the pumps into both tanks', !!b.op && b.op.k === 'Uptake' && b.op.pos === 'in port' && b.op.tanks.includes('w1p') && b.op.tanks.includes('w1s') && /pumps/.test(b.op.via), `${b.op && b.op.via}`);
  sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); sim.valve('balSea', 0); sim.run(40);
  T('the operation closes 30 s after the flow stops, with its volume', !b.op && b.ops.length === 1 && b.ops[0].k === 'Uptake' && b.ops[0].vol > 300, `${b.ops[0] && b.ops[0].vol} m³`);
}

console.log('Treatment plant: by-pass, trip without flow, flush and restart');
{
  const sim = load('inport'), s = sim.s, b = s.bal; ready(sim); lineUp(sim, ['w1p'], 1); sim.valve('balByp', 1); sim.motor('bap1', 'start'); sim.run(60);
  T('by-pass open: the flow not limited, the water not treated and the alarm raised', b.flow > 600 && b.untreated > 5 && b.treated < 1 && al(s, 'BWTS-BYP') && b.fcv === 1, `${f0(b.flow)} m³/h, ${f0(b.untreated)} m³ untreated`);
  T('organisms taken in untreated: as in the harbour', b.c.w1p > 1000, `${f0(b.c.w1p)} per m³`);
  const r = load('inport'), R = r.s; r.motor('bwts', 'start'); const tTrip = until(r, (x) => x.m.bwts.trip, 3600, 10);
  T('lamps on without flow: temperature warning, then the trip at 60 °C within the hour', tTrip > 600 && tTrip < 3600 && R.bal.tR >= 59.5 && al(R, 'BWTS-TEMP') && !R.m.bwts.on, `trip after ${f0(tTrip / 60)} min at ${f1(R.bal.tR)} °C`);
  r.motor('bwts', 'reset'); r.run(130); const refused = r.motor('bwts', 'start'); r.run(2);
  T('restart refused while the reactor is hot', !!refused && !R.m.bwts.on, `${refused}`);
  const fw0 = R.fw.tank; r.set('bal.flush', 300, null); r.run(310);
  T('five minutes of fresh water flush: reactor cooled below the restart limit, 1.7 m³ of fresh water used, sleeves marked clean', R.bal.tR < BAL.tRestart && Math.abs(fw0 - R.fw.tank - 1.67) < 0.1 && R.bal.flushed === 1, `${f1(R.bal.tR)} °C, ${f2(fw0 - R.fw.tank)} m³`);
  const again = r.motor('bwts', 'start'); r.run(2); T('lamps start again after the flush', !again && !!R.m.bwts.on);
  r.motor('bwts', 'stop'); r.run(1); const cool = R.bal.cool; r.run(60); const early = r.motor('bwts', 'start'); r.run(65); const late = r.motor('bwts', 'start'); r.run(2);
  T('a lamp switched off needs two minutes before it strikes again', cool > 110 && !!early && !late && !!R.m.bwts.on, `${f0(cool)} s; ${early}`);
  const o = load('inport'), O = o.s; O.env.water = 2; ready(o); o.run(60);
  T('in open-ocean water the dose allows the full type-approved flow', O.bal.qLim >= BAL.qTa - 1 && O.bal.uvi > 110, `${f0(O.bal.qLim)} m³/h at ${f0(O.bal.uvi)} %`);
}

console.log('De-ballasting: air-bound pump, trim, stripping eductor');
{
  const sim = load('inport'), s = sim.s, b = s.bal; b.cargo = 0.3; for (const id of ['w1p', 'w1s']) { b.t[id] = 400; b.c[id] = 60; b.u[id] = 0.86; }
  ready(sim); lineUp(sim, ['w1p', 'w1s'], -1); sim.motor('bap1', 'start'); sim.motor('bap2', 'start'); sim.run(120); const q = b.flow, d = b.doseM;
  T('discharge with two pumps: the flow held at what the dose allows for the water of the tanks (86 % transmittance)', q > 800 && q < 1000 && d > 0.95, `${f0(q)} m³/h, dose ${f2(d)}, main head ${f1(b.pM)} m`);
  const tB = until(sim, (x) => x.bal.bound, 3600, 5); const at = { v: b.t.w1p, hs: b.hs.w1p, q: b.flow }; sim.run(15);
  T('the pumps draw air with the water over the bellmouths below about 0.3 m: air-bound, alarm, no flow', tB > 0 && at.hs < 0.33 && at.hs > 0.1 && al(s, 'BAL-SUC') && b.flow < 5 && !!b.bound, `after ${f0(tB / 60)} min at ${f0(at.v)} m³ and ${f2(at.hs)} m; ${f0(b.flow)} m³/h, air ${f2(b.air)}`);
  sim.run(60); T('air-bound pumps stay air-bound while they run (counted for the record)', !!b.bound && b.flow < 5 && b.airT > 60 && s.m.bap1.lf < 0.3, `${f0(b.airT)} s, ${f0(100 * s.m.bap1.lf)} % load`);
  sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); sim.run(5); const cleared = !b.bound && b.airT === 0;
  sim.set('bal.t.apt', 800, null); sim.run(30); const hsT = b.hs.w1p, trim = b.trim; sim.motor('bap1', 'start'); sim.run(90);
  T('stopped, the pumps are clear; a trim by the stern (aft peak filled) brings the water over the bellmouth and the pump delivers again', cleared && hsT > 0.33 && trim > 0.5 && b.flow > 100 && !b.bound, `${f2(hsT)} m with ${f2(trim)} m by the stern: ${f0(b.flow)} m³/h`);
  until(sim, (x) => x.bal.bound, 3600, 5); sim.motor('bap1', 'stop'); sim.run(45); const left = b.t.w1p;
  sim.motor('firep', 'start'); sim.run(20); sim.valve('balSuc', 0); sim.valve('balEdr', 1); sim.valve('balEsu', 1); sim.run(60); const qE = b.edr, pE = b.pEdr;
  T('eductor on the fire main: 100 to 150 m³/h from the two tanks', qE > 100 && qE < 150 && pE > 7, `${f0(qE)} m³/h at ${f1(pE)} bar`);
  until(sim, (x) => x.bal.edr < 0.5, 3600, 10);
  T('stripped to a few cm over the bellmouths', b.t.w1p < 15 && b.hs.w1p < 0.06 && b.t.w1p < left, `${f1(left)} m³ left by the pumps, ${f1(b.t.w1p)} m³ after the eductor (${f2(b.hs.w1p)} m)`);
  sim.valve('balEdr', 0); sim.valve('balEsu', 0); sim.valve('balOvb', 0); sim.run(40);
  const ops = b.ops.filter((o) => o.k === 'Discharge');
  T('the log: the discharge by the pumps below the D-2 limit, what the eductor stripped as it was in the tank', ops.length >= 2 && ops[0].c < 10 && /pumps/.test(ops[0].via) && ops.at(-1).c > 10 && /eductor/.test(ops.at(-1).via) && b.cDis < 10, `${ops.map((o) => `${o.via} ${o.vol} m³ at ${f1(o.c)} /m³`).join('; ')}; over all ${f2(b.cDis)} /m³`);
  const n = load('inport'), N = n.s; N.bal.t.w1p = 100; n.valve('bal_w1p', 1); n.valve('bal_apt', 1); n.run(600);
  T('two tanks open on the main with no line-up level out: the aft peak, standing higher, runs into No.1 wing tank', N.bal.t.apt < 29 && N.bal.t.w1p > 101 && Math.abs(N.bal.t.apt + N.bal.t.w1p - 130) < 0.5, `aft peak ${f1(N.bal.t.apt)} m³, No.1 ${f1(N.bal.t.w1p)} m³`);
  const v = load('inport'), V = v.s; V.bal.t.w1p = 2495; ready(v); lineUp(v, ['w1p'], 1); v.motor('bap1', 'start'); v.run(90);
  T('a tank pressed up overflows through its air pipe: volume held at the capacity, overflow counted, alarm', V.bal.t.w1p === W1.cap && V.bal.ovf > 3 && al(V, 'BAL-OVF'), `${f1(V.bal.ovf)} m³ overflowed, ${f0(V.bal.ovfQ)} m³/h`);
}

console.log('Exchange at sea (D-1) and the record');
{
  const sim = load('sea'), s = sim.s, b = s.bal; s.env.water = 2; b.t.w1p = 300; b.c.w1p = 500; b.ex.w1p = 0; b.u.w1p = 0.7; ready(sim);
  lineUp(sim, ['w1p'], -1); sim.motor('bap1', 'start'); until(sim, (x) => x.bal.bound || x.bal.t.w1p < 5, 3600, 5); sim.motor('bap1', 'stop'); sim.run(45); const left = b.t.w1p;
  sim.valve('balSuc', 0); sim.valve('balOvb', 0); lineUp(sim, ['w1p'], 1); sim.motor('bap1', 'start'); until(sim, (x) => x.bal.t.w1p >= 300, 3600, 5); sim.motor('bap1', 'stop'); for (const v of ['balSea', 'balDis', 'bal_w1p']) sim.valve(v, 0); sim.run(40);
  const exExp = (300 - left) / 300;
  T('emptied to the bellmouth and refilled in the open ocean: the share exchanged is what was pumped out, the organisms down with it', Math.abs(b.ex.w1p - exExp) < 0.05 && b.ex.w1p > 0.2 && b.c.w1p < 500 * (1 - exExp) + 5 && b.u.w1p > 0.75, `${f0(100 * b.ex.w1p)} % exchanged (${f0(100 * exExp)} % pumped), ${f1(b.c.w1p)} organisms/m³, transmittance ${f0(100 * b.u.w1p)} %`);
  T('the log at sea carries the position and the water', b.ops.length >= 2 && b.ops.every((o) => /[NS]/.test(o.pos) && o.w === 'ocean'), `${b.ops.map((o) => `${o.k} ${o.pos}`).join('; ')}`);
}

console.log('Malfunctions and the jobs that clear them');
{
  const sim = load('inport'), s = sim.s, b = s.bal; ready(sim); sim.run(60); const u0 = b.uvi, q0 = b.qLim;
  sim.fault('bwts_lamp', 1); sim.run(60);
  T('a failed lamp: a quarter off the intensity and the flow the dose allows, alarm', Math.abs(b.uvi / u0 - 0.75) < 0.05 && Math.abs(b.qLim / q0 - 0.75) < 0.05 && al(s, 'BWTS-LAMP'), `${f0(b.uvi)} % (${f0(u0)} %), ${f0(b.qLim)} m³/h`);
  sim.set('mt.rate', 30, null); sim.set('mt.req', 'start:uvlamp', 'Permit to work signed'); sim.run(1); const refused = !s.mt.jobs.some((j) => j.id === 'uvlamp');
  sim.motor('bwts', 'stop'); sim.set('m.bwts.iso', 1, 'isolated and locked off'); sim.set('mt.req', 'start:uvlamp', 'Permit to work signed'); sim.run(1); const started = s.mt.jobs.some((j) => j.id === 'uvlamp');
  sim.run(80); T('the lamp is renewed with the plant stopped, isolated and locked off (refused while it runs)', refused && started && !s.f.bwts_lamp, `${s.f.bwts_lamp ? 'still failed' : 'cleared'}`);
  const w = load('inport'), Wt = w.s; ready(w); lineUp(w, ['w1p', 'w1s'], 1); w.motor('bap1', 'start'); w.run(600); const s0 = Wt.bal.slv; w.fault('bwts_wiper', 1); w.run(600);
  T('wiper drive failed: the sleeves foul fifty times faster in harbour water (4 % in ten minutes against 0.1 %), alarm', Wt.bal.slv - s0 > 0.03 && s0 - 0.05 < 0.003 && al(Wt, 'BWTS-WIPE'), `${f1(100 * s0)} % → ${f1(100 * Wt.bal.slv)} %`);
  const fouled = Wt.bal.uvi; w.motor('bap1', 'stop'); w.motor('bwts', 'stop'); w.set('m.bwts.iso', 1, 'isolated and locked off'); w.set('mt.rate', 30, null); w.set('mt.req', 'start:uvwiper', 'Permit to work signed'); w.run(260); w.set('m.bwts.iso', 0, null); w.motor('bwts', 'reset'); w.run(125); w.motor('bwts', 'start'); w.run(200);
  T('the wiper job leaves the sleeves clean: intensity back up', !Wt.f.bwts_wiper && Wt.bal.slv < 0.03 && Wt.bal.uvi > fouled + 1, `${f0(fouled)} % → ${f0(Wt.bal.uvi)} %`);
  const k = load('inport'), K = k.s; ready(k); lineUp(k, ['w1p'], 1); k.motor('bap1', 'start'); k.run(60); const qc = K.bal.flow; k.fault('bal_strainer', 1); k.run(60);
  T('blocked suction strainer: one pump delivers at least a tenth less, suction pressure lower', K.bal.flow < 0.9 * qc && K.bal.pSuc < 0, `${f0(qc)} → ${f0(K.bal.flow)} m³/h, suction ${f2(K.bal.pSuc)} bar`);
  const p = load('inport'), P = p.s; ready(p); lineUp(p, ['w1p'], 1); p.motor('bap1', 'start'); const v2 = P.bal.t.w2s; p.fault('bal_vlv', 1); p.run(600);
  T('No.2 starboard tank valve passing: the tank takes water while another is being filled', P.bal.t.w2s > v2 + 1 && P.bal.t.w2s < v2 + 60, `+${f1(P.bal.t.w2s - v2)} m³ in 10 min`);
  const e = load('inport'), E = e.s; E.bal.t.w1p = 200; e.motor('firep', 'start'); e.run(20); e.valve('bal_w1p', 1); e.valve('balEdr', 1); e.valve('balEsu', 1); e.run(30); const qe = E.bal.edr; e.fault('bal_edr', 1); e.run(30);
  T('worn eductor nozzle: half the suction', Math.abs(E.bal.edr / qe - 0.5) < 0.05, `${f0(qe)} → ${f0(E.bal.edr)} m³/h`);
  T('start interlock text names the cause', bwtsBlock({ bal: { tR: 50, cool: 0 } }).includes('flush') && bwtsBlock({ bal: { tR: 30, cool: 10 } }).includes('cooling') && bwtsBlock({ bal: { tR: 30, cool: 0 } }) === '');
}

console.log(fails ? `${fails} FAILED` : 'ballast system and treatment plant: all checks passed');
process.exit(fails ? 1 : 0);
