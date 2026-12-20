// Bow thruster: a controllable pitch propeller in a transverse tunnel, turned at constant speed by an induction motor
// of 1000 kW on the main switchboard. The motor is started on an autotransformer with the blades at zero pitch
// (motorstart.js); a hydraulic pump moves the blades to the order of the lever on the bridge.
//
//   power absorbed   P = P_r (p_0 + (1 − p_0) |θ|^1.5) n³      θ pitch (−1 … 1), n speed, p_0 power at zero pitch
//   thrust           F = F_max θ n²
//   turning          the thrust adds K_bt (F / F_max) / (1 + (v / v_½)²) to the turn rate of the heading model: a tunnel
//                    thruster loses its effect quickly as the ship gathers way
//
// Start interlocks: hydraulic pump running with its pressure, pitch indicated at zero. The power management lets
// the thruster start only when the generators on line can take its full power (heavy consumer start request),
// keeps that power in reserve while it runs (no load-dependent stop of a generator it may need), and limits the
// pitch so that the generators on line are not loaded above 95 % of their rating. On the loss of a generator the
// limit takes the pitch back at once, faster than the preferential trip acts. Without the limitation an overload
// trips the non-essential consumers and can trip the generators.
// The pitch control moves the blades until the feedback equals the order: a feedback out of calibration leaves the
// blades at a pitch with the lever at zero. Winding temperature: first order towards the room temperature plus
// ΔT_r (I/I_r)²; alarm at 140 °C, trip at 155 °C (insulation class F).
// Thrust per kilowatt, zero-pitch power and turning rate are typical of the size; the other figures are the
// simulator's own.
import { clamp, lag, sat01 } from '../core/util.js';
import { EL } from './electrical.js';
import { IM_SN } from './motorstart.js';

export const BT = {
  kW: 1000, F: 135, p0: 0.12,            // motor rating [kW], thrust at full pitch [kN], power at zero pitch [share]
  rate: 1 / 12, rateLim: 1 / 4,          // pitch travel [share of full pitch per s]: on an order; taken back on a load limit
  pHyd: 60, pHydLow: 30,                 // hydraulic pressure of the pitch system: normal, alarm [bar]
  zero: 0.03,                            // start interlock: pitch indicated within ±3 %
  yaw: 0.12, vHalf: 3,                   // turn rate at full thrust with the ship stopped [°/s]; speed that halves the effect [kn]
  limK: 0.95, limRel: 0.05,              // the thruster may load the generators on line to 95 %; limit given back at 5 %/s
  twRise: 85, twTau: 900, twAl: 140, twTrip: 155,   // winding: rise at rated current [K], time constant [s], alarm, trip [°C]
  fbOff: 0.2,                            // pitch feedback reading high at full severity [share of full pitch]
};
/** Electrical input of the thruster motor at full pitch [kW] (as the switchboard counts it). */
export const BT_IN = BT.kW / 0.9;

/** Power at full speed for a pitch [share of rated]. */
export const powerAt = (pitch) => BT.p0 + (1 - BT.p0) * Math.abs(pitch) ** 1.5;
/** Pitch at which the thruster takes a power [share of rated] at full speed. */
export const pitchForPower = (x) => (x <= BT.p0 ? 0 : Math.min(1, ((x - BT.p0) / (1 - BT.p0)) ** (2 / 3)));

export function initThruster(s) {
  s.bt = { cmd: 0, pitch: 0, ind: 0, lim: 1, limOn: 0, p: 0, f: 0, yaw: 0, hyd: 0, tw: s.env ? s.env.tER : 30, tl: BT.p0, ready: 0, reserve: 0, pmsOk: 1, sides: 0 };
}
/** States saved before 1.48.0: thruster stopped, blades at zero. */
export function upgradeThruster(s) { if (!s.bt) initThruster(s); }

/** Reason why the thruster motor may not start, '' when it may. */
export function thrusterBlock(s) {
  const b = s.bt; if (!b) return '';
  if (!s.m.btp.on || b.hyd < BT.pHydLow) return 'hydraulic pump not running';
  if (Math.abs(b.ind) > BT.zero) return 'pitch not at zero';
  return '';
}

export function stepThruster(s, dt, log = () => {}) {
  const b = s.bt, m = s.m.bt, mp = s.m.btp, f = s.f, el = s.el;
  // hydraulic pitch system: a worn pump delivers less pressure
  b.hyd = lag(b.hyd, mp.on ? BT.pHyd * (1 - 0.75 * (f.bt_hyd || 0)) : 0, 2, dt);
  const off = BT.fbOff * (f.bt_fb || 0);
  // speed of the propeller (the motor's), share of synchronous
  const n = m.on ? clamp((m.n || 0) / (1 - IM_SN), 0, 1) : 0;

  // power management: load limitation and reserve
  b.pmsOk = el.pms && el.pms.auto && el.ctl24 && !f.pms_btlim ? 1 : 0;
  if (b.pmsOk && el.bus.live && m.on && !m.ru) {                      // at speed: the run-up current is not the thruster's load
    const cap = el.shore.cb ? EL.shorePr : el.gen.filter((g) => g.cb).length * EL.Pr + (el.sg.cb ? el.sg.cap : 0);
    const avail = BT.limK * cap - (el.bus.p - b.p);                  // what the others leave for the thruster [kW]
    const pl = pitchForPower(avail / BT_IN);
    b.lim = pl < b.lim ? pl : Math.min(pl, b.lim + BT.limRel * dt);   // taken back at once, given back slowly
  } else b.lim = 1;
  b.reserve = b.pmsOk && m.on ? Math.max(0, BT_IN - b.p) : 0;          // kept in reserve by the load-dependent stop

  // pitch control: acts on the feedback; the blades stay where they are without hydraulic pressure
  const tgt = clamp(b.cmd, -b.lim, b.lim);
  const want = tgt - off;
  const taking = Math.abs(want) < Math.abs(b.pitch) && Math.abs(b.cmd) > b.lim + 0.005;
  const r = (taking ? BT.rateLim : BT.rate) * Math.sqrt(sat01((b.hyd - 5) / (BT.pHyd - 5)));
  b.pitch = clamp(b.pitch + clamp(want - b.pitch, -r * dt, r * dt), -1, 1);
  b.ind = clamp(b.pitch + off, -1, 1);
  b.limOn = b.pmsOk && m.on && Math.abs(b.cmd) > b.lim + 0.01 ? 1 : 0;

  // load on the motor and what the propeller gives
  b.tl = powerAt(b.pitch);                                              // load torque at full speed for the run-up
  m.lf = m.on ? b.tl * n * n * n : 0;
  b.p = m.on ? BT_IN * m.lf : 0;
  b.f = m.on ? BT.F * b.pitch * n * n : 0;
  const kn = s.ship ? Math.abs(s.ship.kn) : 0, moored = s.env && s.env.inPort;   // alongside, the mooring lines hold her
  b.yaw = moored ? 0 : (BT.yaw * (b.f / BT.F)) / (1 + (kn / BT.vHalf) ** 2);

  // winding temperature; the motor's cooling fan failed: the rise is two and a half times
  const i = m.on ? m.ist || 0 : 0, tR = s.env ? s.env.tER : 30;
  b.tw += ((tR + BT.twRise * i * i * (1 + 1.5 * (f.bt_cool || 0)) - b.tw) / BT.twTau) * dt;
  if (m.on && b.tw > BT.twTrip) { m.trip = 1; m.on = 0; log('Bow thruster motor tripped: winding temperature high'); }
  b.ready = m.on && !m.ru && b.hyd > BT.pHydLow ? 1 : 0;
  b.sides = b.ready ? (b.sides || 0) | (b.ind > 0.18 ? 1 : 0) | (b.ind < -0.18 ? 2 : 0) : 0;   // pitch tried to each side since it became ready
}
