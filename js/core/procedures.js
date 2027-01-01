// Scripted watch-keeper: brings the plant from dead ship to full sea speed using only the
// normal operator commands. Used for automated testing and to generate the initial conditions.
import { TELEGRAPH } from './plant.js';
import { sewageInService } from '../models/sewage.js';
import { TA } from '../models/tankatm.js';
import { shipOf } from './ships.js';

/** Run until cond(s) is true or timeout [s]; returns elapsed simulated seconds (or -1 on timeout). */
export function until(sim, cond, timeout, chunk = 1) {
  let t = 0;
  while (t < timeout) { if (cond(sim.s)) return t; sim.run(chunk); t += chunk; }
  return cond(sim.s) ? t : -1;
}

export const STAGES = {
  /** Dead ship in dry dock: shore power on the board, the hull dry, the sea chests blanked, the dock's cooling water on the sea water main. */
  dock(sim) {
    const s = sim.s;
    Object.assign(s.dock, { in: 1, level: 0, fill: 0, blanks: { high: 1, low: 1 }, cw: 1, gate: 0, flooded: 0, undocked: 0, wet: 0 });
    s.env.inPort = 1; s.hp.on = 0; s.hp.mgps.on = 0;
    for (const id of Object.keys(s.chy.v)) s.chy.v[id] = 0; s.bal.cargo = 0;                  // discharged for the docking
    Object.assign(s.bal.t, { fpt: 100, w1p: 1700, w1s: 1700, w2p: 2900, w2s: 2900, apt: 600 }); // ballast for the draught, the trim and the stability on the way into the dock
    for (const id in s.ta.tanks) { Object.assign(s.ta.tanks[id], { va: 1, a: { hc: 0, ...TA.air }, b: { hc: 0, ...TA.air } }); Object.assign(s.cw.tanks[id], { rob: 0, top: 1, bottom: 1, pool: 0, rinse: 60, washes: 1 }); }   // washed, purged and gas-free: hot work
    s.fm.shore = 1;                                                                           // the fire main on the shore connection: no water at the sea chests
    s.hp.fc = 0.09; s.f.hull_foul = 0.4; s.f.prop_foul = 0.3; s.f.sw_str_low = 0.5; s.f.sw_str_high = 0.3;   // the work the dock is for
    s.f.iccp_ref1 = 1; s.hp.mgps.chest[0].cu = 2500; s.hp.mgps.chest[1].cu = 3000;
    sim.set('el.shore.avail', 1, 'Shore power cable connected'); sim.set('el.shore.cb', 1, 'Shore connection breaker closed'); sim.run(5);
    sim.edg('auto'); sim.valve('swOvb', 1); sim.valve('swHigh', 0); sim.valve('swLow', 0); sim.run(5);
    for (const id of ['ltp1', 'erf1', 'hwcp']) { sim.motor(id, 'start'); sim.run(20); }                 // one at a time on the shore supply
    sim.set('dw.sel', 1, 'Hydrophore: pump 1 duty, pump 2 stand-by'); sim.set('dw.uv', 1, 'Fresh water steriliser ON'); sim.run(30);
    sim.set('air.auto1', 1, 'No.1 air compressor AUTO'); sim.valve('airRec2Out', 1); sim.valve('airDg', 1);
    sim.run(900);
  },
  /** Dead ship -> one generator on the board, basic services running. */
  power(sim) {
    const s = sim.s;
    sim.edg('start'); until(sim, (x) => x.el.edg.phase === 'run' && !!x.el.edg.ready, 30);
    sim.edg('close'); sim.run(2);
    sim.motor('eac', 'start'); sim.valve('airEmOut', 1); sim.valve('airDg', 0);
    until(sim, (x) => x.air.pEm > 16, 1800);
    sim.motor('eac', 'stop');
    sim.gen(0, 'start'); until(sim, (x) => x.el.gen[0].phase === 'run' && x.el.gen[0].v > 0.95, 40);
    sim.gen(0, 'close'); sim.run(3);
    sim.edg('auto'); sim.run(20);
    for (const id of ['swp1', 'ltp1', 'erf1', 'erf2', 'hwcp']) sim.motor(id, 'start');
    sim.set('dw.sel', 1, 'Hydrophore: pump 1 duty, pump 2 stand-by'); sim.set('dw.uv', 1, 'Fresh water steriliser ON'); sim.set('dw.elh', 1, 'Calorifier electric heater AUTO');
    sim.motor('sewb', 'start'); sim.motor('sewd', 'start'); sim.set('wst.sewAuto', 1, 'Sewage discharge pump AUTO');
    sim.motor('dsp', 'start');                            // the deck water seal is supplied at all times
    sim.motor('acf', 'start'); sim.set('ac.sw', 1, 'Air conditioning plant ON');
    sim.motor('swp2', 'stby'); sim.motor('ltp2', 'stby');
    sim.set('air.auto1', 1, 'No.1 air compressor AUTO'); sim.set('air.auto2', 1, 'No.2 air compressor AUTO');
    sim.valve('airRec2Out', 1); sim.valve('airDg', 1); sim.valve('airEmOut', 0);
    sim.run(30);
  },
  /** Raise steam, heat fuel, start purifiers. */
  steam(sim) {
    // the cold boiler stands filled to the lower part of the glass: the water swells while it heats, so no feed yet
    sim.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL'); sim.set('ctl.blrLvl.out', 0, 'Boiler feed valve shut');
    sim.motor('bfw1', 'start'); sim.motor('bfw2', 'stby');
    sim.set('stm.brn.auto', 1, 'Boiler burner AUTO'); sim.set('stm.brn.sw', 1, 'Boiler burner ON');
    sewageInService(sim.s);                               // the sewage plant has been in service for days
    until(sim, (x) => x.stm.p > 1, 7200, 5); sim.valve('stmVent', 0);
    until(sim, (x) => x.stm.p > 4, 7200, 5); sim.valve('stmMain', 1);
    sim.set('ctl.blrLvl.auto', 1, 'Boiler level controller AUTO');
    for (const v of ['stmSett', 'stmServ', 'stmBunk', 'stmTrace', 'stmPur', 'stmLoPur', 'stmFoH', 'incHeat']) sim.valve(v, 1);
    sim.motor('hpur1', 'start'); sim.run(40); sim.valve('hpur1Feed', 1);
    sim.set('fo.ftpAuto', 1, 'HFO transfer pump AUTO');
  },
  /** Main engine auxiliaries: LO, jacket water preheating, fuel circulation. */
  auxiliaries(sim) {
    sim.motor('lop1', 'start'); sim.motor('lop2', 'stby');
    sim.motor('lopur', 'start'); sim.valve('loPurFeed', 1);
    sim.motor('jwp1', 'start'); sim.motor('jwp2', 'stby'); sim.valve('stmPre', 1);
    sim.motor('stlo', 'start');
    sim.motor('fsp1', 'start'); sim.motor('fsp2', 'stby'); sim.motor('fcp1', 'start'); sim.motor('fcp2', 'stby');
    until(sim, (x) => x.air.p1 > 28 && x.air.p2 > 28, 7200, 5);
    until(sim, (x) => x.fo.serv.t > 86, 30000, 10);
    sim.set('fo.sel', 0, 'FO change-over valve to HFO');
    until(sim, (x) => x.ht.tOut > 58, 30000, 10);
  },
  /** Stand-by: second generator, steering gear, engine ready on starting air. */
  standby(sim) {
    const s = sim.s;
    sim.set('el.pms.minGens', 2, 'PMS minimum generators');
    until(sim, (x) => x.el.gen.filter((g) => g.cb).length >= 2, 120);
    sim.motor('sgp1', 'start'); sim.motor('sgp2', 'start');
    sim.motor('tg', 'stop'); sim.set('mec.tgEngaged', 0, 'Turning gear disengaged');
    sim.valve('meStartV', 1); sim.valve('meCtlAir', 1);
    sim.motor('egc1', 'start'); sim.motor('egc2', 'stby');
    sim.valve('stmPre', 0);
    sim.set('env.inPort', 0, null); sim.set('env.deckLoad', 0.6, null);
    // high-sulphur fuel: exhaust gas scrubber in open loop on one wash water pump before the engine is started
    sim.valve('scrSea', 1); sim.valve('scrOvb', 1); sim.motor('scrp1', 'start'); sim.run(30); sim.set('egc.damper', 1, 'Scrubber damper: gas through scrubber');
    sim.run(20);
  },
  /** Manoeuvre out and run up to sea speed. */
  sea(sim, tg = 9) {
    const s = sim.s;
    for (const i of [5, 6, 7, 8]) { sim.bridge(i); sim.telegraph(i); until(sim, (x) => Math.abs(x.me.rpm - TELEGRAPH[i].rpm) < 2, 300); sim.run(60); }
    if (tg > 8) {
      // The engine was started on the diesel oil that filled the fuel loop; heavy fuel comes in as fast as
      // the engine consumes. At full power that is too fast for the fuel pumps (more than 2 °C a minute):
      // FULL is held until three quarters of the loop is heavy fuel and the viscosity controller has it.
      until(sim, (x) => x.fo.eng.x < 0.25 && Math.abs(x.fo.viscMeas - x.ctl.visc.sp) < 1.5, 12000, 5);
      sim.bridge(9); sim.telegraph(9); until(sim, (x) => x.me.rpm > TELEGRAPH[9].rpm - 1, 3600, 5);
    }
    sim.set('env.deckLoad', 0.2, null);
    sim.motor('sgp2', 'stop'); sim.motor('sgp2', 'stby');
    sim.set('el.pms.minGens', 1, 'PMS minimum generators');
    sim.valve('sewOvbV', 1, 'Sewage plant overboard discharge valve');
    sim.run(270);                                 // the scrubber has been in service since stand-by
  },
};

/** The second ship: the same auxiliary plant, its own engines, clutches, gear and propeller. */
export const STAGES_MS = {
  ...STAGES,
  /** Auxiliaries of the engines: pre-lubrication (automatic), preheating, oil purifier, stern tube, fuel circulation. */
  auxiliaries(sim) {
    sim.motor('php', 'start'); sim.valve('stmPre', 1);
    sim.motor('lopur', 'start'); sim.valve('msPur', 1, 'LO purifier on the sump of main engine');
    sim.motor('stlo', 'start');
    sim.motor('fsp1', 'start'); sim.motor('fsp2', 'stby'); sim.motor('fcp1', 'start'); sim.motor('fcp2', 'stby');
    until(sim, (x) => x.air.p1 > 28 && x.air.p2 > 28, 7200, 5);
    until(sim, (x) => x.fo.serv.t > 86, 30000, 10);
    sim.set('fo.sel', 0, 'FO change-over valve to HFO');
    until(sim, (x) => x.ms.a.every((a) => a.tHt > 58 && a.tIn > 45), 30000, 10);
  },
  /** Stand-by: second generator, steering gear, pitch hydraulics, both engines ready to be started, clutches open. */
  standby(sim) {
    sim.set('el.pms.minGens', 2, 'PMS minimum generators');
    until(sim, (x) => x.el.gen.filter((g) => g.cb).length >= 2, 120);
    sim.motor('sgp1', 'start'); sim.motor('sgp2', 'start');
    sim.motor('cph1', 'start'); sim.motor('cph2', 'stby');
    for (const id of ['mls1', 'mls2', 'mht1', 'mht2']) sim.motor(id, 'stby');
    sim.valve('meStartV', 1); sim.valve('meCtlAir', 1);
    sim.motor('egc1', 'start'); sim.motor('egc2', 'stby');
    sim.set('env.inPort', 0, null); sim.set('env.deckLoad', 0.6, null);
    sim.valve('scrSea', 1); sim.valve('scrOvb', 1); sim.motor('scrp1', 'start'); sim.run(30); sim.set('egc.damper', 1, 'Scrubber damper: gas through scrubber');
    sim.run(20);
  },
  /** One engine started, run for a moment without load and clutched in. */
  engine(sim, k) {
    const s = sim.s, i = k - 1, no = sim.act('propulsion', 'start', k, `ME${k} START`); if (no) return no;
    if (until(sim, (x) => x.ms.c.e[i].ph === 'run' && x.ms.c.e[i].t > 15, 90) < 0) return s.ms.c.e[i].fail || 'not started';
    const ni = sim.act('propulsion', 'in', k, `Clutch ${k} IN`); if (ni) return ni;
    return until(sim, (x) => x.ms.g.cl[i].lock && !x.ms.c.e[i].seq, 60) < 0 ? s.ms.c.e[i].fail || 'not clutched in' : '';
  },
  /** Both engines on the shaft, manoeuvre out and run up to sea speed. */
  sea(sim, tg = 9) {
    for (const k of [1, 2]) { const no = STAGES_MS.engine(sim, k); if (no) throw new Error(`main engine ${k}: ${no}`); }
    sim.motor('scrp2', 'start');                                                                                // more fuel for the same gas than the first ship: both wash water pumps, or the discharge is too acid
    for (const i of [5, 6, 7, 8]) { sim.bridge(i); sim.telegraph(i); until(sim, (x) => Math.abs(x.ms.cpp.pct - x.ms.c.pOrd) < 2 && Math.abs(x.me.rpm - x.ms.c.nOrd) < 2, 300); sim.run(60); }
    if (tg > 8) {
      until(sim, (x) => x.fo.eng.x < 0.25 && Math.abs(x.fo.viscMeas - x.ctl.visc.sp) < 1.5, 12000, 5);          // as on the first ship: FULL until the fuel loop is heavy fuel
      sim.bridge(9); sim.telegraph(9); until(sim, (x) => x.me.rpm > 119 && x.ms.cpp.pct > 92, 3600, 5);
    }
    sim.set('env.deckLoad', 0.2, null);
    sim.motor('sgp2', 'stop'); sim.motor('sgp2', 'stby');
    sim.set('el.pms.minGens', 1, 'PMS minimum generators');
    sim.valve('sewOvbV', 1, 'Sewage plant overboard discharge valve');
    sim.run(270);
  },
};
/** The stages of the ship of this state. */
export const stagesOf = (s) => (shipOf(s) === 'ms' ? STAGES_MS : STAGES);
