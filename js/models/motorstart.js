// Starting of the induction motors, the voltage dip it causes and the heavy consumer start request.
//
// Each motor is the usual per-unit equivalent circuit: stator resistance r1, leakage reactance x, rotor
// resistance r2 that rises with the slip (deep bars: r2(s) = r2n (1 + kd s)) and the magnetising reactance xm.
//   I2 = V / sqrt((r1 + r2/s)^2 + x^2),  air-gap torque T = I2^2 r2 / s,
//   P = I2^2 (r1 + r2/s),  Q = I2^2 x + V^2 / xm
// normalised to the motor's rated point. With these figures a motor draws about six times its rated
// current at standstill at a power factor near 0.4, gives about twice its rated torque and three times at
// the breakdown slip. Run-up: 2H dn/dt = T(s) v^2 k - T_load(n), with k = 1/3 in star.
// Direct on line, or star-delta with a timer: in star a third of the current and of the torque, then delta.
// The bow thruster has an autotransformer starter: on the 65 % tap line current and torque are 0.65² = 0.42 of a
// direct start; closed-transition change-over to the full voltage on a timer.
// The reactive power of the starting current pulls the busbar voltage down through the transient reactance
// of the generators on line; the voltage regulators bring most of it back within half a second. Below
// about 65 % the contactors of the running motors drop out; motors with a restart sequence come back.
// A motor that does not reach its speed is tripped by its thermal overload relay.
// The cargo hydraulic power packs and the bow thruster are heavy consumers: the power management lets them start only when the
// generators on line have the power to spare, and starts a stand-by generator first when they have not.
// Circuit constants are typical of standard motors; the other figures are the simulator's own.
import { clamp, lag } from '../core/util.js';
import { MOTORS, motorList, motorRecords } from '../core/plant.js';

export const IM = { r1: 0.02, x: 0.17, r2: 0.018, kd: 2, xm: 3, eta: 0.93, pf: 0.87 };
export const MS = {
  starter: { chp1: 'yd', chp2: 'yd', bap1: 'yd', bap2: 'yd', lop1: 'yd', lop2: 'yd', dhp1: 'yd', dhp2: 'yd', bt: 'at' },   // others direct on line
  heavy: { chp1: 1, chp2: 1, bt: 1 },
  H: { chp1: 0.8, chp2: 0.8, bap1: 0.5, bap2: 0.5, lop1: 0.5, lop2: 0.5, bt: 1.2 }, H0: 0.35,                // inertia constant of motor and load [s]
  tl: { chp1: 0.3, chp2: 0.3 }, tl0: 0.85, tlBreak: 0.1,                                                     // load torque at full speed (packs start unloaded), at rest
  tYD: 6,                          // star-delta timer [s]
  tap: 0.65, tAT: 8,               // autotransformer starter: tap (share of the line voltage on the motor), change-over timer [s]
  tLR: 15,                         // locked-rotor time the overload relay allows at six times the current [s]
  xd: 0.2, rd: 0.03,               // transient reactance and resistance of the source on its own kVA base
  kAvr: 0.8, tAvr: 0.35, tAvrOff: 0.12,   // share of the dip the voltage regulators recover, how fast [s]; back off when the current falls
  drop: 0.65, tDrop: 0.06,         // contactor drop-out voltage [pu] and time [s]
  margin: 1.0,                     // power the heavy consumer start request asks for, in units of the motor's input at full load
  rec: 15, recDt: 0.1,             // start record: length and sampling [s]
};

const raw = (s, v = 1) => {
  const r2 = IM.r2 * (1 + IM.kd * s), i2 = v / Math.hypot(IM.r1 + r2 / s, IM.x);
  return { i2, t: (i2 * i2 * r2) / s, p: i2 * i2 * (IM.r1 + r2 / s), q: i2 * i2 * IM.x + (v * v) / IM.xm };
};
// rated point of the circuit: slip at which the shaft power is the rated output
const SN = (() => { let s = 0.001; while (s < 0.2 && raw(s).t * (1 - s) < IM.eta * IM.pf) s += 0.00005; return s; })();
const R0 = raw(SN), S0 = Math.hypot(R0.p, R0.q), T0 = R0.t;
/** Motor at slip s and voltage v [pu]: current [pu of rated], active and reactive power [pu of rated kVA], torque [pu of rated]. */
export function imPoint(s, v = 1) {
  const r = raw(Math.max(s, 1e-4), v);
  return { i: Math.hypot(r.p, r.q) / S0 / Math.max(v, 0.05), p: r.p / S0, q: r.q / S0, t: r.t / T0 };
}
export const IM_SN = SN;
/** Rated kVA of a motor. */
export const motorKva = (id) => MOTORS[id].kW / (IM.eta * IM.pf);
const starterOf = (s, id) => (MS.starter[id] === 'at' ? 'at' : MS.starter[id] === 'yd' && !(id === 'chp1' && s.f.ms_yd1) ? 'yd' : 'dol');
/** Reduced-voltage step of a starter: what the line current and the torque are multiplied by. */
const kStart = (sm) => (sm === 2 ? MS.tap * MS.tap : sm === 1 ? 1 / 3 : 1);
export const STARTER_NAME = ['direct on line', 'star-delta', 'autotransformer'];
const loadTorque = (s, id, n) => {
  const tight = id === 'bap2' ? s.f.ms_tight || 0 : 0;
  const t1 = id === 'bt' && s.bt ? s.bt.tl : (MS.tl[id] ?? MS.tl0) * (1 + 0.9 * tight), t0 = id === 'bt' ? 0.05 : MS.tlBreak + 0.4 * tight;   // thruster: from its pitch (thruster.js)
  return t0 + (t1 - t0) * n * n;
};

export function initMotorStart(s) {
  s.el.ms = { px: 0, qx: 0, raw: 0, comp: 0, dip: 0, dipA: 0, dropT: 0, drop: 0, rec: [], recId: '', recT: -1, last: 0, n: 0 };
  upgradeMotorStart(s);
}
/** States saved before 1.47.0: the motors that run are at speed. */
export function upgradeMotorStart(s) {
  if (!s.el.ms) initMotorStart(s);
  if (s.el.ms.last === null) s.el.ms.last = 0;
  if (s.m) for (const id in MOTORS) { const m = s.m[id]; if (m && m.was === undefined) { m.was = m.on ? 1 : 0; m.n = m.on ? 1 - SN : 0; } if (m && !Number.isFinite(m.th)) m.th = 0; }
}

/** A heavy consumer that has been ordered to start waits until the power management releases it. */
export function heldForPower(s, id, m) {
  if (!MS.heavy[id]) return false;
  if (s.f.pms_hc || m.hcOk) { m.hcw = 0; return false; }
  m.hcw = 1; return true;
}

/** Motor starting: run-up of every motor that has just been switched on, the extra active and reactive power drawn
 *  by the starting motors, contactor drop-out on a deep voltage dip, overload trips. Called from the electrical model
 *  after the motors have been switched; returns the extra power [kW] and reactive power [kvar] on the main switchboard. */
export function stepMotorStart(s, dt, log = () => {}) {
  const el = s.el, ms = el.ms || (initMotorStart(s), el.ms), bus = el.bus;
  let p1 = 0, q1 = 0, pSt = 0, qSt = 0, nRu = 0;
  const rec = motorRecords(s), list = motorList(s);
  for (let j = 0; j < rec.length; j++) {
    const m = rec[j], { id, D } = list[j];
    if (MS.heavy[id] && !m.cmd) { m.hcOk = 0; m.hcw = 0; m.hcT = 0; }
    if (m.hcw) m.hcT = (m.hcT || 0) + dt;
    if (m.was === undefined) { m.was = m.on ? 1 : 0; m.n = m.on ? 1 - SN : 0; }   // states saved before motor starting was modelled
    if (!Number.isFinite(m.th)) m.th = 0;                                // overload relay cold
    if (!m.on) {
      m.n = Math.max(0, m.n - m.n * dt / (8 * (MS.H[id] ?? MS.H0)));   // coasting down
      m.ru = 0; m.ist = 0; m.th = Math.max(0, (m.th || 0) - (m.th || 0) * dt / 600); m.was = 0;
      continue;
    }
    if (!m.was) {                                                        // contactor just closed
      const st = starterOf(s, id); m.was = 1; m.ru = 1; m.tRu = 0; m.sm = st === 'at' ? 2 : st === 'yd' ? 1 : 0; m.ys = m.sm ? 1 : 0; m.th = m.th || 0;
      if (D.bus === 'msb' && D.kW >= 30) { ms.rec = []; ms.recId = id; ms.recT = 0; ms.last = { id, t: s.t, method: STARTER_NAME[m.sm], iMax: 0, vMin: 1, fMin: bus.n || 1, tRu: 0, tripped: 0 }; }
    }
    const v = D.bus === 'msb' ? bus.v : el.esb.v, H = MS.H[id] ?? MS.H0;
    if (m.ru) {
      m.tRu += dt;
      const tCo = m.sm === 2 ? MS.tAT : id === 'bap1' && s.f.ms_timer ? 1 : MS.tYD;
      if (m.ys && m.tRu >= tCo) { m.ys = 0; log(`${D.name}: ${m.sm === 2 ? 'autotransformer' : 'star-delta'} change-over at ${(m.n * 100).toFixed(0)} % speed`); }
      const k = m.ys ? kStart(m.sm) : 1, h = dt / 10;
      for (let j = 0; j < 10; j++) {
        const pt = imPoint(1 - m.n, 1);
        m.n = clamp(m.n + ((pt.t * v * v * k - loadTorque(s, id, m.n)) / (2 * H)) * h, 0, 1 - 1e-4);
      }
      const pt = imPoint(1 - m.n, 1);                                    // at rated voltage: current ∝ v, power ∝ v²
      m.ist = pt.i * k * v;                                             // line current [pu of rated]
      const kva = motorKva(id), pSteady = (D.kW / 0.9) * (m.lf === undefined ? 1 : m.lf);
      if (D.bus === 'msb') { p1 += pt.p * k * kva; q1 += pt.q * k * kva; pSt += pSteady; qSt += pSteady * 0.698; nRu++; }
      if (!m.ys && m.n >= 1 - 1.5 * SN) { m.ru = 0; if (ms.recId === id && ms.last) ms.last.tRu = m.tRu; }
    } else {                                                            // at speed: the slip and the current of its load, magnetising current included
      const lfx = clamp(m.lf === undefined ? 1 : m.lf, 0, 1.5);
      m.n = 1 - SN * lfx; m.ist = imPoint(SN * lfx, 1).i;
    }
    // thermal overload relay
    const i = m.ist || 0;
    if (i > 1.15) m.th += ((i * i - 1.15 * 1.15) / ((36 - 1.32) * MS.tLR)) * dt; else m.th = Math.max(0, m.th - m.th * dt / 600);
    if (m.th >= 1) { m.trip = 1; m.on = 0; m.ru = 0; m.th = 0.6; log(`${D.name}: tripped by its thermal overload relay`); if (ms.last && ms.recId === id) ms.last.tripped = 1; }
  }
  const v2 = bus.live ? bus.v * bus.v : 1;
  const px = p1 * v2 - pSt, qx = q1 * v2 - qSt;                       // at last step's voltage; voltageDip() solves the voltage
  Object.assign(ms, { p1, q1, pSt, qSt, px, qx, n: nRu });
  if (bus.live) ms.vLow = Math.min(ms.vLow ?? 1, bus.v);                // lowest busbar voltage since it was last reset
  // contactor drop-out on a deep dip
  if (bus.live && bus.v < MS.drop) ms.dropT += dt; else ms.dropT = 0;
  ms.drop = ms.dropT > MS.tDrop ? 1 : 0;
  if (ms.drop) { ms.dropT = 0; log(`Busbar voltage ${(bus.v * 100).toFixed(0)} %: motor contactors dropped out`); }
  return { px, qx };
}

/** Busbar voltage with the starting currents on the source in service [pu]. The extra power of the starting motors
 *  rises with the square of the voltage it pulls down, so the voltage is the root of
 *  A v² + v − (vr + c + B) = 0,  A = (xd Q1 + rd P1)/S,  B = (xd Qst + rd Pst)/S
 *  with vr the regulated voltage and c what the voltage regulators have recovered so far. Returns the dip vr − v. */
export function voltageDip(s, dt, kvaSrc, avr, vr) {
  const ms = s.el.ms; if (!ms || !(kvaSrc > 0) || !ms.n) {
    if (ms) { ms.raw = 0; ms.comp = avr ? lag(ms.comp || 0, 0, MS.tAvrOff, dt) : 0; if (Math.abs(ms.comp) < 1e-7) ms.comp = 0; ms.dip = clamp(-(ms.comp || 0), -0.06, 0); ms.qx = ms.n ? ms.qx : 0; ms.px = ms.n ? ms.px : 0; return ms.dip; }
    return 0;
  }
  const A = (MS.xd * ms.q1 + MS.rd * ms.p1) / kvaSrc, B = (MS.xd * ms.qSt + MS.rd * ms.pSt) / kvaSrc;
  const c0 = vr + (ms.comp || 0) + B, v = A > 1e-9 ? (-1 + Math.sqrt(1 + 4 * A * c0)) / (2 * A) : c0;
  const raw = Math.max(0, A * v * v - B);                               // dip the starting currents cause at that voltage
  ms.raw = raw; ms.qx = ms.q1 * v * v - ms.qSt; ms.px = ms.p1 * v * v - ms.pSt;
  const tgt = MS.kAvr * raw;
  ms.comp = avr ? lag(ms.comp || 0, tgt, tgt < (ms.comp || 0) ? MS.tAvrOff : MS.tAvr, dt) : 0;   // field forcing on, field back off faster
  if (Math.abs(ms.comp) < 1e-7) ms.comp = 0;                       // settled: no tail that never ends
  ms.dip = clamp(vr - v, -0.06, 0.8);
  return ms.dip;
}

/** Start record: busbar voltage and frequency, current and speed of the motor being started. */
export function recordStart(s, dt) {
  const ms = s.el.ms, bus = s.el.bus; if (!ms || ms.recT < 0) return;
  const m = s.m[ms.recId]; ms.recT += dt;
  if (ms.last) { ms.last.iMax = Math.max(ms.last.iMax, m.ist || 0); ms.last.vMin = Math.min(ms.last.vMin, bus.v); ms.last.fMin = Math.min(ms.last.fMin, bus.n); }
  if (ms.rec.length === 0 || ms.recT - ms.rec[ms.rec.length - 1][0] >= MS.recDt - 1e-9) ms.rec.push([+ms.recT.toFixed(2), +bus.v.toFixed(4), +(bus.n * 60).toFixed(3), +(m.ist || 0).toFixed(3), +(m.n || 0).toFixed(4)]);
  if (ms.recT >= MS.rec) ms.recT = -1;
}

/** Heavy consumer start request: release a waiting heavy consumer when the source has the power to spare,
 *  otherwise ask for a stand-by generator (startGen returns true when one has been started). */
export function heavyRequests(s, dt, capKw, loadKw, pending, startGen, log = () => {}) {
  for (const id in MS.heavy) {
    const m = s.m[id]; if (!m.hcw || m.hcOk) continue;
    const need = (MOTORS[id].kW / 0.9) * MS.margin;
    if (capKw * 0.9 - loadKw >= need) { m.hcOk = 1; log(`PMS: ${MOTORS[id].name} start released (${Math.round(capKw * 0.9 - loadKw)} kW to spare)`); }
    else if (!pending && startGen()) { pending = true; log(`PMS: stand-by generator started for ${MOTORS[id].name}`); }
  }
}
