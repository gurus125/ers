// The noise on board: what the running machinery makes of the spaces, what can still be heard and understood in it.
//
//  Sources    sound power in octave bands after the estimating rules of a public engineering manual (US UFC 3-450-01, formerly
//             TM 5-805-4, appendix C): the casing of a reciprocating engine, Lw = 93 + 10 lg(hp) + A + B + C + D (eq. C-6, tables
//             C-16 and C-17); the inlet of its turbocharger, 94 + 5 lg(hp) - L/6 (eq. C-7, table C-18); pumps with their motors
//             (tables C-11, C-12), compressors (C-15), the boiler front (C-5), fans, Kw + 10 lg Q + 20 lg P (eq. C-5, table C-13).
//  Rooms      near a source its power spreads over the surface around it, and the walls throw the sound back:
//             Lp = Lw + 10 lg(Q / 4 pi r^2 + 4 / R); behind a wall Lp2 = Lp1 - TL + 10 lg(1/4 + Sw / R2) (eq. 4-1).
//  Limits     IMO Code on noise levels, resolution MSC.337(91), 4.2, for ships of 10,000 gross tonnage and more; hearing
//             protectors above 85 dB(A), 4.1.3; the zones of 5.3. Time without protectors: 8 h at 85 dB(A), half of it for every
//             3 dB more (guidance of the UK's MGN 658, annex 1, whose typical levels the figures were compared with).
//  Speech     the speech transmission index of a link that adds noise but no echo: in every octave the ratio of speech to
//             noise, to what the band below masks and to the threshold of hearing, limited to +-15 dB, (SNR + 15) / 30, weighted
//             for a male voice (weights, spectrum, masking and thresholds as printed in the Architectural Institute of Japan's
//             benchmark for acoustical parameters). Bad below 0.30, poor to 0.45, fair to 0.60, good to 0.75, excellent above:
//             the five steps in which a mariner answers "How do you read me?" (IMO resolution A.918(22), A 6.1).
//
//  The simulator's own: the size of the engine room as a hall for sound, the losses between its flats and through its walls
//  (at the floor plates only what comes round the engine: its lower part radiates little), the change of the noise with speed and load, the levels of the accommodation, the distances, and everything about the devices.
import { clamp, sat01 } from '../core/util.js';
import { MOTORS } from '../core/plant.js';
import { windOf } from './plume.js';

const lg = Math.log10, HP = 1 / 0.7457, p10 = (x) => 10 ** (x / 10);
export const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
/** A-weighting of the octaves [dB]. */
export const AW = [-26.2, -16.1, -8.6, -3.2, 0, 1.2, 1, -1.1];
export const NS = {
  hall: [500, 700, 900, 1000, 1100, 1100, 1200, 1400],       // room constant of the engine room per octave [m2]
  small: 8,                                                  // sound power of a small machine over its level at 3 ft [dB]
  me: { kW: 9000, rpm: 120, l: 8, w: 3.6, h: 8.5, n: 30, ld: 3 },   // rating, size [m]; own: 30 lg of the speed, 3 dB less without load
  ms: { kW: 4500, rpm: 720, l: 8.6, w: 2.4, h: 4.2, n: 30, ld: 3 },  // one of the two engines of the second ship
  gear: { l: 3.6, w: 3.8, h: 2.6 },                          // its reduction gear: 78 + 3 lg(r/min of the slow shaft) + 4 lg(hp) in every octave at 3 ft, 3 dB less at 63 Hz
  dg: { kW: 945, rpm: 720, l: 6.5, w: 1.7, h: 2.6, n: 30, ld: 3 },
  eg: { kW: 265, rpm: 1800, l: 2.6, w: 1, h: 1.6, n: 30, ld: 3 },
  tc: 50,                                                    // the inlet of a turbocharger: 50 lg of its speed
  fan: { q: 13, p: 500, duct: [0, 3, 6, 9, 10, 10, 10, 10] },  // supply fan of the engine room [m3/s, Pa]; lost in its ducts [dB]
  quiet: 48,                                                 // a dead engine room [dB(A)]
  protect: 85, dose: 85, half: 3,                            // hearing protectors above; full day's noise in 8 h; time halved per [dB]
  muff: [8, 12, 18, 25, 28, 30, 33, 33],                     // ear muffs [dB]
  over: 10,                                                  // a signal is surely heard this much above the noise (46 CFR 113.25-12)
};
// ---- tables of the manual, octaves 63 to 8000 Hz ----
const CAS = { slow: [12, 6, 5, 7, 9, 12, 18, 28], mid: [9, 7, 8, 7, 7, 9, 13, 19], fast: [14, 7, 7, 8, 6, 7, 13, 20] }, TCI = [11, 13, 13, 12, 9, 8, 9, 17], PMP = [12, 11, 9, 9, 6, 9, 13, 19];
const CMP = [[81, 81, 80, 83, 86, 86, 84, 81], [84, 84, 83, 86, 89, 89, 87, 84], [87, 87, 86, 89, 92, 92, 90, 87]], BOIL = [90, 90, 87, 84, 82, 80, 76, 70], VANE = [46, 46, 43, 40, 38, 33, 27, 25];

/** Sound power of the casing of a reciprocating engine, all bands together [dB]: rated power [kW], speed [rpm]. */
export const casing = (kW, rpm) => 93 + 10 * lg(kW * HP) + (rpm < 600 ? -5 : rpm <= 1500 ? -2 : 0);
/** ... in octaves. */
export const casingBands = (kW, rpm) => { const L = casing(kW, rpm), c = rpm < 600 ? CAS.slow : rpm <= 1500 ? CAS.mid : CAS.fast; return c.map((x) => L - x); };
/** Sound power of the inlet of the turbocharger in octaves: rated power [kW], length of a duct before it [ft]. */
export const inletBands = (kW, duct = 0) => { const L = 94 + 5 * lg(kW * HP) - duct / 6; return TCI.map((x) => L - x); };
/** Sound pressure 3 ft from a pump with its motor [dB]. */
export const pumpLevel = (kW, rpm = 1750) => { const h = Math.max(kW * HP, 1), i = rpm >= 3000 ? 0 : rpm >= 1600 ? 1 : rpm >= 1000 ? 2 : 3; return h < 100 ? [71, 74, 69, 67][i] + 10 * lg(h) : [85, 88, 83, 81][i] + 3 * lg(h); };
const pumpBands = (kW, rpm) => { const L = pumpLevel(kW, rpm) + NS.small; return PMP.map((x) => L - x); };
/** Sound pressure 3 ft from a compressor in octaves. */
export const compressorBands = (kW) => { const h = kW * HP; return CMP[h < 2.5 ? 0 : h < 9.5 ? 1 : 2]; };
const fanBands = (q, p, n = 1) => { const L = 10 * lg(q * 2118.9) + 20 * lg(p / 249.1); return VANE.map((x, i) => x + (i === 1 ? 6 : 0) + L + 50 * lg(Math.max(n, 0.05)) - NS.fan.duct[i]); };
export const BOILER = BOIL;

/** The level [dB(A)] of octaves. */
export const dBA = (b) => 10 * lg(b.reduce((x, L, i) => x + p10(L + AW[i]), 1e-3));
/** The speech interference level: the mean of the octaves 500, 1000 and 2000 Hz [dB] (table 2-2 of the manual). */
export const sil = (b) => (b[3] + b[4] + b[5]) / 3;
/** Octaves of a given shape whose level is L [dB(A)]. */
const shaped = (L, rel) => { const o = L - dBA(rel); return rel.map((x) => x + o); };
const VENT = [12, 8, 3, -2, -5, -9, -14, -20], RUMBLE = [22, 16, 8, 0, -6, -12, -18, -26], WIND = [6, 5, 3, 0, -3, -7, -12, -18];

// ---- the machines and where they stand ----
const AT = { hpur1: 'pur', hpur2: 'pur', dpur: 'pur', lopur: 'pur', sgp1: 'sgr', sgp2: 'sgr', eac: 'emg', refc1: 'acr', refc2: 'acr', accp: 'acr', acf: 'acr', dhp1: 'hyd', dhp2: 'hyd', chp1: 'hyd', chp2: 'hyd', bt: 'fwd', btp: 'fwd', efp: 'fwd', foamp: 'fwd', dsp: 'up', igb1: 'up', igb2: 'up', igsw: 'low', igfp: 'up', incf: 'up', incp: 'up', incm: 'up', erf1: 'up', erf2: 'up', blw1: 'me', blw2: 'me', mac1: 'low', mac2: 'low', tgvp: 'gen', tglo: 'gen', bfw1: 'up', bfw2: 'up', bfp: 'up', egc1: 'up', egc2: 'up', hwcp: 'up', dgpl1: 'gen', dgpl2: 'gen', dgpl3: 'gen', dgdop: 'gen' };
const MUTE = new Set(['dgph1', 'dgph2', 'dgph3', 'hwh', 'refdh', 'bfd', 'sewd', 'tg']);      // heaters; the boiler's fan is part of the boiler front
/** Lost on the way from one part of the hall to another [dB]. */
const LOSS = {
  me: { top: 0, loc: 1, gen: 4, blr: 4, flo: 5 }, gen: { top: 4, loc: 3, gen: 0, blr: 5, flo: 3 },
  low: { top: 7, loc: 4, gen: 4, blr: 8, flo: 0 }, up: { top: 1, loc: 5, gen: 5, blr: 0, flo: 8 },
};
const box = (m, d) => (m.l + 2 * d) * (m.w + 2 * d) + 2 * (m.h + d) * (m.l + m.w + 4 * d);

const gearBands = (kW, rpm) => { const L = 78 + 3 * lg(Math.max(rpm, 1)) + 4 * lg(Math.max(kW * HP, 1)) + 10 * lg(box(NS.gear, 0.9)); return BANDS.map((f, i) => L - (i ? 0 : 3)); };

/** Everything that makes noise now: { id, name, at, b: sound power in octaves, box }. */
export function sourcesOf(s) {
  const out = [], me = s.me, el = s.el, add = (id, name, at, b, bx) => out.push({ id, name, at, b, bx }), sh = (b, d) => b.map((x) => x + d), off = (n, k, ld, load) => k * lg(Math.max(n, 0.05)) - ld * (1 - sat01(load));
  const n = Math.abs(me.rpm) / NS.me.rpm;
  if (s.ms) {
    s.ms.e.forEach((e, i) => {
      const r = e.rpm / NS.ms.rpm, k = i + 1; if (r > 0.1) add('me' + k, `Main engine ${k}`, 'me', sh(casingBands(NS.ms.kW, NS.ms.rpm), off(r, NS.ms.n, NS.ms.ld, e.load / 100)), NS.ms);
      if (e.x > 0.08) add('tc' + k, `Turbocharger of main engine ${k}`, 'me', sh(inletBands(NS.ms.kW), NS.tc * lg(e.x)));
    });
    if (n > 0.04) add('gear', 'Reduction gear', 'me', gearBands(me.power / 1000, Math.abs(me.rpm)), NS.gear);
  } else if (n > 0.04) add('me', 'Main engine', 'me', sh(casingBands(NS.me.kW, NS.me.rpm), off(n, NS.me.n, NS.me.ld, me.load / 100)), NS.me);
  if (me.ntc > 0.08 && !s.ms) add('tc', 'Turbocharger', 'me', sh(inletBands(NS.me.kW), NS.tc * lg(me.ntc)));
  for (let i = 0; i < 3; i++) { const g = el.gen[i]; if (g.n > 0.2) add('dg' + (i + 1), `No.${i + 1} generator engine`, 'gen', sh(casingBands(NS.dg.kW, NS.dg.rpm), off(g.n, NS.dg.n, NS.dg.ld, g.p / 900)), NS.dg); }
  if (el.tg.n > 0.2) add('tg', 'Turbo-generator', 'gen', sh(pumpBands(600, 3600), 30 * lg(el.tg.n)));
  if (el.edg.n > 0.2 * NS.eg.rpm) add('edg', 'Emergency generator', 'emg', sh(casingBands(NS.eg.kW, NS.eg.rpm), off(el.edg.n / NS.eg.rpm, NS.eg.n, NS.eg.ld, el.edg.p / 250)), NS.eg);
  if (s.m.bfd.on) add('blr', 'Boiler front and its fan', 'up', sh(BOIL, NS.small - (s.stm.brn.state === 'fire' ? 0 : 4)));
  for (const id in MOTORS) {
    const m = s.m[id]; if (!m || !m.on || MUTE.has(id)) continue; const M = MOTORS[id], at = AT[id] || 'low';
    if (id === 'erf1' || id === 'erf2') { const k = id === 'erf1' ? 0 : 1; add(id, M.name, at, fanBands(NS.fan.q, NS.fan.p, s.erv && s.erv.spd ? s.erv.spd[k] : 1)); continue; }
    const c = id === 'mac1' || id === 'mac2' || id === 'eac' || id === 'blw1' || id === 'blw2' || id === 'refc1' || id === 'refc2' || id === 'accp';
    add(id, M.name, at, c ? sh(compressorBands(M.kW), NS.small) : at === 'pur' ? sh(pumpBands(M.kW, 3600), 6) : pumpBands(M.kW, M.kW < 8 ? 3500 : 1750));
  }
  return out;
}

// ---- the spaces ----
const TL = { room: [18, 22, 27, 30, 33, 35, 37, 38], door: [12, 14, 17, 20, 22, 24, 26, 28], deck: [30, 34, 40, 46, 50, 54, 58, 60] };
/** Spaces with their limit [dB(A)]. near: machines at [m]; own: { at the place, R: room constant [m2] }; from, tl, sw, R: the space behind the wall, its loss, its area [m2], the room constant. */
export const SPACES = [
  { id: 'ecr', name: 'Engine control room', lim: 75, from: 'gen', tl: 'room', sw: 40, R: 45, vent: 58 },
  { id: 'top', name: 'Main engine, cylinder tops', lim: 110, hall: 1, near: { me: 1, tc: 3.5, blw1: 4, blw2: 4 }, nearMs: { me1: 1, me2: 4, tc1: 3, tc2: 5, gear: 7 } },
  { id: 'loc', name: 'Main engine, local control stand', lim: 110, hall: 1, near: { me: 1.5, tc: 7, blw1: 5, blw2: 5 }, nearMs: { me1: 1.5, me2: 4.5, tc1: 6, tc2: 7, gear: 3 } },
  { id: 'gen', name: 'Generator flat, between the engines', lim: 110, hall: 1, near: { dg1: 1.2, dg2: 1.2, dg3: 5, tg: 6 } },
  { id: 'blr', name: 'Boiler flat', lim: 110, hall: 1, near: { blr: 1.2, bfw1: 3, bfw2: 3, erf1: 6 } },
  { id: 'flo', name: 'Floor plates, main engine aft', lim: 110, hall: 1, near: { swp1: 3, swp2: 4, ltp1: 4, ltp2: 5, lop1: 3, lop2: 4, mac1: 6, mac2: 7 }, nearMs: { swp1: 3, swp2: 4, ltp1: 4, ltp2: 5, gear: 2, mls1: 4, mls2: 5, mac1: 6, mac2: 7 } },
  { id: 'pur', name: 'Purifier room', lim: 110, from: 'gen', tl: 'door', sw: 30, R: 25, own: 'pur', d: 1.5 },
  { id: 'wsp', name: 'Workshop', lim: 85, from: 'gen', tl: 'door', sw: 25, R: 25, vent: 55 },
  { id: 'sgr', name: 'Steering gear room', lim: 110, R: 60, own: 'sgr', d: 2, screw: 84, vent: 50 },
  { id: 'emg', name: 'Emergency generator room', lim: 110, R: 15, own: 'emg', d: 1, vent: 45 },
  { id: 'brd', name: 'Navigating bridge', lim: 65, me: 53, vent: 52, wind: 48 },
  { id: 'ccr', name: 'Cargo control room', lim: 65, me: 50, vent: 52, wind: 40, hyd: 52 },
  { id: 'mes', name: 'Mess room', lim: 60, me: 52, vent: 48, wind: 38 },
  { id: 'cab', name: "Engineers' cabins", lim: 55, me: 49, vent: 43, wind: 38 },
  { id: 'dck', name: 'Open deck, manifold', lim: 75, me: 58, wind: 60, hyd: 72 },
];
/** Name of a space on the ship of this state. */
export const spaceName = (s, p) => (s.ms ? p.name.replace(/([Mm])ain engine(?=,| aft)/, '$1ain engines') : p.name);
export const SPACE_BY_ID = Object.fromEntries(SPACES.map((x) => [x.id, x]));
const directOf = (q, d) => (q.bx ? 1 / box(q.bx, d) : 2 / (4 * Math.PI * (d + 0.5) ** 2));

/** Noise in a space now (its id, or a space with the machines round about: round.js): { b: octaves [dB], a: dB(A), sil, parts: what makes it, loudest first }. src may be handed over to save time. */
export function noiseAt(s, id, src = sourcesOf(s)) {
  const P = typeof id === 'string' ? SPACE_BY_ID[id] : id, zone = P && (P.zone || P.id), acc = new Float64Array(8), parts = []; if (!P) return null;
  const put = (name, b, src = '') => { let a = 0; for (let i = 0; i < 8; i++) { const e = p10(b[i]); acc[i] += e; a += e * p10(AW[i]); } parts.push({ name, a: 10 * lg(a + 1e-3), id: src }); };
  const nearOf = s.ms && P.nearMs ? P.nearMs : P.near;
  if (P.hall) {
    put('Ventilation and pipes', shaped(NS.quiet, VENT));
    for (const q of src) {
      const L = LOSS[q.at] || null, near = nearOf[q.id]; if (!L && near === undefined) continue; const dl = L ? L[zone] : 0, dir = near !== undefined ? directOf(q, near) : 0;
      put(q.name, q.b.map((x, i) => x + 10 * lg(dir + (4 / NS.hall[i]) * p10(-dl))), q.id);
    }
  } else {
    if (P.from) { const h = noiseAt(s, P.from, src), k = 10 * lg(0.25 + P.sw / P.R); put('Engine room, through the wall', h.b.map((x, i) => x - TL[P.tl][i] + k)); }
    if (P.own) for (const q of src) if (q.at === P.own) { const k = 10 * lg(directOf(q, P.d) + 4 / P.R); put(q.name, q.b.map((x) => x + k), q.id); }
    const n = Math.abs(s.me.rpm) / NS.me.rpm, nE = s.ms ? Math.max(s.ms.e[0].rpm, s.ms.e[1].rpm) / NS.ms.rpm : n;
    if (P.screw && n > 0.1) put('Propeller and hull', shaped(P.screw + 40 * lg(n), RUMBLE));
    if (P.me && nE > 0.1) put(s.ms ? 'Main engines, through the ship' : 'Main engine, through the ship', shaped(P.me + 30 * lg(nE), RUMBLE), s.ms ? 'me1' : 'me'); else if (P.me && src.some((q) => q.bx)) put('Generators, through the ship', shaped(P.me - 10, RUMBLE), 'dg1');
    if (P.hyd) for (const q of src) if (q.at === 'hyd') put(q.name, shaped(P.hyd, VENT), q.id);
    if (P.wind) { const u = s.env.wind >= 0 ? s.env.wind : windOf(s.sk && s.sk.hs !== undefined ? s.sk.hs : 0); put('Wind and sea', shaped(P.wind + 25 * lg(Math.max(u, 2) / 10), WIND)); }
    if (P.vent) put(s.el.bus.live ? 'Ventilation' : 'Quiet', shaped(s.el.bus.live ? P.vent : 34, VENT));
  }
  const b = Array.from(acc, (e) => 10 * lg(e + 1e-3)); parts.sort((x, y) => y.a - x.a);
  return { b, a: dBA(b), sil: sil(b), parts };
}

// ---- people in the noise ----
/** Time without hearing protectors that uses up a day's noise [h]. */
export const hoursAt = (a) => Math.min(24, 8 * 2 ** (-(a - NS.dose) / NS.half));
/** What the code on noise levels asks for at a level: protectors and stay (5.3, in our words). */
export const zoneOf = (a) => (a > 120 ? 'nobody enters, protectors or not' : a > 105 ? 'only occasionally, muffs or plugs of 25 to 35 dB' : a > 85 ? 'hearing protectors, always' : a > 80 ? 'not the whole day without protectors' : 'no protection needed');
/** Octaves under ear muffs. */
export const muffled = (b) => b.map((x, i) => x - NS.muff[i]);

// ---- speech in the noise ----
/** A man's voice in octaves 125 to 8000 Hz, relative to its level in dB(A) [dB]. */
export const VOICE = [-2.5, 0.5, 0, -6, -12, -18, -24];
const ALPHA = [0.085, 0.127, 0.230, 0.233, 0.309, 0.224, 0.173], BETA = [0.085, 0.078, 0.065, 0.011, 0.047, 0.095], HEAR = [46, 27, 12, 6.5, 7.5, 8, 12];
const maskOf = (L) => (L < 63 ? 0.5 * L - 65 : L < 67 ? 1.8 * L - 146.9 : L < 100 ? 0.5 * L - 59.8 : -10);
/** Speech transmission index: speech and noise at the ear in the octaves 125 to 8000 Hz [dB]. */
export function sti(sp, no) {
  const M = []; let below = -99;
  for (let k = 0; k < 7; k++) {
    const S = p10(sp[k]), N = p10(no[k]), mask = k ? p10(below + maskOf(below)) : 0;
    M.push(clamp((10 * lg(S / (N + mask + p10(HEAR[k]))) + 15) / 30, 0, 1)); below = 10 * lg(S + N);
  }
  let x = 0; for (let k = 0; k < 7; k++) x += ALPHA[k] * M[k] - (k < 6 ? BETA[k] * Math.sqrt(M[k] * M[k + 1]) : 0);
  return clamp(x, 0, 1);
}
export const GRADES = ['', 'bad', 'poor', 'fair', 'good', 'excellent'];
/** The five steps of "How do you read me?". */
export const gradeOf = (x) => (x < 0.3 ? 1 : x < 0.45 ? 2 : x < 0.6 ? 3 : x < 0.75 ? 4 : 5);

/** The devices. lev: speech at the ear [dB(A)]; gain: what the line passes per octave [dB]; cut: noise kept from the ear [dB]; mic: speech over the noise at the microphone, for noise of 0 dB(A) [dB]. */
const LINE = [-40, -12, -3, 0, 0, 0, -8, -40];
export const DEV = {
  handset: { name: 'handset', lev: 76, gain: LINE, cut: [0, 0, 1, 2, 4, 6, 8, 9], mic: 92 },
  hood: { name: 'handset under an acoustic hood', lev: 86, gain: LINE, cut: [1, 4, 10, 17, 23, 27, 30, 30], mic: 108 },
  sound: { name: 'sound-powered handset', lev: 82, gain: [-40, -15, -5, 0, 0, -2, -12, -40], cut: [0, 0, 1, 2, 4, 6, 8, 9], mic: 94 },
  headset: { name: 'sound-powered headset', lev: 90, gain: [-40, -15, -5, 0, 0, -2, -12, -40], cut: [3, 7, 13, 20, 25, 28, 30, 30], mic: 98 },
  speaker: { name: 'talk-back loudspeaker', lev: 80, gain: [-30, -10, -2, 0, 0, 0, -3, -15], cut: [0, 0, 0, 0, 0, 0, 0, 0], mic: 80 },
  horn: { name: 'horn loudspeaker', lev: 106, gain: [-40, -20, -6, 0, 0, 0, -6, -25], cut: [0, 0, 0, 0, 0, 0, 0, 0], mic: 86 },
};
/** What is understood of a voice: device and noise at the speaker, device and noise at the listener, what the line adds or takes [dB]. */
export function speech(devS, nS, devL, nL, loss = 0, crackle = 0) {
  const A = DEV[devS], B = DEV[devL], a = dBA(nS), raised = clamp(0.5 * (a - 50), 0, 20);                    // in noise one speaks up, half a decibel per decibel
  const snr = Math.min(A.mic + raised - a, crackle ? 22 - 24 * crackle : 99), shape = VOICE.map((x, k) => x + B.gain[k + 1]);
  const sp = shape.map((x) => x + B.lev - loss), through = sp.map((x, k) => B.lev - loss - snr + (nS[k + 1] - a) + B.gain[k + 1]);          // the noise at the microphone comes through the line too
  const ear = nL.slice(1).map((x, k) => 10 * lg(p10(x - B.cut[k + 1]) + p10(through[k])));
  return sti(sp, ear);
}
/** Is a bell or horn of a level at the ear heard in the noise? 2 surely, 1 perhaps, 0 not. */
export const heard = (lev, a) => (lev >= a + NS.over ? 2 : lev >= a - 3 ? 1 : 0);
