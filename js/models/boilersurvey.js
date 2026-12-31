// The survey of the auxiliary boiler and its safety devices: the boiler opened, inspected and gauged, the hydrostatic
// test, the two safety valves set under steam and proved by the accumulation of pressure, the low-water cut-off, the
// gauge glass and the steam gauge, the allowable pressure from the thinnest plate, the calendar and the record.
//
// The hydrostatic pressure is not prescribed, it follows from the water in the closed boiler:
//    A p0 / (p0 + p) = V(T) - m / rho(T) + V (kw + ks) p
// with m the mass of water, A the air left under the vent (at atmospheric pressure), kw and ks the compressibility of
// the water and the give of the shell. 0.7 litre raises the pressure one bar - and so does half a degree of warming:
// a boiler filled with warm water loses pressure as it cools and looks as if it leaked.
// Each safety valve opens with a pop at its spring setting, reaches full lift with three per cent more pressure and
// reseats four per cent below; the steam through it is proportional to the lift and to the absolute pressure.
// The allowable pressure of the thinnest plate: p = 10 S J (t - c) / (Ri + (t - c) / 2)  (thin shell, mean diameter).
//
//  Published, paraphrased (reference data): 46 CFR 61.05-5 (doors and plugs removed, furnace cooled and cleaned; the
//  water of the hydrostatic test at most 100 degF for a fire-tube boiler, the safety valves gagged), 61.05-10 (intervals
//  of table 1, the column of fire-tube boilers below 150 psi; 1.25 times the allowable pressure, 1.5 times after
//  extensive repairs or when the strength is in question; the stop valve not under test pressure on one side and steam
//  on the other; the plates gauged, the allowable pressure recalculated on the thinnest part and never increased),
//  61.05-15 (valves, mountings, gauge glasses, steam gauge), 61.05-20, 52.01-120 (valves set at or below the pressure of
//  the certificate, set under steam to the inspector's satisfaction and sealed; gags carried on board). Lloyd's Register
//  Pt 5 Ch 10 section 15 (valves may lift at up to 103 % of the approved pressure; accumulation: stop valves shut, full
//  firing for 15 minutes, feed only to hold the level, the pressure at most 10 % above the design pressure).
//  The simulator's own: the boiler's dimensions, the valves' lift, blow-down and capacity, flows, times and faults.
import { clamp } from '../core/util.js';
import { FW } from './feedwater.js';

export const BV = {
  mawp: 9.0,                                         // bar  allowable working pressure on the certificate (130 psi)
  V: 5.4,                                            // m3   pressure space
  shell: { Ri: 1200, t: 13.4, J: 0.85, S: 118, c: 0.75, waste: 2.5 },   // mm, joint efficiency, N/mm2, corrosion allowance; mm lost with the fault
  kw: 4.6e-5, ks: 8.3e-5, as: 3.6e-5,                // per bar: water, shell; per K: shell
  air0: 0.002,                                       // m3   air that stays under the vent of a boiler filled to overflowing
  sv: { set: [8.6, 8.7], cap: 0.45, blow: 0.04, pop: 0.7, over: 0.03, turn: 0.4, tol: 0.03, ease: 0.75, tEase: 4 },   // bar; kg/s each at 8.6 bar (the boiler makes 0.73 at full firing); bar per turn of the screw
  lift: 1.03,                                        // a valve may lift at up to this share of the approved pressure
  acc: { t: 900, rise: 0.10, load: 0.95 },
  hy: { factor: 1.25, repair: 1.5, hold: 600, exam: 300, over: 1.06, keep: 0.97, pump: 0.025, pPump: 16, tMax: 38, fill: 4, pFill: 3.5, tFw: 25, tHw: 60, rel: 0.08, aDrain: 1.18e-3, h: 2.2, joint: 0.01, pLook: 1 },
  gauge: { err: 0.6, tol: 0.15, pMin: 5 },
  lw: { fail: 8 }, dry: 60,                          // % of level without a trip: the test has failed; s of firing with the tubes uncovered
  hYear: 8766, rec: 24, ev: 12, trN: 180, trDt: 10,
};
/** Intervals in years: 46 CFR 61.05-10 table 1, fire-tube boilers below 150 psi, other vessels; and the age at the start. */
export const ITEMS = [
  { id: 'hydro', name: 'Hydrostatic test', y: 5, age: 4.2 },
  { id: 'fire', name: 'Fireside inspection', y: 2.5, age: 1.9 },
  { id: 'water', name: 'Waterside inspection', y: 2.5, age: 1.9 },
  { id: 'sv', name: 'Safety valve test', y: 1, age: 0.8 },
  { id: 'valves', name: 'Valves opened and examined', y: 5, age: 4.2 },
  { id: 'mount', name: 'Studs, bolts and mountings', y: 10, age: 5 },
  { id: 'gauge', name: 'Steam gauge test', y: 2.5, age: 1.9 },
];
/** Where the plates are gauged, and their thickness against the shell's figure. */
export const POINTS = [['shell top', 0.1], ['waterline fwd', 0], ['waterline aft', 0.1], ['waterline port', 0.1], ['waterline stbd', 0.2], ['shell bottom', 0.1], ['tube plate top', 0.3], ['tube plate bottom', 0.2]];

const P0 = 1.013;
/** Density of water [kg/m3] between 0 and 100 degC. */
export const rhoCold = (T) => 1000 * (1 - ((T + 288.9414) / (508929.2 * (T + 68.12963))) * (T - 3.9863) ** 2);
/** Volume [m3] a cubic metre-scale boiler gives per bar: compressed water and stretched shell. */
export const give = BV.V * (BV.kw + BV.ks);
const freeSpace = (mw, T) => BV.V * (1 + BV.as * (T - 20)) - mw / rhoCold(T);
/** Pressure [bar gauge] in the closed boiler with mw [kg] of water at T [degC] and air [m3, at atmospheric pressure]. */
export function hydroP(mw, T, air) {
  const G = freeSpace(mw, T), b = G + give * P0;
  return Math.max((-b + Math.sqrt(Math.max(b * b - 4 * give * P0 * (G - air), 0))) / (2 * give), -0.95);
}
/** Allowable pressure [bar] of a plate t [mm] thick; never above the certificate. */
export const mawpOf = (t) => { const e = t - BV.shell.c; return Math.min(BV.mawp, (10 * BV.shell.S * BV.shell.J * e) / (BV.shell.Ri + e / 2)); };

export function initBoilerSurvey(s) {
  const cal = s.mt && s.mt.h ? s.mt.h.cal : 0;
  s.bv = {
    last: Object.fromEntries(ITEMS.map((k) => [k.id, Math.round(cal - k.age * BV.hYear)])),
    att: 0, open: 0, clean: 0, repair: 0, mawp: BV.mawp, tMin: BV.shell.t, th: [], over: 0, dry: 0, stop: 0, tg: 0, byp: 0, dumpIso: 0,
    sv: [0, 1].map((i) => ({ set: BV.sv.set[i], gag: 0, open: 0, lift: 0, ease: 0, pop: 0, reseat: 0, sealed: 1 })),
    hy: { on: 0, fill: 0, pump: 0, rel: 0, drain: 0, air: 0, p: 0, pMax: 0, tHold: 0, exam: 0, examT: 0, low: 0, seen: '', full: 0, lifted: 0, factor: BV.hy.factor },
    acc: { on: 0, t: 0, pMax: 0, res: '' }, lw: { on: 0, res: '', lvl: 0 }, gg: '', sg: '', trT: 0, tr: [], rec: [], ev: [],
  };
}
export function upgradeBoilerSurvey(s) { if (!s.bv) initBoilerSurvey(s); }

const note = (s, text, kind, log) => { const x = s.bv; x.ev.push({ t: s.t, text }); if (x.ev.length > BV.ev) x.ev.shift(); if (log && kind) log(`Boiler survey: ${text}`, kind); };
const cal = (s) => (s.mt && s.mt.h ? s.mt.h.cal : 0);
/** Hours left of a survey item: negative when overdue. */
export const dueIn = (s, id) => ITEMS.find((k) => k.id === id).y * BV.hYear - (cal(s) - s.bv.last[id]);
export const bvOverdue = (s) => ITEMS.filter((k) => dueIn(s, k.id) < 0).map((k) => k.id);
/** A test or inspection done: in the record, and to the credit of the survey when the surveyor attends. */
function credit(s, id, text, log) {
  const x = s.bv; if (x.att && id) x.last[id] = cal(s);
  x.rec.push({ day: Math.round(cal(s) / 24), clock: Math.round(s.clock), item: id, att: x.att, text }); if (x.rec.length > BV.rec) x.rec.shift();
  note(s, `${text}${x.att || !id ? '' : ' - the ship\u2019s own test, no surveyor: not credited'}`, 'event', log);
}

/** The setting the spring really has [bar]. */
export const svSet = (s, i) => s.bv.sv[i].set * (i === 0 ? 1 + 0.1 * (s.f.bv_svhigh || 0) : 1);
export const boilerPressure = (s) => (s.bv && s.bv.hy.on ? Math.max(s.bv.hy.p, 0) : s.stm.p);
/** What the gauge on the boiler shows; the test gauge shows the pressure. */
export const boilerGauge = (s) => boilerPressure(s) + (boilerPressure(s) > 0.2 ? BV.gauge.err * (s.f.bv_gauge || 0) : 0);
export const reading = (s) => (s.bv.tg ? boilerPressure(s) : boilerGauge(s));

/** Steam through the two safety valves [kg/s] at the drum pressure p, called by steam.js. */
export function safetyValves(s, p, dt, log) {
  const x = s.bv; let m = 0;
  for (let i = 0; i < 2; i++) {
    const v = x.sv[i];
    if (v.gag || p < 0.3) { v.open = 0; v.lift = 0; v.ease = 0; continue; }
    if (p < 5 && !v.ease) { v.lift = 0; v.open = 0; continue; }
    const set = svSet(s, i);
    // the first lift after the valve was set gives its reading; later ones (the accumulation) are only noted
    if (!v.open && p >= set) { v.open = 1; const r = +reading(s).toFixed(2); if (!v.pop) { v.pop = r; v.reseat = 0; } note(s, `safety valve No.${i + 1} lifts at ${r.toFixed(2)} bar on the ${x.tg ? 'test gauge' : 'boiler gauge'}`, 'event', log); }
    else if (v.open && p <= set * (1 - BV.sv.blow)) { v.open = 0; const r = +reading(s).toFixed(2); if (v.pop && !v.reseat) v.reseat = r; note(s, `safety valve No.${i + 1} reseats at ${r.toFixed(2)} bar`, 'event', log); }
    const full = i === 1 ? 1 - 0.85 * (s.f.bv_svcap || 0) : 1;                                      // the lift of No.2 restricted by its spring
    if (v.ease > 0) v.ease = Math.max(0, v.ease - dt);
    v.lift = v.open || v.ease > 0 ? Math.min(full, v.ease > 0 ? 1 : clamp(BV.sv.pop + ((1 - BV.sv.pop) * (p - set)) / (BV.sv.over * set), 0.2, 1)) : 0;
    m += (BV.sv.cap * v.lift * (p + P0)) / (BV.sv.set[0] + P0);
  }
  return m;
}

/** Water leaving a leaking smoke tube, against the figure at the working pressure [-]. */
export const leakShare = (p) => Math.sqrt((Math.max(p, 0) + 0.15) / 7.15);

export function stepBoilerSurvey(s, dt, log) {
  const x = s.bv, st = s.stm; if (!x || !st) return;
  const b = st.brn, f = s.f, h = x.hy;
  // the burner stays off with the boiler open or full of water
  if ((x.open || h.on) && b.sw) { b.sw = 0; note(s, `burner locked out: the boiler is ${x.open ? 'open' : 'full of water for the test'}`, 'event', log); }
  if (h.on) stepHydro(s, dt, log); else h.p = 0;
  // ---- the pressure of the plates exceeded: out of service until it is surveyed
  if (!x.over && st.p > (1 + BV.acc.rise) * x.mawp + 0.02) { x.over = 1; note(s, `PRESSURE ${st.p.toFixed(1)} BAR, more than 10 % above the allowable ${x.mawp.toFixed(1)} bar: the boiler is to be surveyed again`, 'alarm', log); }
  // ---- fired with the smoke tubes uncovered
  x.dry = b.state === 'fire' && st.lvl < 0 ? x.dry + dt : Math.max(0, x.dry - dt);
  if (x.dry > BV.dry && !(f.blr_tube_leak >= 0.5)) { f.blr_tube_leak = 0.5; note(s, 'SMOKE TUBES OVERHEATED: fired with the water out of the glass, tubes leaking', 'alarm', log); }
  // ---- the accumulation of pressure
  const a = x.acc;
  if (a.on) {
    a.pMax = Math.max(a.pMax, st.p);
    const lim = (1 + BV.acc.rise) * x.mawp;
    if (st.p > lim) { a.on = 0; a.res = `FAILED: ${st.p.toFixed(2)} bar after ${a.t.toFixed(0)} s, above ${lim.toFixed(1)} bar`; credit(s, '', `accumulation test ${a.res} - stop the firing, the valves do not pass the steam`, log); }
    else if (b.state !== 'fire' || s.v.stmMain > 0) { a.on = 0; a.res = ''; note(s, `accumulation test broken off: ${b.state !== 'fire' ? 'the burner stopped' : 'the stop valve opened'}`, 'event', log); }
    else if (b.load >= BV.acc.load && x.sv.some((v) => v.open)) {
      a.t += dt;
      if (a.t >= BV.acc.t) { a.on = 0; a.res = `passed: at most ${a.pMax.toFixed(2)} bar in 15 min at full firing`; credit(s, '', `accumulation test ${a.res} (limit ${lim.toFixed(1)} bar)`, log); }
    }
  }
  // ---- the low-water cut-off, the level really lowered
  if (x.lw.on) {
    if (/low-low/i.test(b.trip)) { x.lw.on = 0; x.lw.lvl = st.lvl; x.lw.res = `passed: burner tripped at ${st.lvl.toFixed(0)} % of the glass`; credit(s, '', `low-water cut-off ${x.lw.res}`, log); }
    else if (st.lvl < BV.lw.fail && b.state === 'fire') { x.lw.on = 0; x.lw.lvl = st.lvl; x.lw.res = 'FAILED: no trip with the water nearly out of the glass'; note(s, `low-water cut-off ${x.lw.res} - stop the burner by hand`, 'alarm', log); }
    else if (b.state !== 'fire') { x.lw.on = 0; note(s, 'low-water test broken off: the burner stopped for another reason', 'event', log); }
  }
  // ---- the pressure record of the tests
  if (h.on || x.byp || x.dumpIso || x.att) { x.trT += dt; if (x.trT >= BV.trDt) { x.trT = 0; x.tr.push(+reading(s).toFixed(2)); if (x.tr.length > BV.trN) x.tr.shift(); } }
}

/** The boiler full of water: filling, venting, pumping, holding, releasing, draining. */
function stepHydro(s, dt, log) {
  const x = s.bv, st = s.stm, h = x.hy, H = BV.hy, vent = s.v.stmVent > 0, C = Math.max(st.mw, 500) * 4250 + 2.5e6;
  if (h.fill) {
    // the filling pump draws from the fresh water tank, not from the hydrophore
    const q = s.fw && s.fw.tank < 0.5 ? 0 : H.fill * Math.sqrt(clamp((H.pFill - Math.max(h.p, 0)) / H.pFill, 0, 1)), tIn = h.fill === 2 ? H.tHw : H.tFw;
    st.mw += q * dt; st.t += (q * 4186 * (tIn - st.t) * dt) / C; if (s.fw) s.fw.tank = Math.max(0, s.fw.tank - (q / 1000) * dt);
  }
  if (h.pump && h.p < H.pPump) st.mw += H.pump * dt;
  if (h.p > 0 && s.f.bv_joint) st.mw -= H.joint * s.f.bv_joint * Math.sqrt(h.p / 7) * dt;                // the manhole door joint
  if (h.rel && h.p > 0) st.mw -= H.rel * Math.sqrt(h.p / 10) * dt;
  if (h.drain) {
    const head = 2 * 9.81 * H.h * clamp(st.mw / (BV.V * 995), 0, 1) + (2e5 * h.p) / 995;
    if (head > 0) st.mw = Math.max(0, st.mw - H.aDrain * Math.sqrt(head) * 995 * dt);
  }
  // open vent: the air goes out or comes in; the boiler full, water runs from the vent
  const T = st.t; let G = freeSpace(st.mw, T);
  if (vent) {
    if (G < BV.air0) { st.mw -= (BV.air0 - G) * rhoCold(T); G = BV.air0; if (!h.full) { h.full = 1; note(s, 'water runs from the vent: the boiler is full, stop the filling and shut the vent', 'event', log); } } else if (G > 0.05) h.full = 0;
    h.air = G; h.p = 0;
  } else h.p = hydroP(st.mw, T, h.air);
  // a valve without its gag lifts and lets the water go
  h.lifted = 0;
  for (let i = 0; i < 2; i++) if (!x.sv[i].gag && h.p > svSet(s, i)) { st.mw -= (h.p - svSet(s, i)) * give * 995; h.p = svSet(s, i); h.lifted = i + 1; }
  // the test: the pressure held, the boiler examined under it
  const target = hydroTarget(s);
  h.pMax = Math.max(h.pMax, h.p);
  if (h.p >= H.keep * target) h.tHold += dt; else h.tHold = 0;
  if (h.exam) {
    // a leak shows at a low stage of the pressure already; a boiler dry below the test pressure is examined again at it
    if (h.p < H.pLook) { h.exam = 0; h.examT = 0; note(s, `examination broken off: the pressure fell to ${h.p.toFixed(1)} bar`, 'event', log); }
    else {
      h.examT += dt; if (h.p < H.keep * target) h.low = 1;
      if (h.examT >= H.exam) {
        h.exam = 0; h.examT = 0; const leak = s.f.blr_tube_leak ? 'WATER RUNS FROM A SMOKE TUBE' : s.f.bv_joint ? 'WATER WEEPS FROM THE MANHOLE DOOR JOINT' : '';
        h.seen = leak || (h.low ? '' : 'dry'); note(s, `examined under pressure: ${leak || `plates, tube ends, seams and doors dry${h.low ? ` at ${h.p.toFixed(1)} bar - to be examined again at the test pressure` : ''}`}`, leak ? 'alarm' : 'event', log);
      }
    }
  }
  // drained to the working level: the test is over
  if (h.drain && st.mw <= FW.mFill) { h.drain = 0; h.on = 0; h.p = 0; h.full = 0; st.mw = Math.min(st.mw, FW.mFill); note(s, 'drained to the working level', 'event', log); }
}
export const hydroTarget = (s) => (s.bv.repair ? BV.hy.repair : s.bv.hy.factor) * s.bv.mawp;

export const boilerCold = (s) => s.stm.brn.state === 'off' && !s.stm.brn.sw && s.stm.p < 0.5 && s.stm.t < 60;

/** A valve set free or slackened with the pressure already above its setting opens without telling where it is set. */
function opensAtOnce(s, i) { const v = s.bv.sv[i]; if (v.gag || v.open || s.stm.p < svSet(s, i)) return false; v.open = 1; return true; }

/** Actions from the page, the guided procedures and the plays: '' when done, otherwise the reason why not. */
export function boilerSurveyAction(s, op, arg, log) {
  const x = s.bv; if (!x) return 'no model';
  const st = s.stm, b = st.brn, h = x.hy, H = BV.hy, target = hydroTarget(s), say = (t) => { note(s, t, 'action', log); return ''; };
  switch (op) {
    case 'attend': x.att = x.att ? 0 : 1; return say(x.att ? 'the class surveyor is on board and attends' : 'the surveyor has left');
    case 'empty': {                                                   // the water let out before the boiler is opened
      if (h.on) return 'the boiler is under test: drain it to the working level first';
      if (!boilerCold(s)) return 'burner off, no pressure and below 60 \u00b0C first'; if (!(s.v.stmVent > 0)) return 'open the vent: the boiler does not drain against a vacuum';
      if (s.v.blrFeedV > 0) return 'shut the feed valve first'; x.stop = x.stop ? 0 : 1; return say(x.stop ? 'bottom drain opened: the boiler is being emptied' : 'bottom drain shut');
    }
    // ---- hydrostatic test
    case 'fill': {
      if (h.fill) { h.fill = 0; return say('filling stopped'); }
      if (x.open) return 'the boiler is open: close it up first'; if (!boilerCold(s)) return 'burner off, no pressure and below 60 \u00b0C first'; if (x.stop) return 'shut the bottom drain first';
      if (s.v.stmMain > 0) return 'shut the main steam stop valve: it must not have the test pressure on one side and steam on the other'; if (s.v.blrFeedV > 0) return 'shut the feed valve: the filling hose is used';
      if (!h.on) { Object.assign(h, { on: 1, pMax: 0, tHold: 0, seen: '', exam: 0, examT: 0, full: 0, p: 0, air: s.v.stmVent > 0 ? 0 : Math.max(freeSpace(st.mw, st.t), BV.air0) }); }
      h.fill = arg === 'warm' ? 2 : 1; return say(`filling with ${h.fill === 2 ? `hot water (${H.tHw} \u00b0C)` : `fresh water (${H.tFw} \u00b0C)`}`);
    }
    case 'gag': {
      const i = +arg, v = x.sv[i]; if (!v) return 'valve No.1 or No.2';
      if (!v.gag && st.p > 0.5 && x.sv[1 - i].gag) return 'the other valve is gagged: never both with steam in the boiler';
      v.gag = v.gag ? 0 : 1; const blows = opensAtOnce(s, i); return say(`safety valve No.${i + 1} ${v.gag ? 'GAGGED' : `free: gag removed${blows ? ' - it lifts at once, the pressure is above its setting: no reading' : ''}`}`);
    }
    case 'pump': if (!h.on) return 'fill the boiler first'; if (!h.pump && s.v.stmVent > 0) return 'shut the vent first'; h.pump = h.pump ? 0 : 1; if (h.pump) { h.rel = 0; h.seen = ''; } return say(h.pump ? 'test pump started' : `test pump stopped at ${h.p.toFixed(2)} bar`);
    case 'release': if (!h.on) return 'no test in progress'; h.rel = h.rel ? 0 : 1; if (h.rel) h.pump = 0; return say(h.rel ? 'pressure released slowly' : 'release valve shut');
    case 'examine': if (!h.on || h.p < H.pLook) return 'no pressure on the boiler: nothing to be seen'; h.exam = 1; h.examT = 0; h.low = 0; h.seen = ''; return say(`examination at ${h.p.toFixed(1)} bar: plates, tube ends, seams, doors`);
    case 'accept': {
      if (!h.on) return 'no test in progress'; if (!x.att) return 'the surveyor is not on board';
      if (h.pMax > H.over * target) return `the pressure went to ${h.pMax.toFixed(1)} bar, more than 6 % above the test pressure: release it and repeat the test`;
      if (st.t > H.tMax) return `water at ${st.t.toFixed(0)} \u00b0C: not above ${H.tMax} \u00b0C for a fire-tube boiler`;
      if (h.pMax < target) return `the test pressure of ${target.toFixed(2)} bar has not been reached`;
      if (h.tHold < H.hold) return `held for ${(h.tHold / 60).toFixed(0)} min: at least ${H.hold / 60} min`; if (h.seen === '') return 'the boiler has not been examined under pressure'; if (h.seen !== 'dry') return `not tight: ${h.seen.toLowerCase()}`;
      credit(s, 'hydro', `hydrostatic test at ${target.toFixed(2)} bar (${x.repair ? H.repair : h.factor} x ${x.mawp.toFixed(1)}), held ${(h.tHold / 60).toFixed(0)} min, tight`, log); x.over = 0; x.repair = 0; h.factor = H.factor; return '';
    }
    case 'drain': if (!h.on) return 'no test in progress'; if (h.p > 0.5) return 'release the pressure first'; h.drain = h.drain ? 0 : 1; h.fill = 0; h.pump = 0; h.rel = 0; return say(h.drain ? `drain opened${s.v.stmVent > 0 ? '' : ' - with the vent shut the water does not run'}` : 'drain shut');
    // ---- the safety valves under steam
    case 'tgauge': x.tg = x.tg ? 0 : 1; return say(x.tg ? 'calibrated test gauge fitted' : 'test gauge taken off');
    case 'bypass': x.byp = x.byp ? 0 : 1; return say(x.byp ? 'high-pressure trip BY-PASSED for the safety valve test' : 'high-pressure trip restored');
    case 'dump': x.dumpIso = x.dumpIso ? 0 : 1; return say(x.dumpIso ? 'steam dump valve ISOLATED for the safety valve test' : 'steam dump valve back in service');
    case 'adjust': {
      const i = +(arg && arg.i), n = +(arg && arg.turns), v = x.sv[i]; if (!v || !(Math.abs(n) <= 2) || !n) return 'valve and quarter turns of the screw';
      v.set = clamp(v.set + n * BV.sv.turn, 5, 12); v.sealed = 0; v.pop = 0; v.reseat = 0; const blows = opensAtOnce(s, i);
      return say(`safety valve No.${i + 1}: compression screw ${n > 0 ? '+' : '\u2212'}${Math.abs(n)} turn, seal broken${blows ? ' - it lifts at once, the pressure is above the new setting: no reading' : ''}`);
    }
    case 'ease': {
      const i = +arg, v = x.sv[i]; if (!v) return 'valve No.1 or No.2'; if (v.gag) return 'the valve is gagged'; if (st.p < BV.sv.ease * BV.sv.set[i]) return `the easing gear is tried at ${(BV.sv.ease * 100).toFixed(0)} % of the setting or more`;
      v.ease = BV.sv.tEase; return say(`safety valve No.${i + 1} lifted by the easing gear`);
    }
    case 'accum': {
      if (x.acc.on) { x.acc.on = 0; return say('accumulation test stopped'); }
      if (x.sv.some((v) => v.gag)) return 'take both gags off: the test is of the two valves together'; if (s.v.stmMain > 0) return 'shut the main steam stop valve'; if (!x.byp || !x.dumpIso) return 'the high-pressure trip and the dump valve would end the test: by-pass and isolate them';
      if (b.state !== 'fire') return 'the burner must be firing'; if (b.auto) return 'firing by hand: AUTO off, 100 %'; Object.assign(x.acc, { on: 1, t: 0, pMax: st.p, res: '' }); return say('accumulation test: full firing, stop valve shut, 15 minutes from the lifting of the valves');
    }
    case 'seal': {
      if (!x.att) return 'the surveyor is not on board'; if (!x.tg) return 'the settings are read on a calibrated test gauge';
      for (let i = 0; i < 2; i++) { const v = x.sv[i], ord = Math.min(BV.sv.set[i], x.mawp); if (!v.pop) return `valve No.${i + 1} has not been lifted under steam since it was last set`; if (Math.abs(v.pop - ord) > BV.sv.tol * ord || v.pop > BV.lift * x.mawp) return `valve No.${i + 1} lifts at ${v.pop.toFixed(2)} bar: ${ord.toFixed(1)} bar \u00b1 3 % ordered`; }
      if (!/^passed/.test(x.acc.res)) return 'the accumulation test has not been passed'; if (x.sv.some((v) => v.gag)) return 'a gag is still fitted';
      x.sv.forEach((v) => { v.sealed = 1; }); credit(s, 'sv', `safety valves lift at ${x.sv.map((v) => v.pop.toFixed(2)).join(' and ')} bar, sealed by the surveyor`, log); return '';
    }
    // ---- the other safety devices
    case 'lwltest': if (b.state !== 'fire') return 'the burner must be firing'; Object.assign(x.lw, { on: 1, res: '', lvl: 0 }); return say('low-water test: feed valve shut, blow-down open, the level watched in the glass');
    case 'glass': { const seen = st.gg.seen || 0; if ((seen & 3) !== 3) return (seen & 12) ? 'a passage of the gauge glass is choked: rod it through' : 'blow through the steam side and the water side first (page Boiler water level and feed)'; x.gg = 'both passages clear'; credit(s, '', `gauge glass blown through: ${x.gg}`, log); return ''; }
    case 'gauge': {
      if (!x.tg) return 'fit the test gauge first'; if (boilerPressure(s) < BV.gauge.pMin) return `compare at ${BV.gauge.pMin} bar or more`;
      const e = boilerGauge(s) - boilerPressure(s), ok = Math.abs(e) <= BV.gauge.tol; x.sg = ok ? 'agrees with the test gauge' : `reads ${e.toFixed(2)} bar high: to be calibrated`; credit(s, ok ? 'gauge' : '', `steam gauge ${x.sg}`, log); return '';
    }
    default: return 'no such action';
  }
}

/** The water running out of the bottom drain of a cold boiler that is to be opened (kg/s), called by steam.js. */
export function bottomDrain(s) { const x = s.bv; if (!x || !x.stop) return 0; if (s.stm.p > 0.5) { x.stop = 0; return 0; } return s.v.stmVent > 0 || x.open ? BV.hy.aDrain * 995 * Math.sqrt(2 * 9.81 * BV.hy.h * clamp(s.stm.mw / (BV.V * 995), 0, 1)) : 0; }

// ---- what the jobs of the maintenance page do to the boiler (maint.js)
export function boilerOpened(s) { const x = s.bv; if (!x) return; x.open = 1; x.clean = 1; s.stm.cmb.soot = Math.min(s.stm.cmb.soot, 0.02); }
export function boilerClosed(s) { if (s.bv) { s.bv.open = 0; s.bv.clean = 0; } }
export function boilerInspected(s, log) {
  const x = s.bv, f = s.f, c = s.chem ? s.chem.blr : { scale: 0 }, a = [], w = []; if (!x) return;
  if (f.blr_tube_leak) a.push('a smoke tube weeping at the tube plate: to be plugged'); if (s.bm && s.bm.dmg > 0) a.push('refractory cracked');
  if (c.scale > 0.3) w.push(`scale ${c.scale.toFixed(1)} mm: to be removed`); if (s.stm.oilCont > 5) w.push('oil film on the tubes'); if (f.bv_thin) w.push('plate wasted along the waterline: to be gauged');
  credit(s, 'fire', `fireside inspected: ${a.join(', ') || 'clean and sound'}`, log); credit(s, 'water', `waterside inspected: ${w.join(', ') || 'clean and sound'}`, log);
}
export function boilerGauged(s, log) {
  const x = s.bv; if (!x) return; const loss = BV.shell.waste * (s.f.bv_thin || 0);
  x.th = POINTS.map(([, d], i) => +(BV.shell.t + d - loss * [0.2, 1, 0.8, 0.7, 0.6, 0.3, 0.1, 0.1][i]).toFixed(1)); x.tMin = Math.min(...x.th);
  const was = x.mawp; x.mawp = +Math.min(s.f.bv_thin ? was : BV.mawp, mawpOf(x.tMin)).toFixed(1);
  credit(s, '', `plates gauged at ${POINTS.length} points: thinnest ${x.tMin.toFixed(1)} mm, allowable pressure ${x.mawp.toFixed(1)} bar${x.mawp < was ? ` - REDUCED from ${was.toFixed(1)} bar` : ''}`, log);
}
export function plateRepaired(s) { if (s.bv) { s.bv.repair = 1; s.bv.tMin = BV.shell.t; s.bv.th = []; s.bv.mawp = BV.mawp; } }
export function safetyValvesOverhauled(s) { if (s.bv) s.bv.sv.forEach((v, i) => { v.set = BV.sv.set[i]; v.sealed = 0; v.pop = 0; v.reseat = 0; }); }
export function valvesExamined(s, log) { if (s.bv) credit(s, 'valves', 'stop, feed, blow-down and vent valves opened and examined', log); }
export function mountingsExamined(s, log) { if (s.bv) credit(s, 'mount', 'mountings taken off, studs and bolts examined', log); }
