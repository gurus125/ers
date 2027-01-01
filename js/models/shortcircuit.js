// A short circuit on the 440 V system: the fault current from the generators and the running motors, the
// breakers and their protection (long-time, short-time, instantaneous), the selectivity between the motor's
// breaker and the generator breakers, the arc energy at the fault and the damage, the generator's withstand,
// the insulation of the faulted circuit and its repair.
//
//  Published (paraphrased, cited): the US regulations for merchant vessels, 46 CFR 111.51-2, require the
//  available short-circuit current to be computed from all the generators that can run in parallel and the
//  largest probable motor load, with a three-phase fault at the load terminals of the protective device;
//  111.51-4 accepts IEC 61363-1 (the calculation of three-phase symmetrical faults on ships) for plants
//  of 1500 kW and more; 111.51-5 requires the coordination to be shown for every plant configuration, a
//  fault on a non-vital circuit never to trip vital equipment and a fault on a vital circuit to be cleared
//  only by the device closest to it; 111.12-11 requires each generator its own air circuit breaker with
//  adjustable long-time trips coordinated with the feeder breakers (pick-up at most 115 % of the rating),
//  reverse-power trips when paralleled, no automatic reclosing, and an instantaneous trip only where three
//  or more generators can be paralleled, then set above but as close as practicable to the maximum
//  asymmetrical current from any one paralleled generator. The sustained short-circuit current a
//  generator must hold (a multiple of the rated current for a stated time, usually quoted as three times
//  for two seconds) is in IEC 60092-301 and the class rules, cited by reference. The simulator's own:
//  the reactances and time constants (typical of salient-pole marine sets), the motors' contribution, the
//  cables, the breakers' opening times and setting ranges, the arc voltage and the damage classes.
//
//  Each generator (per unit of its rated current In = 1443 A):
//    i(t) = (i'' - i') e^(-t/T'') + (i' - ik) e^(-t/T') + ik,   i'' = 1/x''d, i' = 1/x'd, ik sustained
//    (field forcing by the AVR; without it the current collapses to a fraction), peak ip = kappa sqrt(2) i'',
//    the asymmetrical rms seen by an instantaneous element i sqrt(1 + 2 ((kappa - 1) e^(-t/Ta))^2).
//  Running motors: 6 x their rated current decaying with T_m. Fault through a cable of impedance Zc:
//    I = V_ph / (Zs(t) + Zc),  Zs(t) = V_ph / I_bolted(t);  the bus voltage during the fault = I Zc / V_ph.
//  Breakers: the generator ACBs with the long-time element (electrical.js), the short-time element (its
//  pick-up and definite delay from the relay settings) and an instantaneous element (off by default); the
//  motor MCCBs with a fixed instantaneous at ten times the motor's rated current; opening times. The fault
//  is integrated in millisecond sub-steps until a breaker between it and every source has opened.
//  Arc energy E = V_arc I t at the fault: the damage class by the energy. A generator feeding a fault for
//  longer than its withstand has its stator damaged.
import { MOTORS } from '../core/plant.js';
import { fits } from '../core/ships.js';
import { EL, ocTripTime } from './electrical.js';

export const SC = {
  gen: { xd2: 0.15, xd1: 0.25, ik: 3.0, ikNoAvr: 0.5, T2: 0.03, T1: 0.6, Ta: 0.06, kappa: 1.8, withstand: 2.0, tField: 1.0, cable: 20, cableA: 480 },   // per unit; s; the withstand [s]; the field of a faulted set decays in [s]; its cables [m, mm2]
  motor: { k: 6, T: 0.035, pf: 0.85, eta: 0.92 },             // contribution of a running motor: k x In, decaying
  shore: { k: 8 },                                            // the shore transformer's contribution [x shore In]
  cable: { rho: 0.0225, x: 8e-5, len: 60 },                  // copper hot [Ohm mm2/m]; reactance [Ohm/m]; a motor cable's length [m]
  acb: { tOpen: 0.04, iiMin: 4, iiMax: 12 },                 // generator air circuit breaker: opening after the trip decision [s]; the instantaneous element's range [pu]
  mccb: { tOpen: 0.015, im: 10, imFeeder: 8 },               // motor breaker: opening [s]; instantaneous at this multiple of the motor's rated current; feeders
  arc: { v: 150, box: 0.3e6, cubicle: 3e6 },                 // arc voltage [V]; damage classes by arc energy [J]: terminal box / starter cubicle / switchboard section
  drop: { v: 0.5, t: 0.05 },                                 // the contactors drop out below this voltage for longer than this [pu, s]
  shoreT: 0.1,                                               // the shore breaker's short-time delay [s]
  sub: 0.001,                                                // the fault's sub-step [s]
  tMax: 5,                                                   // a fault nobody clears is ended here (the arc burns itself open) [s]
  vPh: 450 / Math.sqrt(3),
};
export const FAULT_SITES = {
  bus: { name: 'Main switchboard busbars (a tool left on the bars)', kind: 'bus', key: 'sc_bus' },
  swp1: { name: 'No.1 Main SW Cooling Pump terminal box', kind: 'motor', id: 'swp1', len: 60, key: 'sc_swp1' },
  lop1: { name: 'No.1 ME LO Pump terminal box', kind: 'motor', id: 'lop1', len: 60, key: 'sc_lop1', ship: 'ls' },
  erf1: { name: 'No.1 Engine Room Fan terminal box', kind: 'motor', id: 'erf1', len: 60, key: 'sc_erf1' },
  galley: { name: 'Galley feeder (a flashover in the distribution board)', kind: 'feeder', id: 'galley', len: 60, key: 'sc_galley' },
  dg2: { name: 'DG2 generator terminals (a flashover in the terminal box)', kind: 'gen', gen: 1, key: 'sc_dg2' },
  // the cases of 46 CFR 111.51-2: the fault at the load terminals of the protective device (2 m of cable), the worst a breaker sees
  swp1cub: { name: 'No.1 Main SW Cooling Pump starter: load terminals of its breaker', kind: 'motor', id: 'swp1', len: 2, key: 'sc_swp1cub', check: 1 },
  lop1cub: { name: 'No.1 ME LO Pump starter: load terminals of its breaker', kind: 'motor', id: 'lop1', len: 2, key: 'sc_lop1cub', check: 1, ship: 'ls' },
  galleycub: { name: 'Galley feeder breaker: load terminals', kind: 'feeder', id: 'galley', len: 2, key: 'sc_galleycub', check: 1 },
};
export const CHECK_SITES = ['swp1cub', 'lop1cub', 'galleycub', 'dg2'];
/** Those of the ship of this state. */
export const checkSites = (s) => CHECK_SITES.filter((site) => fits(FAULT_SITES[site], s));
/** The asymmetrical rms factor at t after the fault (the decaying DC component). */
export const asym = (t) => Math.sqrt(1 + 2 * ((SC.gen.kappa - 1) * Math.exp(-t / SC.gen.Ta)) ** 2);
/** The largest first-cycle asymmetrical current any one generator can give [pu]: the floor of a right instantaneous setting. */
export const maxOneGen = () => (1 / SC.gen.xd2) * asym(0);
/** Rated current of a motor [A]. */
export const motorIn = (kW) => (kW * 1000) / (Math.sqrt(3) * 440 * SC.motor.pf * SC.motor.eta);
/** Cable section [mm2] chosen for a motor (a usual table), and its impedance over the length [Ohm]. */
export function cableFor(kW, len = SC.cable.len) {
  const In = motorIn(kW), a = In < 20 ? 4 : In < 35 ? 10 : In < 60 ? 16 : In < 100 ? 35 : In < 150 ? 70 : In < 250 ? 120 : 240;
  const r = (SC.cable.rho * len) / a, x = SC.cable.x * len;
  return { a, r, x, z: Math.hypot(r, x) };
}
/** The motors of the main switchboard with the first-cycle current each one feeds back [A]. */
const BACK = Object.keys(MOTORS).filter((id) => MOTORS[id].bus === 'msb').map((id) => [id, SC.motor.k * motorIn(MOTORS[id].kW)]);
/** Prospective bolted fault current at the bus [A rms] from the sources on it at time t after the fault, and its parts. */
export function sourceCurrent(s, t) {
  const el = s.el, G = SC.gen; let iGen = 0, perGen = [];
  for (let k = 0; k < 3; k++) {
    const g = el.gen[k]; if (!g.cb) { perGen.push(0); continue; }
    const forcing = g.avrOut || g.avrDmg || s.f['dg_avr' + (k + 1)] ? G.ikNoAvr : G.ik;
    const i2 = 1 / G.xd2, i1 = 1 / G.xd1;
    const i = ((i2 - i1) * Math.exp(-t / G.T2) + (i1 - forcing) * Math.exp(-t / G.T1) + forcing) * EL.In;
    perGen.push(i); iGen += i;
  }
  let iMot = 0; const decay = Math.exp(-t / SC.motor.T); for (const [id, i0] of BACK) if (s.m[id] && s.m[id].on) iMot += i0 * decay;
  const iShore = el.shore.cb ? SC.shore.k * ((EL.shorePr * 1000) / (Math.sqrt(3) * 440 * EL.pf)) : 0;
  return { total: iGen + iMot + iShore, gen: perGen, mot: iMot, shore: iShore };
}
/** Settings of the generator breakers' elements as the model sees them (pu of In, s). */
export function acbSettings(s, k) {
  const g = s.el.gen[k], ii = s.sc ? s.sc.ii[k] : 0;
  return { st: g.set.st, stT: g.set.stT, ii, oc: g.set.oc };
}
/** Prospective fault current at a site [A] at t after the fault, what each generator breaker carries, the bus voltage. */
export function prospective(s, site, t = 0) {
  const F = FAULT_SITES[site], src = sourceCurrent(s, t), zs = src.total > 0 ? SC.vPh / src.total : Infinity;
  let zc = 0, In = 0;
  if (F.kind === 'motor') { const c = cableFor(MOTORS[F.id].kW, F.len); zc = c.z; In = motorIn(MOTORS[F.id].kW); }
  else if (F.kind === 'feeder') { zc = cableFor(55, F.len).z; In = (55 * 1000) / (Math.sqrt(3) * 440 * 0.9); }
  else if (F.kind === 'gen') { zc = Math.hypot((SC.cable.rho * SC.gen.cable) / SC.gen.cableA, SC.cable.x * SC.gen.cable); if (!s.el.gen[F.gen].cb) { src.total = src.gen[F.gen]; src.gen = src.gen.map((v, k) => (k === F.gen ? v : 0)); src.mot = 0; src.shore = 0; } }
  const I = src.total > 0 ? SC.vPh / (zs + zc) : 0, share = src.total > 0 ? I / src.total : 0;
  const acb = src.gen.map((x) => x * share);                                                 // the generator breakers carry their own set's contribution ...
  if (F.kind === 'gen') acb[F.gen] = (src.total - src.gen[F.gen]) * share;                  // ... the faulted set's breaker carries everything else, backwards
  return { I, vBus: src.total > 0 ? Math.min(1, (I * zc) / SC.vPh) : 1, gen: src.gen.map((x) => x * share), acb, In, zc, src };
}
/** Is a fault at the site cleared by the breaker nearest to it alone (46 CFR 111.51-5), with the settings as they are? */
export function selectivity(s, site) {
  const F = FAULT_SITES[site], on = s.el.gen.filter((g) => g.cb).length;
  if (F.kind === 'bus') return { ok: true, why: 'a bus fault can only be cleared by the generator breakers: a blackout whatever the settings' };
  const p0 = prospective(s, site, 0);
  if (F.kind === 'gen') {
    if (!s.el.gen[F.gen].cb) return { ok: true, why: `DG${F.gen + 1} is off the bus` };
    const A = acbSettings(s, F.gen), seen = (p0.acb[F.gen] / EL.In) * asym(0);
    if (on < 2) return { ok: true, why: 'alone on the bus: its own breaker is all there is' };
    if (A.ii > 0 && seen >= A.ii) return { ok: true, why: `its breaker sees ${seen.toFixed(1)} x In from the others: instantaneous at ${A.ii} clears it in ${(SC.acb.tOpen * 1000).toFixed(0)} ms` };
    return { ok: false, why: `no instantaneous element: its breaker waits ${A.stT} s with every other short-time element - all trip, blackout` };
  }
  const tNear = SC.mccb.tOpen, im = (F.kind === 'motor' ? SC.mccb.im : SC.mccb.imFeeder) * p0.In;
  if (p0.I < im) return { ok: false, why: `the fault current ${(p0.I / 1000).toFixed(1)} kA is below the breaker's instantaneous ${(im / 1000).toFixed(1)} kA` };
  for (let k = 0; k < 3; k++) {
    if (!s.el.gen[k].cb) continue;
    const A = acbSettings(s, k), seen = (p0.acb[k] / EL.In) * asym(0);
    if (A.ii > 0 && seen >= A.ii) return { ok: false, why: `DG${k + 1} breaker instantaneous ${A.ii} x In trips on its own set\u2019s ${seen.toFixed(1)} x In (asymm.): set it above ${maxOneGen().toFixed(1)}` };
    const pT = prospective(s, site, A.stT).acb[k] / EL.In;
    if (pT >= A.st && A.stT + SC.acb.tOpen <= tNear) return { ok: false, why: `DG${k + 1} breaker short-time delay ${A.stT} s too short against the ${F.kind} breaker` };
  }
  return { ok: true, why: `cleared by the ${F.kind} breaker in ${(tNear * 1000).toFixed(0)} ms, the generator breakers hold` };
}
/** The verdict over the cases of the regulation: a fault at the load terminals of each consumer breaker, a generator fault. */
export function allSelective(s) { return checkSites(s).every((site) => selectivity(s, site).ok); }

export function initShortCircuit(s) {
  s.sc = { ii: [11, 11, 11], fault: 0, site: '', tF: 0, I: 0, ip: 0, vBus: 1, cleared: '', tClear: 0, energy: 0, damage: '', damagedId: '', busDamaged: 0, genDamaged: [0, 0, 0], genT: [0, 0, 0], stT: [0, 0, 0], acbTrip: [0, 0, 0], trips: [], nearOpen: 0, nearT: -1, isolatedT: -1, fault_isolated: 0, vPre: 1, dipping: 0, last: { t: -1e9, site: '', text: '' }, n: 0, nonSel: 0, tNonSel: -1e9, records: [], dropT: 0, drop: 0 };
}
export function upgradeShortCircuit(s) { if (!s.sc) initShortCircuit(s); }

const siteText = (site) => FAULT_SITES[site] ? FAULT_SITES[site].name : site;

/** Start a fault at a site (from the instructor's faults). */
function startFault(s, site, log) {
  const x = s.sc; if (x.fault) return;
  const F = FAULT_SITES[site]; if (!F) return;
  if (F.kind === 'gen' && !s.el.gen[F.gen].cb) {                                                  // a set off the bus feeds only its own fault
    const g = s.el.gen[F.gen]; if (g.phase === 'run' && g.v > 0.5) { x.genDamaged[F.gen] = 1; g.trip = 'Stator winding damaged by the short circuit'; g.phase = 'trip'; x.last = { t: s.t, site, text: `SHORT CIRCUIT at the ${siteText(site)} with its breaker open: the set fed its own fault - stator damaged, the bus untouched` }; if (log) log(x.last.text, 'alarm'); }
    return;
  }
  if (!s.el.bus.live) return;                                                                      // a dead bus: nothing to feed the fault
  Object.assign(x, { fault: 1, site, tF: 0, I: 0, I0: 0, ip: 0, vBus: 1, cleared: '', tClear: 0, energy: 0, damage: '', trips: [], n: x.n + 1, vPre: s.el.bus.v, isolatedT: -1 });
  x.acbTrip = [0, 0, 0]; x.nearOpen = 0; x.nearT = -1; x.stT = [0, 0, 0]; x.ocT = [0, 0, 0];
  if (log) log(`SHORT CIRCUIT at the ${siteText(site)}`, 'alarm');
}

/** Advance the fault by dt in sub-steps; open breakers; end it when isolated. */
function runFault(s, dt, log) {
  const x = s.sc, el = s.el, F = FAULT_SITES[x.site], f = s.f;
  const near = F.kind === 'motor' ? SC.mccb.im * motorIn(MOTORS[F.id].kW) : F.kind === 'feeder' ? SC.mccb.imFeeder * (55 * 1000) / (Math.sqrt(3) * 440 * 0.9) : 0;
  const stuck = near > 0 && f.sc_stuck > 0, kG = F.kind === 'gen' ? F.gen : -1;
  let steps = Math.round(dt / SC.sub), vMin = 1;
  for (let n = 0; n < steps && x.fault; n++) {
    const t = x.tF, p = prospective(s, x.site, t);
    x.I = p.I; if (t === 0) { x.ip = SC.gen.kappa * Math.SQRT2 * p.I; x.I0 = p.I; } vMin = Math.min(vMin, p.vBus);
    x.energy += SC.arc.v * p.I * SC.sub;
    // the breaker nearest the fault (motor or feeder): instantaneous
    if (near > 0 && !stuck && x.nearT < 0 && p.I >= near) x.nearT = t;
    if (x.nearT >= 0 && t >= x.nearT + SC.mccb.tOpen) { x.nearOpen = 1; }
    // the generator breakers: instantaneous and short-time elements on what each sees
    if (el.shore.cb && t >= SC.shoreT) el.shore.cb = 0;                                      // the shore breaker's own short-time element
    for (let k = 0; k < 3; k++) {
      const g = el.gen[k]; if (!g.cb) continue;
      const A = acbSettings(s, k), iPu = p.acb[k] / EL.In, seen = iPu * asym(t);
      if (!x.acbTrip[k]) {
        if (A.ii > 0 && seen >= A.ii) x.acbTrip[k] = { t, why: 'instantaneous' };
        else if (iPu >= A.st) { x.stT[k] += SC.sub; if (x.stT[k] >= A.stT) x.acbTrip[k] = { t, why: 'short-time' }; }
        else { x.stT[k] = 0; const tt = ocTripTime(iPu, g.set); if (tt < Infinity) { x.ocT[k] += SC.sub / tt; if (x.ocT[k] >= 1) x.acbTrip[k] = { t, why: 'long-time' }; } }
      }
      if (x.acbTrip[k] && t >= x.acbTrip[k].t + SC.acb.tOpen && g.cb) {
        g.cb = 0; g.trip = `Short-circuit trip (${x.acbTrip[k].why} element)`; g.ocT = 0; x.trips.push(`DG${k + 1} ${x.acbTrip[k].why} ${(t * 1000).toFixed(0)} ms`);
        if (k === kG) { x.isolatedT = t; x.genDamaged[k] = 1; g.trip = 'Stator winding damaged by the short circuit'; g.phase = 'trip'; if (log) log(`DG${k + 1}: the fault was in its own terminals - stator damaged, set tripped`, 'alarm'); }
      }
      x.genT[k] += SC.sub;
      if (x.genT[k] > SC.gen.withstand && !x.genDamaged[k]) { x.genDamaged[k] = 1; g.cb = 0; g.trip = 'Stator winding damaged by the short circuit'; g.phase = 'trip'; if (k === kG) x.isolatedT = t; if (log) log(`DG${k + 1} fed the short circuit beyond its withstand: stator damaged`, 'alarm'); }
    }
    x.tF += SC.sub;
    const busSourcesOpen = !el.gen.some((g, k) => g.cb && k !== kG) && !el.shore.cb;
    const genDone = kG >= 0 && x.isolatedT >= 0 && t >= x.isolatedT + SC.gen.tField;            // the faulted set's own field has decayed
    const isolated = kG >= 0 ? x.isolatedT >= 0 || busSourcesOpen : false;
    if (isolated && !x.fault_isolated) { x.fault_isolated = 1; x.vBusRec = 1; }
    if (x.nearOpen || (kG < 0 && busSourcesOpen) || genDone || (kG >= 0 && busSourcesOpen && t >= x.tF) && x.isolatedT >= 0 && t >= x.isolatedT + SC.gen.tField || x.tF >= SC.tMax) {
      x.fault = 0; x.tClear = kG >= 0 && x.isolatedT >= 0 ? x.isolatedT : x.tF;
      // a breaker whose release has tripped opens whether or not the fault is still there
      for (let k = 0; k < 3; k++) { const g = el.gen[k]; if (x.acbTrip[k] && g.cb) { g.cb = 0; g.trip = `Short-circuit trip (${x.acbTrip[k].why} element)`; g.ocT = 0; x.trips.push(`DG${k + 1} ${x.acbTrip[k].why} ${((x.acbTrip[k].t + SC.acb.tOpen) * 1000).toFixed(0)} ms`); } }
      const acbTripped = x.acbTrip.some((a) => a), allOpen = !el.gen.some((g) => g.cb) && !el.shore.cb;
      x.cleared = x.nearOpen ? (F.kind === 'motor' ? 'motor breaker' : 'feeder breaker') : kG >= 0 && x.isolatedT >= 0 ? `DG${kG + 1} breaker (${x.acbTrip[kG] ? x.acbTrip[kG].why : 'withstand'} element)` : busSourcesOpen ? 'generator breakers (all sources)' : 'the arc burnt itself open';
      if ((near > 0 && acbTripped) || (kG >= 0 && x.acbTrip.some((a, k) => a && k !== kG))) { x.nonSel++; x.tNonSel = s.t; }
      void allOpen;
      x.damage = x.energy > SC.arc.cubicle || F.kind === 'bus' ? 'switchboard' : x.energy > SC.arc.box ? 'cubicle' : 'box';
      if (F.kind === 'gen') x.damage = 'generator';
      if (F.kind === 'bus' || x.damage === 'switchboard') { x.busDamaged = 1; x.damagedId = ''; } else if (F.kind !== 'gen') x.damagedId = F.id;
      const text = `SHORT CIRCUIT at the ${siteText(x.site)}: ${(x.I0 / 1000).toFixed(1)} kA, cleared by the ${x.cleared} in ${(x.tClear * 1000).toFixed(0)} ms, arc ${(x.energy / 1e6).toFixed(2)} MJ: ${x.damage === 'box' ? 'terminal box burnt' : x.damage === 'cubicle' ? 'starter cubicle burnt out' : x.damage === 'generator' ? 'generator stator damaged' : 'SWITCHBOARD SECTION DAMAGED'}${s.t === x.tNonSel ? ' - NOT SELECTIVE, blackout' : ''}`;
      x.last = { t: s.t, site: x.site, text }; x.records.push({ t: s.t, site: x.site, I: x.I, ip: x.ip, tClear: x.tClear, cleared: x.cleared, energy: x.energy, damage: x.damage }); if (x.records.length > 8) x.records.shift();
      if (log) log(text, 'alarm');
      for (let k = 0; k < 3; k++) x.genT[k] = 0; x.stT = [0, 0, 0]; x.fault_isolated = 0;
    }
  }
  x.vBus = x.fault && !x.fault_isolated ? vMin : 1;
}

export function stepShortCircuit(s, dt, log) {
  const x = s.sc; if (!x) return;
  const el = s.el, f = s.f;
  // the instructor's faults start a short circuit at a site, once per setting
  for (const site in FAULT_SITES) {
    const F = FAULT_SITES[site], sev = f[F.key] || 0;
    if (sev > 0 && !x['armed_' + site]) { x['armed_' + site] = 1; startFault(s, site, log); }
    if (sev === 0) x['armed_' + site] = 0;
  }
  if (x.fault) runFault(s, dt, log);
  // the faulted motor stays tripped until its terminal box or cubicle is renewed
  if (x.damagedId && s.m[x.damagedId]) { s.m[x.damagedId].trip = 1; }
  // the voltage at the bus while the fault lasts: the generators' terminals, the motors' contactors; the pre-fault voltage back when it ends
  if (x.vBus < 1 && el.bus.live) {
    if (!x.dipping) { x.dipping = 1; x.vPre = el.bus.v; }
    el.bus.v = Math.min(el.bus.v, x.vBus); for (const g of el.gen) if (g.cb) g.v = Math.min(g.v, x.vBus);
    if (x.vBus < SC.drop.v) x.dropT += dt; else x.dropT = 0;
  } else { if (x.dipping) { x.dipping = 0; if (el.bus.live && x.vPre > el.bus.v) { el.bus.v = x.vPre; for (const g of el.gen) if (g.cb) g.v = x.vPre; } } x.dropT = 0; }
  if (x.dropT > SC.drop.t && el.ms) { el.ms.drop = 1; x.dropT = 0; x.drop = 1; if (log) log('Short circuit: busbar voltage collapsed, motor contactors dropped out', 'alarm'); }
  // a damaged switchboard cannot be live: the generator breakers are held open
  if (x.busDamaged) for (const g of el.gen) if (g.cb) { g.cb = 0; g.trip = g.trip || 'Switchboard damaged - no closing'; }
  if (x.busDamaged && el.shore.cb) el.shore.cb = 0;
  // a damaged stator keeps its set out of service until it is rewound
  for (let k = 0; k < 3; k++) { const g = el.gen[k]; if (x.genDamaged[k] && g.phase !== 'stop' && g.phase !== 'trip') { g.cb = 0; g.trip = 'Stator winding damaged by the short circuit'; g.phase = 'trip'; } }
  if (!x.fault) { for (let k = 0; k < 3; k++) x.genT[k] = 0; }
}

/** Actions from the page and the plays. */
export function shortCircuitAction(s, op, arg) {
  const x = s.sc; if (!x) return 'no model';
  if (op === 'ii') { const k = arg.gen, v = +arg.value; if (!(k >= 0 && k < 3)) return 'no such generator'; if (v !== 0 && !(v >= SC.acb.iiMin && v <= SC.acb.iiMax && Math.abs(v * 2 - Math.round(v * 2)) < 1e-9)) return `instantaneous: off or ${SC.acb.iiMin} to ${SC.acb.iiMax} x In in steps of 0.5`; x.ii[k] = v; return ''; }
  if (op === 'st') { const k = arg.gen, g = s.el.gen[k]; if (!g) return 'no such generator'; const v = +arg.value; if (!(v >= 1.5 && v <= 4)) return 'short-time pick-up 1.5 to 4 x In'; g.set.st = v; return ''; }
  if (op === 'stT') { const k = arg.gen, g = s.el.gen[k]; if (!g) return 'no such generator'; const v = +arg.value; if (!(v >= 0.1 && v <= 1)) return 'short-time delay 0.1 to 1 s'; g.set.stT = v; return ''; }
  return 'no such action';
}
/** Repairs (maint.js). */
export function boxRenewed(s) { if (s.sc && s.sc.damage === 'box') { s.sc.damagedId = ''; s.sc.damage = ''; } }
export function cubicleRenewed(s) { if (s.sc && (s.sc.damage === 'box' || s.sc.damage === 'cubicle')) { s.sc.damagedId = ''; s.sc.damage = ''; } }
export function switchboardRepaired(s) { if (s.sc) { s.sc.busDamaged = 0; s.sc.damage = ''; s.sc.damagedId = ''; for (const g of s.el.gen) if (/Switchboard damaged/.test(g.trip)) { g.trip = ''; if (g.phase === 'trip') g.phase = 'stop'; } } }
export function statorRewound(s, k) { if (s.sc) { s.sc.genDamaged[k] = 0; const g = s.el.gen[k]; if (/Stator winding damaged/.test(g.trip)) { g.trip = ''; g.phase = 'stop'; } } }
/** The faulted circuit's insulation is nil until the repair (insul.js). */
export const faultedCircuit = (s) => (s.sc && s.sc.damagedId ? s.sc.damagedId : '');
