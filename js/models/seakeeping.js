// Heavy weather: the sea, the ship's motions, the dangerous conditions of the IMO guidance, propeller
// racing, and what the motions do in the engine room - the sump suctions, the boiler's level, the sea
// chests - with the engineer's advice to the bridge.
//
//  Published (paraphrased, cited): IMO MSC.1/Circ.1228, Revised guidance to the master for avoiding
//  dangerous situations in adverse weather and sea conditions (reproduced in UK MCA MIN 357): 1.4-1.6 the
//  wave period and length, the period of encounter from the wave period, the ship's speed and the angle
//  of encounter (0 deg a head sea, 90 deg a sea from starboard); 3.2 surf-riding and broaching-to in
//  following and quartering seas, 3.3 synchronous rolling when the encounter period is near the natural
//  roll period and parametric rolling when the encounter period is near the roll period or half of it
//  (stability varying between crest and trough); 4.2.1 surf-riding when 135 < alpha < 225 deg and the
//  speed exceeds 1.8 sqrt(L) cos(180 - alpha) knots; 4.2.2 successive high-wave attack when the wave
//  length exceeds 0.8 L, the significant height 0.04 L and the encounter period is 1.8 to 3 times the wave
//  period; 4.2.3 to avoid synchronous and parametric rolling by course and speed. The natural roll period
//  from the beam and GM, T_R = 2 c B / sqrt(GM), is the usual estimate of the IMO Intact Stability Code's
//  weather criterion. The simulator's own: the roll as a damped oscillator forced by the wave slope, the
//  parametric amplification, the pitch and heave responses, the stern's motion against the propeller's
//  immersion, the oil moving away from the sump suctions with the roll, the swing of the boiler's level
//  reading, the bridge's response to the engineer's advice.
//
//    lambda = 1.56 T_W^2 [m]      T_E = 3 T_W^2 / (3 T_W + V cos alpha) [s], V in knots
//    T_R = 2 c B / sqrt(GM),  c = 0.373 + 0.023 B/d - 0.043 L/100
//    roll amplitude  phi = eps_eff / sqrt((1 - r^2)^2 + (2 zeta r)^2),  r = T_R / T_E,  eps = 180 Hs / lambda [deg]
import { clamp, lag, sat01 } from '../core/util.js';

export const SK = {
  L: 175, B: 32.2,                                   // length between perpendiculars, beam [m]
  zeta: 0.06, zetaNoKeel: 0.03, hFactor: 1.5,        // roll damping ratio with the bilge keels, and with them lost; the higher waves of the train that drive the roll, as a multiple of the significant height
  rollMax: 42, tauRoll: 2.0,                         // the roll amplitude cannot exceed [deg]; it builds up over this many roll periods
  pitchK: 0.6, heaveK: 0.5, speedK: 0.5,             // responses: pitch amplitude = k x the significant wave slope at lambda ~ L; heave = k x Hs for long waves; in head and bow seas the motions fall with the speed (1 - k (1 - V/14))
  prop: { top: 5.0, margin: 0.5, span: 3 },          // the propeller's top above the keel [m]; the stern's motion beyond the immersion plus the margin, over the span, is the emergence
  sump: { kRoll: 0.25 },                             // ME sump: oil out of reach of the suction per degree of roll [m3/deg]
  dg: { kRoll: 0.012 },                              // generator sumps: the same [m3/deg]
  blr: { kLvl: 0.6 },                                // the boiler's level reading swings [% per degree of roll]
  advice: { t: 180, turn: 50 },                      // the bridge answers the engineer's advice after [s], altering course by [deg] away from the sea
  hsOf: (w) => 6.5 * w, twOf: (w) => 6 + 6 * w,      // the sea from the weather setting: significant height [m], period [s]
  par: { band: 0.12, lMin: 0.8, hMin: 0.03, amp: 28, tau: 4 },   // parametric rolling: within this of T_R/2 or T_R, waves longer than 0.8 L and higher than this x L; the amplitude it builds to at a height of 0.04 L [deg], over this many roll periods
  sync: { band: 0.15 },                              // synchronous rolling warning band on T_E / T_R
};

/** The sea: significant height, period, length, the direction it comes from [compass deg]. */
export function sea(s) {
  const env = s.env, w = env.weather || 0;
  const hs = env.hs >= 0 ? env.hs : SK.hsOf(w);                                       // -1: from the weather setting
  const tw = env.tw >= 4 ? env.tw : SK.twOf(w);
  const from = env.seaFrom >= 0 ? env.seaFrom : (s.ship ? s.ship.heading : 0);
  return { hs, tw, lambda: 1.56 * tw * tw, from };
}
/** The angle of encounter [deg], 0 a head sea, 90 a sea from starboard (the circular's convention). */
export const encounterAngle = (s, from) => (((from - s.ship.heading) % 360) + 360) % 360;
/** Period of encounter [s] (circular 1.6). */
export const encounterPeriod = (tw, kn, alpha) => (3 * tw * tw) / Math.max(1, 3 * tw + kn * Math.cos((alpha * Math.PI) / 180));
/** Natural roll period [s] from the beam, the draught and GM. */
export function rollPeriod(s) {
  const d = Math.max(5, s.bal ? s.bal.draft : 11), gm = Math.max(0.05, (s.bal && s.bal.cargo > 0.5 ? 2.2 : 4.0) - (s.fld ? s.fld.dGM : 0));
  const c = 0.373 + 0.023 * (SK.B / d) - 0.043 * (SK.L / 100);
  return { tr: (2 * c * SK.B) / Math.sqrt(gm), gm, c };
}
/** The dangerous conditions of the circular at the present speed and heading. */
export function conditions(s) {
  const S = sea(s), kn = Math.max(0, s.ship.kn), alpha = encounterAngle(s, S.from), te = encounterPeriod(S.tw, kn, alpha), { tr } = rollPeriod(s);
  const sync = S.hs > 1 && Math.abs(te / tr - 1) < SK.sync.band;
  const par = S.hs > SK.par.hMin * SK.L && S.lambda > SK.par.lMin * SK.L && (Math.abs(te / (tr / 2) - 1) < SK.par.band || Math.abs(te / tr - 1) < SK.par.band);
  const surf = alpha > 135 && alpha < 225 && kn > 1.8 * Math.sqrt(SK.L) * Math.cos(((180 - alpha) * Math.PI) / 180) && S.hs > 1;
  const waves = S.lambda > 0.8 * SK.L && S.hs > 0.04 * SK.L && te > 1.8 * S.tw && te < 3 * S.tw;
  return { alpha, te, tr, sync, par, surf, waves, S, kn };
}

export function initSeakeeping(s) {
  s.sk = { parRoll: 0, wasRacing: 0, roll: 0, rollAmp: 0, rollNow: 0, pitch: 0, pitchNow: 0, heave: 0, stern: 0, immersion: 0, emer: 0, emerNow: 0, ph: 0, te: 0, tr: 0, alpha: 0, r: 1, sumpDrop: 0, dgDrop: 0, lvlSwing: 0, adviceT: -1, advised: 0, turned: 0, warn: {}, maxRoll: 0, nRace: 0, racing: 0, hs: 0, tw: 0, lambda: 0, from: 0 };
}
export function upgradeSeakeeping(s) { if (!s.sk) initSeakeeping(s); const e = s.env; if (!(e.hs >= 0)) e.hs = -1; if (!(e.tw >= 0)) e.tw = -1; if (!(e.seaFrom >= 0)) e.seaFrom = -1; }

export function stepSeakeeping(s, dt, log) {
  const x = s.sk; if (!x || !s.ship) return;
  const f = s.f, c = conditions(s), S = c.S;
  x.hs = S.hs; x.tw = S.tw; x.lambda = S.lambda; x.from = S.from; x.alpha = c.alpha; x.te = c.te; x.tr = c.tr; x.r = c.tr / c.te;
  x.warn = { sync: c.sync, par: c.par, surf: c.surf, waves: c.waves };
  // the roll: a damped oscillator forced by the wave slope; the parametric amplification in long seas on the bow or stern
  const eps = (180 * SK.hFactor * S.hs) / Math.max(S.lambda, 20);                     // slope of the higher waves [deg]
  const zeta = f.sk_keel ? SK.zetaNoKeel : SK.zeta, r = c.tr / c.te;
  const mag = 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
  const beam = Math.abs(Math.sin((c.alpha * Math.PI) / 180));
  const linear = eps * mag * (0.15 + 0.85 * beam);
  const parametric = c.par ? SK.par.amp * (S.hs / (0.04 * SK.L)) * (1 - 0.6 * beam) : 0;
  const target = Math.min(SK.rollMax, Math.max(linear, parametric));
  x.rollAmp = lag(x.rollAmp, target, (target > linear ? SK.par.tau : SK.tauRoll) * c.tr, dt);
  x.parRoll = parametric > linear ? 1 : 0;
  // pitch and heave: the responses fall off for waves much shorter than the ship
  const lr = S.lambda / SK.L, rao = lr < 0.5 ? 0.3 * (lr / 0.5) : Math.min(1, 0.3 + 0.7 * ((lr - 0.5) / 0.7));
  const head = Math.abs(Math.cos((c.alpha * Math.PI) / 180));
  const epsS = (180 * S.hs) / Math.max(S.lambda, 20), bow = c.alpha < 60 || c.alpha > 300 ? 1 - SK.speedK * clamp(1 - c.kn / 14, 0, 1) : 1;   // driving into the sea: slower is easier
  x.pitch = lag(x.pitch, Math.min(12, SK.pitchK * epsS * rao * (0.25 + 0.75 * head) * bow), 20, dt);
  x.heave = lag(x.heave, SK.heaveK * S.hs * Math.min(1, lr) * bow, 20, dt);
  // the oscillation: one irregular phase for the encounter period
  x.ph += (2 * Math.PI * dt) / Math.max(2, c.te); if (x.ph > 1e6) x.ph -= 1e6;
  const a = 0.62 * Math.sin(x.ph) + 0.38 * Math.sin(x.ph * 0.618 + 1.3);
  x.rollNow = x.rollAmp * Math.sin(x.ph * 0.97 + 0.4);
  x.pitchNow = x.pitch * a;
  // the stern's motion against the propeller's immersion: emergence in the deep troughs
  const dA = s.bal ? s.bal.dA : 11;
  x.immersion = Math.max(0, dA - SK.prop.top);
  x.stern = (x.pitch * Math.PI / 180) * (SK.L / 2) + x.heave;                        // amplitude of the stern's vertical motion [m]
  x.emer = clamp((x.stern - x.immersion - SK.prop.margin) / SK.prop.span, 0, 1);
  x.emerNow = x.emer * clamp((-a - 0.4) / 0.5, 0, 1);
  x.racing = x.emerNow > 0.05 ? 1 : 0; if (x.racing && !x.wasRacing) x.nRace++; x.wasRacing = x.racing;
  x.maxRoll = Math.max(x.maxRoll, Math.abs(x.rollNow));
  // what the roll does below: oil away from the suctions, the boiler's level reading
  x.sumpDrop = SK.sump.kRoll * Math.abs(x.rollNow);
  x.dgDrop = SK.dg.kRoll * Math.abs(x.rollNow);
  x.lvlSwing = SK.blr.kLvl * x.rollNow;
  // the engineer's advice: the bridge alters course away from the sea after a while
  if (x.adviceT >= 0) {
    x.adviceT += dt;
    if (x.adviceT >= SK.advice.t && !x.turned) {
      x.turned = 1;
      const sg = s.sg; if (sg) { const away = c.alpha < 180 ? -SK.advice.turn : SK.advice.turn; sg.course = ((Math.round(s.ship.heading + away) % 360) + 360) % 360; sg.src = 'auto'; }
      if (log) log(`BRIDGE Master: altering course ${SK.advice.turn} degrees to ease the rolling, as advised by the engine room`, 'msg');
    }
  }
}

/** Actions from the page and the plays. */
export function seakeepingAction(s, op, arg) {
  const x = s.sk; if (!x) return 'no model';
  if (op === 'advise') { if (x.adviceT >= 0 && !x.turned) return 'the bridge has the advice'; x.adviceT = 0; x.turned = 0; x.advised++; return ''; }
  if (op === 'sea') { const { hs, tw, from } = arg || {}; if (hs !== undefined) { if (!(hs >= 0 && hs <= 12)) return 'significant height 0 to 12 m'; s.env.hs = hs; } if (tw !== undefined) { if (!(tw >= 4 && tw <= 20)) return 'wave period 4 to 20 s'; s.env.tw = tw; } if (from !== undefined) s.env.seaFrom = ((from % 360) + 360) % 360; return ''; }
  if (op === 'weather') { s.env.hs = -1; s.env.tw = -1; s.env.seaFrom = -1; return ''; }
  return 'no such action';
}
