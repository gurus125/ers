// Fire main: nozzles, pump curves and NPSH as functions; the network with the main fire pump and
// with the emergency fire pump, loaded and at a light draught; priming, cavitation, a pump against
// a closed main; burst pipe, worn pump, relief valve, strainer, priming unit; the jobs; old states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FM, kNozzle, jetFlow, pumpHead, pumpPower, npshAvail, npshReq, qCavitation, suctionLift, primeTime, barOf, headOf } from '../js/models/firemain.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const TAGS = ['FM-P-L', 'EFP-SUC', 'FP-TH'];
const none = (s) => !TAGS.some((t) => al(s, t));
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const ballast = (sim) => { const s = sim.s; s.bal.cargo = 0; Object.assign(s.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); sim.run(900); };
const hoses = (sim, i, n) => sim.set(`fm.h.${i}`, n, 'Fire hoses');
const lock = (sim, id) => { sim.motor(id, 'stop'); sim.run(3); sim.set(`m.${id}.iso`, 1, 'Isolated and locked off'); };
const ER1 = 0, ER2 = 1, AFT = 2, TOP = 3, MID = 4, FWD = 5;

// ------------------------------------------------------------------ the functions
{
  const q = FM.nozzles.map((d) => jetFlow(d, FM.pMin));
  T('nozzles: flow with the square of the bore and the root of the pressure', Math.abs(q[1] - 16.1) < 0.3 && Math.abs(q[2] / q[1] - (19 / 16) ** 2) < 1e-9 && Math.abs(jetFlow(16, 4 * FM.pMin) / q[1] - 2) < 1e-9 && Math.abs(headOf(barOf(33)) - 33) < 1e-9,
    `at ${FM.pMin} bar: ${q.map((x, i) => `${FM.nozzles[i]} mm ${f1(x)} m3/h`).join(', ')}`);
  T('pump curves: rated points, head falling with the square of the flow, worn pump 30 % lower', pumpHead(FM.fp, FM.fp.qR) === FM.fp.hR && pumpHead(FM.efp, FM.efp.qR) === FM.efp.hR && pumpHead(FM.fp, 0) === FM.fp.h0 && Math.abs(pumpHead(FM.fp, 0, 1) - 0.7 * FM.fp.h0) < 1e-9 && pumpPower(FM.fp, 0) < 0.45 * FM.fp.kW,
    `main ${FM.fp.qR} m3/h at ${FM.fp.hR} m (${FM.fp.h0} m at no flow), emergency ${FM.efp.qR} m3/h at ${FM.efp.hR} m (${FM.efp.h0} m)`);
  const dL = 10.67, dB = 4.2;
  T('emergency fire pump: flooded when loaded, 2.8 m above the water in ballast; NPSH available falls with lift and flow', suctionLift(dL) < -3 && Math.abs(suctionLift(dB) - 2.8) < 0.01 && primeTime(dL) === 0 && Math.abs(primeTime(dB) - 32.4) < 0.1
    && npshAvail(dB, 0) < npshAvail(dL, 0) - 6 && npshAvail(dB, 60) < npshAvail(dB, 0) - 2 && npshReq(FM.efp.qR) === FM.efp.npsh0 + FM.efp.npshK, `NPSH available ${f1(npshAvail(dL, FM.efp.qR))} m loaded, ${f1(npshAvail(dB, FM.efp.qR))} m in ballast at rated flow; required ${f1(npshReq(FM.efp.qR))} m`);
  T('the rated flow is just reached at the light draught; a blocked strainer leaves a fraction', qCavitation(dB) >= FM.efp.qR && qCavitation(dB) < 1.05 * FM.efp.qR && qCavitation(dL) > 100 && qCavitation(dB, 0.6) < 0.4 * FM.efp.qR && Math.abs(npshAvail(dB, qCavitation(dB)) - npshReq(qCavitation(dB))) < 1e-6,
    `${f0(qCavitation(dB))} m3/h in ballast, ${f0(qCavitation(dL))} m3/h loaded, ${f0(qCavitation(dB, 0.6))} m3/h with the strainer 60 % blocked`);
}

// ------------------------------------------------------------------ main fire pump
{
  const sim = load('sea'), s = sim.s, x = s.fm; sim.run(30);
  T('at sea the fire main is full and without pressure; valves open, emergency pump flooded and primed', x.pDeck === 0 && s.fire.fmP === 0 && x.qFp === 0 && x.qHose === 0 && !!s.v.fmIsoEr && !!s.v.fmIsoMid && !!s.v.efpSuc && !!s.v.efpDis && x.prime === 1 && none(s));
  const twin = load('sea'); twin.run(90);                                  // the same plant without the pump, for the switchboard load
  sim.motor('firep', 'start'); sim.run(60); const kwEl = s.el.bus.p - twin.s.el.bus.p;
  T('main fire pump against the closed main: the relief valve opens and keeps a flow through the pump', x.pFp > FM.relSet && x.pFp < FM.relSet + 1.2 && x.qRel > 15 && x.qRel < 50 && Math.abs(x.qFp - x.qRel) < 0.5 && Math.abs(x.hpFp - pumpHead(FM.fp, x.qFp)) < 0.5 && s.fire.fmP === x.pDeck,
    `${f2(x.pFp)} bar at the pump, ${f0(x.qRel)} m3/h through the relief valve, ${f2(x.pDeck)} bar in the deck main`);
  T('pressure at the hydrants by their height alone: 0.1 bar less for every metre', Math.abs(x.st[ER1].p - x.st[TOP].p - barOf(FM.stn[TOP].z - FM.stn[ER1].z)) < 0.02 && Math.abs(x.st[AFT].p - x.st[MID].p) < 0.01 && x.st[TOP].p > 7,
    `${FM.stn.map((t, i) => `${f1(x.st[i].p)}`).join(' / ')} bar from the engine room to the forecastle`);
  T('the motor takes what the pump takes', kwEl > 0.95 * x.kwFp && kwEl < 1.4 * x.kwFp && Math.abs(s.m.firep.lf * 55 - x.kwFp) < 0.5 && x.kwFp > 0.4 * FM.fp.kW, `pump ${f0(x.kwFp)} kW, switchboard +${f0(kwEl)} kW`);
  sim.run(1800);
  T('half an hour like this: casing stays cold, no alarm', x.tFp < s.env.tSea + 3 && none(s), `${f0(x.tFp)} °C`);
  hoses(sim, FWD, 2); sim.run(60); const r = x.st[FWD];
  T('two hoses at the forecastle: each jet by its nozzle pressure, the hose takes its share, what the pump gives is what leaves', Math.abs(r.q / 2 - jetFlow(16, r.pn)) < 0.05 && Math.abs(headOf(r.p - r.pn) - FM.kHose * (r.q / 2) ** 2) < 0.05 && Math.abs(x.qFp - x.qRel - x.qHose) < 0.5 && Math.abs(x.hpFp - pumpHead(FM.fp, x.qFp)) < 0.5 && r.p > 6,
    `${f1(r.p)} bar at the hydrant, ${f1(r.pn)} bar at the nozzles, ${f0(r.q)} m3/h; pump ${f0(x.qFp)} m3/h at ${f0(x.hpFp)} m`);
  const pA = x.st[TOP].p; hoses(sim, TOP, 2); sim.run(60);
  T('two more at the bridge deck: the riser takes its loss, every pressure a little lower', x.st[TOP].p < pA - 0.8 && x.st[TOP].p > FM.pMin && x.st[FWD].p < r.p + 0.01 && x.qHose > 90, `bridge deck ${f1(x.st[TOP].p)} bar (${f1(pA)} bar without flow)`);
  sim.set('fm.noz', 19, 'Nozzle size'); hoses(sim, AFT, 2); hoses(sim, MID, 2); sim.run(60);
  const lo = Math.min(...x.st.filter((q, i) => x.h[i]).map((q) => q.p));
  T('eight hoses with 19 mm nozzles: the pump runs far out on its curve and still holds every hydrant above 2.7 bar', lo > FM.pMin && x.qFp > 1.3 * FM.fp.qR && x.qRel === 0 && x.kwFp > FM.fp.kW && none(s), `${f0(x.qFp)} m3/h, lowest hydrant ${f1(lo)} bar, ${f0(x.kwFp)} kW`);
  sim.motor('firep', 'stop'); sim.run(30);
  T('pump stopped: pressure gone, jets end', x.pDeck < 0.05 && x.qHose === 0);
}
{
  const sim = load('sea'), s = sim.s, x = s.fm; sim.motor('firep', 'start'); sim.set('fm.anchor', 1, 'Anchor wash'); sim.valve('sealFm', 1, 'Deck seal from the fire main'); sim.run(60);
  T('other users of the main: anchor wash and the emergency supply of the deck water seal', Math.abs(x.qAnchor - FM.qAnchor * Math.sqrt(headOf(x.st[FWD].p) / FM.hAnchor)) < 0.5 && x.qAnchor > 30 && x.qSeal > 4 && x.qSeal < 7 && s.fire.fmP > 3, `${f0(x.qAnchor)} m3/h and ${f1(x.qSeal)} m3/h`);
  sim.valve('fmIsoMid', 0, 'Section valve'); hoses(sim, AFT, 1); hoses(sim, FWD, 1); sim.run(30);
  T('section valve of the deck main shut: nothing forward of it, the aft part as before', x.qAnchor < 0.5 && x.st[FWD].q < 0.5 && x.st[AFT].q > 20 && x.st[AFT].p > 7, `forecastle ${f1(x.st[FWD].p)} bar, main deck aft ${f1(x.st[AFT].p)} bar`);
}

// ------------------------------------------------------------------ emergency fire pump
{
  const sim = load('sea'), s = sim.s, x = s.fm; sim.motor('efp', 'start'); sim.run(20);
  T('emergency fire pump, loaded draught: flooded suction, pressure at once', x.pDeck > 8 && x.pSuc > 0.3 && x.prime === 1 && x.qRel < 6 && Math.abs(x.qEfp - x.qRel) < 0.5 && none(s), `${f2(x.pDeck)} bar in the deck main, suction ${f2(x.pSuc)} bar`);
  sim.valve('fmIsoEr', 0, 'Isolating valve'); sim.run(20);
  T('isolating valve shut: no pressure in the engine room section, the deck main held by the emergency pump alone', x.pFp < 2 && x.st[ER1].p < 2 && x.pDeck > 8 && x.qEfp < 0.1, `engine room ${f1(x.st[ER2].p)} bar, deck ${f1(x.pDeck)} bar`);
  const tA = until(sim, (q) => al(q, 'FP-TH'), 3600, 5);
  T('but now it runs against a closed main: the casing heats up, alarm', tA > 300 && tA < 1800 && x.tEfp > FM.tHigh, `${f0(x.tEfp)} °C after ${f0(tA / 60)} min`);
  hoses(sim, TOP, 2); sim.run(120);
  T('two hoses at the highest hydrant: cool again within two minutes, pressure well above 2.7 bar', x.tEfp < 30 && !al(s, 'FP-TH') && x.st[TOP].p > 5 && x.qEfp > 40 && Math.abs(x.hpEfp - pumpHead(FM.efp, x.qEfp)) < 0.5 && !x.cav, `${f1(x.st[TOP].p)} bar, ${f0(x.qEfp)} m3/h, casing ${f0(x.tEfp)} °C`);
  sim.set('fm.noz', 19, 'Nozzle size'); hoses(sim, FWD, 2); hoses(sim, MID, 2); sim.run(60);
  T('six hoses with 19 mm nozzles are more than it can draw: cavitation, the head collapses', !!x.cav && Math.abs(x.qEfp - qCavitation(s.bal.dA)) < 0.5 && x.hpEfp < pumpHead(FM.efp, x.qEfp) - 10 && Math.abs(x.npsha - x.npshr) < 0.05 && x.pSuc < 0,
    `${f0(x.qEfp)} m3/h, ${f0(x.hpEfp)} m instead of ${f0(pumpHead(FM.efp, x.qEfp))} m, bridge deck ${f1(x.st[TOP].p)} bar`);
  const tC = until(sim, (q) => al(q, 'EFP-SUC'), 120, 1);
  T('alarm for the suction', tC >= 0 && tC < 60);
}
{
  const sim = load('sea'), s = sim.s, x = s.fm; ballast(sim);
  T('ballast draught: the pump stands above the water line, the suction pipe has run empty', suctionLift(s.bal.dA) > 2.5 && x.prime < 0.05 && s.bal.dA < 5, `draught aft ${f1(s.bal.dA)} m, lift ${f1(suctionLift(s.bal.dA))} m`);
  sim.valve('fmIsoEr', 0, 'Isolating valve'); sim.motor('efp', 'start'); const tP = until(sim, (q) => q.fm.pDeck > 6, 120, 0.5); const noAl = none(s); sim.run(10);
  T('priming takes half a minute, then the pressure comes; no alarm on the way', Math.abs(tP - primeTime(s.bal.dA)) < 6 && noAl && none(s) && Math.abs(x.pSuc - barOf(-suctionLift(s.bal.dA))) < 0.03, `${f0(tP)} s, suction gauge ${f2(x.pSuc)} bar`);
  hoses(sim, TOP, 2); sim.run(60);
  T('two jets at the highest hydrant from the emergency pump alone at the light draught', x.st[TOP].p > FM.pMin && x.st[TOP].pn > FM.pMin && !x.cav && x.npsha > x.npshr + 1, `${f1(x.st[TOP].p)} bar at the hydrant, NPSH ${f1(x.npsha)} m available, ${f1(x.npshr)} m required`);
  hoses(sim, FWD, 2); sim.run(60);
  T('two more forward: the limit of the suction, ' + f0(qCavitation(4.2)) + ' m3/h and no more', !!x.cav && Math.abs(x.qEfp - qCavitation(s.bal.dA)) < 0.5 && x.qHose < x.qEfp + 0.5, `${f0(x.qEfp)} m3/h, bridge deck ${f1(x.st[TOP].p)} bar`);
  hoses(sim, FWD, 0); sim.run(30); sim.fault('efp_strainer', 0.6); sim.run(60); const tA = until(sim, (q) => al(q, 'EFP-SUC'), 120, 1);
  T('strainer blocked: suction pressure falls, cavitation with two hoses, too little at the hydrant, alarm', !!x.cav && x.qEfp < 0.45 * FM.efp.qR && x.st[TOP].p < FM.pMin && x.pSuc < -0.6 && tA >= 0, `${f0(x.qEfp)} m3/h, suction ${f2(x.pSuc)} bar, bridge deck ${f1(x.st[TOP].p)} bar`);
  sim.set('mt.req', 'start:efpstr', 'Permit to work signed'); sim.run(30);
  const refused = !s.mt.job || s.mt.job.id !== 'efpstr';
  hoses(sim, TOP, 0); lock(sim, 'efp'); sim.valve('efpSuc', 0, 'Sea suction valve'); const done = job(sim, 'efpstr');
  T('strainer cleaned with the pump locked off and the sea suction shut (not before)', refused && done && !s.f.efp_strainer);
  sim.valve('efpSuc', 1, 'Sea suction valve'); sim.set('m.efp.iso', 0, 'Lock removed'); sim.motor('efp', 'start'); hoses(sim, TOP, 2); sim.run(90);
  T('afterwards as before', !x.cav && x.st[TOP].p > FM.pMin && none(s), `${f1(x.st[TOP].p)} bar`);
}
{
  const sim = load('sea'), s = sim.s, x = s.fm; sim.fault('efp_prime', 1); sim.motor('efp', 'start'); sim.run(30);
  T('priming unit failed: not noticed at the loaded draught', x.pDeck > 8 && none(s));
  sim.motor('efp', 'stop'); ballast(sim); sim.motor('efp', 'start'); sim.run(120);
  T('in ballast the pump finds no water: no pressure, alarms', x.pDeck < 0.1 && x.qEfp === 0 && x.prime < 0.05 && al(s, 'EFP-SUC') && al(s, 'FM-P-L'));
  lock(sim, 'efp'); const done = job(sim, 'efpprime'); sim.set('m.efp.iso', 0, 'Lock removed'); sim.motor('efp', 'start'); sim.run(60);
  T('priming unit overhauled: pressure after half a minute', done && x.pDeck > 6 && x.prime === 1);
}

// ------------------------------------------------------------------ defects of the main
{
  const sim = load('sea'), s = sim.s, x = s.fm; sim.set('fm.noz', 19, 'Nozzle size'); sim.motor('firep', 'start'); hoses(sim, FWD, 2); hoses(sim, MID, 1); sim.run(60);
  const q0 = x.qFp, p0 = x.st[FWD].p, w0 = s.blg.wAftS; sim.fault('fm_leak', 0.8); sim.run(60);
  const dW = s.blg.wAftS + s.blg.flood - w0;
  T('fire main burst in the engine room: the pump delivers far more than the hoses take, the difference is in the bilge', x.qLeak > 40 && Math.abs(x.qFp - x.qHose - x.qLeak - x.qRel) < 0.5 && x.qFp > q0 + 30 && Math.abs(dW - x.qLeak / 60) < 0.1 && x.st[FWD].p > p0 - 1.5,
    `pump ${f0(x.qFp)} m3/h, hoses ${f0(x.qHose)} m3/h, ${f0(x.qLeak)} m3/h into the bilge; forecastle still ${f1(x.st[FWD].p)} bar`);
  const tB = until(sim, (q) => al(q, 'BLG-AFTS'), 600, 1);
  T('bilge well aft alarm within minutes', tB >= 0 && tB < 240, `${f0(tB + 60)} s after the burst`);
  sim.motor('efp', 'start'); sim.run(5); sim.motor('firep', 'stop'); sim.run(60);
  T('emergency pump with the isolating valve left open: it feeds the leak backwards and cannot hold the deck', x.qLeak > 20 && x.qDeck < -20 && x.st[FWD].p < 3.5 && !!x.cav, `${f0(x.qLeak)} m3/h still into the bilge, forecastle ${f1(x.st[FWD].p)} bar`);
  sim.valve('fmIsoEr', 0, 'Isolating valve'); sim.run(60);
  T('isolating valve shut: leak dry, the deck has its pressure back', x.qLeak === 0 && x.st[FWD].p > 4.5 && !x.cav && x.pFp < 2, `forecastle ${f1(x.st[FWD].p)} bar, ${f0(x.qEfp)} m3/h`);
  sim.set('mt.req', 'start:fmpipe', 'Permit to work signed'); sim.run(30); const refused = !s.mt.job || s.mt.job.id !== 'fmpipe';
  lock(sim, 'firep'); const done = job(sim, 'fmpipe');
  T('pipe renewed with the main fire pump locked off and the isolating valve shut, the deck supplied throughout', refused && done && !s.f.fm_leak && x.st[FWD].p > 4.5 && !!s.m.efp.on);
}
{
  const a = load('sea'), b = load('sea'); b.fault('firep_wear', 1);
  for (const q of [a, b]) { q.motor('firep', 'start'); q.run(60); }
  const pa = a.s.fm.pFp, pb = b.s.fm.pFp; for (const q of [a, b]) { hoses(q, TOP, 2); hoses(q, FWD, 2); q.run(60); }
  T('worn impeller: 3 bar less against the closed main, the head below the curve at every flow', pb < pa - 2.5 && b.s.fm.qRel === 0 && b.s.fm.hpFp < pumpHead(FM.fp, b.s.fm.qFp) - 25 && b.s.fm.st[TOP].p < a.s.fm.st[TOP].p - 2 && b.s.fm.st[TOP].p > FM.pMin,
    `${f1(pb)} bar instead of ${f1(pa)} bar; bridge deck with four hoses ${f1(b.s.fm.st[TOP].p)} bar instead of ${f1(a.s.fm.st[TOP].p)} bar`);
  lock(b, 'firep'); const done = job(b, 'firepoh'); b.set('m.firep.iso', 0, 'Lock removed'); b.motor('firep', 'start'); b.run(60);
  T('pump overhauled: on its curve again', done && Math.abs(b.s.fm.hpFp - pumpHead(FM.fp, b.s.fm.qFp)) < 0.5 && Math.abs(b.s.fm.st[TOP].p - a.s.fm.st[TOP].p) < 0.05);
  const c = load('sea'); c.fault('fm_relief', 1); c.motor('firep', 'start'); c.run(60); const qc = c.s.fm.qRel; hoses(c, TOP, 2); hoses(c, FWD, 2); c.run(60);
  T('relief valve stuck open: twice the flow with every hydrant shut, and it stays open with the hoses in use', qc > 1.8 * a.s.fm.qRel - 40 && qc > 60 && c.s.fm.qRel > 40 && c.s.fm.st[TOP].p < a.s.fm.st[TOP].p - 0.2, `${f0(qc)} m3/h at the closed main, ${f0(c.s.fm.qRel)} m3/h lost with four hoses, bridge deck ${f1(c.s.fm.st[TOP].p)} bar`);
  c.valve('fmIsoEr', 0, 'Isolating valve'); lock(c, 'firep'); const d2 = job(c, 'fmrelief');
  T('relief valve overhauled', d2 && !c.s.f.fm_relief);
}

// ------------------------------------------------------------------ shore connection, engine room fire, old states
{
  const sim = load('inport'), s = sim.s, x = s.fm; sim.set('fm.shore', 1, 'Shore connection'); hoses(sim, AFT, 1); sim.run(30);
  T('alongside: fire main pressurised through the international shore connection', !!s.env.inPort && x.pDeck > 4.5 && x.pDeck < 6.2 && x.qShore > 15 && Math.abs(x.qShore - x.qHose) < 0.5, `${f1(x.pDeck)} bar, ${f0(x.qShore)} m3/h`);
  const at = load('sea'); at.set('fm.shore', 1, 'Shore connection'); at.run(5);
  T('not at sea', at.s.fm.shore === 0 && at.s.fm.pDeck === 0);
}
{
  const a = load('sea'), b = load('sea');
  for (const q of [a, b]) { q.fault('fire_er', 1); q.run(60); q.motor('firep', 'start'); }
  hoses(b, ER1, 1); hoses(b, ER2, 1); const w0 = b.s.blg.wAftS + b.s.blg.flood; a.run(240); b.run(240);
  T('engine room fire: two hose jets hold a small fire that grows without them; their water collects in the bilge', b.s.fire.er < a.s.fire.er - 0.3 && b.s.fm.jetsEr === 2 && b.s.blg.wAftS + b.s.blg.flood - w0 > 2,
    `fire at ${f0(100 * a.s.fire.er)} % without, ${f0(100 * b.s.fire.er)} % with the hoses; ${f1(b.s.blg.wAftS + b.s.blg.flood - w0)} m3 of water in four minutes`);
}
{
  const ref = load('sea'), old = JSON.parse(ref.snapshot()); delete old.fm; for (const k of ['fmIsoEr', 'fmIsoMid', 'efpSuc', 'efpDis']) delete old.v[k];
  const sim = new Sim(); sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(60); sim.motor('firep', 'start'); sim.run(60);
  T('a state saved before this version: valves open as usual, the fire main works', !!s.v.fmIsoEr && !!s.v.efpSuc && s.fm.pDeck > 9 && s.fire.fmP === s.fm.pDeck && Math.abs(s.me.rpm - 115) < 1, `${f1(s.fm.pDeck)} bar`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nfire main: all checks passed');
process.exit(fails ? 1 : 0);
