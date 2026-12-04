// Shaft generator (power take-off on the main engine with a frequency converter) and steam
// turbo generator fed from the exhaust gas economiser / auxiliary boiler.
//
//  Both machines feed the 450 V main switchboard in parallel with the diesel generators. The
//  frequency converter of the shaft generator and the pressure-controlling governor of the turbine
//  make them "base load" machines: they take a share of the switchboard load and the diesel
//  generators (droop governors, swing equation in electrical.js) carry the remainder.
//  The shaft generator can also carry the switchboard alone (converter in frequency control).
//
//  Shaft generator:  P_shaft = P_el / eta, added to the propeller torque on the main engine.
//                    Capacity falls linearly below 86 rpm, the breaker trips below 76 rpm.
//  Turbo generator:  m_steam = m_idle * n + P_el * SSC  (specific steam consumption, kg/kWh),
//                    condenser pressure from the vacuum pump, sea water temperature and load.
import { clamp, lag, ramp, sat01 } from '../core/util.js';
import { hfg, tSat } from '../core/props.js';
import { MOTORS, newMotor } from '../core/plant.js';

export const PTO = {
  sgPr: 800, sgMin: 72, sgFull: 86, sgTrip: 76, sgEta: 0.92, sgRate: 40,
  tgPr: 300, tgSsc: 7.6 / 3600, tgIdle: 0.025, tgRate: 10, dgMin: 0.12,
};

export function initPTO(s) {
  s.el.sg = { on: 0, cb: 0, p: 0, mode: 'full', sp: 400, closing: 0, syncT: 0, trip: '', cap: 0, lowT: 0, ovT: 0, pShaft: 0 };
  s.el.tg = { phase: 'stop', n: 0, cb: 0, p: 0, vac: 1.013, tCas: 30, trip: '', steam: 0, closing: 0, syncT: 0, mode: 'press', sp: 150, pSet: 6.6, hours: 0 };
  for (const id of ['tgvp', 'tglo']) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  Object.assign(s.v, { tgStm: 0, tgDrain: 1 });
}

// ---------------- operator commands ----------------
export function sgCmd(s, op) {
  const el = s.el, sg = el.sg;
  if (op === 'on') { if (sg.trip) return 'reset the trip first'; sg.on = 1; }
  else if (op === 'off') { sg.on = 0; sg.cb = 0; sg.closing = 0; }
  else if (op === 'close') {
    if (sg.cb) return 'already connected';
    if (sg.trip) return 'trip not reset';
    if (!sg.on) return 'converter / excitation is off';
    if (s.me.rpm < 80) return 'shaft speed below 80 rpm';
    if (el.shore.cb) return 'interlocked: shore connection in';
    sg.closing = 1; sg.syncT = 0;
  } else if (op === 'open') { sg.cb = 0; sg.closing = 0; }
  else if (op === 'reset') sg.trip = '';
  else if (op === 'mode') sg.mode = sg.mode === 'full' ? 'set' : 'full';
  return '';
}

export function tgCmd(s, op) {
  const el = s.el, tg = el.tg, m = s.m;
  if (op === 'start') {
    if (tg.phase !== 'stop') return tg.phase === 'trip' ? 'reset the trip first' : 'already running';
    if (!m.tglo.on) return 'auxiliary LO pump not running';
    if (tg.vac > 0.25) return 'condenser vacuum not established';
    if (!s.v.tgStm || s.stm.pHdr < 5) return 'no steam at the turbine stop valve (5 bar needed)';
    if (tg.tCas < 110) return 'turbine casing not warmed through';
    tg.phase = 'roll';
  } else if (op === 'stop') { if (tg.phase === 'roll' || tg.phase === 'run') { tg.phase = 'stop'; tg.cb = 0; tg.closing = 0; } }
  else if (op === 'close') {
    if (tg.cb) return 'already connected';
    if (tg.phase !== 'run') return 'turbine not at rated speed';
    if (!el.bus.live || el.shore.cb) return 'needs a live switchboard fed by a generator (no island operation)';
    tg.closing = 1; tg.syncT = 0;
  } else if (op === 'open') { tg.cb = 0; tg.closing = 0; }
  else if (op === 'reset') { tg.trip = ''; if (tg.phase === 'trip') tg.phase = 'stop'; }
  else if (op === 'mode') tg.mode = tg.mode === 'press' ? 'set' : 'press';
  return '';
}

/**
 * Called from the electrical step. pLoad: total switchboard load [kW]; dgOn: diesel generators on the
 * bus. Returns the power [kW] delivered by shaft and turbo generator.
 */
export function stepPTO(s, dt, pLoad, dgOn) {
  const el = s.el, sg = el.sg, tg = el.tg, f = s.f, m = s.m, v = s.v, st = s.stm, P = PTO;
  const rpm = s.me.rpm, nDg = dgOn.length;

  // ======================= shaft generator =======================
  if (f.sg_conv && sg.on) { sg.trip = 'Frequency converter fault'; }
  if (sg.trip) { sg.cb = 0; sg.on = 0; sg.closing = 0; }
  sg.cap = sg.on ? P.sgPr * sat01((rpm - P.sgMin) / (P.sgFull - P.sgMin)) * (1 - 0.5 * (f.sg_cool || 0)) : 0;
  if (sg.closing) {
    if (!sg.on || rpm < 80 || el.shore.cb) sg.closing = 0;
    else if (!el.bus.live) { sg.cb = 1; sg.closing = 0; el.lastSync = 'Shaft generator connected to the dead bus'; }
    else { sg.syncT += dt; if (sg.syncT > 6) { sg.cb = 1; sg.closing = 0; el.lastSync = 'Shaft generator synchronised by the converter'; } }
  }
  if (sg.cb && nDg && rpm < 82 && s.el.pms.auto) { sg.cb = 0; el.lastSync = 'Shaft generator disconnected by the PMS: shaft speed low'; }
  if (sg.cb) {
    if (rpm < P.sgTrip) { sg.lowT += dt; if (sg.lowT > 3) { sg.trip = 'Shaft speed low'; sg.cb = 0; } } else sg.lowT = 0;
    if (sg.p > sg.cap * 1.05 + 5) { sg.ovT += dt; if (sg.ovT > 10) { sg.trip = 'Overload'; sg.cb = 0; } } else sg.ovT = Math.max(0, sg.ovT - dt);
  } else { sg.lowT = 0; sg.ovT = 0; }

  // ======================= turbo generator =======================
  const cooling = s.sw.flow > 100;
  const vacT = m.tgvp.on && cooling ? 0.07 + 0.3 * (f.tg_vac || 0) + 0.03 * sat01((s.env.tSea - 25) / 10) + 0.04 * (tg.p / P.tgPr) : 1.013;
  tg.vac = lag(tg.vac, vacT, m.tgvp.on ? 60 : 25, dt);
  const steamOn = v.tgStm && st.pHdr > 1;
  tg.tCas = lag(tg.tCas, steamOn ? tSat(st.pHdr + 1.013) - 12 : s.env.tER, steamOn ? 240 : 5400, dt);
  const live = tg.phase === 'roll' || tg.phase === 'run';
  if (live) {
    if (tg.vac > 0.45) tg.trip = 'Condenser vacuum low';
    else if (!m.tglo.on) tg.trip = 'LO pressure low';
    else if (!v.tgStm || st.pHdr < 3.5) tg.trip = 'Steam pressure low';
    else if ((f.tg_vib || 0) > 0.5) tg.trip = 'Rotor vibration high';
    if (tg.trip) { tg.phase = 'trip'; tg.cb = 0; tg.closing = 0; }
  }
  if (tg.phase === 'roll') { tg.n = Math.min(1, tg.n + dt / 90); if (tg.n >= 1) tg.phase = 'run'; }
  else if (tg.phase === 'run') { tg.n = 1; tg.hours += dt / 3600; }
  else tg.n = Math.max(0, tg.n - dt / 240);
  if (tg.closing) {
    if (tg.phase !== 'run' || !el.bus.live || el.shore.cb) tg.closing = 0;
    else { tg.syncT += dt; if (tg.syncT > 5) { tg.cb = 1; tg.closing = 0; el.lastSync = 'Turbo generator synchronised'; } }
  }
  if (tg.cb && !nDg && !sg.cb) { tg.cb = 0; tg.trip = 'Island operation - breaker opened'; }

  // ======================= load allocation =======================
  // The diesel generators on the bus keep a minimum load; the turbine has priority (free energy).
  const keep = nDg ? dgOn.reduce((a, g) => a + (g.unload ? 0 : P.dgMin * 900), 0) : 0;
  const room = Math.max(0, pLoad - Math.min(keep, pLoad * 0.5));
  let pT = 0;
  if (tg.cb) {
    const avail = tg.mode === 'press' ? sat01((st.pHdr - tg.pSet + 0.3) / 0.6) * P.tgPr : Math.min(tg.sp, P.tgPr) * sat01((st.pHdr - 4.5) / 1.0);
    pT = Math.min(avail * (1 - 0.6 * (f.tg_nozzle || 0)), room);
  }
  tg.p = tg.cb ? ramp(tg.p, pT, P.tgRate, dt) : 0;
  if (tg.p > room) tg.p = room;
  if (sg.cb) {
    if (nDg) {
      const want = Math.min(sg.mode === 'full' ? room - tg.p : Math.min(sg.sp, room - tg.p), sg.cap);
      sg.p = ramp(sg.p, Math.max(0, want), P.sgRate, dt);
      if (sg.p > sg.cap) sg.p = sg.cap;
    } else sg.p = lag(sg.p, pLoad - tg.p, 0.3, dt);                       // alone on the bus: carries everything
  } else sg.p = 0;
  sg.pShaft = sg.p / P.sgEta + (sg.on && rpm > 20 ? 12 : 0);              // kW taken from the propeller shaft

  // steam to the turbine [W of latent heat, as the other steam consumers]
  let ms = live ? P.tgIdle * tg.n + tg.p * P.tgSsc : 0;
  if (v.tgDrain && steamOn) ms += 0.012;                                  // casing drains left open
  tg.steam = ms * 3600;
  st.dem.tg = ms * hfg(st.t);
  m.tgvp.lf = 0.5 + 0.5 * (tg.p / P.tgPr);
  return sg.p + tg.p;
}
