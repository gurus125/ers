// High-voltage shore connection: the shore supply at the berth, the ship's cable with its pilot loop and equipotential
// bond, the earthing switch, the request to energise, the HV shore breaker and the transformer to the main switchboard,
// the synchronised transfer of the load to the shore with a short parallel running and the generators opened, the
// transfer back before departure, the shore capacity against the ship's demand and the trip when it is exceeded, the
// loss of the shore supply and the blackout it leaves, the cable's insulation, the emergency stop.
//
//  Published (paraphrased, cited in the reference data): US EPA, Shore Power Technology Assessment at U.S. Ports
//  (EPA-420-R-17-004, 2017, public domain) - 3.1: high-capacity systems above 6.6 kV serve cruise, container and
//  reefer ships, low-capacity ones at 220-480 V serve fishing vessels and tugs; 3.2: dock-mounted, containerised and
//  barge-mounted systems with a cable reel, switchboard, transformers, metering and control; 3.3: high-capacity
//  installations meet IEC/ISO/IEEE 80005-1:2012, the low-voltage standard 80005-3:2014 covers up to 1 MVA; 3.4: all
//  US systems 60 Hz, high capacity at 6.6 kV, 11 kV or both, berths of several to tens of MW, a tanker berth among
//  them. The standard itself (IEC/ISO/IEEE 80005-1) is not reproduced; the usual practice it describes - the pilot
//  circuit proven before the shore energises the cable, the earthing switch, the equipotential bond, the parallel
//  running limited to the transfer, the emergency stop - is modelled with the simulator's own figures.
import { clamp, lag } from '../core/util.js';

export const HV = {
  cap: 2500, kV: 6.6, f: 60,              // the berth's supply [kW], voltage and frequency (own; EPA 3.4 for the voltages and 60 Hz)
  energise: 20,                           // s from the request to the cable live (the shore operator)
  sync: { df: 0.3, dv: 0.05 },            // the synchronising window: frequency [Hz], voltage [pu] (own)
  parallelMax: 90,                        // s of parallel running allowed, for the transfer only (own; the standard limits it)
  rate: 60,                               // kW/s of load transferred
  demandMargin: 0.9,                      // the ship's load may not exceed this share of the capacity for the transfer
  ir0: 1200, irLow: 100,                  // insulation of the cable [MΩ]: healthy, alarm
  log: 20,
};

export function initHvsc(s) {
  s.hv = { cable: 0, earth: 1, pilot: 0, bond: 0, req: 0, tReq: 0, live: 0, hvcb: 0, parallel: 0, tPar: 0, pShore: 0, mode: 'ship', trip: '', estop: 0, ir: HV.ir0, cap: HV.cap, fShore: HV.f, lost: 0, transfers: 0, events: [], log: [], tOn: 0, kWh: 0 };
}
export function upgradeHvsc(s) { if (!s.hv) initHvsc(s); }
const note = (s, text, kind, log) => { const x = s.hv; x.events.push({ t: s.t, text }); if (x.events.length > 12) x.events.shift(); if (log && kind) log(`Shore connection: ${text}`, kind); };
export const loopOk = (s) => !!(s.hv.cable && s.hv.pilot && s.hv.bond && !s.hv.earth && !s.hv.estop);

export function stepHvsc(s, dt, log) {
  const x = s.hv; if (!x || !s.el) return; const f = s.f, el = s.el, bus = el.bus;
  // a state or a procedure that put the ship on shore power by the plain breaker (before this model): adopted as a live, connected shore supply
  if ((el.shore.cb || el.shore.avail) && !x.live) { Object.assign(x, { cable: 1, bond: 1, pilot: 1, earth: 0, req: 1, live: 1, hvcb: 1, trip: '', estop: 0 }); if (el.shore.cb) x.mode = 'shore'; }
  x.cap = HV.cap * (1 - 0.65 * (f.hv_capacity || 0)); x.fShore = HV.f - 0.8 * (f.hv_freq || 0);
  x.ir = x.cable ? lag(x.ir, f.hv_cable ? 20 : HV.ir0, 60, dt) : HV.ir0;
  // ---- the pilot loop proven stays proven while the plug is in; the shore energises the cable on request with the loop proven
  if (!x.cable || f.hv_pilot) x.pilot = 0;
  if (x.req && loopOk(s) && !x.live) { x.tReq += dt; if (x.tReq >= HV.energise) { x.live = 1; x.tReq = 0; note(s, `cable energised by the shore at ${HV.kV} kV - no access to the cable compartment`, 'event', log); } } else x.tReq = 0;
  if (x.live && (!loopOk(s) || !x.req)) { x.live = 0; x.hvcb = 0; if (el.shore.cb) { el.shore.cb = 0; x.lost++; x.mode = 'ship'; x.parallel = 0; x.trip = x.estop ? 'emergency stop' : 'pilot loop opened'; note(s, `shore supply LOST (${x.trip}) while feeding the ship - the board is dead until a generator comes`, 'alarm', log); } else note(s, 'cable de-energised', 'event', log); }
  if (x.live && f.hv_cable && x.ir < HV.irLow && !x.trip) { x.trip = 'earth fault on the cable'; x.req = 0; note(s, 'EARTH FAULT on the shore cable: the shore protection trips the supply', 'alarm', log); }
  if (!x.live) x.hvcb = 0;
  el.shore.avail = x.live && x.hvcb ? 1 : 0;
  const on = el.gen.filter((g) => g.cb);
  // ---- the transfer to the shore: synchronised, a short parallel running, the generators opened
  if (x.mode === 'to-shore') {
    if (!el.shore.avail) { x.mode = 'ship'; x.parallel = 0; note(s, 'transfer abandoned: shore supply not available', 'alarm', log); }
    else if (!el.shore.cb) {
      const inStep = Math.abs(bus.f - x.fShore) <= HV.sync.df && Math.abs(bus.v - 1) <= HV.sync.dv && bus.live;
      if (inStep) { el.shore.cb = 1; x.parallel = 1; x.tPar = 0; x.pShore = 0; note(s, 'in step: shore breaker closed, the load passing to the shore', 'event', log); }
      else { x.tPar += dt; if (x.tPar > 120) { x.mode = 'ship'; note(s, `synchronising failed: shore ${x.fShore.toFixed(1)} Hz against the board ${bus.f.toFixed(1)} Hz`, 'alarm', log); x.tPar = 0; } }
    } else {
      x.tPar += dt; x.pShore = Math.min(x.pShore + HV.rate * dt, bus.p);
      if (x.pShore >= bus.p - 20 || !on.length) { for (const g of el.gen) if (g.cb || g.phase === 'run') { g.cb = 0; g.phase = 'cool'; g.t = 60; g.syncReq = 0; } x.parallel = 0;     // the sets run down unloaded for a minute and stop; left idling they would count as reserve coming
        x.mode = 'shore'; x.transfers++; x.tOn = 0; note(s, `ship on shore power: ${Math.round(bus.p)} kW, generators opened after ${Math.round(x.tPar)} s in parallel`, 'event', log); }
      else if (x.tPar > HV.parallelMax) { el.shore.cb = 0; x.parallel = 0; x.mode = 'ship'; x.trip = 'parallel running too long'; note(s, 'parallel running exceeded the allowed time: shore breaker opened, the ship back on her generators', 'alarm', log); }
    }
  }
  // ---- on shore power: the capacity watched; the trip on overload is the electrical model's (the capacity passed to it)
  if (x.mode === 'shore') {
    x.tOn += dt; x.kWh += (bus.p / 3600) * dt;
    if (!el.shore.cb) { x.mode = 'ship'; x.lost++; if (!x.trip) x.trip = bus.p > x.cap ? 'shore supply tripped on overload' : 'shore breaker opened'; note(s, `${x.trip} - the ship without power until a generator is started`, 'alarm', log); }
  }
  // ---- the transfer back: a generator synchronised and closed by the crew during the parallel window, then the shore unloaded and opened
  if (x.mode === 'to-ship') {
    x.tPar += dt;
    if (on.length) { x.pShore = Math.max(0, x.pShore - HV.rate * dt); if (x.pShore <= 10) { el.shore.cb = 0; x.parallel = 0; x.mode = 'ship'; x.pShore = 0; note(s, 'ship back on her generators: shore breaker opened', 'event', log); } }
    else if (x.tPar > HV.parallelMax) { x.parallel = 0; x.mode = 'shore'; note(s, 'no generator synchronised within the window: the ship stays on shore power', 'alarm', log); }
  }
  if (x.mode !== 'to-shore' && x.mode !== 'to-ship') x.parallel = 0;
  if (!el.shore.cb) x.pShore = 0;
}

export function hvscAction(s, op, arg, log) {
  const x = s.hv; if (!x) return 'no model'; const el = s.el;
  if (op === 'cable') { if (!x.cable && !(s.env && s.env.inPort)) return 'only alongside: at sea there is no shore supply'; if (x.live) return 'the cable is live - de-energise first'; if (!x.earth && !x.cable) return 'close the earthing switch before plugging in'; x.cable = x.cable ? 0 : 1; if (!x.cable) { x.pilot = 0; x.bond = 0; } note(s, x.cable ? 'shore cable connected and locked in the ship\u2019s socket' : 'shore cable disconnected', 'action', log); return ''; }
  if (op === 'bond') { if (!x.cable) return 'connect the cable first'; x.bond = x.bond ? 0 : 1; note(s, x.bond ? 'equipotential bond connected' : 'equipotential bond removed', 'action', log); return ''; }
  if (op === 'earth') { if (x.live) return 'the cable is live - the earthing switch stays open'; if (x.earth && !x.cable) return 'the earthing switch is opened only with the cable connected'; x.earth = x.earth ? 0 : 1; note(s, x.earth ? 'earthing switch CLOSED (the cable earthed)' : 'earthing switch OPEN', 'action', log); return ''; }
  if (op === 'pilot') { if (!x.cable) return 'connect the cable first'; x.pilot = s.f.hv_pilot ? 0 : 1; note(s, x.pilot ? 'pilot loop tested: continuity proven' : 'pilot loop tested: OPEN - the shore will not energise (plug contacts)', x.pilot ? 'action' : 'alarm', log); return ''; }
  if (op === 'request') { if (!loopOk(s)) return x.earth ? 'open the earthing switch first' : !x.bond ? 'the equipotential bond first' : !x.pilot ? 'the pilot loop must be proven first' : 'the emergency stop is in'; if (x.trip === 'earth fault on the cable' && s.f.hv_cable) return 'the cable has an earth fault - renew it first'; x.req = 1; x.trip = ''; note(s, 'energising requested from the shore', 'action', log); return ''; }
  if (op === 'deenergise') { if (el.shore.cb) return 'the ship is on shore power - transfer back to the generators first'; x.req = 0; return ''; }
  if (op === 'hvcb') { if (!x.hvcb && !x.live) return 'the cable is not live'; x.hvcb = x.hvcb ? 0 : 1; if (!x.hvcb && el.shore.cb) { el.shore.cb = 0; x.mode = 'ship'; x.lost++; note(s, 'HV shore breaker opened under load: the ship blacked out', 'alarm', log); } else note(s, x.hvcb ? 'HV shore breaker closed, the transformer energised, 440 V available at the main switchboard' : 'HV shore breaker opened', 'action', log); return ''; }
  if (op === 'toshore') {
    if (!el.shore.avail) return 'shore supply not available at the main switchboard (cable live, HV breaker closed)';
    if (!el.bus.live || !el.gen.some((g) => g.cb)) return 'the ship must be on her generators for a synchronised transfer';
    if (el.bus.p > x.cap * HV.demandMargin) return `the ship\u2019s load ${Math.round(el.bus.p)} kW exceeds ${Math.round(HV.demandMargin * 100)} % of the shore capacity ${Math.round(x.cap)} kW - reduce the load first (cargo pumps, heavy consumers)`;
    x.mode = 'to-shore'; x.tPar = 0; x.parallel = 1; x.trip = ''; note(s, 'synchronising the board with the shore supply', 'action', log); return '';
  }
  if (op === 'toship') { if (x.mode !== 'shore') return 'the ship is not on shore power'; x.mode = 'to-ship'; x.tPar = 0; x.parallel = 1; x.pShore = el.bus.p; note(s, 'transfer back: synchronise and close a generator within the window; the shore then unloads', 'action', log); return ''; }
  if (op === 'estop') { x.estop = x.estop ? 0 : 1; note(s, x.estop ? 'EMERGENCY STOP: the pilot loop broken, the shore de-energises' : 'emergency stop reset', x.estop ? 'alarm' : 'action', log); return ''; }
  if (op === 'reset') { x.trip = ''; return ''; }
  if (op === 'log') { x.log.push({ t: Math.round(s.t), clock: Math.round(s.clock), text: `shore power: ${x.mode}, ${Math.round(el.bus.p)} kW, ${x.kWh.toFixed(0)} kWh taken, ${x.transfers} transfer(s), ${x.lost} loss(es)` }); if (x.log.length > HV.log) x.log.shift(); return ''; }
  return 'no such action';
}
