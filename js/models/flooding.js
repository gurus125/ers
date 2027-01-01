// Flooding of the engine room and damage control: the ingress through a burst sea water pipe, a hull damage
// or a destroyed stern tube seal by the head of water above it, the water level against the equipment, the
// pumps that can take it out - the emergency bilge suction through a main sea water pump, the ballast pumps on
// the bilge, the emergency fire pump outside the engine room - and their loss as their motors go under, the
// main engine and the generators flooded, the sinkage and trim by the stern, the free surface of the flooded
// space eating the metacentric height, the watertight door to the steering gear room, and the repairs.
//
//  Published (paraphrased, cited in the reference data): the bilge pumping rules of SOLAS chapter II-1
//  regulation 35-1 as the public rule texts give them - the bilge main sized by d = 25 + 1.68 sqrt(L (B + D))
//  mm and each power bilge pump able to pump 5.75 d^2 / 1000 m3/h, at least two power pumps, ballast,
//  sanitary and general service pumps counting as bilge pumps, and in the machinery space of a ship with
//  one such space a direct emergency bilge suction from the largest sea water pump; watertight doors to be
//  kept closed at sea (SOLAS II-1 regulation 22); MARPOL Annex I regulation 4.1 - a discharge necessary for
//  the safety of the ship is no breach of the discharge rules (recorded in the oil record book).
//  The simulator's own: the engine room's floor areas and permeabilities, the heights of the equipment, the
//  openings and their discharge coefficient, the pump capacities (the ballast pumps and the emergency bilge
//  suction near the rule's figure for this ship, the emergency fire pump outside the space), the free
//  surface moments, the metacentric heights, the shoring, the times.
//
//  Ingress through an opening of area A at height z_o:   Q = C_d A sqrt(2 g h),  h = waterline - max(z_o, z_w),
//  the waterline rising with the sinkage m / (100 TPC); the level z_w from the flood volume through the
//  floor areas and permeabilities of the levels; the free surface moment i of the flooded level takes
//  i / nabla off the metacentric height: GM = GM_0 - rho i / Delta; the trim from the flood mass at the
//  engine room's position. Motors go under 1.4 m above the tank top, switchboard and generators at the generator flat.
//  The steering gear room lies above the rudder, its floor 10 m above the keel and thus a little under the loaded waterline.
//  Its own danger is the packing at the top of the rudder trunk: the sea stands above it when the ship is laden or her stern
//  dips. The water there runs over the sill of the watertight door when that is open (a sharp-crested weir, drowned as
//  Villemonte gave it), through the drain to the aft bilge well when that is opened, or it rises to the motors of the pumps.
import { clamp } from '../core/util.js';
import { dockWater } from './dock.js';

export const FLD = {
  tankTop: 2.2, xER: -76,                                              // the floor plates above the keel [m]; the engine room's position from midship [m]
  levels: [{ z1: 7.0, A: 380, perm: 0.85, i: 8500 }, { z1: 10.0, A: 420, perm: 0.85, i: 56000 }, { z1: 16.0, A: 450, perm: 0.9, i: 60000 }],   // floor area [m2], permeability, free surface moment [m4]
  heights: { motors: 3.6, me: 3.2, msb: 7.5, gens: 7.6 },             // above the keel [m]
  open: { swpipe: { z: 2.6, A: 0.07 }, hull: { z: 4.0, A: 0.05 }, cd: 0.6 },   // full-severity areas [m2]
  stern: 40,                                                           // m3/h through a destroyed aft seal at full severity, the shaft turning
  pumps: { emerg: 250, ballast: 450, efp: 60 },                        // m3/h: the emergency bilge suction, each ballast pump on the bilge, the emergency fire pump
  gm0: { loaded: 2.2, ballast: 4.0 }, gmLoss: 0.5,                        // the alarm when the free surface has taken this much metacentric height [m]
  rule: { L: 175, B: 32, D: 18 },                                       // the ship's dimensions for the rule's bilge main
  sg: { z: 10.0, sill: 10.25, b: 0.95, A: 78, lost: 0.5, trunk: 10.1, gap: 0.004, drain: 0.005, x: 85, glandT: 600, glandEff: 0.85 },   // the steering gear room: floor and door sill [m above the keel], width of the door [m], floor [m2], its pumps lost at [m of water]; top of the rudder trunk [m], gap of a worn packing and bore of the drain [m2], from midship [m]; tightening the gland [s] and what it closes
  shoreT: 900, shoreEff: 0.8, isolateT: 120, isolateMax: 3.0,
  tpc: 52, mct: 650, light: 12000,
};
/** The rule's bilge main [mm] and the capacity of each power bilge pump [m3/h] (SOLAS II-1/35-1 as the public rule texts give it). */
export const ruleMain = () => 25 + 1.68 * Math.sqrt(FLD.rule.L * (FLD.rule.B + FLD.rule.D));
export const rulePump = () => (5.75 * ruleMain() ** 2) / 1000;

/** The water level above the keel [m] for a flood volume V [m3] above the tank top. */
export function levelOf(V) {
  let z = FLD.tankTop, left = V;
  for (const L of FLD.levels) { const cap = (L.z1 - z) * L.A * L.perm; if (left <= cap) return z + left / (L.A * L.perm); left -= cap; z = L.z1; }
  return z;
}
/** The flood volume [m3] at a level z. */
export function volumeAt(z) { let V = 0, z0 = FLD.tankTop; for (const L of FLD.levels) { if (z <= z0) break; V += (Math.min(z, L.z1) - z0) * L.A * L.perm; z0 = L.z1; } return V; }
const levelIndex = (z) => { let k = 0; for (let i = 0; i < FLD.levels.length; i++) if (z > (i ? FLD.levels[i - 1].z1 : FLD.tankTop)) k = i; return k; };
/** Ingress through an opening [m3/s] */
export const ingress = (A, zo, wl, zw) => { const h = wl - Math.max(zo, zw); return h > 0 ? FLD.open.cd * A * Math.sqrt(2 * 9.81 * h) : 0; };

/** Water outside over the top of the rudder trunk [m], the ship at rest. */
export const overTrunk = (s) => (s.dock && s.dock.in ? dockWater(s) : s.bal ? s.bal.dA : 11) - FLD.sg.trunk;

export function initFlooding(s) {
  s.fld = { z: FLD.tankTop, V: 0, mass: 0, qIn: 0, qOut: 0, qPipe: 0, qHull: 0, qStern: 0, wl: 11, sink: 0, dGM: 0, gm: 2.2, isolated: 0, isoT: 0, shored: 0, shoreT: 0,
    sealed: 0, wtd: 0, sgV: 0, sgZ: FLD.sg.z, sgLost: 0, qRud: 0, qSill: 0, qDrain: 0, gland: 0, glandT: 0, motorsLost: 0, meFlooded: 0, gensLost: 0, msbLost: 0, rising: 0, tRise: 0, peak: FLD.tankTop, capsize: 0, events: [], n: 0 };
  if (s.v) { s.v.balBilge = 0; s.v.efpBilge = 0; s.v.sgDrain = 0; }
}
export function upgradeFlooding(s) { if (!s.fld) initFlooding(s); if (s.v.balBilge === undefined) s.v.balBilge = 0; if (s.v.efpBilge === undefined) s.v.efpBilge = 0; if (s.v.sgDrain === undefined) s.v.sgDrain = 0; if (s.fld.gland === undefined) Object.assign(s.fld, { qRud: 0, qSill: 0, qDrain: 0, gland: 0, glandT: 0, sgZ: FLD.sg.z + s.fld.sgV / FLD.sg.A }); }

const note = (s, text, kind, log) => { const x = s.fld; x.events.push({ t: s.t, text }); if (x.events.length > 8) x.events.shift(); if (log) log(`FLOOD  ${text}`, kind); };

export function stepFlooding(s, dt, log) {
  const x = s.fld; if (!x) return;
  const f = s.f, m = s.m, v = s.v, b = s.blg, bal = s.bal;
  // the openings
  const inDock = !!(s.dock && s.dock.in), wl = inDock ? dockWater(s) : bal ? bal.draft : 11;                       // the hull model adds the sinkage to the draught; in a dock the water stands as high as the dock master lets it
  const aPipe = FLD.open.swpipe.A * clamp(f.fld_swpipe || 0, 0, 1) * (x.isolated ? 0 : 1);
  const aHull = FLD.open.hull.A * clamp(f.fld_hull || 0, 0, 1) * (x.shored ? 1 - FLD.shoreEff : 1);
  x.qPipe = ingress(aPipe, FLD.open.swpipe.z, wl, x.z) * 3600;
  x.qHull = ingress(aHull, FLD.open.hull.z, wl, x.z) * 3600;
  x.qStern = FLD.stern * clamp(f.fld_stern || 0, 0, 1) * (x.sealed ? 0 : 1) * (Math.abs(s.me.rpm) > 1 ? 1 : 0.25) * (wl > 3.5 ? 1 : 0);
  x.qIn = x.qPipe + x.qHull + x.qStern;
  // the pumps: lost when their motors are under water
  x.motorsLost = x.z > FLD.heights.motors ? 1 : 0;
  const alive = x.motorsLost ? 0 : 1;
  const emerg = v.blgEmerg && (m.swp1.on || m.swp2.on) && alive ? FLD.pumps.emerg : 0;
  const ball = v.balBilge && v.balOvb && alive ? ((m.bap1.on ? 1 : 0) + (m.bap2.on ? 1 : 0)) * FLD.pumps.ballast : 0;
  const efp = v.efpBilge && m.efp.on ? FLD.pumps.efp : 0;
  x.qOut = x.V > 0 ? emerg + ball + efp : 0;
  // the balance: the bilge model's flood volume is the engine room's water above the tank top
  const dV = ((x.qIn - x.qOut) / 3600) * dt;
  b.flood = Math.max(0, (b.flood || 0) + dV); x.V = b.flood; x.z = levelOf(x.V); x.mass = (x.V + x.sgV) * 1.025;
  x.sink = x.mass / (100 * FLD.tpc);
  // the motors under water stop; the engine and the generators go
  if (x.motorsLost) for (const id of ['swp1', 'swp2', 'bap1', 'bap2', 'lop1', 'lop2', 'fp1', 'fp2', 'blgp', ...(s.ms ? ['mls1', 'mls2', 'mpl1', 'mpl2', 'mht1', 'mht2', 'glp', 'cph1', 'cph2'] : [])]) if (m[id] && (m[id].on || m[id].cmd)) { m[id].cmd = 0; m[id].stby = 0; }
  if (x.z > FLD.heights.me && !x.meFlooded) { x.meFlooded = 1; note(s, s.ms ? 'water at the crankcase doors of the main engines: both engines shut down' : 'water at the main engine crankcase doors: the engine shut down', 'alarm', log); }
  if (x.z < FLD.heights.me - 0.3) x.meFlooded = 0;
  if (x.z > FLD.heights.gens && !x.gensLost) { x.gensLost = 1; s.el.gen.forEach((g) => { if (g.phase !== 'stop') { g.trip = 'Flooded'; g.cb = 0; g.phase = 'trip'; } }); note(s, 'water at the generator flat: the generators tripped - black-out, the emergency generator alone', 'alarm', log); }
  if (x.gensLost) s.el.gen.forEach((g) => { if (g.phase !== 'stop' && g.phase !== 'trip') { g.trip = 'Flooded'; g.phase = 'trip'; } g.cb = 0; });   // nothing restarts a generator under water
  if (x.z < FLD.heights.gens - 0.5) x.gensLost = 0;
  if (x.z > FLD.heights.msb && !x.msbLost) { x.msbLost = 1; note(s, 'water at the main switchboard: every breaker opened - black-out', 'alarm', log); }
  if (x.msbLost) { for (const g of s.el.gen) if (g.cb) { g.cb = 0; g.trip = g.trip || 'Switchboard under water'; } for (const y of [s.el.shore, s.el.sg, s.el.tg, s.bs]) if (y && y.cb) y.cb = 0; }
  if (x.z < FLD.heights.msb - 0.5) x.msbLost = 0;
  // the steering gear room: the packing of the rudder trunk, the sill of the watertight door, the drain
  const G = FLD.sg; if (f.fld_wtd > 0) x.wtd = 1;
  const lev = G.z + x.sgV / G.A, zo = (inDock ? wl : bal ? bal.dA : 11) + (s.sk && !inDock ? G.x * Math.sin(((s.sk.pitchNow || 0) * Math.PI) / 180) : 0), hd = Math.max(zo, G.trunk) - Math.max(lev, G.trunk);
  const gap = G.gap * clamp(f.fld_rudder || 0, 0, 1) * (x.gland ? 1 - G.glandEff : 1);
  x.qRud = 3600 * Math.sign(hd) * FLD.open.cd * gap * Math.sqrt(2 * 9.81 * Math.abs(hd));
  let qs = x.wtd ? overSill(lev - G.sill, x.z - G.sill, G.b) : 0; { const A2 = FLD.levels[levelIndex(x.z)].A * FLD.levels[levelIndex(x.z)].perm, m1 = (0.5 * Math.abs(Math.max(lev, G.sill) - Math.max(x.z, G.sill))) / (1 / G.A + 1 / A2) / dt; qs = clamp(qs, -m1, m1); }   // not more than half of what evens the levels out
  const qd = v.sgDrain && lev > G.z + 1e-3 ? Math.min(FLD.open.cd * G.drain * Math.sqrt(2 * 9.81 * (lev - G.z)), x.sgV / dt) : 0;
  x.sgV = Math.max(0, x.sgV + (x.qRud / 3600 - qs - qd) * dt); x.qSill = qs * 3600; x.qDrain = qd * 3600; b.wAftS += qd * dt;
  if (qs > 0) b.wAftS += qs * dt; else if (qs < 0) { b.flood = Math.max(0, b.flood + qs * dt); x.V = b.flood; x.z = levelOf(x.V); }
  x.sgZ = G.z + x.sgV / G.A;
  if (x.sgV / FLD.sg.A > FLD.sg.lost && !x.sgLost) { x.sgLost = 1; for (const id of ['sgp1', 'sgp2']) if (m[id]) { m[id].cmd = 0; m[id].stby = 0; } note(s, 'the motors of the steering gear pumps under water: steering lost', 'alarm', log); }
  if (x.sgV < 1) x.sgLost = 0;
  if (x.sgLost) for (const id of ['sgp1', 'sgp2']) if (m[id] && (m[id].on || m[id].cmd)) { m[id].cmd = 0; }
  // stability: the free surface of the flooded level
  const disp = bal ? FLD.light + (bal.cargo || 0) * 46000 + x.mass + 2000 : 60000, nabla = disp / 1.025;
  const gm0 = bal && bal.cargo > 0.5 ? FLD.gm0.loaded : FLD.gm0.ballast;
  x.dGM = x.V > 1 ? FLD.levels[levelIndex(x.z)].i / nabla : 0;
  x.gm = gm0 - x.dGM;
  if (x.gm < 0 && !x.capsize) { x.capsize = 1; note(s, 'the free surface of the flooded engine room has taken the whole metacentric height: the ship lolls over - ABANDON SHIP', 'alarm', log); }
  if (x.gm > 0.2) x.capsize = 0;
  // the state for the alarms and the record
  x.rising = x.V > 2 && x.qIn > x.qOut + 1 ? 1 : 0;
  x.tRise = x.rising ? x.tRise + dt : 0;
  x.peak = Math.max(x.peak, x.z);
  if (x.isoT > 0) { x.isoT -= dt; if (x.isoT <= 0) { x.isolated = 1; m.swp1.cmd = 0; note(s, 'the burst sea water line isolated: its valves shut, No.1 main sea water pump out of service', 'event', log); } }
  if (x.glandT > 0) { x.glandT -= dt; if (x.glandT <= 0) { x.gland = 1; note(s, 'the gland of the rudder trunk tightened: only a trickle is left', 'event', log); } }
  if (x.shoreT > 0) { x.shoreT -= dt; if (x.shoreT <= 0) { x.shored = 1; note(s, 'collision mat and shoring on the hull damage: the ingress cut by four fifths', 'event', log); } }
}

/** Damage control actions. Returns '' or the reason of a refusal. */
export function floodingAction(s, op, arg, log) {
  const x = s.fld; if (!x) return 'no model';
  switch (op) {
    case 'isolate': if (!(s.f.fld_swpipe > 0)) return 'no burst sea water line'; if (x.isolated || x.isoT > 0) return 'the line is being isolated'; if (x.z > FLD.isolateMax) return 'the valves are under water: divers only'; x.isoT = FLD.isolateT; return '';
    case 'shore': if (!(s.f.fld_hull > 0)) return 'no hull damage'; if (x.shored || x.shoreT > 0) return 'the damage control party is on it'; if (x.z > FLD.open.hull.z + 1.5) return 'the damage is too deep under the water inside: pump down first'; x.shoreT = FLD.shoreT; return '';
    case 'seal': if (!(s.f.fld_stern > 0)) return 'the stern tube seal is sound'; if (Math.abs(s.me.rpm) > 0.5) return 'stop the shaft first'; x.sealed = 1; return '';
    case 'wtd': if (arg && s.f.fld_wtd > 0) return 'the door is jammed'; if (!arg && s.f.fld_wtd > 0) return 'the door is jammed open'; x.wtd = arg ? 1 : 0; return '';
    case 'gland': if (!(s.f.fld_rudder > 0)) return 'the packing of the rudder trunk is tight'; if (x.gland || x.glandT > 0) return 'the gland is being tightened'; if (x.sgV / FLD.sg.A > 0.6) return 'the water stands too high over the gland: drain the room first'; x.glandT = FLD.sg.glandT; return '';
    case 'drain': s.v.sgDrain = arg ? 1 : 0; return '';
    case 'emerg': s.v.blgEmerg = arg ? 1 : 0; return '';
    case 'balbilge': s.v.balBilge = arg ? 1 : 0; return '';
    case 'efpbilge': s.v.efpBilge = arg ? 1 : 0; return '';
    default: return 'no such action';
  }
}
/** The burst pipe renewed. */
export function pipeRenewed(s) { if (s.fld) { s.fld.isolated = 0; s.fld.isoT = 0; } }
/** The hull damage repaired (cement box) / the aft seal renewed. */
export function hullRepaired(s) { if (s.fld) { s.fld.shored = 0; s.fld.shoreT = 0; } }
export function sealRenewed(s) { if (s.fld) s.fld.sealed = 0; }
/** The packing of the rudder trunk renewed. */
export function trunkRepacked(s) { if (s.fld) { s.fld.gland = 0; s.fld.glandT = 0; } }
/** Flow over the sill of a door [m3/s] with the water h1 and h2 above it on the two sides, + from side 1 to side 2. */
export const overSill = (h1, h2, b) => { const a = Math.max(h1, h2, 0), c = Math.max(Math.min(h1, h2), 0); return a > 1e-4 ? Math.sign(h1 - h2) * 1.84 * b * a ** 1.5 * Math.max(0, 1 - (c / a) ** 1.5) ** 0.385 : 0; };
export const floodedBelow = (s, z) => !s.fld || s.fld.z < z;
