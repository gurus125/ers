// The closed-circuit television: nine fixed cameras in the engine room, at the funnel and over the deck, what each can see.
//
//  Supply     the cameras are fed through the network switch in the control room, from the emergency switchboard with a small
//             battery of its own behind it: the pictures survive a blackout.
//  Light      normal lighting from the main switchboard, a quarter of it from the emergency switchboard; without either the
//             camera switches to its infrared lamps and shows a grey picture. The open deck has the daylight of the ship's clock.
//  Smoke      takes light along the line of sight, exp(-K x). Things that only reflect light are seen up to 3 / K, lamps and
//             flames up to 8 / K (Jin 1978). Smoke fills the engine room from the top: the upper cameras lose their picture first.
//  Flames     height by Heskestad's correlation, L = 0.235 Q^(2/5) - 1.02 D (Q in kW, D the diameter of the burning area).
//  Dirt       oil mist and soot settle on the lenses and the picture fades until the lenses are wiped.
//  Alarms     a camera can be tied to the alarms of its space: fire, bilge, funnel smoke, crankcase, steering, deck. When one
//             comes the camera is put on the large screen.
//
//  The simulator's own: K = 3 x the smoke of the engine room model (1.3, 1, 0.6 of it by height), the smoke of the seat's
//  space, the battery's 30 minutes, the rates of dirt, the positions.
import { clamp, sat01 } from '../core/util.js';
import { ERF } from './erfire.js';
import { FLD } from './flooding.js';
import { shipOf } from '../core/ships.js';

export const CC = {
  ups: 1800, charge: 7200,                       // the battery carries the system for this long, recharged in [s]
  kSmoke: 3, reflect: 3, emit: 8,                // extinction at smoke 1 [1/m]; visibility = 3 / K, 8 / K
  far: 30, seat: 2.5,                            // clear air [m]; extra extinction in the space of the seat at a full fire [1/m]
  dirt: { base: 1 / 90, oil: 1 / 20, soot: 0.02 }, // share of a lens per day: ordinary, near fuel and oil; per kg of soot blown over the funnel camera
  poor: 0.5,                                     // picture poor above this dirt
  emergency: 0.25,
};
/** The cameras. up: how much of the engine room's smoke is at its height (-1: not in the engine room); floor: height of the floor above the keel [m]. */
export const CAMS = [
  { id: 'fun', name: 'Funnel', at: 'wheelhouse top, looking aft', up: -1, open: 1 },
  { id: 'top', name: 'Main engine, cylinder tops', at: 'upper platform, aft', up: 1.3, floor: 11.5, oil: 1 },
  { id: 'bot', name: 'Main engine, flywheel', at: 'floor plates, aft', up: 0.6, floor: 2.2 },
  { id: 'dg', name: 'Generator flat', at: 'second deck, forward', up: 1, floor: 7.0 },
  { id: 'blr', name: 'Boiler front', at: 'boiler flat', up: 1.2, floor: 10.0 },
  { id: 'pur', name: 'Purifier room', at: 'over the door', up: 1, floor: 7.0, oil: 1 },
  { id: 'blg', name: 'Bilge well, aft starboard', at: 'under the floor plates', up: 0.5, floor: 0.2 },
  { id: 'sgr', name: 'Steering gear', at: 'steering gear room', up: -1, floor: 10.0 },
  { id: 'man', name: 'Cargo manifold', at: 'front of the accommodation', up: -1, open: 1 },
];
/** On the second ship two of them look at its own machinery: lower engines, so the upper camera hangs lower and sees through more smoke. */
const MS_CAMS = CAMS.map((c) => ({ ...c, ...({ top: { name: 'Main engines, cylinder heads', at: 'platform between the engines, aft', up: 1.1, floor: 4.6 }, bot: { name: 'Reduction gear and clutches', at: 'floor plates, aft' } }[c.id] || {}) }));
export const camsOf = (s) => (shipOf(s) === 'ms' ? MS_CAMS : CAMS);
export const CAM_BY_ID = Object.fromEntries(CAMS.map((x) => [x.id, x]));
/** A camera of the ship of this state. */
export const camOf = (s, id) => (shipOf(s) === 'ms' ? MS_CAMS.find((c) => c.id === id) : CAM_BY_ID[id]);
const SEATCAM = { pur: 'pur', dg: 'dg', me: 'top', blr: 'blr' };

/** Visibility [m] at an extinction coefficient: things that reflect light, things that give light. */
export const visibility = (K, lit = 0) => Math.min(CC.far, (lit ? CC.emit : CC.reflect) / Math.max(K, 1e-6));
/** Mean height of the flames [m] of a fire of q [kW] on d [m]. */
export const flameHeight = (q, d) => Math.max(0, 0.235 * Math.max(q, 0) ** 0.4 - 1.02 * d);
/** Diameter [m] of a pool that burns with q [kW], 1.5 MW per square metre. */
export const poolOf = (q) => Math.sqrt((4 * Math.max(q, 0)) / 1500 / Math.PI);
/** Daylight 0..1 at a clock time [s], less under heavy weather. */
export const daylight = (s) => clamp(0.12 + 1.35 * Math.sin(((s.clock / 3600 - 6) * Math.PI) / 12), 0, 1) * (1 - 0.45 * (s.env.weather || 0));

export function initCctv(s) {
  s.cam = { on: 1, sel: 'fun', auto: 1, ups: 1, sup: 0, out: 0, worst: 0.05, dirt: Object.fromEntries(CAMS.map((c) => [c.id, 0.05])), seen: Object.fromEntries(CAMS.map((c) => [c.id, -1e9])), link: {}, soot0: 0, last: '' };
}
export function upgradeCctv(s) { if (!s.cam) initCctv(s); }

/** The alarms that call a camera. */
const LINKS = [
  ['pur', (s) => s.fire.zones[0] === 1], ['dg', (s) => s.fire.zones[1] === 1], ['top', (s) => s.fire.zones[2] === 1], ['blr', (s) => s.fire.zones[3] === 1 || (s.bm && s.t - s.bm.last.t < 5)],
  ['blg', (s) => s.fld.z > FLD.tankTop + 0.05 || s.blg.wAftS > 2.2], ['bot', (s) => s.cx && s.cx.state === 'after' && s.cx.tSince < 60], ['sgr', (s) => s.fld.sgV > 2.5 ? 1 : s.sg.tank < 0.5],
  ['man', (s) => s.foam && s.foam.fire.area > 0 && s.foam.fire.t > 5], ['fun', (s) => s.fu && s.fu.op >= 20],
];

/** What a camera sees: its signal, light, smoke, water, dirt. */
export function camView(s, id) {
  const c = camOf(s, id), x = s.cam, f = s.f, day = daylight(s);
  const sig = !x.on ? 'SYSTEM OFF' : !x.sup ? 'NO SUPPLY' : f.cam_net ? 'NETWORK SWITCH FAILED' : f.cam_pur && id === 'pur' ? 'CAMERA FAILED' : '';
  const light = c.open ? Math.max(day, s.el.bus.live ? 0.3 : 0.04) : s.el.bus.live ? 1 : s.el.esb.live ? CC.emergency : 0;
  const fr = s.fire, here = SEATCAM[fr.seat] === id && fr.er > 0; let K = c.up > 0 ? CC.kSmoke * Math.min(1, fr.smoke * c.up) + (here ? CC.seat * sat01(fr.er * 1.2) * (id === 'pur' ? 1 : 0.35) : 0) : 0;
  if (id === 'bot' && s.cx && s.cx.state === 'after') K += 2.2 * (1 - Math.exp(-s.cx.tSince / 8)) * Math.exp(-s.cx.tSince / 240);                              // the smoke of a crankcase explosion
  if (id === 'blr' && s.bm && s.t - s.bm.last.t < 600) K += 1.2 * (1 - Math.exp(-(s.t - s.bm.last.t) / 4)) * Math.exp(-(s.t - s.bm.last.t) / 120);                   // ... and of a furnace explosion
  if (c.open) K = 0.0015 * (s.env.weather || 0) ** 2 + (s.env.rh > 97 ? 0.004 : 0);
  const water = c.open ? 0 : id === 'sgr' ? Math.max(0, (s.fld.sgZ || 0) - FLD.sg.z) : Math.max(0, s.fld.z - Math.max(c.floor, FLD.tankTop)), drowned = !c.open && s.fld.z > (c.floor + (id === 'blg' ? 3.2 : 2.6)) && id !== 'sgr';
  return { sig: sig || (drowned ? 'CAMERA UNDER WATER' : ''), light, day, K, vis: visibility(K), visLamp: visibility(K, 1), water, dirt: clamp(x.dirt[id] + (id === 'top' ? 0.75 * (f.cam_lens || 0) : 0), 0, 1), ir: !c.open && light === 0 };
}
/** A judgement of the picture in a word. */
export const quality = (v) => (v.sig ? v.sig.toLowerCase() : v.vis < 4 ? 'no sight: smoke' : v.vis < 12 ? 'smoke' : v.dirt > CC.poor ? 'lens dirty' : v.ir ? 'dark, infrared' : v.light < 0.3 ? 'emergency light' : 'good');

export function stepCctv(s, dt, log) {
  const x = s.cam, f = s.f; const fed = s.el.esb.live ? 1 : 0;
  x.ups = clamp(x.ups + (fed ? dt / CC.charge : x.on ? -dt / CC.ups : 0), 0, 1); x.sup = fed || x.ups > 0 ? 1 : 0;
  // dirt on the lenses
  const d = (dt / 86400) * (s.me.load > 5 ? 1 : 0.4);
  for (const c of CAMS) x.dirt[c.id] = Math.min(1, x.dirt[c.id] + d * (c.oil ? CC.dirt.oil : CC.dirt.base));
  if (s.fu) { const h = s.fu.st.me.hold, w = s.fu.wind; if (h < x.soot0 && Math.cos((w.from * Math.PI) / 180) < -0.3) x.dirt.fun = Math.min(1, x.dirt.fun + (x.soot0 - h) * CC.dirt.soot); x.soot0 = h; }   // soot blown over the camera by a wind from astern
  // the alarms that call a camera; what is on the large screen counts as looked at
  for (const [id, fn] of LINKS) {
    const on = fn(s) ? 1 : 0;
    if (on && !x.link[id] && x.auto && !camView(s, id).sig && x.sel !== id) { x.sel = id; if (log) log(`CCTV   Camera "${camOf(s, id).name}" put on the screen by the alarm of its space`, 'event'); }
    x.link[id] = on;
  }
  let out = 0, worst = 0; for (const c of CAMS) { const v = camView(s, c.id); if (v.sig) out++; else { if (v.dirt > worst) worst = v.dirt; if (c.id === x.sel) x.seen[c.id] = s.t; } } x.out = out; x.worst = worst;
}
/** People that a camera would show: those still in the engine room by day of an alarm, the maintenance gang, the watch on its round. */
export function people(s, id) {
  const jobs = s.mt ? s.mt.jobs.length : 0, fr = s.fire;
  if (fr.evac || fr.er > 0) return { top: fr.in > 0 ? 1 : 0, dg: fr.in > 1 ? 1 : 0, bot: fr.in > 2 ? 1 : 0 }[id] || (fr.cas && id === 'pur' ? -Math.min(fr.cas, 1) : 0);
  if (id === 'man') return s.foam && s.foam.fire.area > 0 ? 0 : s.env.inPort ? 1 : 0;
  return { bot: jobs > 0 ? 1 : 0, dg: jobs > 1 ? 1 : 0, sgr: s.sg.local ? 1 : 0 }[id] || 0;
}
/** Operator actions; returns '' or the reason for the refusal. */
export function cctvAction(s, op, arg) {
  const x = s.cam;
  switch (op) {
    case 'sel': if (!CAM_BY_ID[arg]) return 'no such camera'; x.sel = arg; return '';
    case 'auto': x.auto = x.auto ? 0 : 1; return '';
    case 'power': x.on = x.on ? 0 : 1; return '';
    default: return 'unknown action';
  }
}
export const flamesAt = (s, id) => { const fr = s.fire, q = SEATCAM[fr.seat] === id && fr.er > 0 ? fr.er * ERF.qMax : 0; return q ? { q, d: poolOf(q), h: flameHeight(q, poolOf(q)) } : null; };
