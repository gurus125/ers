// Enclosed space entry: the atmosphere of the spaces that may be entered - ballast tanks and a chain locker
// that use up their oxygen when closed, the cargo pump room, a cargo tank after gas-freeing, the main engine
// crankcase after an explosion and the engine room after a CO2 release - the portable gas meters and their
// bump test, ventilation, the entry permit, the attendant, the entry, the personal gas detector, a collapse
// and the rescue with breathing apparatus.
//
//  Published (paraphrased, cited by paragraph): the IMO revised recommendations for entering enclosed
//  spaces aboard ships (resolution MSC.581(110), 2025) - an enclosed space may contain a hazardous
//  atmosphere or lack oxygen and has limited openings, inadequate ventilation or is not meant for continuous
//  occupancy: cargo holds, bilges, ballast and other tanks, pump-rooms, chain lockers and engine crankcases
//  (2.1); the attendant keeps watch at the entrance, keeps communication and starts the emergency procedure
//  (2.7); a permit issued by the master or the responsible person, valid for never more than eight hours
//  (5.2); before entry the space thoroughly ventilated, the atmosphere tested with certified and calibrated
//  instruments, communication agreed and tested, personal gas detectors for oxygen and carbon monoxide,
//  an attendant nominated, rescue and resuscitation equipment at the entrance, the permit issued (6.5);
//  oxygen is used up quickly by corrosion, and faster once ventilation stops (6.8); the testing at as many
//  levels and areas as stratification needs, before entry and at intervals (7.2); two sets of instruments
//  (7.3); steady readings of 20.9 % oxygen, carbon dioxide under 0.5 %, under 1 % of the lower flammable
//  limit and under 50 % of the occupational exposure limit of toxic gases (7.4), otherwise more ventilation
//  and a retest (7.5); frequent testing while occupied, everybody out at once if the ventilation fails, a
//  retest after a break (8.1, 8.3); the attendant never enters before help has arrived (8.5); an unsafe
//  atmosphere only with positive-pressure breathing apparatus, never escape sets or filter masks (9.2); the
//  permit form (appendix 2). SOLAS III/19.3.6 (paraphrased): enclosed space entry and rescue drills.
//  The simulator's own: the spaces and their volumes, the fans, the rusting rate, the leaks, the exposure
//  limits used (CO 25 ppm, H2S 5 ppm), the bump gas, the meter faults, the times of collapse and rescue.
//
//  Ventilation of a space of volume V with a flow Q: dC/dt = (Q / V)(C_air - C) for every gas; oxygen is
//  used up by rust at a rate when the space is closed, faster with the ventilation just stopped (the
//  resolution's warning); a leak adds vapour; the readings stratify - vapours heavier than air and hydrogen
//  sulphide read higher at the bottom.
import { clamp, lag, sat01 } from '../core/util.js';
import { TA, sample as tankSample, tankAtmAction } from './tankatm.js';

export const ESE = {
  spaces: [
    { id: 'w1p', name: 'No.1 WBT (P)', vol: 2400, kind: 'ballast', fan: 8000, nat: 50 },
    { id: 'fpt', name: 'FORE PEAK', vol: 1500, kind: 'ballast', fan: 8000, nat: 30 },
    { id: 'chain', name: 'CHAIN LOCKER', vol: 60, kind: 'locker', fan: 600, nat: 2 },
    { id: 'pr', name: 'CARGO PUMP ROOM', vol: 900, kind: 'pumproom', fan: 18000, nat: 20 },
    { id: 'cot1', name: 'CARGO TANK 2P (after purging and gas-freeing)', vol: 10000, kind: 'cargo', fan: 12000, nat: 100 },
    { id: 'cc', name: 'MAIN ENGINE CRANKCASE', vol: 48, kind: 'crankcase', fan: 1500, nat: 3 },
    { id: 'er', name: 'ENGINE ROOM after a CO2 release', vol: 12000, kind: 'er', fan: 0, nat: 0 },
  ],
  air: { o2: 20.9, co2: 0.04 },
  lim: { o2: 20.9, co2: 0.5, lfl: 1, oel: { co: 25, h2s: 5 }, oelFrac: 0.5 },     // 7.4: 20.9 %, < 0.5 % CO2, < 1 % LFL, < 50 % of the OEL
  pgd: { o2Lo: 19.5, o2Hi: 23, lfl: 10, co: 25, h2s: 5 },                          // the personal detector's alarm points (the simulator's own)
  rust: { closed: 3.6 / 3600, min: 8 },                                               // % O2 per second used up in a closed rusting tank (training scale)
  leak: { pr: 2 / 60, h2s: 6 / 60 },                                                 // % LFL per second into the pump room; ppm H2S per second
  testValid: 1800, permitMax: 8 * 3600,
  bump: { o2: 18.0, lfl: 50, co: 100, h2s: 25, tol: 0.15 },
  harm: { o2: 16, h2s: 100, co: 1200, tCollapse: 120, tRescue: 300, tCall: 60 },
  levels: ['top', 'middle', 'bottom'], strat: { lfl: [0.6, 1, 1.5], h2s: [0.5, 1, 2] },
  drillH: 1460,                                                                      // hours between enclosed space entry and rescue drills (two months)
  maxEvents: 8,
};
export const SPACE = Object.fromEntries(ESE.spaces.map((x) => [x.id, x]));
const ids = () => ESE.spaces.map((x) => x.id);

const newSpace = (sp) => ({ o2: sp.kind === 'cargo' ? 8 : 20.9, co2: sp.kind === 'cargo' ? 12 : 0.04, lfl: sp.kind === 'cargo' ? 25 : 0, co: 0, h2s: 0, fan: 0, hatch: 0, tVent: 0, tClosed: 0,
  test: 0, tTest: -1e9, tests: {}, tFirst: 0, badMeterUsed: 0, nEntries: 0, enteredMeter: 0, tExit: 0, reentryBad: 0, blanked: 0, inside: 0, ba: 0, meter: 0, tIn: 0, bad: 0, tBad: 0, cas: 0, down: 0, alarm: 0, tAlarm: 0, rescuing: 0, tRescue: 0, pgd: 0, ventLost: 0, nx: 0 });
const newMeter = (k) => ({ id: k, fit: 0, tBump: -1e9, bump: 0, batt: 100 });

export function initEse(s) {
  s.ese = { sel: 'w1p', sp: Object.fromEntries(ESE.spaces.map((x) => [x.id, newSpace(x)])), meters: [newMeter(1), newMeter(2)],
    permit: { space: '', valid: 0, from: 0, to: 0, items: {}, attendant: 0, oow: 0, comm: 0, rescue: 0, lights: 0, signed: 0, n: 0 },
    drillH: (s.mt && s.mt.h ? s.mt.h.cal : 0) - 1000, cas: 0, rescued: 0, events: [], n: 0 };   // the last drill about forty days ago
  s.ese.sp.w1p.o2 = 18.5; s.ese.sp.w1p.tClosed = 10 * 86400;                           // No.1 WBT closed ten days: rusting
}
export function upgradeEse(s) { if (!s.ese) initEse(s); }

/** The true atmosphere of a space as a meter at a level would see it (before the meter's own faults). */
export function atmosphere(s, id, level = 1) {
  const x = s.ese.sp[id], k = clamp(level, 0, 2);
  if (id === 'er' && s.fire) return { o2: s.fire.o2, co2: s.fire.cco2, lfl: 0, co: 0, h2s: 0 };
  if (id === 'cot1' && s.ta && s.ta.tanks['2p']) { const r = tankSample(s, '2p', Math.round(k)); return { o2: r.o2, co2: r.co2, lfl: Math.min(100, r.lfl), co: x.co, h2s: x.h2s * ESE.strat.h2s[k] }; }   // COT 2P: the layers of the tank model, the same reading on both pages
  return { o2: x.o2, co2: x.co2, lfl: x.lfl * ESE.strat.lfl[k], co: x.co, h2s: x.h2s * ESE.strat.h2s[k] };
}
/** What meter k reads of an atmosphere (its faults). */
export function meterRead(s, k, a) {
  const f = s.f, o2Dead = k === 1 && f.ese_o2cell > 0, lelDead = k === 2 && f.ese_lelcell > 0;
  return { o2: +(o2Dead ? 20.9 : a.o2).toFixed(1), co2: +a.co2.toFixed(2), lfl: +(lelDead ? 0 : a.lfl).toFixed(1), co: Math.round(a.co), h2s: +a.h2s.toFixed(1) };
}
export const safe = (r) => r.o2 >= ESE.lim.o2 - 0.05 && r.co2 < ESE.lim.co2 && r.lfl < ESE.lim.lfl && r.co < ESE.lim.oel.co * ESE.lim.oelFrac && r.h2s < ESE.lim.oel.h2s * ESE.lim.oelFrac;
const pgdAlarm = (r) => r.o2 < ESE.pgd.o2Lo || r.o2 > ESE.pgd.o2Hi || r.lfl > ESE.pgd.lfl || r.co > ESE.pgd.co || r.h2s > ESE.pgd.h2s;

/** The permit's section 1 (appendix 2): auto items verified against the plant, the others attested. */
export const PERMIT = [
  { id: 'p1', text: 'Space thoroughly ventilated by mechanical or natural means', auto: (s, x) => x.tVent >= 600 || (x.test && safe(x.test)) },
  { id: 'p2', text: 'Space segregated: connecting lines blanked or isolated, electrical equipment isolated', auto: (s, x) => !!x.blanked },
  { id: 'p3', text: 'Atmosphere tested with a calibrated instrument and found safe (20.9 % O2, CO2 < 0.5 %, < 1 % LFL, toxic < 50 % OEL)', auto: (s, x) => !!x.test && safe(x.test) && s.t - x.tTest < ESE.testValid && x.test.fit === 1 },
  { id: 'p4', text: 'Frequent atmosphere checks arranged while the space is occupied and after breaks' },
  { id: 'p5', text: 'Space ventilated continuously throughout the occupation', auto: (s, x) => !!x.fan || x.id === 'er' },
  { id: 'p6', text: 'Access and illumination adequate', auto: (s) => !!s.ese.permit.lights },
  { id: 'p7', text: 'Rescue equipment for this space (hoist, tripod, harness) ready for deployment', auto: (s) => !!s.ese.permit.rescue },
  { id: 'p8', text: 'Rescue and resuscitation equipment at the entrance for immediate use' },
  { id: 'p9', text: 'Attendant designated in constant attendance at the entrance', auto: (s) => !!s.ese.permit.attendant },
  { id: 'p10', text: 'Officer of the watch advised of the planned entry', auto: (s) => !!s.ese.permit.oow },
  { id: 'p11', text: 'Communication between all parties tested, emergency signals agreed', auto: (s) => !!s.ese.permit.comm },
  { id: 'p12', text: 'Emergency and evacuation procedures understood by all involved' },
  { id: 'p13', text: 'Equipment inspected and in good order; personnel properly clothed and equipped' },
];
export const permitOk = (s, x) => PERMIT.every((p) => (p.auto ? !!p.auto(s, x) : !!s.ese.permit.items[p.id]));
export const permitStatus = (s, x) => PERMIT.map((p) => ({ ...p, ok: p.auto ? !!p.auto(s, x) : !!s.ese.permit.items[p.id], attested: !!s.ese.permit.items[p.id] }));

function event(s, text, kind = 'event', log) { const e = s.ese; e.events.push({ t: s.t, text }); if (e.events.length > ESE.maxEvents) e.events.shift(); if (log) log(`ESE    ${text}`, kind); }

export function stepEse(s, dt, log) {
  const e = s.ese; if (!e) return;
  const f = s.f;
  for (const sp of ESE.spaces) {
    const x = e.sp[sp.id]; x.id = sp.id;
    if (sp.kind === 'er') { if (x.inside && s.fire && (s.fire.o2 < ESE.harm.o2)) x.bad = 1; else x.bad = 0; continue; }
    // ventilation and sources
    const fanOn = x.fan && !(f.ese_fan > 0 && sp.kind !== 'pumproom') ? 1 : 0;
    const Q = (fanOn ? sp.fan : 0) + (x.hatch ? sp.nat : 0);                          // m3/h
    const r = Q / sp.vol / 3600;
    if (sp.kind === 'crankcase' && s.cx) {                                              // the crankcase model's own oxygen; CO and CO2 from the explosion
      if (s.cx.n > (x.nx || 0)) { x.nx = s.cx.n; x.co = 900; x.co2 = 4; }
      x.o2 = s.cx.o2; if (fanOn && s.cx.doors) s.cx.o2 = lag(s.cx.o2, 21, 120, dt);
    } else if (sp.kind === 'ballast' || sp.kind === 'locker') {
      const rust = (f.ese_rust > 0 && sp.id === 'w1p' ? 3 : 1) * ESE.rust.closed * (Q > 0 ? 0 : x.tVent > 0 ? 2 : 1);   // faster just after ventilation stops
      x.o2 = Math.max(ESE.rust.min, x.o2 - rust * dt);
    }
    if (sp.kind === 'pumproom') { x.lfl += ESE.leak.pr * (f.ese_prleak || 0) * dt; x.h2s += ESE.leak.h2s * (f.ese_h2s || 0) * dt; }
    if (sp.kind === 'cargo') { x.h2s += ESE.leak.h2s * 0.3 * (f.ese_h2s || 0) * dt; }
    if (sp.kind === 'cargo' && s.ta && s.ta.tanks['2p']) x.fan = s.ta.tanks['2p'].fans > 0 ? 1 : 0;   // the fans of COT 2P are those of the cargo tank (tankatm.js)
    x.o2 = lag(x.o2, ESE.air.o2, r > 0 ? 1 / r : 1e12, dt); x.co2 = lag(x.co2, ESE.air.co2, r > 0 ? 1 / r : 1e12, dt);
    x.lfl = lag(x.lfl, 0, r > 0 ? 1 / r : 1e12, dt); x.co = lag(x.co, 0, r > 0 ? 1 / r : 1e12, dt); x.h2s = lag(x.h2s, 0, r > 0 ? 1 / r : 1e12, dt);
    x.lfl = Math.min(x.lfl, 100); x.h2s = Math.min(x.h2s, 500);
    if (sp.kind === 'cargo' && s.ta && s.ta.tanks['2p']) { const r = tankSample(s, '2p', 2); x.o2 = r.o2; x.co2 = r.co2; x.lfl = Math.min(100, r.lfl); }   // the space is COT 2P: its atmosphere from the tank model
    if (Q > 0) { x.tVent += dt; x.tClosed = 0; } else { x.tVent = Math.max(0, x.tVent - 4 * dt); x.tClosed += dt; }
    // people inside
    if (x.inside > 0) {
      x.tIn += dt;
      const a = atmosphere(s, sp.id, 2);
      x.bad = a.o2 < ESE.harm.o2 || a.h2s > ESE.harm.h2s || a.co > ESE.harm.co ? 1 : 0;
      if (x.bad && !x.ba) { x.tBad += dt; if (x.tBad > ESE.harm.tCollapse && x.down < x.inside) { x.down++; e.cas++; x.tBad = 0; event(s, `${sp.name}: a person has collapsed inside - attendant raises the alarm, NOBODY enters without breathing apparatus`, 'alarm', log); } }
      else x.tBad = 0;
      const rd = x.meter ? meterRead(s, x.meter, atmosphere(s, sp.id, 1)) : 0;
      x.pgd = rd && pgdAlarm(rd) ? 1 : 0;
      x.ventLost = !(x.fan && fanOn) && sp.kind !== 'er' ? 1 : 0;
    } else { x.bad = 0; x.tBad = 0; x.pgd = 0; x.ventLost = 0; x.tIn = 0; }
    if (x.rescuing) { x.tRescue += dt; if (x.tRescue > ESE.harm.tRescue) { x.rescuing = 0; e.rescued += x.down; x.inside = Math.max(0, x.inside - x.down); x.down = 0; event(s, `${sp.name}: casualty brought out by the rescue team with breathing apparatus - resuscitation at the entrance`, 'event', log); } }
    if (x.alarm) x.tAlarm += dt;
  }
  const p = e.permit;
  if (p.valid && (s.t > p.to || (p.space && !e.sp[p.space].fan && SPACE[p.space].kind !== 'er' && e.sp[p.space].inside === 0 && s.t - p.from > 3600))) { if (s.t > p.to) { p.valid = 0; event(s, 'Entry permit expired (eight hours): a new permit before any entry', 'alarm', log); } }
}

/** Actions from the page and the plays. Returns '' or the reason of a refusal. */
export function eseAction(s, op, arg, log) {
  const e = s.ese; if (!e) return 'no model';
  const x = e.sp[e.sel], sp = SPACE[e.sel], p = e.permit;
  switch (op) {
    case 'select': if (!SPACE[arg]) return 'no such space'; e.sel = arg; return '';
    case 'fan': if (!sp.fan) return 'this space has no portable fan: the engine room fans are run from the fire control station';
      if (sp.kind === 'cargo' && s.ta && s.ta.tanks['2p']) { const sel = s.ta.sel; s.ta.sel = '2p'; const why = tankAtmAction(s, 'fans', arg ? TA.fan.n : 0); s.ta.sel = sel; if (why) return `${why}: page Cargo tank atmosphere`; }
      x.fan = arg ? 1 : 0; return '';
    case 'hatch': if (sp.kind === 'er') return 'not a hatch'; x.hatch = arg ? 1 : 0; return '';
    case 'bump': {
      const m = e.meters[arg - 1]; if (!m) return 'no such meter';
      const rd = meterRead(s, arg, { o2: ESE.bump.o2, co2: 0.04, lfl: ESE.bump.lfl, co: ESE.bump.co, h2s: ESE.bump.h2s });
      const ok = Math.abs(rd.o2 - ESE.bump.o2) < 0.5 && Math.abs(rd.lfl - ESE.bump.lfl) / ESE.bump.lfl < ESE.bump.tol && Math.abs(rd.co - ESE.bump.co) / ESE.bump.co < ESE.bump.tol && Math.abs(rd.h2s - ESE.bump.h2s) / ESE.bump.h2s < ESE.bump.tol;
      m.fit = ok ? 1 : 0; m.tBump = s.t; m.bump = rd;
      event(s, `Meter ${arg} bump test: O2 ${rd.o2} % (gas ${ESE.bump.o2}), ${rd.lfl} % LFL (${ESE.bump.lfl}), CO ${rd.co} ppm (${ESE.bump.co}), H2S ${rd.h2s} ppm (${ESE.bump.h2s}) - ${ok ? 'FIT for use' : 'FAILED: not to be used'}`, ok ? 'event' : 'alarm', log);
      return '';
    }
    case 'test': {
      const k = arg && arg.meter ? arg.meter : 1, lv = arg && arg.level !== undefined ? arg.level : 1, m = e.meters[k - 1]; if (!m) return 'no such meter';
      if (s.t - m.tBump > 12 * 3600) return `meter ${k}: bump test before use (today)`;
      const rd = meterRead(s, k, atmosphere(s, e.sel, lv)); rd.level = ESE.levels[lv]; rd.meter = k; rd.fit = m.fit; rd.t = s.t;
      x.test = rd; x.tTest = s.t; if (!x.tests) x.tests = {}; x.tests[ESE.levels[lv]] = rd; if (!x.tFirst) x.tFirst = s.t; if (!m.fit) x.badMeterUsed = 1;
      event(s, `${sp.name} tested at the ${ESE.levels[lv]} with meter ${k}${m.fit ? '' : ' (NOT FIT)'}: O2 ${rd.o2} %, CO2 ${rd.co2} %, ${rd.lfl} % LFL, CO ${rd.co} ppm, H2S ${rd.h2s} ppm - ${safe(rd) ? 'safe' : 'NOT SAFE'}`, safe(rd) ? 'event' : 'alarm', log);
      return '';
    }
    case 'blank': x.blanked = arg ? 1 : 0; return '';
    case 'attest': { const it = PERMIT.find((q) => q.id === arg); if (!it) return 'no such item'; if (it.auto) return 'this item is verified by the plant'; p.items[arg] = p.items[arg] ? 0 : 1; return ''; }
    case 'attendant': p.attendant = arg ? 1 : 0; return '';
    case 'oow': p.oow = 1; return '';
    case 'comm': p.comm = 1; return '';
    case 'rescueq': p.rescue = 1; return '';
    case 'lights': p.lights = 1; return '';
    case 'sign': {
      if (!permitOk(s, x)) { const miss = permitStatus(s, x).filter((q) => !q.ok).map((q) => q.id); return `permit incomplete: ${miss.join(', ')}`; }
      const hours = clamp(+arg || 8, 1, 8); p.space = e.sel; p.valid = 1; p.from = s.t; p.to = s.t + hours * 3600; p.signed = 1; p.n++;
      event(s, `Entry permit signed by the responsible person for ${sp.name}, valid ${hours} h`, 'event', log); return '';
    }
    case 'cancel': p.valid = 0; p.space = ''; p.items = {}; p.attendant = 0; p.oow = 0; p.comm = 0; p.rescue = 0; p.lights = 0; p.signed = 0; return '';
    case 'enter': {
      const n = clamp(Math.round(+(arg && arg.n) || 1), 1, 3), ba = arg && arg.ba ? 1 : 0, meter = arg && arg.meter ? arg.meter : 0;
      if (!p.valid || p.space !== e.sel) return 'no valid entry permit for this space';
      if (!ba && !(x.test && safe(x.test) && s.t - x.tTest < ESE.testValid)) return 'no safe test of the atmosphere within the last 30 minutes: retest, or breathing apparatus';
      if (!p.attendant) return 'no attendant at the entrance';
      if (meter && !e.meters[meter - 1].fit) return `meter ${meter} is not fit for use`;
      if (x.tExit && x.tTest < x.tExit && !ba) x.reentryBad = 1;
      x.inside += n; x.ba = ba; x.meter = meter; x.tIn = 0; x.nEntries++; if (!x.enteredMeter) x.enteredMeter = meter; event(s, `${n} person(s) entered ${sp.name}${ba ? ' with breathing apparatus' : ''}${meter ? ` carrying meter ${meter}` : ' WITHOUT a personal gas detector'}`, 'event', log); return '';
    }
    case 'exit': if (!x.inside) return 'nobody inside'; { const out = x.inside - x.down; x.inside = x.down; x.tExit = s.t; if (!x.inside) { x.ba = 0; x.meter = 0; } event(s, `${out} person(s) out of ${sp.name}${x.down ? ` - ${x.down} still inside, down` : ''}`, 'event', log); } return '';
    case 'alarm': if (!x.inside) return 'nobody inside'; x.alarm = 1; x.tAlarm = 0; event(s, `${sp.name}: the attendant raises the alarm - rescue team called`, 'alarm', log); return '';
    case 'rescue': {
      if (!x.down) return 'nobody down inside';
      const ba = arg && arg.ba ? 1 : 0;
      if (!ba) { e.cas++; x.down++; x.inside++; event(s, `${sp.name}: a rescuer went in WITHOUT breathing apparatus and collapsed too`, 'alarm', log); return ''; }
      if (x.alarm && x.tAlarm < ESE.harm.tCall) return 'the rescue team is on its way: do not enter alone';
      x.rescuing = 1; x.tRescue = 0; event(s, `${sp.name}: rescue team entering with breathing apparatus, lifeline and resuscitator`, 'event', log); return '';
    }
    default: return 'no such action';
  }
}
/** The instruments calibrated by the service: faults gone, both fit, bump tests to be done anew. */
export function metersCalibrated(s) { if (!s.ese) return; for (const m of s.ese.meters) { m.fit = 1; m.tBump = s.t; } }
/** The two-monthly entry and rescue drill. */
export function drillDone(s) { if (!s.ese) return; s.ese.drillH = s.mt.h.cal; }
export const drillOverdue = (s) => !s.ese || s.mt.h.cal - s.ese.drillH > ESE.drillH;
