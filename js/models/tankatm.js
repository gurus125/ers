// Cargo tank atmosphere: inerting, purging and gas-freeing of each cargo tank - two zones (the gas entering at the top
// and the atmosphere it pushes down), the inert gas from the deck main through the tank's inlet with the outlet by the
// purge pipe at the bottom (displacement) or by the riser at the top (dilution), the portable fans with air, the
// hydrocarbon vapour the residue gives off, the flammable envelope on the oxygen-hydrocarbon diagram and the dilution
// line to air, the portable instruments (oxygen meter, tankscope for hydrocarbon in an inerted atmosphere, explosimeter
// for a gas-free one and what it reads where it should not be used), the ullage ports, the recorder, the plant room.
//
//  Published (paraphrased, cited in the reference data): FSS Code chapter 15 as replaced by MSC.367(93) - 2.2.1.2: the
//  system capable of inerting empty tanks and keeping any part of the tank at not more than 8 % oxygen by volume at a
//  positive pressure (.1), of keeping air out except when a tank is to be gas-freed (.2), of purging empty tanks of
//  hydrocarbon vapour so that the gas-freeing that follows never creates a flammable atmosphere in the tank (.3), of
//  delivering at least 125 % of the ship's maximum discharge rate (.4) with not more than 5 % oxygen (.5); 2.2.2.4:
//  gas above 5 % oxygen vented automatically; 2.2.2.5: blowers used for gas-freeing have blanking arrangements on their
//  air inlets; 2.2.4.2: the pressure of the main and the oxygen content continuously indicated and recorded while gas
//  is supplied, 2.2.4.4 a pressure meter on the bridge and an oxygen meter in the machinery control room; 2.2.4.5.1
//  alarms at oxygen above 5 %, pressure below 100 mm water gauge, high pressure; 2.2.4.5.3 an independent alarm or
//  the cargo pumps stopped at a lower pressure; 2.2.4.5.4 two oxygen sensors in the inert gas plant space alarming
//  below 19 %. MSC/Circ.387 (revised section 5.5 of the inert gas guidelines): closed ullaging, tanks opened for
//  manual gauging or sampling only before or after a transfer, a minimum of small openings for as short a time as
//  necessary, re-pressurised immediately, oxygen and pressure continuously recorded during the transfer.
//  Industry practice (ISGOTT, not reproduced; the simulator's own figures): purge until the hydrocarbon content is
//  below 2 % by volume before gas-freeing so that the dilution with air passes under the flammable envelope; test
//  at several levels; the explosimeter (catalytic) is for gas-free atmospheres only - in an inerted or over-rich
//  atmosphere it reads low; the tankscope (non-catalytic) reads per cent by volume whatever the oxygen.
//  The simulator's own: the two-zone model and its mixing, the vapour the residue gives off, the envelope's shape,
//  the fans, the instruments' errors.
import { clamp, sat01 } from '../core/util.js';
import { CH } from './cargohyd.js';
import { CW } from './cow.js';

export const TA = {
  lfl: 1.0, ufl: 10, o2Lim: 11, nose: 2.3,            // % by volume: the flammable range in air, the limiting oxygen and the envelope's nose (petroleum gas, typical)
  purgeTo: 2.0,                                        // % by volume of hydrocarbon to purge to before gas-freeing (industry practice)
  ig: { co2: 13, ventCap: 4000 },                      // CO2 in the flue gas; the purge pipe / riser capacity [m³/h] at full opening
  mix: { purge: 0.12, riser: 2.5, fansPurge: 0.12, fansHatch: 2.5, natural: 0.02 },   // the exchange between the zones as a share of the flow; natural mixing per hour
  fan: { q: 7000, n: 2 },                              // portable fans [m³/h each]
  fullAt: 0.05,                                        // a tank with more than this share of its capacity holds cargo: the ullage space saturates
  evap: { eqFull: 40, eqRes: [3, 15], e0: [1.5, 60], inv: [12, 1500], rinse: 0.5 },   // the vapour source: equilibrium %, m³/h and inventory m³ for a washed / unwashed tank
  air: { o2: 20.9, co2: 0.04 },
  entry: { o2: 20.8, lfl: 1 },                         // gas-free for entry (ese.js uses the same)
  port: { q: 120 },                                    // air through an open ullage port [m³/h]
  room: { o2Alarm: 19, leak: 1.2, vent: 1 / 900 },     // the plant space: oxygen alarm; % per minute lost with a leak; the ventilation's time constant
  rec: { every: 300, keep: 288 },
  levels: ['top', 'middle', 'bottom'], depth: [0.1, 0.5, 0.9],
};
const Z = (o2, co2, hc) => ({ o2, co2, hc });
export const lflOf = (o2) => (o2 <= TA.o2Lim ? Infinity : TA.lfl + (TA.nose - TA.lfl) * Math.pow((TA.air.o2 - o2) / (TA.air.o2 - TA.o2Lim), 1.5));
export const uflOf = (o2) => (o2 <= TA.o2Lim ? -Infinity : TA.nose + (TA.ufl - TA.nose) * (1 - Math.pow((TA.air.o2 - o2) / (TA.air.o2 - TA.o2Lim), 0.4)));
export const flammable = (o2, hc) => o2 > TA.o2Lim && hc >= lflOf(o2) && hc <= uflOf(o2);
/** Does the straight dilution line from (o2, hc) to air pass through the flammable envelope? */
export const dilutionSafe = (o2, hc) => { for (let k = 0; k <= 40; k++) { const f = k / 40, o = o2 + (TA.air.o2 - o2) * f, h = hc * (1 - f); if (flammable(o, h)) return false; } return true; };

const tankVals = (v) => Object.fromEntries(CH.tanks.map((t) => [t.id, typeof v === 'function' ? v(t) : v]));
const newTank = () => ({ a: Z(3.5, 13, 20), b: Z(3.5, 13, 20), va: 1, igv: 1, out: 'closed', purge: 1, fans: 0, port: 0, inv: 0, q: 0, qIn: 0, qOut: 0, src: 0, flam: 0, tFlam: 0, fanEarly: 0, mainAir: 0, stage: 'inerted', log: [], nScope: 0, nExplo: 0, nO2: 0 });

export function initTankAtm(s) {
  s.ta = { tanks: tankVals(newTank), sel: '2p', rec: [], recT: 0, roomO2: 20.9, badExplo: 0, portOpen: 0, qVent: 0, events: [] };
  for (const t of CH.tanks) { const x = s.ta.tanks[t.id]; x.inv = TA.evap.inv[1]; }
}
export function upgradeTankAtm(s) { if (!s.ta) initTankAtm(s); }
const note = (s, text, kind, log) => { const x = s.ta; x.events.push({ t: s.t, text }); if (x.events.length > 10) x.events.shift(); if (log) log(`Tank atmosphere: ${text}`, kind); };
/** The atmosphere at a level (0 top, 1 middle, 2 bottom) of a tank, as a true instrument would see it. */
export function sample(s, id, level) {
  const x = s.ta.tanks[id], d = TA.depth[clamp(level, 0, 2)], z = d < x.va ? x.a : x.b;
  const lfl = z.o2 > TA.o2Lim ? (z.hc / TA.lfl) * 100 : (z.hc / TA.lfl) * 100;         // the true share of the lower flammable limit by volume
  return { o2: z.o2, co2: z.co2, hc: z.hc, lfl, flam: flammable(z.o2, z.hc) };
}
export const purged = (s, id) => [0, 1, 2].every((k) => sample(s, id, k).hc <= TA.purgeTo);
export const gasFree = (s, id) => [0, 1, 2].every((k) => { const r = sample(s, id, k); return r.o2 >= TA.entry.o2 && r.lfl < TA.entry.lfl; });
export const inerted = (s, id) => [0, 1, 2].every((k) => sample(s, id, k).o2 <= 8);
/** What a portable instrument reads at a level: 'o2' (oxygen meter), 'scope' (tankscope, % by volume), 'explo' (explosimeter, % LFL). */
export function reading(s, id, level, inst) {
  const r = sample(s, id, level), f = s.f;
  if (inst === 'o2') return +(r.o2 + 4 * (f.ta_o2cell || 0)).toFixed(1);
  if (inst === 'scope') return +(r.hc * (1 - 0.5 * (f.ta_scope || 0))).toFixed(2);
  // the catalytic sensor needs oxygen and burns the gas: in an inerted atmosphere it reads low; above the upper limit it falls back
  const o2f = sat01((r.o2 - 8) / 8), raw = Math.min(100, r.lfl);
  const rich = r.hc > TA.ufl ? Math.max(0, 1 - (r.hc - TA.ufl) / 6) : 1;
  return +(raw * o2f * rich).toFixed(1);
}

function stepZones(x, V, qIn, cin, mix, dt) {
  // the gas entering at the top forms zone A; it entrains mix·dV of the old atmosphere (zone B), which otherwise leaves
  // from the bottom; once B is gone the tank is one zone and the flow dilutes it
  const keys = ['o2', 'co2', 'hc'], dV = (qIn / 3600) * dt;
  let VA = x.va * V, VB = V - VA;
  if (dV > 0) {
    const last = x.cin || x.a;                                               // the first inflow is compared with what is in the tank
    if ((Math.abs(cin.o2 - last.o2) > 3 || Math.abs(cin.hc - last.hc) > 1.5) && VA > 0.02 * V) {
      // a different gas arrives: what is in the tank becomes the atmosphere to be pushed down, the new gas forms its own zone
      for (const k of keys) x.b[k] = (x.a[k] * VA + x.b[k] * VB) / V;
      VA = 0; VB = V; x.front = (x.front || 0) + 1;
    }
    x.cin = { o2: cin.o2, co2: cin.co2, hc: cin.hc };
    if (VB > 0) {
      const out = Math.min(dV, VB), ent = Math.min(mix * dV, VB - out), add = dV + ent;
      for (const k of keys) x.a[k] = (x.a[k] * VA + cin[k] * dV + x.b[k] * ent) / (VA + add);
      VA += add; VB -= out + ent;
      if (VB <= 1) { VA = V; VB = 0; }
    } else {
      for (const k of keys) x.a[k] = (x.a[k] * V + cin[k] * dV) / (V + dV);
      VA = V; VB = 0;
    }
  }
  // natural mixing between the zones
  if (VB > 0 && VA > 0) { const exn = Math.min((TA.mix.natural / 3600) * V * dt, VA, VB); for (const k of keys) { const a = x.a[k], b = x.b[k]; x.a[k] = a + ((b - a) * exn) / VA; x.b[k] = b + ((a - b) * exn) / VB; } }
  x.va = clamp(VA / V, 0, 1);
  if (x.va >= 1) Object.assign(x.b, x.a);
}

export function stepTankAtm(s, dt, log) {
  const ta = s.ta, g = s.igg, c = s.chy, f = s.f; if (!ta || !g || !c) return;
  const igAvail = g.state === 'run' && g.toDeck && s.v.igDeck && g.pDeck > 0.2;
  const igGas = Z(g.o2, TA.ig.co2 * (1 - g.o2 / 21), 0);
  let qVent = 0, portOpen = 0;
  for (const t of CH.tanks) {
    const x = ta.tanks[t.id]; if (!x) continue;
    const V = Math.max(200, t.cap - (c.v[t.id] || 0));
    const washedShare = s.cw ? Math.pow(clamp(s.cw.tanks[t.id].rob / (CW.rob0 * t.cap), 0, 1), 2) : 1, rinsed = s.cw && s.cw.tanks[t.id].rinse > 30 ? TA.evap.rinse : 1;
    // ---- the vapour source: the cargo, or the residue's light ends while they last
    const full = (c.v[t.id] || 0) / t.cap > TA.fullAt;
    const eq = full ? TA.evap.eqFull : TA.evap.eqRes[0] + (TA.evap.eqRes[1] - TA.evap.eqRes[0]) * washedShare;
    const e0 = (TA.evap.e0[0] + (TA.evap.e0[1] - TA.evap.e0[0]) * washedShare) * rinsed, inv0 = TA.evap.inv[0] + (TA.evap.inv[1] - TA.evap.inv[0]) * washedShare;
    const zb = x.va >= 1 ? x.a : x.b;
    const src = full ? e0 * 3 * Math.max(0, 1 - zb.hc / eq) : e0 * sat01(x.inv / inv0) * Math.max(0, 1 - zb.hc / eq);   // m³/h of vapour
    if (src > 0) { const VB = x.va >= 1 ? V : (1 - x.va) * V; const dHc = (src / 3600) * dt / VB * 100; const scale = (100 - zb.hc - dHc) / Math.max(1, 100 - zb.hc); zb.hc += dHc; zb.o2 *= scale; zb.co2 *= scale; if (!full) x.inv = Math.max(0, x.inv - (src / 3600) * dt); if (x.va >= 1) Object.assign(x.b, x.a); }
    x.src = +src.toFixed(2);
    // ---- the flows: inert gas from the main (the outlet open), the fans with air, an open ullage port
    let qIn = 0, cin = igGas, mix = TA.mix.purge;
    const outlet = x.out !== 'closed';
    if (x.fans > 0) { const nf = Math.max(0, x.fans - (f.ta_fan || 0)); qIn = nf * TA.fan.q * (outlet ? 1 : 0.25); cin = Z(TA.air.o2, TA.air.co2, 0); mix = x.out === 'purge' ? TA.mix.fansPurge : TA.mix.fansHatch; if (x.igv) x.mainAir += dt; }
    else if (x.igv && outlet && igAvail) { const cap = TA.ig.ventCap * (x.out === 'purge' ? 1 - 0.7 * (f.ta_vent || 0) : 1); qIn = x.purge * cap * Math.min(1.2, Math.sqrt(Math.max(g.pDeck, 0) / 8)); mix = x.out === 'purge' ? TA.mix.purge : TA.mix.riser; qVent += qIn; }   // the main's pressure drives the flow through the outlet
    if (x.port) { portOpen = 1; const qp = TA.port.q; stepZones(x, V, qp, Z(TA.air.o2, TA.air.co2, 0), 2, dt); }
    if (qIn > 0) stepZones(x, V, qIn, cin, mix, dt); else { stepZones(x, V, 0, cin, 0, dt); }
    x.q = +qIn.toFixed(0); x.qIn = x.q;
    // ---- the state of the tank
    const flam = [0, 1, 2].some((k) => sample(s, t.id, k).flam);
    if (flam && !x.flam) note(s, `${t.name}: FLAMMABLE atmosphere in the tank`, 'alarm', log);
    x.flam = flam ? 1 : 0; if (flam) x.tFlam += dt;
    x.stage = flam ? 'FLAMMABLE' : gasFree(s, t.id) ? 'gas-free' : x.fans > 0 ? 'gas-freeing' : inerted(s, t.id) && purged(s, t.id) ? 'purged' : inerted(s, t.id) ? (x.igv && outlet && igAvail ? 'purging' : 'inerted') : 'air entering';
  }
  ta.qVent = qVent; ta.portOpen = portOpen;
  // ---- the recorder (2.2.4.2): oxygen and pressure of the main while gas is supplied
  if (g.toDeck && !(f.ta_rec > 0)) { ta.recT += dt; if (ta.recT >= TA.rec.every) { ta.recT = 0; ta.rec.push({ t: Math.round(s.t), o2: +g.o2Ind.toFixed(1), p: +g.pInd.toFixed(2) }); if (ta.rec.length > TA.rec.keep) ta.rec.shift(); } }
  // ---- the plant space: a leak of inert gas into the room lowers its oxygen; the ventilation restores it
  const leak = (f.igg_roomleak || 0) * (g.state === 'run' ? 1 : 0.2);
  ta.roomO2 = clamp(ta.roomO2 + (-(TA.room.leak / 60) * leak + (TA.air.o2 - ta.roomO2) * TA.room.vent) * dt, 5, 20.9);
}

export function tankAtmAction(s, op, arg) {
  const ta = s.ta; if (!ta) return 'no model';
  const t = (id) => CH.tanks.find((k) => k.id === id);
  if (op === 'select') { if (!t(arg)) return 'no such tank'; ta.sel = arg; return ''; }
  const x = ta.tanks[ta.sel]; if (!x) return 'no tank selected';
  if (op === 'igv') { x.igv = +arg ? 1 : 0; return ''; }
  if (op === 'out') { if (!['closed', 'purge', 'riser'].includes(arg)) return 'closed, purge pipe or riser'; x.out = arg; return ''; }
  if (op === 'purge') { const v = +arg; if (!(v >= 0 && v <= 1)) return '0 to 1'; x.purge = v; return ''; }
  if (op === 'fans') {
    const n = +arg; if (!(n >= 0 && n <= TA.fan.n)) return `0 to ${TA.fan.n} fans`;
    if (n > 0 && x.fans === 0) { if (x.igv) return 'isolate the tank from the inert gas main first (air must not enter the main)'; if (!purged(s, ta.sel)) { x.fanEarly++; ta.events.push({ t: s.t, text: `${t(ta.sel).name}: fans started with more than ${TA.purgeTo} % hydrocarbon by volume - the dilution with air will pass through the flammable range` }); } x.tFan = s.t; }
    x.fans = n; return '';
  }
  if (op === 'port') { x.port = +arg ? 1 : 0; if (x.port && s.cargo && s.cargo.rate > 50) ta.events.push({ t: s.t, text: `${t(ta.sel).name}: ullage port opened during the cargo transfer (MSC/Circ.387 5.5.2: only before or after)` }); return ''; }
  if (op === 'read') {
    const { inst, level } = arg || {}; if (!['o2', 'scope', 'explo'].includes(inst)) return 'o2, scope or explo'; const k = +level; if (!(k >= 0 && k <= 2)) return 'level 0 to 2';
    const v = reading(s, ta.sel, k, inst), r = sample(s, ta.sel, k);
    if (inst === 'explo' && r.o2 < TA.o2Lim) { ta.badExplo++; }
    x.log.push({ t: Math.round(s.t), clock: Math.round(s.clock), inst, level: TA.levels[k], v }); if (x.log.length > 30) x.log.shift();
    if (inst === 'scope') x.nScope++; else if (inst === 'explo') x.nExplo++; else x.nO2++;
    return '';
  }
  if (op === 'clearlog') { x.log = []; return ''; }
  return 'no such action';
}
