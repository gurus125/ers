// The watch-keeper's round: the way from machine to machine, what is looked at there, the readings and the findings in the round
// sheet, the noise on the way, and what the round was worth when it is closed.
//
//  STCW Code A-VIII/2, part 4-2: the machinery in one's charge is inspected periodically, and adequate rounds of the machinery and
//  steering-gear spaces are made to observe and report malfunctions (paragraph 69); at anchor and in port periodic inspection of all
//  operating and stand-by machinery, and frequent rounds (83.2, 104.3). Which places belong to a round it leaves to the ship: the
//  areas below, the number of machines to be looked at in each and the seconds a look takes are the simulator's own.
//
//  The person    one watch-keeper, who stands at a machine or is on the way to one. In the three-dimensional view the person walks
//                by themselves, on the deck plan the way takes the time of arrange.js. Whoever is in the engine room when the
//                evacuation alarm sounds leaves with the others; until then the muster is not complete.
//  The sheet     readings (the local instruments, next to those of the round before) and findings: what is not as it should be.
//                Whether an entry is right nobody says before the sheet is closed.
//  Noise         the share of the day's noise used up on the way (noise.js), with or without ear muffs.
import { DECK, ROOM, THING, THINGS, THING_OF_MOTOR, boxOf, frontOf, placeName, roomAt, walkTime } from './arrange.js';
import { SENSE, effects, gaugeText, gaugesAt, glassAt, glassText, senseAt, signsAt, toFind } from './senses.js';
import { SPACE_BY_ID, dBA, hoursAt, muffled, noiseAt } from './noise.js';

export const RND = { wade: 1.1, idle: 180, read: 2, keep: 8, notes: 40, step: 5, react: 30, near: 14 };       // nobody stands in deeper water [m]; seconds per instrument; sheets kept; entries in one; noise every [s]; leaving after the evacuation alarm [s]; machines heard directly within [m]; without a word from the person for so long, they go back to the control room [s]
/** The areas of a round: n of their machines have to be looked at. opt: not on every round. */
export const AREAS = [
  { id: 'sft', name: 'Stern tube, shaft and turning gear', th: ['stlo', 'stb', 'tgear'], n: 2 },
  { id: 'blg', name: 'Bilge wells and bilge plant', th: ['wlS', 'wlP', 'wlF', 'ows', 'blgp', 'bman'], n: 4 },
  { id: 'lo', name: 'Lubricating oil', th: ['lop1', 'lop2', 'loc', 'lof', 'cyt'], n: 3 },
  { id: 'cw', name: 'Sea water and low temperature water', th: ['swp1', 'swp2', 'ltp1', 'ltp2', 'cc1', 'cc2', 'ltv', 'strL', 'strH', 'ltx'], n: 5 },
  { id: 'jw', name: 'Jacket water and fresh water generator', th: ['jwp1', 'jwp2', 'jwh', 'jwc', 'jwx', 'fwg', 'fwej'], n: 3 },
  { id: 'air', name: 'Compressed air', th: ['mac1', 'mac2', 'ar1', 'ar2', 'cas'], n: 3 },
  { id: 'eng', name: 'Main engine: local stand, crankcase, hydraulics, scavenge air', th: ['los', 'cd', 'msv', 'hps', 'hcu', 'sac'], n: 4 },
  { id: 'top', name: 'Main engine: cylinder tops, exhaust receiver, turbocharger', th: ['cyl1', 'cyl2', 'cyl3', 'cyl4', 'cyl5', 'cyl6', 'exr', 'tc'], n: 5 },
  { id: 'gen', name: 'Generators', th: ['dg1', 'dg2', 'dg3', 'ttg', 'dgdop'], n: 3 },
  { id: 'fo', name: 'Fuel oil: booster system and service tanks', th: ['fsp1', 'fsp2', 'fcp1', 'fcp2', 'foh', 'fov', 'fof', 'sett', 'serv', 'mdot'], n: 4 },
  { id: 'pur', name: 'Purifier room', th: ['hpur1', 'hpur2', 'dpur', 'lopur', 'purh'], n: 3 },
  { id: 'blr', name: 'Boiler and feed water', th: ['blr', 'bfp', 'hw', 'bfw1', 'bfw2', 'egc1', 'egc2'], n: 3 },
  { id: 'aux', name: 'Fresh water, sewage, incinerator, fans, refrigeration', th: ['hyd1', 'fwhp', 'fwhp2', 'cal', 'sew', 'inc', 'wot', 'erf1', 'erf2', 'accp', 'acf', 'refc1', 'refc2'], n: 4 },
  { id: 'sgr', name: 'Steering gear room', th: ['sgear', 'sgp1', 'sgp2', 'sgl'], n: 2 },
  { id: 'emg', name: 'Emergency generator room', th: ['edg', 'esb', 'ear', 'eac'], n: 2, opt: 1 },
];
const AREA_OF = {}; for (const a of AREAS) for (const t of a.th) AREA_OF[t] = a.id;
const BIT = { see: 1, hear: 2, feel: 4, smell: 8, read: 16 };
const r1 = (x) => Math.round(x * 10) / 10, sig = (x) => +x.toPrecision(5);
/** Is a machine in the space that the CO2 is let into? Control room, steering gear room and emergency generator room are not. */
export const inSpace = (th) => { const t = THING[th]; if (!t || t.d === 'E') return 0; const r = roomAt(t.x, t.y, DECK[t.d].z); return r === 'ecr' || r === 'sgr' ? 0 : 1; };
/** The water at a place [m above the keel]: the steering gear room has its own, the emergency generator room none. */
const waterAt = (s, p) => { const r = roomAt(...p); return !s.fld || r === 'emg' ? -1 : r === 'sgr' ? s.fld.sgZ : s.fld.z; };
export const tooDeep = (s, p) => waterAt(s, p) - p[2] > RND.wade;
const deepAt = (s, th) => { const f = THING[th] && frontOf(THING[th]); return !!f && tooDeep(s, f.p); };
/** The nearest machine where one can stand when the water has risen. */
export function dryThing(s, from) { let best = 'edg', t = Infinity; for (const x of THINGS) { if (deepAt(s, x.id)) continue; const w = walkTime(from, x.id); if (w < t) { t = w; best = x.id; } } return best; }
/** All local instruments as they stand now: machine -> values in the order of its instruments, the level glass last. */
export const readingsAt = (s, th) => { const l = gaugesAt(s, th).map((g) => sig(g.v)), q = glassAt(s, th); if (q) l.push(sig(100 * q.v)); return l; };
export const readAll = (s) => { const o = {}; for (const t of THINGS) { const l = readingsAt(s, t.id); if (l.length) o[t.id] = l; } return o; };

export function initRound(s) {
  s.rnd = { at: 'con', pl: 'ecr', in: 0, to: '', tGo: 0, tArr: 0, lk: null, last: null, on: 0, no: 0, t0: 0, who: '', seen: {}, read: {}, notes: [], prev: {}, tPrev: 0, sheets: [], ear: 0, dose: 0, bare: 0, alone: 0, dba: 0, fx: [], tN: 0, tEv: 0, cas: 0 };
}
/** A state from before the rounds: the readings of the watch before are those of its instruments at the time of loading. */
export function upgradeRound(s) { const r = s.rnd; if (r) { if (r.at && !THING[r.at]) r.at = 'con'; if (r.to && !THING[r.to]) r.to = ''; return; } initRound(s); s.rnd.prev = readAll(s); s.rnd.tPrev = s.clock - 4 * 3600; }

// ---------------------------------------------------------------- noise at the place of the person
const ENG = [2.8, -1.95, 1.2, 11.5, 1.95, 11], away = (b, x, y, z) => Math.hypot(Math.max(b[0] - x, 0, x - b[3]), Math.max(b[1] - y, 0, y - b[4]), Math.max(b[2] - z, 0, z - b[5]));
const ROOMS2 = { acr: { id: 'acr', from: 'blr', tl: 'door', sw: 25, R: 25, own: 'acr', d: 1.5, vent: 55 }, hyd: { id: 'hyd', from: 'blr', tl: 'door', sw: 28, R: 25, own: 'hyd', d: 1.5, vent: 50 } };
const HALL = Object.entries(THING_OF_MOTOR).filter(([, t]) => !roomAt(THING[t].x, THING[t].y, DECK[THING[t].d].z)).map(([m, t]) => [m, boxOf(THING[t])]);
const FIX = [['me', ENG], ...['tc', 'dg1', 'dg2', 'dg3', 'blr'].map((k) => [k, boxOf(THING[k])]), ['tg', boxOf(THING.ttg)]];
/** The space of the noise model for a place: a room, or the hall with the distances to the machines round about. */
export function spaceHere(x, y, z) {
  const r = roomAt(x, y, z); if (r) return SPACE_BY_ID[ROOM[r].sp] || ROOMS2[r];
  const zone = z < 4 ? 'flo' : z < 6.5 ? 'loc' : z < 9 ? (x > 13 ? 'gen' : 'loc') : z < 11 && x > 13 ? 'blr' : z > 15 ? 'emg' : 'top', near = {}; if (zone === 'emg') return SPACE_BY_ID.emg;
  for (const [id, b] of FIX) near[id] = Math.max(0.3, away(b, x, y, z + 1.5)); for (const [id, b] of HALL) { const d = away(b, x, y, z + 1.5); if (d < RND.near && near[id] === undefined) near[id] = Math.max(0.3, d); }
  return { id: 'here', zone, hall: 1, near };
}
const placeOfThing = (th) => { const f = frontOf(THING[th]); return f ? f.p : [THING[th].x, THING[th].y, DECK[THING[th].d].z]; };

// ---------------------------------------------------------------- the sheet
export const machines = (r) => Object.keys(r.seen).length;
/** The areas with the machines looked at: [{ id, name, k, n, ok, opt }]. */
export const areasOf = (seen) => AREAS.map((a) => { const k = a.th.filter((t) => seen[t]).length; return { id: a.id, name: a.name, k, n: a.n, ok: k >= a.n ? 1 : 0, opt: a.opt || 0 }; });
export const complete = (seen) => areasOf(seen).every((a) => a.ok || a.opt);
/** Has the round sheet, open or closed since a time, a right finding at this machine? */
export const roundNote = (s, th, since = -1) => !!s.rnd && (s.rnd.notes.some((n) => n.th === th && n.ok === 1 && n.t >= since) || s.rnd.sheets.some((q) => q.notes.some((n) => n.th === th && n.ok === 1 && n.t >= since)));
/** The last closed sheet since a time, or null. */
export const lastSheet = (s, since = -1) => { const q = s.rnd && s.rnd.sheets[0]; return q && q.t1 >= since ? q : null; };
/** Findings that were none, in the open sheet and those closed since a time. */
export const wrongNotes = (s, since = -1) => [...s.rnd.notes, ...s.rnd.sheets.flatMap((q) => q.notes)].filter((n) => !n.ok && n.t >= since).length;

function close(s, log) {
  const r = s.rnd, bad = {}; for (const x of toFind(s)) (bad[x.th] = bad[x.th] || []).push(x.x);
  const found = new Set(r.notes.filter((n) => n.ok === 1).map((n) => n.th)), miss = Object.keys(bad).filter((th) => !found.has(th)).map((th) => [th, bad[th][0], r.seen[th] ? 1 : 0]);
  const A = areasOf(r.seen), sheet = { no: r.no, t0: r.t0, t1: s.t, clock: s.clock, who: r.who, m: machines(r), areas: A.filter((a) => a.ok).map((a) => a.id), full: complete(r.seen) ? 1 : 0, notes: r.notes, wrong: r.notes.filter((n) => !n.ok).length, miss: miss.slice(0, 30), dose: r1(r.dose - r.dose0), bare: Math.round(r.bare), alone: Math.round(r.alone) };
  r.sheets.unshift(sheet); r.sheets.length = Math.min(r.sheets.length, RND.keep);
  if (Object.keys(r.read).length) { for (const th in r.read) r.prev[th] = r.read[th].slice(1); r.tPrev = s.clock; }
  r.on = 0; r.seen = {}; r.read = {}; r.notes = [];
  log(`ROUND  Round sheet No. ${sheet.no} closed: ${Math.round((sheet.t1 - sheet.t0) / 60)} min, ${sheet.m} machines looked at, ${sheet.notes.length} finding${sheet.notes.length === 1 ? '' : 's'} entered${sheet.full ? '' : '; not all areas visited'}`, 'action');
}

/** Commands of the person on the round. Returns '' or the reason why nothing happened. */
export function roundAction(s, op, a = {}, log = () => {}) {
  const r = s.rnd, who = String(a.who || '').slice(0, 40), mine = !r.on || !who || !r.who || r.who === who;
  if (!r) return 'no round here'; if (r.cas) return op === 'reset' ? ((r.cas = 0), (r.at = 'con'), (r.pl = 'ecr'), '') : 'the watch-keeper has been hurt';
  if (!mine) return op === 'at' ? '' : 'another station is making the round';               // who only walks along does not move the watch-keeper
  r.tCmd = s.t;
  const th = r.at, t = THING[th];
  switch (op) {
    case 'start':
      if (r.on) return 'a round is being made already';
      Object.assign(r, { on: 1, no: r.no + 1, t0: s.t, who, seen: {}, read: {}, notes: [], dose0: r.dose, bare: 0, alone: 0 }); log(`ROUND  Round No. ${r.no} started${s.watch.dm ? '' : s.watch.ums ? ', dead-man alarm not switched on' : ''}`, 'action'); return '';
    case 'end': if (!r.on) return 'no round is being made'; r.lk = null; close(s, log); return '';
    case 'ear': r.ear = a.on ? 1 : 0; return '';
    case 'go': {                                                                                     // along the deck plan
      if (!THING[a.th]) return 'no such machine'; if (r.to) return 'on the way already'; if (deepAt(s, a.th)) return 'the water stands too deep there'; const from = th || (r.pl === 'emg' ? 'edg' : 'con'); if (a.th === from) { r.at = from; return ''; }
      const w = walkTime(from, a.th); if (!Number.isFinite(w)) return 'no way there'; Object.assign(r, { to: a.th, at: '', tGo: s.t, tArr: s.t + w, lk: null, in: inSpace(from) || inSpace(a.th) }); return '';
    }
    case 'at':                                                                                       // walked there in the three-dimensional view
      if (a.th && !THING[a.th]) return 'no such machine'; r.to = ''; if (a.th !== r.at) r.lk = null; r.at = a.th || ''; r.pl = String(a.pl || '').slice(0, 4); r.in = r.at ? inSpace(r.at) : ['ecr', 'sgr', 'emg', 'acc'].includes(r.pl) ? 0 : 1; return '';
    case 'look': {
      if (!t) return 'stand at a machine first'; if (!SENSE[a.k]) return 'nothing to do that with'; r.lk = { th, k: a.k, t0: s.t, t1: s.t + SENSE[a.k].t }; return '';
    }
    case 'read': { if (!t) return 'stand at a machine first'; const n = readingsAt(s, th).length; if (!n) return 'there is no instrument at this machine'; r.lk = { th, k: 'read', t0: s.t, t1: s.t + Math.min(10, RND.read * n) }; return ''; }
    case 'note': {
      if (!r.on) return 'start a round first: there is no sheet to write on'; if (!t) return 'stand at the machine'; if (r.notes.length >= RND.notes) return 'the sheet is full';
      const c = String(a.c || ''), g = gaugesAt(s, th).find((x) => x.c === c), q = c === 'glass' ? glassAt(s, th) : null; let x = '', ok = 0, why = '';
      if (g) { x = gaugeText(g); ok = g.bad ? 1 : g.why ? 2 : 0; why = g.why; } else if (q) { x = glassText(q); ok = q.bad; } else { const L = r.last && r.last.th === th ? r.last.L : [], e = L.find((y) => y.c === c && (!a.k || y.k === a.k)) || signsAt(s, th).find((y) => y.at && y.c === c); if (!e) return 'look first: that has not been noticed here'; x = e.x; ok = e.bad ? 1 : 0; }
      if (r.notes.some((n) => n.th === th && n.c === c && n.x === x)) return 'it is in the sheet already';
      const n = { t: s.t, clock: s.clock, th, c, x, ok: +ok }; if (why) n.why = why; r.notes.push(n);                      // ok: 1 a finding, 0 none, 2 outside its range for a good reason
      r.seen[th] = r.seen[th] || BIT.see; log(`ROUND  ${t.n}: ${x}`, 'action'); return '';
    }
    case 'strike': { const n = r.notes[+a.i]; if (!r.on || !n) return 'no such entry'; r.notes.splice(+a.i, 1); log(`ROUND  Struck out: ${THING[n.th].n}: ${n.x}`, 'action'); return ''; }
    default: return 'unknown';
  }
}

/** Every quarter of a second: the way, the look, the noise, the evacuation. */
export function stepRound(s, dt, log) {
  const r = s.rnd; if (!r) return;
  if (r.to && s.t >= r.tArr) { r.at = r.to; r.to = ''; r.in = inSpace(r.at); const t = THING[r.at]; r.pl = roomAt(t.x, t.y, DECK[t.d].z) || t.d; }
  if (!r.cas && deepAt(s, r.at || r.to)) { const q = dryThing(s, r.at || r.to), t = THING[q]; Object.assign(r, { at: q, to: '', lk: null, in: inSpace(q), pl: roomAt(t.x, t.y, DECK[t.d].z) || t.d }); log(`ROUND  The water stands too deep: the watch-keeper has climbed out, now at ${t.n}`, 'event'); }
  if (r.lk && s.t >= r.lk.t1) {
    const { th, k } = r.lk; r.lk = null; if (r.on) r.seen[th] = (r.seen[th] || 0) | BIT[k];
    if (k === 'read') { const l = readingsAt(s, th); if (r.on) r.read[th] = [Math.round(s.clock), ...l]; r.last = { th, k, t: s.t, L: [], v: l }; } else r.last = { th, k, t: s.t, L: senseAt(s, th, k).map((x) => ({ c: x.c, k: x.k, x: x.x, bad: x.bad ? 1 : 0 })) };
  }
  if (r.last && r.last.th !== r.at && !r.to) r.last = null;
  if (r.tCmd && s.t - r.tCmd > RND.idle && !r.on && !r.to && !r.cas && (r.in || r.pl !== 'ecr')) { r.tCmd = 0; const w = walkTime(r.at || 'dg1', 'con'); Object.assign(r, { to: 'con', at: '', tGo: s.t, tArr: s.t + (Number.isFinite(w) ? w : 60), lk: null }); }
  // ---- the noise on the way ----
  r.tN += dt; const new1 = r.dbAt !== r.at; if (r.tN >= RND.step || new1) { r.dbAt = r.at; r.fx = effects(s); const [x, y, z] = placeOfThing(r.at || r.to || 'con'), N = noiseAt(s, spaceHere(x, y, z)), out = !!r.in || !['ecr', ''].includes(r.pl); r.dba = r1(N.a); if (out) { const L = r.ear ? dBA(muffled(N.b)) : N.a; r.dose = Math.min(999, r.dose + (100 * r.tN) / 3600 / Math.max(hoursAt(L), 1e-3)); if (!r.ear && N.a > 85) r.bare += r.tN; if (!s.watch.dm) r.alone = (r.alone || 0) + r.tN; } r.tN = 0; }
  // ---- evacuation and CO2 ----
  const f = s.fire;
  if (r.in && f.dis && !r.cas) { r.cas = 1; f.cas += 1; r.lk = null; r.to = ''; if (r.on) close(s, log); log('ROUND  The watch-keeper was still in the engine room when the CO2 was released', 'alarm'); }
  if (r.in && f.evac && !r.cas) { r.tEv += dt; if (r.tEv >= RND.react + (Number.isFinite(walkTime(r.at || r.to || 'dg1', 'con')) ? walkTime(r.at || r.to || 'dg1', 'con') : 60)) { r.to = ''; r.at = 'con'; r.pl = 'ecr'; r.in = 0; r.lk = null; r.tEv = 0; r.fled = (r.fled || 0) + 1; log('ROUND  The watch-keeper on the round has left the engine room and reports at the muster station', 'action'); } } else r.tEv = 0;
}
/** The names of machines as somebody says them. */
const spoken = (th) => THING[th].n.replace(/:.*$/, '').replace(/\bSW\b/, 'sea water').replace(/\bFW\b/, 'fresh water').replace(/\bLO\b/, 'lubricating oil').replace(/\bHFO\b/, 'heavy fuel oil').replace(/\bMDO\b/, 'diesel oil').replace(/\bFO\b/, 'fuel oil').replace(/\bLT\b/, 'low temperature').replace(/\bHT\b/, 'high temperature').replace(/^No\.(\d)/, 'No. $1').replace(/ (?=[A-Z][a-z])/g, ' ').replace(/ [A-Z][a-z]+/g, (w) => w.toLowerCase()).replace(/,/g, '').replace(/^(?!No\. )(.)/, (w) => `the ${w.toLowerCase()}`).replace(/^the (?=cylinder \d)/, '');
/** The last sheet in one sentence. */
export function roundWords(s) {
  const q = s.rnd && s.rnd.sheets[0]; if (!q) return 'The round is finished.'; const l = [...new Set(q.notes.map((n) => n.th))].map(spoken), k = l.length;
  return `The round is finished. ${k ? `I have found something at ${k > 3 ? `${l.slice(0, 3).join(', ')} and ${k - 3} more ${k === 4 ? 'place' : 'places'}` : k === 1 ? l[0] : `${l.slice(0, -1).join(', ')} and ${l[k - 1]}`}.` : 'Everything is in order.'}`;
}
/** ... and what the chief engineer says to it. */
export function roundReply(s) {
  const q = s.rnd.sheets[0], m = AREAS.find((a) => !a.opt && !q.areas.includes(a.id));
  if (m) return `Thank you. Your sheet is not complete, I miss this: ${m.name.charAt(0).toLowerCase() + m.name.slice(1)}. Go there too.`;
  if (q.notes.some((n) => /starting air pipe/.test(n.x))) return 'Thank you. Keep away from the hot starting air pipe. I arrange a stop with the bridge, and we change that valve before the next manoeuvre. Put the other things right now, and tell the bridge before something changes for them.';
  return q.notes.length ? 'Thank you. Put right what you can now, the rest goes on the work list. Tell the bridge before something changes for them.' : 'Thank you. Have a good watch.';
}
export { AREA_OF, placeName };
