// LNG bunkering of the fuel tank: a road tanker (truck to ship) at the bunkering station in port.
//
//  Published (the IGF Code, IMO resolution MSC.391(95), cited by clause; the text is not reproduced):
//  the loading limit of a liquefied gas fuel tank, 98 % at the reference temperature corrected by the
//  density ratio, LL = FL x rhoR / rhoL (6.8.1); the storage condition kept without venting (6.9.1);
//  the bunkering station on open deck, spill management, the manifold's dry-disconnect couplings with a
//  break-away coupling (8.3, 8.4); an arrangement to purge the bunkering lines with inert gas, no gas to
//  the atmosphere while filling, a manual stop valve and a remote shutdown valve in series close to the
//  connection, draining after the operation, the lines inerted and gas-free when not in use, a
//  ship-shore link for automatic and manual emergency shutdown (8.5.1-8.5.7); the shutdown valve's
//  closing time no longer than 3600 x ullage / bunkering rate (16.7.3.7); gas detection at the
//  bunkering station alarming at 20 % LEL with the safety system at 40 % (15.8.6); the persons in
//  charge agreeing the transfer procedure, rates and volume and the emergency actions in writing and
//  signing the bunker safety checklist (18.4.1), the pre-bunkering verification of the communications,
//  the gas and fire detection, the remote valves, the hoses and couplings (18.4.3), communication kept
//  throughout or the transfer stopped (18.4.4), the conditions for transfer (18.4.6) and the bunker
//  delivery note (18.4.1.2). The checklist's parts and items are the simulator's own wording after
//  the usual port checklists (before the operation, before the transfer, repeated during, after).
//  Typical / the simulator's own: the road tanker (50 m3, its pump 60 m3/h), the cool-down of the line,
//  the vapour return, the valve closing time (10 s), the gas and spill of the faults, the timing.
//
//  Transfer   the tank liquid mixes with the colder liquid delivered, T = (m T + dm T_in) / (m + dm);
//             the liquid entering compresses the vapour space, dp = p dV / V_vap, unless the vapour
//             return takes the displaced vapour to the tanker (the pressure then follows the tanker's);
//             the saturation pressure of the mixed liquid is where the tank settles (gasfuel.js).
//  Loading    LL = 98 x rho(T_ref) / rho(T_load), the reference temperature that of saturation at the
//  limit      relief valve setting (6.8.1): a tank loaded at -150 C may be filled to about 90 %.
//  Cool-down  the line and hose take the cold slowly; liquid at the full rate into a warm line is a
//             thermal shock that damages the hose (own consequence).
import { clamp, lag, sat01 } from '../core/util.js';
import { GF, pSatCH4, tSatCH4, rhoCH4 } from './gasfuel.js';
import { trueWind } from './plume.js';

export const LB = {
  truck: { vol: 50, p: 3.0, tL: 123, pumpMax: 60, rampT: 60 },          // m3, bar g, K (-150 C), m3/h
  line: { vol: 0.4, tWarm: 20, tCold: -140, tauCool: 600, coolRate: 8, shockRate: 25, tShock: 60 },   // cool-down at 8 m3/h; full flow into a warm line
  nitrogen: { purgeT: 120, leakT: 120, useBank: 2 },
  esd: { tClose: 10, tManual: 20 },
  level: { hh: 98, fl: 98 },
  gas: { alarm: 20, sd: 40, tau: 8, leakRef: 60 },
  spill: { rate: 0.05 },                                               // m3 a minute with the coupling parted
  vapour: { tauRet: 60 },
  wind: { max: 12 },                                                   // m/s agreed limit (own)
  bdnWait: 0,
};

export const LB_PHASES = {
  idle: 'no tanker connected', connected: 'tanker connected, line warm and inert', purging: 'purging the line of air (nitrogen)', leaktest: 'leak test of the connection (nitrogen)',
  cooldown: 'cooling the line down (small flow)', ready: 'line cold, ready to transfer', transfer: 'TRANSFER', topping: 'topping up at the reduced rate', stopped: 'transfer stopped',
  esd: 'EMERGENCY SHUTDOWN', draining: 'draining the line to the tank', purge_after: 'purging the line of gas (nitrogen)', gasfree: 'line gas-free, ready to disconnect',
};

// the bunker safety checklist of the simulator: parts A (before the operation), B (before the transfer),
// C (repeated during the transfer), D (after); auto items are verified against the plant, the others attested
export const CHECKLIST = [
  { id: 'a1', part: 'A', text: 'Port authority and terminal notified; vessels nearby informed' },
  { id: 'a2', part: 'A', text: 'Ship securely moored with fenders; safe access; bunker location lit' },
  { id: 'a3', part: 'A', text: 'Tanker on the quay: engine off, wheels chocked, earthed' },
  { id: 'a4', part: 'A', text: 'Communication between ship and tanker established and tested', auto: (s) => !!s.lb.comm.tested },
  { id: 'a5', part: 'A', text: 'Emergency stop signal and the actions in an emergency agreed' },
  { id: 'a6', part: 'A', text: 'Safety zone set and marked; only essential people, no ignition sources', auto: (s) => !!s.lb.zone.set },
  { id: 'a7', part: 'A', text: 'Fire-fighting equipment ready on the ship and at the tanker' },
  { id: 'a8', part: 'A', text: 'Transfer procedure, rates, volume and purging agreed in writing', auto: (s) => s.lb.agreed.ok },
  { id: 'b1', part: 'B', text: 'Weather within the agreed limits', auto: (s) => trueWind(s).u <= LB.wind.max },
  { id: 'b2', part: 'B', text: 'Doors, ports and accommodation ventilation inlets near the station closed' },
  { id: 'b3', part: 'B', text: 'Gas detection at the station tested', auto: (s) => !!s.lb.gas.tested },
  { id: 'b4', part: 'B', text: 'Emergency shutdown tested; closing times exchanged', auto: (s) => !!s.lb.esd.tested },
  { id: 'b5', part: 'B', text: 'Ship-shore link connected and tested', auto: (s) => !!s.lb.ssl.tested },
  { id: 'b6', part: 'B', text: 'Hose and couplings inspected, dry-break coupling in place', auto: (s) => !!s.lb.hose.inspected },
  { id: 'b7', part: 'B', text: 'Drip tray in place and empty; scuppers open' },
  { id: 'b8', part: 'B', text: 'Line-up checked, unused connections blanked' },
  { id: 'b9', part: 'B', text: 'Pressures, temperatures, filling limit and volume agreed; limit within the loading limit', auto: (s) => s.lb.agreed.ok && s.lb.agreed.limit <= loadingLimit(s) + 0.01 },
  { id: 'b10', part: 'B', text: 'Line purged of air and leak-tested', auto: (s) => s.lb.line.inert && !!s.lb.line.tested },
  { id: 'c1', part: 'C', text: 'Communication maintained', auto: (s) => !!s.lb.comm.ok },
  { id: 'c2', part: 'C', text: 'Safety zone kept: no ignition sources, no unauthorised people', auto: (s) => !(s.f.lb_ignition || s.f.lb_people) },
  { id: 'c3', part: 'C', text: 'Transfer rate within the agreed rate', auto: (s) => s.lb.flow <= s.lb.agreed.rate + 1 },
  { id: 'c4', part: 'C', text: 'Tank pressure within the agreed maximum', auto: (s) => s.gf.tank.p <= s.lb.agreed.pMax },
  { id: 'c5', part: 'C', text: 'No gas and no spill at the station', auto: (s) => s.lb.gas.lel < LB.gas.alarm && s.lb.spill < 0.01 },
  { id: 'd1', part: 'D', text: 'Line drained to the tank', auto: (s) => !!s.lb.line.drained },
  { id: 'd2', part: 'D', text: 'Line purged and gas-free', auto: (s) => s.lb.line.inert && !s.lb.line.liquid },
  { id: 'd3', part: 'D', text: 'Hose disconnected, connections blanked', auto: (s) => !s.lb.hose.connected && s.lb.done },
  { id: 'd4', part: 'D', text: 'Bunker delivery note received and signed', auto: (s) => !!s.lb.bdn.signed },
  { id: 'd5', part: 'D', text: 'Authorities informed of the completion' },
];

/** Loading limit [%] of the fuel tank for the liquid temperature it is being loaded with (IGF 6.8.1). */
/** The loading limit [% of the tank volume] for LNG at tL [K]: 98 % at the reference temperature of the relief valve setting, less for colder (denser) liquid. */
export const loadingLimitAt = (tL) => clamp((LB.level.fl * rhoCH4(tSatCH4(GF.tank.pRelief + 1.013))) / rhoCH4(tL), 50, LB.level.fl);
/** The loading limit as it applies now: for the colder of the tank's and the tanker's LNG once the tanker is connected. */
export function loadingLimit(s) {
  return loadingLimitAt(s.lb && s.lb.on ? Math.min(s.gf.tank.tL, LB.truck.tL) : s.gf.tank.tL);
}
/** The longest closing time of the remote shutdown valve allowed by the Code [s]: 3600 x ullage / rate (16.7.3.7). */
export const esdCloseLimit = (s) => { const u = Math.max(0, (1 - LB.level.hh / 100) * GF.tank.vol), br = Math.max(s.lb.agreed.rate, 1); return (3600 * u) / br; };

export function initLngBunker(s) {
  s.lb = {
    on: 0, phase: 'idle', tPh: 0, done: 0, flow: 0, dpV: 0, spill: 0, shock: 0,
    truck: { lng: LB.truck.vol, p: LB.truck.p, pump: 0, rate: 0 },
    hose: { connected: 0, inspected: 0, ok: 1, tLine: 20 },
    line: { inert: 1, tested: 0, liquid: 0, drained: 0 },
    valves: { manual: 0, esdv: 0, vapour: 0, esdvPos: 0 },
    esd: { active: 0, why: '', tested: 0, t: 0 },
    ssl: { connected: 0, tested: 0 }, comm: { ok: 0, tested: 0 }, zone: { set: 0 }, gas: { lel: 0, tested: 0 },
    agreed: { rate: 40, volume: 40, limit: 90, pMax: 5.5, ok: 0, signA: 0, signB: 0 },
    cl: Object.fromEntries(CHECKLIST.map((c) => [c.id, 0])),
    bdn: { vol: 0, mass: 0, tL: 0, tStart: 0, tEnd: 0, signed: 0 },
    delivered: 0, mass: 0, stops: 0, log: [],
  };
}
export function upgradeLngBunker(s) { if (!s.lb) initLngBunker(s); }

/** A fire signal: the zones of the engine room or the panel of the detection system. */
const fireAlarm = (s) => !!((s.fire && s.fire.detect) || (s.fd && s.fd.panel.fire));
const clOk = (s, c) => (c.auto ? !!c.auto(s) : !!s.lb.cl[c.id]);
export const partOk = (s, part) => CHECKLIST.filter((c) => c.part === part).every((c) => clOk(s, c));
export const checklistStatus = (s) => CHECKLIST.map((c) => ({ ...c, ok: clOk(s, c), attested: !!s.lb.cl[c.id] }));

export function stepLngBunker(s, dt, log) {
  const b = s.lb; if (!b) return;
  const f = s.f, T = s.gf.tank, L = (t, k) => { if (log) log(t, k); };
  const sev = (id) => f[id] || 0;
  b.tPh += dt;
  // ---------------- communication, zone, gas at the station ----------------
  b.comm.ok = b.comm.tested && !sev('lb_comm') ? 1 : 0;
  const leak = (b.hose.connected && !b.line.inert ? sev('lb_hose_leak') * LB.gas.leakRef : 0) + (b.spill > 0.01 ? 35 : 0) + (b.shock ? 15 : 0);
  b.gas.lel = sev('lb_gasdet') ? 0 : lag(b.gas.lel, clamp(leak, 0, 100), LB.gas.tau, dt);
  // ---------------- the remote shutdown valve (closes on an ESD within the closing time) ----------------
  const esdvOrder = b.valves.esdv && !b.esd.active ? 1 : 0;
  const stuck = sev('lb_esdv_stuck') > 0 && b.valves.esdvPos > 0.5;
  b.valves.esdvPos = stuck ? b.valves.esdvPos : clamp(b.valves.esdvPos + (esdvOrder ? 1 : -1) * (dt / LB.esd.tClose), 0, 1);
  const open = b.valves.manual && b.valves.esdvPos > 0.05 && b.hose.connected && !(sev('lb_breakaway') > 0);
  // ---------------- emergency shutdown and stops ----------------
  const transferring = b.phase === 'transfer' || b.phase === 'topping' || b.phase === 'cooldown';
  const trip = (why) => {
    if (b.esd.active) return;
    b.esd.active = 1; b.esd.why = why; b.esd.t = 0; b.stops++; b.truck.pump = 0; b.phase = 'esd'; b.tPh = 0;
    L(`BUNKER EMERGENCY SHUTDOWN: ${why} - tanker pump stopped, shutdown valve closing`, 'alarm');
  };
  if (b.hose.connected && !b.esd.active) {
    if (sev('lb_breakaway') > 0 && b.line.liquid) trip('break-away coupling parted');
    else if (b.gas.lel >= LB.gas.sd) trip(`gas at the bunkering station ${b.gas.lel.toFixed(0)} % LEL`);
    else if (T.lvl >= LB.level.hh && transferring) trip('tank level high-high (overflow control)');
    else if (sev('lb_truck_esd') > 0 && b.ssl.connected) trip('emergency shutdown signalled by the tanker (ship-shore link)');
    else if (fireAlarm(s) && transferring) trip('fire alarm');
  }
  if (transferring && !b.esd.active) {
    if (!b.comm.ok) { b.phase = 'stopped'; b.tPh = 0; b.truck.pump = 0; b.stops++; L('BUNKER transfer stopped: communication with the tanker lost - no resumption until restored', 'alarm'); }
    else if (T.p > b.agreed.pMax + 0.5) { b.phase = 'stopped'; b.tPh = 0; b.truck.pump = 0; b.stops++; L(`BUNKER transfer stopped: tank pressure ${T.p.toFixed(2)} bar above the agreed maximum`, 'alarm'); }
  }
  if (b.esd.active) { b.esd.t += dt; }
  // ---------------- the tanker's pump and the flow ----------------
  const rateMax = b.phase === 'cooldown' ? LB.line.coolRate : b.phase === 'topping' ? Math.min(b.truck.rate, 15) : b.truck.rate;
  const pumpOk = b.truck.pump && !sev('lb_truck_pump') && b.truck.lng > 0.05 && open && !b.esd.active;
  const qSet = pumpOk ? clamp(rateMax, 0, LB.truck.pumpMax) : 0;
  b.flow = lag(b.flow, qSet, qSet > b.flow ? LB.truck.rampT / 3 : 5, dt);    // m3/h: the pump ramps up over a minute, runs down in seconds
  if (qSet === 0 && b.flow < 0.1) b.flow = 0;
  const q = b.flow / 3600;                                                   // m3/s
  // ---------------- cool-down and thermal shock ----------------
  const cooling = q > 0.0002;
  b.hose.tLine = lag(b.hose.tLine, cooling ? LB.line.tCold : b.phase === 'idle' || !b.hose.connected ? LB.line.tWarm : b.hose.tLine, cooling ? LB.line.tauCool * (LB.line.coolRate / Math.max(b.flow, LB.line.coolRate)) : 3600, dt);
  if (b.flow > LB.line.shockRate && b.hose.tLine > -60) { b.shockT = (b.shockT || 0) + dt; if (b.shockT > LB.line.tShock && !b.shock) { b.shock = 1; b.hose.ok = 0; if (!f.lb_hose_leak) f.lb_hose_leak = 0.5; L('BUNKER liquid at the full rate into a warm line: the hose damaged by the thermal shock (leaking)', 'alarm'); } }
  else b.shockT = 0;
  // ---------------- liquid into the tank: mixing, compression of the vapour space, the vapour return ----------------
  if (q > 0) {
    const dV = q * dt, rhoIn = rhoCH4(LB.truck.tL), rho = rhoCH4(T.tL), m = Math.max(T.lng * rho, 2000), dm = dV * rhoIn;
    T.tL = (m * T.tL + dm * LB.truck.tL) / (m + dm);
    T.lng = Math.min(GF.tank.vol, T.lng + dV); b.truck.lng = Math.max(0, b.truck.lng - dV);
    b.delivered += dV; b.mass += dm; b.bdn.vol = b.delivered; b.bdn.mass = b.mass; b.line.liquid = 1; b.line.drained = 0; b.line.inert = 0;
  }
  const vVap = Math.max(GF.tank.vol - T.lng, 5);
  const vapourReturn = b.valves.vapour && b.hose.connected && !b.esd.active && !sev('lb_vapour_block');
  b.dpV = (q > 0 ? ((T.p + 1.013) * q) / vVap : 0) + (vapourReturn ? (b.truck.p - T.p) / LB.vapour.tauRet : 0);
  T.lvl = clamp((T.lng / GF.tank.vol) * 100, 0, 100);
  // ---------------- spill with the coupling parted ----------------
  if (sev('lb_breakaway') > 0 && b.line.liquid) b.spill = Math.min(2, b.spill + (LB.spill.rate / 60) * dt); else b.spill = Math.max(0, b.spill - 0.001 * dt);
  // ---------------- phases with a time of their own ----------------
  switch (b.phase) {
    case 'purging': if (b.tPh >= LB.nitrogen.purgeT) { b.line.inert = 1; b.phase = 'leaktest'; b.tPh = 0; L('BUNKER line purged of air - leak test with nitrogen', 'event'); } break;
    case 'leaktest': if (b.tPh >= LB.nitrogen.leakT) { b.line.tested = sev('lb_hose_leak') > 0 ? 0 : 1; b.phase = 'connected'; b.tPh = 0; L(b.line.tested ? 'BUNKER leak test passed - the connection is tight' : 'BUNKER leak test FAILED: pressure falling - the connection is not tight', b.line.tested ? 'event' : 'alarm'); } break;
    case 'cooldown': if (b.hose.tLine < -100 && b.tPh > 60) { b.phase = 'ready'; b.tPh = 0; b.truck.pump = 0; L('BUNKER line cold - ready to transfer at the agreed rate', 'event'); } break;
    case 'transfer': case 'topping':
      if (b.truck.lng < 0.05) { b.phase = 'stopped'; b.tPh = 0; b.truck.pump = 0; L('BUNKER the tanker is empty - transfer stopped', 'event'); }
      break;
    case 'esd': if (b.esd.t > LB.esd.tManual && b.flow === 0) { /* the operator resets by hand */ } break;
    case 'draining': if (b.tPh >= 60 && b.flow === 0) { b.line.liquid = 0; b.line.drained = 1; b.phase = 'purge_after'; b.tPh = 0; L('BUNKER line drained to the tank - purging with nitrogen', 'event'); } break;
    case 'purge_after': if (b.tPh >= LB.nitrogen.purgeT) { b.line.inert = 1; b.phase = 'gasfree'; b.tPh = 0; b.gas.lel = Math.min(b.gas.lel, 5); L('BUNKER line purged and gas-free - the hose may be disconnected', 'event'); } break;
    default: break;
  }
  b.agreed.ok = b.agreed.rate > 0 && b.agreed.rate <= LB.truck.pumpMax && b.agreed.volume > 0 && b.agreed.limit > 0 && b.agreed.pMax > T.p ? 1 : 0;
}

/** Operator commands at the bunkering station; returns the reason when refused, '' when done. */
export function lngBunkerAction(s, op, arg) {
  const b = s.lb; if (!b) return 'no bunkering station';
  const f = s.f, T = s.gf.tank, inPort = !!(s.env && s.env.inPort);
  switch (op) {
    case 'attest': { if (!(arg in b.cl)) return 'no such item'; const c = CHECKLIST.find((x) => x.id === arg); if (c.auto) return 'this item is verified by the plant, not attested'; b.cl[arg] = b.cl[arg] ? 0 : 1; return ''; }
    case 'agree': { const k = arg && arg.k, v = +(arg && arg.v); if (!['rate', 'volume', 'limit', 'pMax'].includes(k) || !Number.isFinite(v)) return 'unknown value'; b.agreed[k] = k === 'rate' ? clamp(v, 5, LB.truck.pumpMax) : k === 'volume' ? clamp(v, 1, LB.truck.vol) : k === 'limit' ? clamp(v, 50, LB.level.fl) : clamp(v, 2, 7); b.agreed.signA = 0; b.agreed.signB = 0; return ''; }
    case 'radiotest': b.comm.tested = 1; return '';
    case 'zone': b.zone.set = b.zone.set ? 0 : 1; return '';
    case 'signA': { if (!partOk(s, 'A')) return 'part A of the checklist is not complete'; b.agreed.signA = 1; return ''; }
    case 'connect': {
      if (!inPort) return 'bunkering only in port, alongside';
      if (b.hose.connected) return 'the hose is connected';
      if (!b.agreed.signA) return 'part A of the checklist must be signed by both persons in charge first';
      if (Math.abs(s.me.rpm) > 5 || (s.gf && s.gf.st !== 'off')) return 'main engine running or gas plant not gas-safe';
      b.on = 1; b.hose.connected = 1; b.hose.tLine = LB.line.tWarm; b.line.inert = 1; b.line.tested = 0; b.line.liquid = 0; b.hose.inspected = 0; b.ssl.connected = 0; b.ssl.tested = 0; b.esd.tested = 0; b.gas.tested = 0;
      b.phase = 'connected'; b.tPh = 0; b.done = 0; b.delivered = 0; b.mass = 0; b.bdn = { vol: 0, mass: 0, tL: LB.truck.tL, tStart: s.t, tEnd: 0, signed: 0 }; b.truck.lng = LB.truck.vol; b.truck.rate = b.agreed.rate; b.esd.active = 0; b.esd.why = '';
      return '';
    }
    case 'inspect': { if (!b.hose.connected) return 'no hose connected'; b.hose.inspected = 1; if (f.lb_breakaway) { b.hose.inspected = 0; return 'the break-away coupling is not sound: hose rejected'; } return ''; }
    case 'ssl': { if (!b.hose.connected) return 'no tanker connected'; b.ssl.connected = b.ssl.connected ? 0 : 1; b.ssl.tested = 0; return ''; }
    case 'ssltest': { if (!b.ssl.connected) return 'ship-shore link not connected'; b.ssl.tested = f.lb_ssl ? 0 : 1; return f.lb_ssl ? 'ship-shore link test FAILED: no signal from the tanker' : ''; }
    case 'gastest': { if (f.lb_gasdet) return 'station gas detector does not respond to the test gas'; b.gas.tested = 1; return ''; }
    case 'esdtest': { if (!b.hose.connected) return 'no tanker connected'; if (b.phase !== 'connected') return 'test only before the transfer'; if (f.lb_esdv_stuck) return 'shutdown valve did not close in the test'; b.esd.tested = 1; return ''; }
    case 'manual': if (!b.valves.manual && !b.hose.connected) return 'the blank flange is on the manifold: connect the hose first'; b.valves.manual = b.valves.manual ? 0 : 1; return '';
    case 'esdv': { if (!b.valves.esdv && !b.hose.connected) return 'the blank flange is on the manifold: connect the hose first'; if (b.esd.active) return 'emergency shutdown active: reset first'; b.valves.esdv = b.valves.esdv ? 0 : 1; return ''; }
    case 'vapour': if (!b.valves.vapour && !b.hose.connected) return 'the blank flange is on the manifold: connect the hose first'; b.valves.vapour = b.valves.vapour ? 0 : 1; return '';
    case 'purge': {
      if (!b.hose.connected) return 'no hose connected';
      if (b.phase !== 'connected') return 'purging only with the line idle';
      if (s.gf.n2.bank < 5) return 'nitrogen bank empty';
      s.gf.n2.bank = Math.max(0, s.gf.n2.bank - LB.nitrogen.useBank); b.phase = 'purging'; b.tPh = 0; return '';
    }
    case 'cooldown': {
      if (b.phase !== 'connected' && b.phase !== 'stopped') return 'cool-down from the idle line';
      if (!b.line.tested) return 'line not leak-tested';
      if (!b.agreed.signB) return 'part B of the checklist must be signed by both persons in charge first';
      if (!b.valves.manual || !b.valves.esdv) return 'open the manual valve and the shutdown valve';
      if (!b.comm.ok) return 'no communication with the tanker';
      b.phase = 'cooldown'; b.tPh = 0; b.truck.pump = 1; return '';
    }
    case 'signB': { if (!partOk(s, 'B')) return 'part B of the checklist is not complete'; b.agreed.signB = 1; return ''; }
    case 'start': {
      if (b.phase !== 'ready' && b.phase !== 'stopped' && b.phase !== 'topping') return b.phase === 'connected' ? 'cool the line down first' : 'not ready to transfer';
      if (b.esd.active) return 'emergency shutdown active: reset first';
      if (!b.agreed.signB) return 'part B of the checklist must be signed first';
      if (!b.valves.manual || !b.valves.esdv) return 'open the manual valve and the shutdown valve';
      if (!b.comm.ok) return 'no communication with the tanker';
      if (!b.ssl.tested) return 'ship-shore link not tested';
      if (b.hose.tLine > -100) return 'line not cold';
      if (T.lvl >= b.agreed.limit) return 'tank at the agreed limit';
      b.phase = 'transfer'; b.tPh = 0; b.truck.pump = 1; b.truck.rate = b.agreed.rate; if (!b.bdn.tStart) b.bdn.tStart = s.t; return '';
    }
    case 'rate': { const v = +arg; if (!Number.isFinite(v)) return 'no rate'; b.truck.rate = clamp(v, 5, LB.truck.pumpMax); return ''; }
    case 'topping': { if (b.phase !== 'transfer') return 'not transferring'; b.phase = 'topping'; b.tPh = 0; return ''; }
    case 'stop': { if (!(b.phase === 'transfer' || b.phase === 'topping' || b.phase === 'cooldown')) return 'nothing to stop'; b.phase = 'stopped'; b.tPh = 0; b.truck.pump = 0; return ''; }
    case 'esd': { if (!b.hose.connected) return 'no tanker connected'; if (b.esd.active) return ''; b.esd.active = 1; b.esd.why = 'emergency stop pushed'; b.esd.t = 0; b.stops++; b.truck.pump = 0; b.phase = 'esd'; b.tPh = 0; return ''; }
    case 'reset': { if (!b.esd.active) return 'no emergency shutdown active'; if (b.gas.lel >= LB.gas.alarm) return 'gas still at the station'; if (f.lb_breakaway) return 'the coupling is parted: renew it first'; if (fireAlarm(s)) return 'the fire alarm still stands'; b.esd.active = 0; b.esd.why = ''; b.valves.esdv = 0; b.phase = 'stopped'; b.tPh = 0; return ''; }
    case 'drain': { if (!(b.phase === 'stopped' || b.phase === 'ready')) return 'stop the transfer first'; if (b.esd.active) return 'emergency shutdown active'; b.phase = 'draining'; b.tPh = 0; b.truck.pump = 0; return ''; }
    case 'purgeafter': { if (b.phase !== 'draining' && b.phase !== 'stopped') return 'drain the line first'; if (b.line.liquid) return 'liquid still in the line: drain first'; if (s.gf.n2.bank < 5) return 'nitrogen bank empty'; s.gf.n2.bank = Math.max(0, s.gf.n2.bank - LB.nitrogen.useBank); b.phase = 'purge_after'; b.tPh = 0; return ''; }
    case 'disconnect': {
      if (!b.hose.connected) return 'no hose connected';
      if (b.line.liquid || !b.line.inert) return 'the line is not drained and gas-free';
      if (b.phase !== 'gasfree' && b.phase !== 'connected') return 'the line is not gas-free';
      b.hose.connected = 0; b.valves.manual = 0; b.valves.esdv = 0; b.valves.vapour = 0; b.ssl.connected = 0; b.phase = 'idle'; b.tPh = 0; b.done = 1; b.bdn.tEnd = s.t; b.bdn.tL = LB.truck.tL; b.on = 0; return '';
    }
    case 'signbdn': { if (!b.done) return 'the operation is not complete'; if (b.bdn.vol < 0.1) return 'nothing delivered'; b.bdn.signed = 1; return ''; }
    default: return 'unknown bunkering command';
  }
}
