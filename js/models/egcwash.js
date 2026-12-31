// Scrubber wash water against the IMO guidelines: the discharge pH from the acid load on the sea water's
// alkalinity and the overboard limit the plume criterion gives, the PAH limit normalised by the wash water
// flow per MWh, the turbidity as a 15-minute rolling difference over the inlet, the 15-minutes-in-12-hours
// allowances, the nitrate sample, the recorder, the bleed-off treatment unit of the closed loop with its
// residue landed ashore, the port that prohibits open-loop discharge, and the EGC log.
//
//  Published (paraphrased, cited in the reference data): IMO resolution MEPC.259(68), 2015 Guidelines for
//  exhaust gas cleaning systems. 1.3 and Table 1: compliance by the SO2(ppm)/CO2(% v/v) ratio - 4.50 % S 195.0,
//  3.50 % 151.7, 1.50 % 65.0, 1.00 % 43.3, 0.50 % 21.7, 0.10 % 4.3; 5.4.2 SO2 and CO2 continuously recorded
//  at not less than 0.0035 Hz; 7.2 the recorder keeps the data against UTC and GNSS position, 7.4 for not less
//  than 18 months; 10.1.1 in ports, harbours and estuaries the wash water monitoring and recording (pH, PAH,
//  turbidity, temperature) is continuous; 10.1.2.1 pH either no less than 6.5 at the overboard discharge (with
//  a 2-unit inlet-to-outlet difference allowed during manoeuvring and transit) or an overboard limit that gives
//  6.5 at 4 m from the discharge with the ship stationary, recorded in the technical manual, referenced to sea
//  water of 2 200 µmol/l alkalinity and pH 8.22; 10.1.3 PAH not more than 50 µg/l phenanthrene equivalents
//  above the inlet, measured after treatment and before dilution, normalised to 45 t/MWh of wash water
//  (the table: 0-1 t/MWh 2 250, 2.5 900, 5 450, 11.25 200, 22.5 100, 45 50, 90 25 µg/l), and for 15 minutes in any
//  12 hours up to 100 % above it (an abnormal start); 10.1.4 turbidity not more than 25 FNU above the inlet
//  as a 15-minute rolling average, 20 % above for 15 minutes in 12 hours; 10.1.5 nitrates not beyond 12 %
//  removal of NOx or 60 mg/l normalised to 45 t/MWh, whichever is greater, a sample analysed within three
//  months of each renewal survey, typical amounts above 80 % of the limit recorded in the manual; 10.2 the
//  pH meter to 0.1 units with temperature compensation; 10.4 residues delivered ashore, not discharged at sea nor
//  incinerated, their storage and disposal logged with date, time and location. The simulator's own: the acid
//  load per mol of SO2, the titration curve, the plume's mixing ratio, the PAH and turbidity of this scrubber,
//  the nitrate, the treatment unit, the residue, the port's rule.
import { clamp, lag, sat01 } from '../core/util.js';
import { EGC } from './emission.js';
import { ME } from './mainengine.js';

export const EW = {
  alk0: 2200, pH0: 8.22,            // the reference sea water [µmol/l], pH
  acidPerMol: 1.3,                  // equivalents of acid per mol of SO2 absorbed (part oxidised to sulphate, part bisulphite)
  plume: 2.0,                       // parts of sea water mixed with one of discharge at 4 m with the ship stationary (the ETM's basis)
  rBuf: 0.84,                       // the share of the alkalinity consumed at pH 6.5 on the titration curve
  pah: { base: 8, gas: 14, smoke: 0.9, norm: 45, table: 2250, cap: 2250 },   // the scrubber's PAH; the limit 2250 / (t/MWh)
  turb: { base: 4, gas: 6, smoke: 0.45, limit: 25, extra: 0.2 },
  tAvg: 900, tAllow: 900, tWindow: 12 * 3600,   // the rolling average, the allowance, its window [s]
  nitr: { base: 8, k: 30, limit: 60, warn: 0.8 },
  rec: { every: 300, keep: 288 },   // the recorder: every 5 min (above the 0.0035 Hz minimum), a day kept in the state (the ship keeps 18 months)
  botu: { flow: 3, pahEff: 0.9, turbEff: 0.95, sludge: 0.006, cap: 5 },   // the bleed-off treatment unit: m³/h, removal, residue per m³ treated, the residue tank [m³]
  proc: { pah: 320, turb: 180 },    // the process water of the closed loop [µg/l, FNU]
  manoeuvreLoad: 25,                // below this ME load the ship is manoeuvring or in transit at low speed (the 2-unit allowance)
};

export function initEgcWash(s) {
  s.ew = { alk: EW.alk0, pHin: EW.pH0, turbIn: 2, acid: 0, pHout: EW.pH0, pHlimit: 0, flowRate: 0, pahLimit: 50, pah: 0, pahAvg: 0, turb: 0, turbAvg: 0, nitr: 0, sample: null,
    allow: { pah: 0, turb: 0, t0: 0 }, exceed: { pah: 0, turb: 0, ph: 0 }, nonComp: 0, manoeuvring: 0, discharging: 0,
    rec: [], recT: 0, recOn: 1, gap: 0, log: [], botu: { on: 0, q: 0, pah: 0, turb: 0 }, zero: 0, residue: 0.4, landed: 0, olBan: 0, events: [] };
}
export function upgradeEgcWash(s) { if (!s.ew) initEgcWash(s); }
/** pH of sea water of the reference alkalinity after an acid load [µmol/l] (the simulator's titration curve). */
export function pHof(acid, alk = EW.alk0) { const r = acid / alk; if (r <= 1) return EW.pH0 - 1.8 * r - 1.5 * r ** 6; return Math.max(1, -Math.log10(Math.max(acid - alk, 1) * 1e-6)); }
/** The overboard pH limit the plume criterion gives: the discharge that reads 6.5 at 4 m after mixing with the reference sea water. */
export function etmLimit() { const aMix = EW.rBuf * EW.alk0 * (EW.plume / (EW.plume + 1)); const acidDisc = aMix * (EW.plume + 1) + EW.alk0; return +pHof(acidDisc).toFixed(2); }
/** Wash water [m³/h] the open loop needs for its present acid load to stay above the overboard pH limit. */
export function washNeeded(s) {
  const g = s.egc, me = s.me, x = s.ew; if (!(g.damper && !g.trip) || !(me.mFuel > 0.005 && me.mGas > 0.5)) return 0;
  const mol = (me.mFuel * g.sFuel / 100 * 2 / 0.064) * g.eff, acidMax = x.alk + 10 ** (6 - x.pHlimit); return ((mol * 1000 * EW.acidPerMol) / acidMax) * 3600;
}
export const pahLimitOf = (flowRate) => (flowRate < 1 ? EW.pah.cap : Math.min(EW.pah.cap, EW.pah.table / flowRate));
const note = (s, text, kind, log) => { const x = s.ew; x.events.push({ t: s.t, text }); if (x.events.length > 10) x.events.shift(); if (log) log(`EGC ${text}`, kind); };
const logbook = (s, text) => { const x = s.ew; x.log.push({ t: s.t, clock: s.clock, text }); if (x.log.length > 30) x.log.shift(); };

export function stepEgcWash(s, dt, log) {
  const x = s.ew, g = s.egc, me = s.me, f = s.f; if (!x || !g) return;
  const open = g.mode === 'open', washing = g.wash > 10, through = g.damper && !g.trip, firing = me.mFuel > 0.005 && me.mGas > 0.5;
  x.alk = EW.alk0 * (1 - 0.6 * (f.scr_alk || 0)); x.pHin = f.scr_alk ? 7.9 : EW.pH0;
  x.turbIn = lag(x.turbIn, 2 + 38 * (f.ew_estuary || 0), 300, dt);
  x.manoeuvring = me.load < EW.manoeuvreLoad ? 1 : 0;
  x.pHlimit = etmLimit();
  // ---- the acid load of the open loop: SO2 absorbed per volume of wash water
  const molSO2 = firing && through ? (me.mFuel * g.sFuel / 100 * 2 / 0.064) * g.eff : 0;           // mol/s
  const qWash = Math.max(g.wash, 1) / 3600;                                                         // m³/s
  x.acid = open && washing ? (molSO2 / qWash) * 1e6 / 1000 * EW.acidPerMol : 0;                     // µmol/l
  const pHraw = open && washing ? pHof(x.acid, x.alk) : g.procPh;
  x.pHout = lag(x.pHout, pHraw - 0.8 * (f.ew_ph_sensor || 0), 20, dt);
  // ---- PAH and turbidity above the inlet, after treatment and before dilution; the flow-normalised PAH limit
  const gas = me.mGas / EGC.gasNom;
  const mw = ME.pwrR / 1e6; x.flowRate = washing ? g.wash / mw : 0;
  x.pahLimit = pahLimitOf(x.flowRate || 45);
  const pahRaw = open ? (washing && through && firing ? EW.pah.base + EW.pah.gas * gas + EW.pah.smoke * me.smoke : 0) : x.botu.on ? x.botu.pah : 0;
  const turbRaw = open ? (washing && through && firing ? EW.turb.base + EW.turb.gas * gas + EW.turb.smoke * me.smoke : 0) : x.botu.on ? x.botu.turb : 0;
  x.pah = lag(x.pah, pahRaw * (1 + 2.5 * (f.ew_pah_monitor || 0)), 15, dt); x.turb = lag(x.turb, turbRaw, 15, dt);
  x.pahAvg = lag(x.pahAvg, x.pah, EW.tAvg / 3, dt); x.turbAvg = lag(x.turbAvg, x.turb, EW.tAvg / 3, dt);   // the 15-minute rolling averages (first order)
  x.nitr = lag(x.nitr, open && washing && through && firing ? EW.nitr.base + EW.nitr.k * gas * (g.sFuel / 2.7) : 0, 60, dt);   // normalised to 45 t/MWh: the NOx taken up per MWh, not the dilution
  x.discharging = (open && washing) || (!open && x.botu.on && !x.zero) ? 1 : 0;
  // ---- the allowances: 15 minutes in any 12 hours above the limit (PAH up to +100 %, turbidity +20 %)
  if (s.t - x.allow.t0 > EW.tWindow) { x.allow.t0 = s.t; x.allow.pah = 0; x.allow.turb = 0; }
  const overPah = x.discharging && x.pahAvg > x.pahLimit, overTurb = x.discharging && x.turbAvg > EW.turb.limit;
  if (overPah) x.allow.pah += dt; if (overTurb) x.allow.turb += dt;
  const pahBad = x.discharging && (x.pahAvg > 2 * x.pahLimit || (overPah && x.allow.pah > EW.tAllow));
  const turbBad = x.discharging && (x.turbAvg > EW.turb.limit * (1 + EW.turb.extra) || (overTurb && x.allow.turb > EW.tAllow));
  const phBad = open && washing && x.pHout < x.pHlimit;
  const banBad = open && washing && x.olBan;
  x.exceed.pah = pahBad ? 1 : 0; x.exceed.turb = turbBad ? 1 : 0; x.exceed.ph = phBad ? 1 : 0; x.exceed.ban = banBad ? 1 : 0;
  if (pahBad || turbBad || phBad || banBad) x.nonComp += dt;
  // ---- the bleed-off treatment unit of the closed loop: the holding tank through the unit, the residue, the effluent
  const b = x.botu;
  if (b.on && (g.hold < 0.05 || x.residue >= EW.botu.cap)) { b.on = 0; note(s, g.hold < 0.05 ? 'bleed-off treatment stopped: holding tank empty' : 'bleed-off treatment stopped: residue tank full - land it ashore', 'event', log); }
  if (b.on) { const dv = Math.min(EW.botu.flow / 3600 * dt, g.hold); g.hold -= dv; b.q = EW.botu.flow; x.residue = Math.min(EW.botu.cap, x.residue + dv * EW.botu.sludge);
    const eff = 1 - 0.8 * (f.ew_botu || 0); b.pah = EW.proc.pah * (1 - EW.botu.pahEff * eff); b.turb = EW.proc.turb * (1 - EW.botu.turbEff * eff);
    if (x.zero) g.hold += dv * (1 - EW.botu.sludge); }                                            // zero discharge: the effluent returns to the holding tank
  else { b.q = 0; b.pah = 0; b.turb = 0; }
  // ---- the recorder: every 5 minutes while the system operates; a gap when it fails
  if (through || washing) { if (x.recOn && !f.ew_recorder) { x.recT += dt; x.gap = 0; if (x.recT >= EW.rec.every) { x.recT = 0; x.rec.push({ t: s.t, clock: Math.round(s.clock), mode: g.mode, ratio: +g.ratio.toFixed(1), pH: +x.pHout.toFixed(2), pah: Math.round(x.pahAvg), turb: Math.round(x.turbAvg), flow: Math.round(g.wash), pos: Math.round((s.ship && s.ship.dist) || 0) }); if (x.rec.length > EW.rec.keep) x.rec.shift(); } }
    else x.gap += dt; }
  if (x.gap > 600 && !x.gapNoted) { x.gapNoted = 1; note(s, 'recorder: data gap of more than 10 minutes while the system operates', 'alarm', log); }
  if (x.gap === 0) x.gapNoted = 0;
}

export function egcwashAction(s, op, arg) {
  const x = s.ew, g = s.egc; if (!x) return 'no model';
  if (op === 'botu') { const on = +arg ? 1 : 0; if (on && g.mode !== 'closed') return 'the treatment unit serves the closed loop'; if (on && g.hold < 0.05) return 'holding tank empty'; if (on && x.residue >= EW.botu.cap) return 'residue tank full - land it ashore first'; x.botu.on = on; return ''; }
  if (op === 'zero') { x.zero = +arg ? 1 : 0; logbook(s, x.zero ? 'zero-discharge mode: bleed-off retained on board' : 'zero-discharge mode ended'); return ''; }
  if (op === 'land') { if (Math.abs(s.me.rpm) > 1) return 'residues are landed in port, to a reception facility'; if (x.residue < 0.05) return 'residue tank empty'; const v = x.residue; x.residue = 0; x.landed += v; logbook(s, `${v.toFixed(2)} m³ of EGC residue delivered ashore to a reception facility (receipt in the EGC log)`); return ''; }
  if (op === 'sample') { if (!x.discharging) return 'no discharge to sample'; x.sample = { t: s.t, clock: Math.round(s.clock), value: +x.nitr.toFixed(1), flowRate: +x.flowRate.toFixed(1) }; logbook(s, `nitrate sample drawn from the overboard discharge: ${x.nitr.toFixed(1)} mg/l (normalised to 45 t/MWh), for the laboratory`); return ''; }
  if (op === 'ban') { x.olBan = +arg ? 1 : 0; return ''; }
  if (op === 'recorder') { x.recOn = +arg ? 1 : 0; return ''; }
  if (op === 'log') { logbook(s, String(arg || '').slice(0, 120)); return ''; }
  return 'no such action';
}
