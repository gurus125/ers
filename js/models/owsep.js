// Oily water separator and 15 ppm bilge alarm.
//
//  Holding tank   free oil floats; the suction at the bottom draws settled water with a little free oil,
//                 more while water is pumped in (the tank is stirred), and the oil layer itself when the
//                 water under it is nearly gone. Cleaning chemicals leave emulsified oil in the water.
//  First stage    gravity with a plate pack: most of the free oil rises into the dome. Two probes start and
//                 end the oil discharge to the sludge tank; while it lasts nothing leaves at the water outlet.
//  Second stage   coalescer: takes most of what is left until it is loaded; its pressure loss shows the load.
//                 Neither stage breaks an emulsion.
//  15 ppm alarm   oil content meter on a sample of the water outlet. Above the limit, without a sample, in
//                 fault or while its cell is flushed with clean water, the three-way valve returns the water
//                 to the holding tank. A fouled cell reads high. Status and reading are recorded.
//
// All figures are the simulator's own, chosen to be plausible; the limit of 15 ppm and the behaviour of the
// alarm (recirculation on alarm, on fault and while flushing; recording) follow what is usually required of
// such equipment.
import { clamp, lag, sat01 } from '../core/util.js';

export const OW = {
  q: 2.5,                         // capacity of the separator pump [m3/h]
  holdMin: 0.3,                   // float switch of the holding tank: no suction below [m3]
  oilBilge: 0.003,                // oil in the water pumped from the bilge wells [-]
  oilRef: 0.02,                   // free oil in the tank below which less is drawn [m3]
  cSettled: 600,                  // free oil drawn with settled water from the bottom of the tank [ppm]
  cStir: 100,                     // more of it for every m3/h pumped into the tank [ppm per m3/h]
  tauStir: 120, tauSettle: 900,   // the tank is stirred up / settles [s]
  layer: 0.5, cLayer: 2e5,        // water under the oil below which the layer is drawn [m3], its oil content [ppm]
  eta1: 0.96,                     // first stage: share of the free oil removed
  eta2: 0.75, eta2Min: 0.2,       // coalescer clean / exhausted
  etaEmul: 0.15,                  // emulsified oil removed by both stages together
  dome: 0.060,                    // oil space in the top of the first stage [m3]
  domeHi: 0.040, domeLo: 0.008,   // oil level probes: discharge starts / ends [m3 of oil]
  vessel: 0.5,                    // water content of the separator [m3]
  fill: 3.0,                      // clean water filling [m3/h]
  soil: 0.25,                     // coalescer loading from filling the empty separator with bilge water
  coalLoad: 0.004,                // oil that exhausts the coalescer [m3]
  dp0: 0.25, dpK: 6, dpAl: 1.2,   // coalescer pressure loss clean [bar], growth with loading, alarm [bar]
  tauCell: 6,                     // response of the oil content meter [s]
  cellFoul: 2e-7,                 // fouling of the measuring cell per ppm and second
  cellErr: 30,                    // a fully fouled cell reads this much high [ppm]
  cellZero: 0.4,                  // share of that shown with clean water in the cell
  flush: 0.05, cellKeep: 0.3,     // flushing removes loose dirt [1/s] down to this share
  cleanT: 60,                     // cleaning the cell with the brush [s]
  tValve: 4,                      // travel of the three-way valve [s]
  limit: 15,                      // [ppm]
  grace: 20,                      // water above the limit overboard for longer than this is a violation [s]
  noSample: 10,                   // no sample flow for this long: fault [s]
  testT: 30,                      // the test simulates an oil content above the limit for [s]
  leak: 0.3,                      // leaking oil discharge valve: share of the flow to the sludge tank
  recEvery: 600, recMax: 60,
};

/** Share of the free oil the coalescer removes at a given loading. */
export const coalEta = (coal) => OW.eta2 - (OW.eta2 - OW.eta2Min) * sat01((coal - 0.6) / 0.4);
/** Pressure loss of the coalescer [bar] at a flow [m3/h] and loading. */
export const coalDp = (q, coal) => OW.dp0 * (q / OW.q) ** 2 * (1 + OW.dpK * coal);
/** Oil content at the water outlet [ppm] from free and emulsified oil at the inlet, first stage working or not. */
export function outletPpm(cFree, cEmul, coal, stage1 = 1) {
  return cFree * (1 - OW.eta1 * stage1) * (1 - coalEta(coal)) + cEmul * (1 - OW.etaEmul);
}
/** Free oil at the suction of the holding tank [ppm]. */
export function suctionPpm(oilH, water, stir) {
  const lay = sat01((OW.layer - water) / OW.layer);
  return (OW.cSettled + stir) * sat01(oilH / OW.oilRef) + OW.cLayer * lay * (oilH > 0.001 ? 1 : 0);
}

export const STATUS = ['NORMAL', 'ALARM', 'FAULT', 'FLUSHING'];

export function newOws() {
  return {
    oilH: 0.05, stir: 0, em: 0,                    // holding tank: free oil [m3], stirred-up oil [ppm], emulsified oil [ppm]
    fill: 1, dome: 0.022, coal: 0.15, oilOut: 0, man: 0,
    cIn: 0, c: 0, dp: 0, q: 0, qOvb: 0, qRec: 0, qOil: 0,
    cell: 0.05, st: 0, noSmp: 0, test: 0, testing: 0, wasTest: 0, tw0: 0, testN: 0, testOk: 0, testFail: 0, cleanT: 0,
    tw: 0, hiT: 0, oilOvb: 0, dil: 0, bad: '',
    rec: [], recT: 0, code: 'stop',
  };
}

export function initOws(s) {
  s.ows = newOws();
  Object.assign(s.v, { owsSmp: 1, owsFlush: 0, owsFill: 0 });
}

/** States saved by earlier releases: equipment ready for service, tank settled. */
export function upgradeOws(s) {
  if (s.ows) return;
  s.ows = newOws();
  s.ows.oilH = Math.min(0.05, 0.01 * s.blg.hold);
  for (const [k, x] of [['owsSmp', 1], ['owsFlush', 0], ['owsFill', 0]]) if (s.v[k] === undefined) s.v[k] = x;
}

/** The equipment itself has failed in service (Oil Record Book, code F). */
export function owsFailed(s) {
  const f = s.f, o = s.ows;
  if (!s.m.owsp.on) return false;
  if (f.ocm_fail) return true;
  if (o.st === 1 && o.tw > 0.5 && f.ows_3way) return true;
  return s.blg.ppm >= OW.limit && !!(f.ows_fail || f.ows_probe || f.ocm_dirty || o.coal > 0.9);
}

function record(s, o, code) {
  o.rec.push({ c: Math.round(s.clock), p: Math.round(s.blg.ppm * 10) / 10, s: code });
  if (o.rec.length > OW.recMax) o.rec.splice(0, o.rec.length - OW.recMax);
  o.recT = 0;
}

export function stepOws(s, dt, log = () => {}) {
  const b = s.blg, o = s.ows, f = s.f, v = s.v, m = s.m, h = dt / 3600;
  const run = !!m.owsp.on;

  // ---- holding tank ----
  const qIn = b.qIn || 0;                                              // from the bilge wells [m3/h]
  o.oilH += qIn * h * OW.oilBilge;
  o.stir = lag(o.stir, OW.cStir * qIn, qIn * OW.cStir > o.stir ? OW.tauStir : OW.tauSettle, dt);
  o.em = lag(o.em, f.blg_emul ? 40 + 160 * f.blg_emul : 0, f.blg_emul ? 300 : 6 * 3600, dt);
  o.oilH = clamp(o.oilH, 0, b.hold);
  const water = b.hold - o.oilH;
  o.cIn = suctionPpm(o.oilH, water, o.stir);

  // ---- separator ----
  let q = run && b.hold > OW.holdMin ? OW.q : 0;                       // drawn from the tank [m3/h]
  let qOut = 0, qOil = 0;
  if (v.owsFill && o.fill < 1) o.fill = Math.min(1, o.fill + (OW.fill * h) / OW.vessel);
  if (q > 0 && o.fill < 1) {                                           // started empty: bilge water fills it and soils the coalescer
    const d = Math.min(1 - o.fill, (q * h) / OW.vessel);
    o.fill += d; o.coal = Math.min(1, o.coal + OW.soil * d); o.oilH = Math.max(0, o.oilH - q * h * o.cIn * 1e-6); b.hold -= q * h;
    if (!o.bad) { o.bad = 'empty'; log('Oily water separator started without being filled with clean water: bilge water in both stages', 'bad'); }
    q = 0;
  }
  if (o.fill >= 1 && o.bad === 'empty' && !run) o.bad = '';
  const full = o.fill >= 1;
  // oil discharge from the dome: by the probes, by hand, or through a leaking valve
  if (!f.ows_probe) { if (o.dome >= OW.domeHi) o.oilOut = 1; else if (o.dome <= OW.domeLo) o.oilOut = 0; } else o.oilOut = 0;
  const over = sat01((o.dome - 0.9 * OW.dome) / (0.1 * OW.dome));      // dome full: oil is carried under the plates
  const c1Free = o.cIn * (1 - OW.eta1 * (1 - over));
  if (q > 0 && full) {
    const oilIn = q * h * o.cIn * 1e-6;
    o.oilH = Math.max(0, o.oilH - oilIn);
    if (o.oilOut || o.man) {                                           // water outlet shut, the feed pushes the oil out
      qOil = q; const d = Math.min(o.dome, q * h); o.dome -= d; s.fo.sludge += q * h; b.hold -= q * h;
      b.oilToSludge = (b.oilToSludge || 0) + d;
    } else {
      o.dome = Math.min(OW.dome, o.dome + q * h * (o.cIn - c1Free) * 1e-6);
      const leak = (f.ows_oilv || 0) * OW.leak;                        // part of the flow leaves through the oil valve
      qOil = q * leak; qOut = q - qOil;
      if (qOil > 0) { s.fo.sludge += qOil * h; b.hold -= qOil * h; }
      o.coal = Math.min(1, o.coal + (qOut * h * c1Free * 1e-6 * coalEta(o.coal)) / OW.coalLoad);
    }
  }
  const cTrue = outletPpm(o.cIn, o.em, o.coal, 1 - over) + 45 * (f.ows_fail || 0);
  const dil = qOut > 0 && v.owsFill ? OW.fill : 0;                     // clean water let in while running: dilution
  o.c = qOut > 0 ? cTrue : lag(o.c, 0, 30, dt);
  o.dp = lag(o.dp, coalDp(qOut, o.coal) * (1 - 0.5 * (f.ows_fail || 0)), 5, dt);     // a torn element lets the water past
  o.q = q; o.qOil = qOil;

  // ---- oil content meter ----
  if (o.cleanT > 0) { o.cleanT -= dt; if (o.cleanT <= 0) { o.cleanT = 0; o.cell = 0; delete f.ocm_dirty; log('Measuring cell of the 15 ppm alarm cleaned with the brush'); } }
  if (f.ocm_dirty) o.cell = Math.max(o.cell, lag(o.cell, f.ocm_dirty, 60, dt));
  const flushing = !!v.owsFlush, sample = !!v.owsSmp && qOut > 0 && !flushing;
  if (flushing && o.cell > OW.cellKeep && !f.ocm_dirty) o.cell = Math.max(OW.cellKeep, o.cell - OW.flush * dt);
  const seen = sample ? (cTrue * qOut) / (qOut + dil) : 0;             // what passes the cell [ppm]
  if (sample) o.cell = Math.min(1, o.cell + OW.cellFoul * seen * dt);
  const ripple = sample ? 1 + 0.06 * Math.sin(s.t / 17) : 1;
  const want = f.ocm_fail || o.cleanT > 0 ? 0 : sample ? seen * ripple + OW.cellErr * o.cell : flushing ? OW.cellErr * o.cell * OW.cellZero : 0;
  b.ppm = lag(b.ppm, want, OW.tauCell, dt);
  o.noSmp = run && full && q > 0 && !v.owsSmp && !flushing ? o.noSmp + dt : 0;
  if (o.test > 0 && !o.testing) { o.testing = 1; o.tw0 = o.tw; o.testOk = 0; o.testFail = 0; }
  const st0 = o.st, inTest = o.test > 0;
  o.st = f.ocm_fail || o.cleanT > 0 || o.noSmp > OW.noSample ? 2 : flushing ? 3 : b.ppm >= OW.limit || (st0 === 1 && !o.wasTest && b.ppm >= OW.limit - 1.5) || inTest ? 1 : 0;
  o.wasTest = inTest ? 1 : 0;
  if (o.st !== st0 && run) log(`15 ppm alarm: ${STATUS[o.st]}`, o.st === 1 || o.st === 2 ? 'warn' : undefined);

  // ---- three-way valve and discharge ----
  const wantOvb = run && full && o.st === 0 ? 1 : 0;
  if (!(f.ows_3way && wantOvb < o.tw)) o.tw = clamp(o.tw + Math.sign(wantOvb - o.tw) * (dt / OW.tValve), 0, 1);
  if (o.testing) {                                                     // the test counts with the valve to overboard at its start
    if (run && o.tw0 > 0.95 && o.tw < 0.05 && !o.testOk) { o.testOk = 1; o.testN += 1; log('15 ppm alarm tested: the three-way valve went to recirculation'); }
    o.test = Math.max(0, o.test - dt);
    if (o.test <= 0) {
      o.testing = 0;
      if (run && o.tw0 > 0.95 && !o.testOk) { o.testFail = 1; log('15 ppm alarm tested: the three-way valve did NOT leave the overboard position', 'bad'); }
    }
  }
  const ovb = qOut > 0 && v.owsOvb && o.tw > 0.5 ? qOut : 0;
  o.qOvb = ovb; o.qRec = qOut - ovb; b.owsFlow = q;
  if (ovb > 0) {
    b.hold -= ovb * h; b.ovb += ovb * h;
    if (s.env.inPort && !b.illegal) { b.illegal = 1; o.bad = 'port'; }
    o.hiT = cTrue > OW.limit + 0.5 ? o.hiT + dt : 0;
    if (cTrue > OW.limit) o.oilOvb += ovb * h * cTrue * 1e-3;          // litres of oil
    if (o.hiT > OW.grace && !b.illegal) { b.illegal = 1; o.bad = 'ppm'; log('Bilge water above 15 ppm is going overboard', 'bad'); }
    if (dil > 0) { o.dil += dt; if (o.dil > 5 && !b.illegal) { b.illegal = 1; o.bad = 'dilution'; log('Clean water let into the separator during the discharge: dilution of the effluent', 'bad'); } }
  } else o.hiT = 0;

  // ---- recorder ----
  const code = !run ? 'stop' : o.st === 2 ? 'fault' : o.st === 3 ? 'flush' : o.st === 1 ? (inTest ? 'test' : 'alarm') : ovb > 0 ? 'overboard' : 'recirc';
  o.recT += dt;
  if (code !== o.code || (run && o.recT >= OW.recEvery)) { o.code = code; record(s, o, code); }
}
