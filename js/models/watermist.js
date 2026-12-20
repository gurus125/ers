// Local application fire-fighting system of the engine room: high-pressure water mist over the places where a
// fuel spray can meet a hot surface (SOLAS II-2/10.5.6 for machinery spaces of category A above 500 m3; the
// guidelines usually quoted are MSC/Circ.913, now MSC.1/Circ.1387). It is used with the engines running, the
// ventilation on and persons in the space: the first means against a fire at its seat, where the CO2 system
// is the last.
//
//  Pump unit: a positive displacement main pump with an unloading valve, fed from a break tank that a float
//  valve fills from the fresh water system (sea water from the fire main as back-up, opened by hand). A small
//  stand-by pump keeps the pipes up to the section valves full at 20-25 bar, with a gas-charged accumulator.
//  When a section valve or the test valve opens the pressure falls, and a pressure switch starts the main pump
//  below 15 bar; it then runs until it is stopped by hand.
//
//    nozzle                         q = K sqrt(p)                          [l/min, bar]
//    section of n nozzles           Q = n K sqrt(p)
//    pipes up to the section valves C(p) dp/dt = Q_pumps - sum Q_out
//                                   C = C_pipe + V0 p0 / p^2  above the gas pre-charge p0 of the accumulator
//    main pump delivering           p -> min(p_set, (Q_pump / sum n K)^2); the unloading valve returns the rest
//    mist                           the higher the pressure the finer the droplets: no effect below 50 bar,
//                                   full effect from 90 bar on
//
//  Release: AUTOMATIC when the flame detector of a section and the smoke detection of its zone are both in
//  alarm (two principles, so that one faulty detector cannot release it); by hand with the push button of the
//  section on the panel in the control room; by hand with the lever of the section valve itself. The usual
//  practice is AUTOMATIC while the machinery space is unattended and MANUAL while it is manned.
// The figures are the simulator's own, of the usual size for a high-pressure system.
import { clamp, lag, sat01 } from '../core/util.js';
import { MOTORS } from '../core/plant.js';

export const WM = {
  K: 0.8,                                        // nozzle flow coefficient [l/min/bar^0.5]: 8 l/min at 100 bar
  qPump: 60, pSet: 120, eta: 0.85,               // main pump delivery [l/min], unloading valve [bar], pump efficiency
  qJ: 3, pJmax: 30, jOn: 20, jOff: 25,           // stand-by pump [l/min], its relief valve, start and stop pressure [bar]
  pStart: 15,                                    // pressure switch of the main pump [bar]
  pRelief: 30, tauRelief: 3,                     // relief valve of the stand-by line once the main pump has stopped
  cPipe: 0.02, v0: 2, p0: 15,                    // pipe compliance [l/bar]; accumulator gas volume [l] and pre-charge [bar]
  kTest: 3,                                      // test valve with its orifice (about four nozzles)
  kLeak: 0.02,                                   // a section valve passing (full malfunction)
  pMist0: 50, pMist1: 90,                        // mist effective from, fully effective at [bar]
  tank: 100, fillFw: 90, fillSw: 120,            // break tank [l]; float valve refill from fresh water, from the fire main [l/min]
  tankLow: 15, tDry: 3,                          // dry-running protection of the main pump [l], [s]
  fwMin: 0.5, swMin: 2,                          // fresh water tank [m3], fire main [bar] needed for the refill
  tFlame: 5, tSv: 2,                             // flame detector response, stroke of a section valve [s]
  noz: 0.35, filter: 0.7,                        // flow left with blocked nozzles; delivery lost with the suction filter blocked
  starts: 6,                                     // stand-by pump starts per hour above which the system is leaking
};
export const SECTIONS = [
  { id: 'me', name: 'Main engine: fuel pumps and cylinder tops', short: 'Main engine', n: 6, zone: 2 },
  { id: 'dg1', name: 'Generator engine 1', short: 'Generator 1', n: 3, zone: 1 },
  { id: 'dg2', name: 'Generator engine 2', short: 'Generator 2', n: 3, zone: 1 },
  { id: 'dg3', name: 'Generator engine 3', short: 'Generator 3', n: 3, zone: 1 },
  { id: 'blr', name: 'Boiler front (burner)', short: 'Boiler front', n: 3, zone: 3 },
  { id: 'pur', name: 'Fuel separators (purifier room)', short: 'Separators', n: 4, zone: 0 },
  { id: 'inc', name: 'Incinerator', short: 'Incinerator', n: 2, zone: 3 },
];
export const SEC_BY_ID = Object.fromEntries(SECTIONS.map((x) => [x.id, x]));
const IDS = SECTIONS.map((x) => x.id);
const per = (v) => Object.fromEntries(IDS.map((id) => [id, v]));
// a large fire is also seen by the flame detectors of the neighbouring sections
const NEAR = { dg1: ['dg2'], dg2: ['dg1', 'dg3'], dg3: ['dg2'], blr: ['inc'], inc: ['blr'] };

/** Section that covers the seat of the fire ('' when none). */
export function seatSection(x) {
  if (!x || !(x.er > 0)) return '';
  return x.seat === 'pur' ? 'pur' : x.seat === 'dg' ? `dg${(x.dgSeat || 0) + 1}` : x.seat === 'me' ? 'me' : x.seat === 'blr' ? 'blr' : '';
}
/** Mist quality from the pressure at the nozzles, 0..1. */
export const mistQuality = (p) => sat01((p - WM.pMist0) / (WM.pMist1 - WM.pMist0));
/** Share of the nozzles of a section that are clear (the malfunction: scale in the main engine nozzles). */
export const nozzlesClear = (s, id) => (id === 'me' ? 1 - (1 - WM.noz) * sat01(s.f.wm_noz || 0) : 1);
/** Flow coefficient of a section [l/min/bar^0.5]. */
export const secK = (s, id) => SEC_BY_ID[id].n * WM.K * nozzlesClear(s, id);
/** Pressure the main pump holds against a total flow coefficient k (unloading valve at p_set). */
export const pumpPressure = (k, q = WM.qPump) => (k > 0 ? Math.min(WM.pSet, (q / k) ** 2) : WM.pSet);
/** Compliance of the pipes up to the section valves with the accumulator [l/bar]. */
export const compliance = (p) => WM.cPipe + (p > WM.p0 ? (WM.v0 * WM.p0) / (p * p) : 0);
/** Is the section valve held shut by the malfunction (pilot valve of generator engine 1 seized)? */
const seized = (s, id) => id === 'dg1' && !!s.f.wm_sv1;

export function initWaterMist(s) {
  s.wm = {
    auto: 0, p: 25, bt: WM.tank, fw: 1, sw: 0, test: 0, salt: 0,
    rel: per(0), hand: per(0), open: per(0), flame: per(0), q: per(0),
    qOut: 0, qPump: 0, pIn: 0.3, flT: 0, starts: 0, dryT: 0, eff: 0, used: 0, fwUsed: 0, swUsed: 0,
  };
}
export function upgradeWaterMist(s) {
  if (!s.wm) initWaterMist(s);                 // states saved before 1.49.0: system in stand-by, MANUAL release
  if (s.fire && s.fire.dgSeat === undefined) s.fire.dgSeat = 0;
}

/** Release state of a section for the displays: 'open', 'released', 'pre-alarm', ''. */
export function sectionState(s, id) {
  const w = s.wm, c = SEC_BY_ID[id], smoke = s.fire.zones[c.zone] === 1;
  if (w.open[id] > 0.9) return 'open';
  if (w.rel[id] || w.hand[id]) return 'released';
  return w.flame[id] || smoke ? 'pre-alarm' : '';
}

export function stepWaterMist(s, dt, log = () => {}) {
  const w = s.wm, m = s.m, f = s.f, x = s.fire;
  if (!w) return;
  // ---- release switches of earlier releases (two zones, states and recordings) ----
  if (x.mist) { w.rel.pur = 1; x.mist = 0; }
  if (x.mistDg) { w.rel[x.seat === 'dg' ? `dg${(x.dgSeat || 0) + 1}` : 'dg1'] = 1; x.mistDg = 0; }
  // ---- detectors and automatic release ----
  const seat = seatSection(x);
  w.flT = seat && x.er > 0.02 ? w.flT + dt : 0;
  for (const c of SECTIONS) {
    const id = c.id;
    const sees = !!seat && w.flT >= WM.tFlame && (seat === id || (x.er > 0.4 && (NEAR[seat] || []).includes(id))) && !(id === 'blr' && f.wm_lens);
    w.flame[id] = sees ? 1 : 0;
    if (w.auto && sees && x.zones[c.zone] === 1 && !w.rel[id]) { w.rel[id] = 1; log(`EVENT  Local water mist released automatically (flame and smoke detector): ${c.name}`, 'event'); }
  }
  // ---- section valves: solenoid pilot valve opened by the release, or the lever at the valve ----
  let k = 0;
  for (const id of IDS) {
    const want = (w.rel[id] && !seized(s, id)) || w.hand[id] ? 1 : 0;
    const o = w.open[id] + clamp(want - w.open[id], -dt / WM.tSv, dt / WM.tSv);
    w.open[id] = o < 1e-6 ? 0 : o;
    k += w.open[id] * secK(s, id);
  }
  k += (w.test ? WM.kTest : 0) + WM.kLeak * sat01(f.wm_leak || 0);
  // ---- pumps ----
  const ok = w.bt > WM.tankLow ? 1 : 0;
  const qMain = m.wmp.on ? WM.qPump * (m.wmp.ru ? 0.5 : 1) * (1 - WM.filter * sat01(f.wm_filter || 0)) * ok : 0;
  const qJ = m.wmjp.on ? WM.qJ * ok : 0;
  let p = w.p;
  const n = 10, h = dt / n;
  for (let i = 0; i < n; i++) {
    p += ((qMain + qJ - k * Math.sqrt(Math.max(p, 0))) / 60 / compliance(p)) * h;
    if (qMain > 0 && p > WM.pSet) p = WM.pSet;                              // unloading valve
    else if (!qMain && qJ > 0 && p > WM.pJmax) p = WM.pJmax;                // relief valve of the stand-by pump
    if (p < 0) p = 0;
  }
  if (!qMain && p > WM.pRelief) { p = lag(p, WM.pRelief, WM.tauRelief, dt); if (p - WM.pRelief < 1e-3) p = WM.pRelief; }
  w.p = p;
  // stand-by pump on its pressure switch; main pump started below 15 bar, stopped by hand only
  const mj = m.wmjp;
  if (!mj.trip && !mj.iso) {
    if (p < WM.jOn && !mj.cmd) { mj.cmd = 1; w.starts += 1; }
    else if (p > WM.jOff && mj.cmd) mj.cmd = 0;
  }
  w.starts *= Math.exp(-dt / 3600); if (w.starts < 1e-3) w.starts = 0;     // starts in about the last hour
  const mp = m.wmp;
  if (p < WM.pStart && !f.wm_pstart && !mp.cmd && !mp.trip && !mp.iso) { mp.cmd = 1; log('EVENT  Local water mist main pump started by its pressure switch', 'event'); }
  if (mp.on && !ok) {
    w.dryT += dt;
    if (w.dryT > WM.tDry) { mp.trip = 1; mp.on = 0; mp.cmd = 0; w.dryT = 0; log('EVENT  Local water mist main pump tripped: break tank empty (dry running)', 'alarm'); }
  } else w.dryT = 0;
  // ---- flows ----
  const sq = Math.sqrt(p);
  let qOut = 0;
  for (const id of IDS) { const q = w.open[id] * secK(s, id) * sq; w.q[id] = q; qOut += q; }
  const qAll = qOut + ((w.test ? WM.kTest : 0) + WM.kLeak * sat01(f.wm_leak || 0)) * sq;
  const drawn = Math.min(qMain + qJ, qAll);
  w.qOut = qOut; w.qPump = qMain > 0 ? Math.min(qMain, qAll) : 0;
  // pump inlet: head of the break tank less the suction filter; the main pump pulls a blocked filter towards a vacuum
  const qs = qMain / WM.qPump;
  w.pIn = !ok ? (mp.on ? -0.9 : 0) : mp.on ? 0.3 - 0.1 * qs * qs - 1.1 * sat01(f.wm_filter || 0) : 0.3;
  // ---- break tank, float valve, fresh water used; salt left in the system after sea water ----
  const room = sat01((WM.tank - w.bt) / 10);
  const qFw = w.fw && s.fw.tank > WM.fwMin ? WM.fillFw * room : 0;
  const qSw = w.sw && x.fmP > WM.swMin ? WM.fillSw * room : 0;
  w.bt = clamp(w.bt + ((qFw + qSw - drawn) / 60) * dt, 0, WM.tank);
  if (w.bt > WM.tank - 1e-6) w.bt = WM.tank;
  s.fw.tank = Math.max(0, s.fw.tank - (qFw / 60 / 1000) * dt);
  w.fwUsed += (qFw / 60) * dt; w.swUsed += (qSw / 60) * dt; w.used += (qOut / 60) * dt;
  if (qSw > 0 || qFw > 0) { w.salt = clamp(w.salt + ((qSw - w.salt * (qSw + qFw)) / 60 / WM.tank) * dt, 0, 1); if (w.salt < 1e-3) w.salt = 0; }
  // ---- motors ----
  mp.lf = mp.on ? clamp(0.1 + (p * w.qPump) / 600 / (WM.eta * MOTORS.wmp.kW), 0.1, 1.05) : 0;
  mj.lf = mj.on ? clamp(0.3 + (0.7 * p) / WM.pJmax, 0.3, 1) : 0;
  // ---- mist at the seat of the fire, read by the fire model ----
  w.eff = seat && w.q[seat] > 0 ? w.open[seat] * mistQuality(p) * nozzlesClear(s, seat) : 0;
}
