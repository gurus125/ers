// Engine control system (ECS) of the electronically controlled main engine: its controllers and their
// redundancy, the control network and operating panels, and the two power supplies with battery back-up.
//
//  Published by the engine maker (project guide, section 16.01 "Control system layout, control units and
//  interfaces"; paraphrased):
//   - design requirement: no single failure related to the system may cause the engine to stop; in most cases
//     a single failure does not affect the power available, or only partly, through a slow-down;
//   - any controller can be replaced without stopping the engine, which returns to normal operation at once;
//   - two main operating panels (MOP-A, MOP-B) in the control room, one the back-up of the other;
//   - two engine control units (ECU) in parallel doing the same tasks, one the hot stand-by of the other: speed
//     governor, start/stop sequences, timing of fuel injection, exhaust valve and starting valves, the running
//     modes, the supervision of the auxiliary functions handled by the ACUs; on a failure the other takes over
//     without interruption;
//   - one cylinder control unit (CCU) per cylinder for the injection, exhaust valve and starting air valve of its
//     cylinder; on a CCU failure that cylinder alone is cut out of operation automatically;
//   - the auxiliary equipment (auxiliary blowers, the electrically and engine-driven pumps of the hydraulic power
//     supply, the scavenge air control) divided among the auxiliary control units (ACU) so that the failure of one
//     leaves enough to keep the engine in operation;
//   - the engine interface control unit (EICU) is the interface to the surrounding systems (bridge control,
//     alarm and safety systems);
//   - the panels reach the controllers over a redundant Ethernet control network;
//   - two separate 24 V DC power supplies A and B with battery back-up (UPS), floating, for the ECS alone, each
//     with alarms "AC power", "UPS on battery" and "batteries not available (fuse)";
//   - the local operating panel (LOP) on the engine gives the basic functions: start, stop, speed, reversing.
//
//  The simulator's own design, chosen to be consistent with those statements: the batteries carry a supply for
//  30 min (a usual UPS sizing), recharged in three hours; after a loss of both supplies the controllers need a
//  minute to come up again; the auxiliaries are divided among four ACUs as listed in ECS.acu; a failed ACU leaves
//  its blower and start-up pump unstarted and its engine-driven pump on zero stroke (like the swash-plate failure
//  of hps.js); with both interface units failed the bridge control is lost and the control room takes the engine
//  at the same order; the operating panels need one network and a healthy panel PC; the local panel needs only a
//  live engine control unit.
import { sat01, nth } from '../core/util.js';

export const ECS = {
  z: 6,
  battMin: 30, chargeMin: 180, reboot: 60, warm: 120,
  vFloat: 27.2, vBatt: 25.4, vEnd: 21.0, socLow: 0.2,
  acu: [
    { blw: 'blw1', hsp: 'hsp1', pump: 0, text: 'auxiliary blower 1, start-up pump 1, engine-driven pump 1' },
    { blw: 'blw2', hsp: 'hsp2', pump: 1, text: 'auxiliary blower 2, start-up pump 2, engine-driven pump 2' },
    { pump: 2, text: 'engine-driven pump 3, scavenge air control' },
    { egb: 1, text: 'exhaust gas bypass valve (liner cooling control not applied)' },
  ],
  acIn: ['main switchboard 220 V', 'emergency switchboard 220 V'],
};
export const AB = ['A', 'B'];

export function initEcs(s) {
  s.ecs = {
    ecu: [{ ok: 1 }, { ok: 1 }], act: 0, pAct: 0, nCo: 0,
    ccu: Array.from({ length: ECS.z }, () => ({ ok: 1, cut: 0, warm: 0 })),
    acu: Array.from({ length: 4 }, () => ({ ok: 1 })),
    eicu: [{ ok: 1 }, { ok: 1 }], net: [{ ok: 1 }, { ok: 1 }], mop: [{ ok: 1 }, { ok: 1 }], mopSel: 0,
    ps: [0, 1].map(() => ({ sw: 1, ac: 1, batt: 1, soc: 1, onBatt: 0, out: 1, v: ECS.vFloat, tBatt: 0 })),
    power: 1, boot: 0, alive: 1, mopOk: 1, bridgeOk: 1, lopOk: 1, dead: 0,
  };
}
export function upgradeEcs(s) { if (!s.ecs) initEcs(s); }

/** Auxiliary control unit i available (a plant without the system: yes). */
export const acuOk = (s, i) => !s.ecs || !!s.ecs.acu[i].ok;

const PS_AC = ['ecs_ps1ac', 'ecs_ps2ac'], PS_BATT = ['ecs_ps1batt', 'ecs_ps2batt'];
export function stepEcs(s, dt, log) {
  const e = s.ecs, f = s.f, mec = s.mec, me = s.me, m = s.m;
  // ---- power supplies A and B: AC input through a UPS with batteries; both outputs feed every controller ----
  for (let i = 0; i < 2; i++) {
    const p = e.ps[i], k = i + 1, src = i === 0 ? s.el.bus.live : s.el.esb.live;
    p.ac = src && p.sw && !f[PS_AC[i]] ? 1 : 0;
    p.batt = f[PS_BATT[i]] ? 0 : 1;
    if (p.ac) { p.soc = Math.min(1, p.soc + dt / (ECS.chargeMin * 60)); p.onBatt = 0; p.out = 1; p.v = ECS.vFloat; p.tBatt = 0; }
    else if (p.batt && p.soc > 0) { p.soc = Math.max(0, p.soc - dt / (ECS.battMin * 60)); p.onBatt = 1; p.out = 1; p.v = ECS.vEnd + (ECS.vBatt - ECS.vEnd) * sat01(p.soc / 0.25); p.tBatt += dt; }
    else { p.onBatt = 0; p.out = 0; p.v = 0; }
  }
  const power = e.ps[0].out || e.ps[1].out ? 1 : 0;
  if (!power) { if (e.power) log('ME control system: both power supplies lost - the control system is dead', 'alarm'); e.boot = ECS.reboot; }
  else if (e.boot > 0) { e.boot = Math.max(0, e.boot - dt); if (e.boot === 0) log('ME control system: controllers up again after the loss of power', 'info'); }
  e.power = power;
  const up = power && e.boot <= 0;
  e.dead = up ? 0 : 1;
  // ---- the controllers ----
  for (let i = 0; i < 2; i++) {
    e.ecu[i].ok = up && !f[nth('ecs_ecu', i + 1)] ? 1 : 0;
    e.eicu[i].ok = up && !f[nth('ecs_eicu', i + 1)] ? 1 : 0;
    e.net[i].ok = up && !f[nth('ecs_net', i + 1)] ? 1 : 0;
    e.mop[i].ok = up && !f[nth('ecs_mop', i + 1)] ? 1 : 0;
  }
  for (let i = 0; i < ECS.z; i++) e.ccu[i].ok = up && !f[nth('ecs_ccu', i + 1)] ? 1 : 0;
  for (let i = 0; i < 4; i++) e.acu[i].ok = up && !f[nth('ecs_acu', i + 1)] ? 1 : 0;
  // the engine control unit in control: the hot stand-by takes over without interruption
  if (!e.ecu[e.act].ok && e.ecu[1 - e.act].ok) { e.act = 1 - e.act; log(`ME control system: engine control unit ${AB[1 - e.act]} failed - unit ${AB[e.act]} in control without interruption`, 'alarm'); }
  if (e.act !== e.pAct) { e.nCo++; e.pAct = e.act; }
  const alive = e.ecu[0].ok || e.ecu[1].ok ? 1 : 0;
  if (e.alive && !alive && up) log('ME control system: both engine control units failed - no injection, no exhaust valve actuation', 'alarm');
  e.alive = alive;
  // a failed cylinder control unit: its cylinder is cut out by the system, back in operation when the unit is replaced
  for (let i = 0; i < ECS.z; i++) {
    const c = e.ccu[i], fail = up && !!f[nth('ecs_ccu', i + 1)];
    if (fail) { if (!me.cyl[i].cut) { me.cyl[i].cut = 1; c.cut = 1; log(`ME control system: cylinder control unit ${i + 1} failed - cylinder ${i + 1} cut out`, 'alarm'); } }
    else if (c.cut && c.ok) { me.cyl[i].cut = 0; c.cut = 0; c.warm = ECS.warm; log(`ME control system: cylinder ${i + 1} back in operation`, 'info'); }
    if (c.warm > 0) c.warm = Math.max(0, c.warm - dt);                                            // the exhaust deviation alarm leaves it alone while it warms up
  }
  // auxiliary control units: the blower and start-up pump of a failed unit are not started by the system
  for (let i = 0; i < 2; i++) if (!e.acu[i].ok) { const a = ECS.acu[i]; if (m[a.blw]) m[a.blw].cmd = 0; if (m[a.hsp]) m[a.hsp].cmd = 0; }
  // interface units: with both failed the bridge control is lost; the control room takes the engine at the same order
  e.bridgeOk = e.eicu[0].ok || e.eicu[1].ok ? 1 : 0;
  if (!e.bridgeOk && mec.loc === 'bridge') { mec.ecrTg = mec.bridgeOrder; mec.loc = 'ecr'; log('ME control system: both interface units failed - bridge control lost, control taken in the control room at the same order', 'alarm'); }
  // operating panels over the control network; the local panel needs only a live engine control unit
  e.mopOk = (e.net[0].ok || e.net[1].ok) && e.mop[e.mopSel].ok ? 1 : 0;
  e.lopOk = alive;
}

/** Manual change-over of the engine control unit in control; '' when done, else why not. */
export function ecuChangeOver(s) {
  const e = s.ecs, o = 1 - e.act;
  if (!e.ecu[o].ok) return `engine control unit ${AB[o]} is not healthy`;
  e.act = o; return '';
}
/** Why a shut-down or a start block stands against the system, '' when none. */
export const ecsBlock = (s) => (!s.ecs ? '' : !s.ecs.power ? 'Engine control system without power' : s.ecs.boot > 0 ? 'Engine control system starting up' : !s.ecs.alive ? 'Engine control system: no engine control unit' : '');
