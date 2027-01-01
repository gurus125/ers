// Heavy weather: the sea and the ship's motions, the dangerous conditions of the IMO guidance, the propeller
// in the troughs, and what the motions do below: the sump suctions, the boiler's level, the sea chests; the
// engineer's advice to the bridge; the instructor's sea.
import { Mimic } from '../svg.js';
import { operate } from '../act.js';
import { SK, conditions, rollPeriod } from '../../models/seakeeping.js';
import { chestNeed, chestCover } from '../../models/cooling.js';
import { MA } from '../../models/msaux.js';
import { fmt } from '../../core/util.js';

export function seakeeping(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.sk;
  const go = operate(ui, 'seakeeping');
  m.title('Heavy Weather: Motions, the Dangerous Conditions, Racing and the Engine Room', 'the period of encounter from the wave period, the speed and the heading; the roll at resonance; the propeller lifting out of the troughs; the oil moving away from the sump suctions and the boiler\u2019s level swinging; the advice to the bridge (IMO MSC.1/Circ.1228)');
  // ---------------------------------------------------------------- the sea and the ship
  m.box(20, 90, 760, 260, 'THE SEA AND THE SHIP \u00b7 THE PERIOD OF ENCOUNTER');
  m.val(40, 130, { label: 'SIGNIFICANT HEIGHT', fn: (s) => X(s).hs, unit: 'm', dec: 1, w: 150 });
  m.val(200, 130, { label: 'WAVE PERIOD', fn: (s) => X(s).tw, unit: 's', dec: 1, w: 110 });
  m.val(320, 130, { label: 'WAVE LENGTH', fn: (s) => X(s).lambda, unit: 'm', dec: 0, w: 110 });
  m.val(440, 130, { label: 'SEA FROM', fn: (s) => X(s).from, unit: '\u00b0', dec: 0, w: 100 });
  m.val(550, 130, { label: 'SHIP SPEED', fn: (s) => s.ship.kn, unit: 'kn', dec: 1, w: 100 });
  m.val(660, 130, { label: 'HEADING', fn: (s) => s.ship.heading, unit: '\u00b0', dec: 0, w: 100 });
  m.val(40, 186, { label: 'ANGLE OF ENCOUNTER \u03b1', fn: (s) => X(s).alpha, unit: '\u00b0', dec: 0, w: 160 });
  m.val(210, 186, { label: 'ENCOUNTER PERIOD T\u1d07', fn: (s) => X(s).te, unit: 's', dec: 1, w: 150 });
  m.val(370, 186, { label: 'ROLL PERIOD T\u0280', fn: (s) => X(s).tr, unit: 's', dec: 1, w: 130 });
  m.val(510, 186, { label: 'T\u0280 / T\u1d07', fn: (s) => X(s).r, unit: '', dec: 2, w: 100 });
  m.val(620, 186, { label: 'GM', fn: (s) => rollPeriod(s).gm, unit: 'm', dec: 1, w: 90 });
  m.dyn(40, 242, (s) => `\u03bb = 1.56 T\u1d21\u00b2 \u00b7 T\u1d07 = 3 T\u1d21\u00b2 / (3 T\u1d21 + V cos \u03b1), V in knots, \u03b1 = 0 a head sea, 90 from starboard (circular 1.5, 1.6) \u00b7 T\u0280 = 2 c B / \u221aGM, c = ${fmt(rollPeriod(s).c, 3)}`, { cls: 'note' });
  m.text(40, 270, 'THE CIRCULAR\u2019S DANGEROUS CONDITIONS AT THIS SPEED AND HEADING', { cls: 'gnum' });
  m.lamp(50, 290, { label: 'synchronous rolling (T\u1d07 \u2248 T\u0280)', color: 'amber', fn: (s) => !!X(s).warn.sync });
  m.lamp(330, 290, { label: 'parametric rolling (T\u1d07 \u2248 T\u0280 or T\u0280/2)', color: 'amber', fn: (s) => !!X(s).warn.par });
  m.lamp(50, 314, { label: 'surf-riding / broaching-to', color: 'amber', fn: (s) => !!X(s).warn.surf });
  m.lamp(330, 314, { label: 'successive high-wave attack', color: 'amber', fn: (s) => !!X(s).warn.waves });
  m.dyn(40, 342, (s) => `surf-riding above ${fmt(1.8 * Math.sqrt(SK.L), 1)} kn \u00b7 cos(180 \u2212 \u03b1) with the sea abaft the beam \u00b7 successive high waves: \u03bb > ${fmt(0.8 * SK.L, 0)} m, Hs > ${fmt(0.04 * SK.L, 1)} m, T\u1d07 1.8\u20133 T\u1d21`, { cls: 'note' });
  // ---------------------------------------------------------------- the motions and the propeller
  m.box(800, 90, 780, 260, 'THE MOTIONS \u00b7 THE PROPELLER IN THE TROUGHS');
  m.val(820, 130, { label: 'ROLL AMPLITUDE', fn: (s) => X(s).rollAmp, unit: '\u00b0', dec: 1, w: 130, alarm: ['SK-ROLL'] });
  m.val(960, 130, { label: 'ROLL NOW', fn: (s) => X(s).rollNow, unit: '\u00b0', dec: 1, w: 100 });
  m.val(1070, 130, { label: 'PITCH', fn: (s) => X(s).pitch, unit: '\u00b0', dec: 1, w: 90 });
  m.val(1170, 130, { label: 'HEAVE', fn: (s) => X(s).heave, unit: 'm', dec: 1, w: 90 });
  m.val(1270, 130, { label: 'STERN MOTION', fn: (s) => X(s).stern, unit: 'm', dec: 1, w: 120 });
  m.val(1400, 130, { label: 'PROPELLER IMMERSED', fn: (s) => X(s).immersion, unit: 'm', dec: 1, w: 160 });
  const roll = m.el('rect', { x: 1050, y: 186, width: 40, height: 84, fill: '#2a5d8f', stroke: '#9fb3c8' });
  m.el('line', { x1: 960, y1: 270, x2: 1180, y2: 270, stroke: '#9fb3c8' }); m.text(1070, 288, 'the roll', { cls: 'gnum', anchor: 'middle' });
  m.on((s) => roll.setAttribute('transform', `rotate(${X(s).rollNow} 1070 270)`));
  m.val(1200, 186, { label: 'EMERGENCE', fn: (s) => X(s).emer * 100, unit: '%', dec: 0, w: 110, alarm: ['SK-RACE'] });
  m.val(1320, 186, { label: 'RACES', fn: (s) => X(s).nRace, unit: '', dec: 0, w: 80 });
  m.val(1410, 186, { label: 'ME SPEED', fn: (s) => s.me.rpm, unit: 'rpm', dec: 1, w: 110 });
  m.lamp(1210, 244, { label: 'propeller racing now', color: 'red', fn: (s) => !!X(s).racing });
  m.lamp(1400, 244, { label: 'parametric roll building', color: 'amber', fn: (s) => !!X(s).parRoll });
  m.dyn(820, 310, (s) => `roll: the slope of the higher waves (${fmt((180 * SK.hFactor * X(s).hs) / Math.max(X(s).lambda, 20), 1)}\u00b0) magnified 1/\u221a((1 \u2212 r\u00b2)\u00b2 + (2\u03b6r)\u00b2), r = T\u0280/T\u1d07, \u03b6 = ${s.f.sk_keel ? SK.zetaNoKeel + ' (bilge keels lost)' : SK.zeta}`, { cls: 'note' });
  m.dyn(820, 328, (s) => `the stern lifts ${fmt(X(s).stern, 1)} m against ${fmt(X(s).immersion, 1)} m of immersion: out in the troughs the engine races and the governor answers; slower is easier in a head sea`, { cls: 'note' });
  // ---------------------------------------------------------------- below
  m.box(20, 360, 760, 230, 'BELOW: THE SUMP SUCTIONS \u00b7 THE BOILER\u2019S LEVEL \u00b7 THE SEA CHESTS');
  if (sim.s.ms) {
    const low = (s) => Math.min(s.ms.a[0].lvl, s.ms.a[1].lvl), away = (s) => MA.lo.roll * X(s).dgDrop;
    m.val(40, 390, { label: 'ME SUMPS (LOWER)', fn: (s) => low(s) * 100, unit: '%', dec: 0, w: 110, alarm: ['M1-LO-LVL', 'M2-LO-LVL'] }); m.val(160, 390, { label: 'AWAY FROM THE SUCTION', fn: (s) => away(s) * 100, unit: '%', dec: 0, w: 150 });
    m.val(322, 390, { label: 'EFFECTIVE', fn: (s) => (low(s) - away(s)) * 100, unit: '%', dec: 0, w: 96, alarm: ['SK-SUMP'] }); m.val(430, 390, { label: 'LO PRESSURE (LOWER)', fn: (s) => Math.min(...s.ms.a.map((a) => a.p)), unit: 'bar', dec: 2, w: 136, alarm: ['M1-LO-PL', 'M2-LO-PL'] });
    [1, 2].forEach((k) => m.button(584 + 94 * (k - 1), 384, 88, 26, `FILL SUMP ${k}`, () => sim.valve('msLoFill' + k, sim.s.v['msLoFill' + k] ? 0 : 1, `ME${k}: LO filling valve`), { active: (s) => !!s.v['msLoFill' + k] }));
  } else {
  m.val(40, 390, { label: 'ME LO SUMP', fn: (s) => s.lo.sump, unit: 'm\u00b3', dec: 1, w: 110, alarm: ['ME-LO-SUMP'] });
  m.val(160, 390, { label: 'AWAY FROM THE SUCTION', fn: (s) => X(s).sumpDrop, unit: 'm\u00b3', dec: 1, w: 170 });
  m.val(340, 390, { label: 'EFFECTIVE', fn: (s) => s.lo.sump - X(s).sumpDrop, unit: 'm\u00b3', dec: 1, w: 100, alarm: ['SK-SUMP'] });
  m.val(450, 390, { label: 'ME LO PRESSURE', fn: (s) => s.lo.pIn, unit: 'bar', dec: 2, w: 120 });
  m.val(580, 390, { label: 'LO FILLING', fn: (s) => (s.v.loFill ? 1 : 0), unit: '', dec: 0, w: 90 });
  m.button(680, 384, 90, 26, 'FILL', () => sim.valve('loFill', sim.s.v.loFill ? 0 : 1, 'LO sump filling valve'), { active: (s) => !!s.v.loFill });
  }
  m.val(40, 446, { label: 'DG SUMPS (LOWEST)', fn: (s) => (s.dga ? Math.min(...s.dga.g.map((g) => g.sump)) * 100 : 80), unit: '%', dec: 0, w: 150 });
  m.val(200, 446, { label: 'AWAY FROM THE SUCTION', fn: (s) => X(s).dgDrop * 1000, unit: 'l', dec: 0, w: 170 });
  m.val(380, 446, { label: 'BOILER LEVEL READING', fn: (s) => s.stm.level, unit: '%', dec: 0, w: 160 });
  m.val(550, 446, { label: 'SWING', fn: (s) => X(s).lvlSwing, unit: '%', dec: 0, w: 80 });
  m.val(640, 446, { label: 'HIGH CHEST COVER', fn: (s) => chestCover(s), unit: 'm', dec: 1, w: 130 });
  m.dyn(40, 500, (s) => s.ms ? `oil off the suction with the roll (${fmt(MA.lo.roll * SK.dg.kRoll * 100, 1)} % of a sump per degree; generators ${SK.dg.kRoll * 1000} l/deg): at the level alarm the engines lose their oil at ${fmt((MA.lo.low - MA.lo.min) / (MA.lo.roll * SK.dg.kRoll), 0)}\u00b0` : `oil off the suction with the roll (${SK.sump.kRoll} m\u00b3/deg; generators ${SK.dg.kRoll * 1000} l/deg): a full sump rides 30\u00b0, at the limit it loses pressure at 20\u00b0`, { cls: 'note' });
  m.dyn(40, 518, (s) => `the boiler reading swings ${SK.blr.kLvl} %/deg: a low level trips the burner in the roll \u00b7 the high chest needs ${fmt(chestNeed(s), 1)} m of water here`, { cls: 'note' });
  m.dyn(40, 536, (s) => `the worst roll so far ${fmt(X(s).maxRoll, 1)}\u00b0 \u00b7 the bridge advised ${X(s).advised} time(s)${X(s).adviceT >= 0 && !X(s).turned ? ` - answering in ${fmt(Math.max(0, SK.advice.t - X(s).adviceT), 0)} s` : X(s).turned ? ' - course altered' : ''}`, { cls: 'note' });
  m.button(40, 552, 230, 26, 'ADVISE THE BRIDGE: EASE THE ROLLING', () => go('advise', null, 'Bridge advised: alter course or speed to ease the rolling'), { active: (s) => X(s).adviceT >= 0 && !X(s).turned, color: 'green' });
  m.dyn(290, 570, (s) => 'the master alters course away from the sea a few minutes after the advice; the speed is yours', { cls: 'note' });
  // ---------------------------------------------------------------- instructor's sea
  m.box(800, 360, 780, 230, 'THE SEA (instructor) \u00b7 WHAT THE PUBLISHED SOURCE SAYS');
  const setHs = (s) => (s.env.hs >= 0 ? s.env.hs : X(s).hs), setTw = (s) => (s.env.tw >= 0 ? s.env.tw : X(s).tw);   // the buttons step the value set, not the one displayed
  m.text(820, 404, 'Hs', { cls: 'gnum' }); m.button(850, 392, 40, 24, '\u2212', () => go('sea', { hs: Math.max(0, +(setHs(sim.s) - 0.5).toFixed(1)) }, 'Sea: significant height lowered'), {}); m.button(894, 392, 40, 24, '+', () => go('sea', { hs: Math.min(12, +(setHs(sim.s) + 0.5).toFixed(1)) }, 'Sea: significant height raised'), {});
  m.text(950, 404, 'T\u1d21', { cls: 'gnum' }); m.button(980, 392, 40, 24, '\u2212', () => go('sea', { tw: Math.max(4, +(setTw(sim.s) - 1).toFixed(0)) }, 'Sea: wave period shortened'), {}); m.button(1024, 392, 40, 24, '+', () => go('sea', { tw: Math.min(20, +(setTw(sim.s) + 1).toFixed(0)) }, 'Sea: wave period lengthened'), {});
  m.text(1080, 404, 'from', { cls: 'gnum' }); m.button(1120, 392, 50, 24, '\u221245\u00b0', () => go('sea', { from: X(sim.s).from - 45 }, 'Sea: direction backed 45 degrees'), {}); m.button(1174, 392, 50, 24, '+45\u00b0', () => go('sea', { from: X(sim.s).from + 45 }, 'Sea: direction veered 45 degrees'), {});
  m.button(1240, 392, 110, 24, 'HEAD SEA', () => go('sea', { from: sim.s.ship.heading }, 'Sea: on the bow'), {}); m.button(1356, 392, 110, 24, 'BEAM SEA', () => go('sea', { from: sim.s.ship.heading + 90 }, 'Sea: on the beam'), {}); m.button(1472, 392, 100, 24, 'FOLLOWING', () => go('sea', { from: sim.s.ship.heading + 180 }, 'Sea: from astern'), {});
  m.button(820, 420, 150, 24, 'FROM THE WEATHER', () => go('weather', null, 'Sea: back to the weather setting'), { active: (s) => !(s.env.hs >= 0) });
  m.dyn(980, 436, (s) => `the weather setting gives Hs = 6.5 w, T\u1d21 = 6 + 6 w, the sea on the bow; set here they stand (${s.env.hs >= 0 ? 'set' : 'from the weather'})`, { cls: 'note' });
  ['IMO MSC.1/Circ.1228 (in UK MCA MIN 357): 1.4\u20131.6 the wave period and length, the period of encounter from the speed and the',
    'angle of encounter (0\u00b0 a head sea, 90\u00b0 from starboard); 3.2 surf-riding and broaching-to in following and quartering seas;',
    '3.3 synchronous rolling with the encounter period near the roll period, parametric rolling near the roll period or half of it;',
    '4.2.1 surf-riding when 135\u00b0 < \u03b1 < 225\u00b0 and the speed exceeds 1.8 \u221aL cos(180 \u2212 \u03b1) kn; 4.2.2 successive high-wave attack when',
    '\u03bb > 0.8 L, Hs > 0.04 L and T\u1d07 is 1.8\u20133 T\u1d21; 4.2.3 course and speed chosen to avoid synchronous and parametric rolling.',
    'The roll period from the beam and GM is the Intact Stability Code\u2019s usual estimate. This plant: the oscillator, the parametric',
    'amplitude, the pitch and heave responses, the immersion, the sump and level couplings and the bridge\u2019s answer are its own.',
  ].forEach((t, j) => m.text(820, 462 + j * 17, t, { cls: 'note' }));
  // ---------------------------------------------------------------- the conditions diagram: TE against speed for this heading
  m.box(20, 610, 1560, 130, 'THE PERIOD OF ENCOUNTER AGAINST SPEED FOR THIS HEADING AND SEA \u00b7 the roll period and its half as the resonance lines');
  const px = 60, py = 636, pw = 1480, ph = 80, lx = (kn) => px + (kn / 20) * pw, ly = (te) => py + ph - (Math.min(te, 40) / 40) * ph;
  for (const kn of [0, 5, 10, 15, 20]) { m.el('line', { x1: lx(kn), y1: py, x2: lx(kn), y2: py + ph, stroke: '#2a3a4a' }); m.text(lx(kn), py + ph + 14, `${kn} kn`, { cls: 'gnum', anchor: 'middle' }); }
  for (const te of [10, 20, 30, 40]) { m.el('line', { x1: px, y1: ly(te), x2: px + pw, y2: ly(te), stroke: '#2a3a4a' }); m.text(px - 6, ly(te) + 4, `${te} s`, { cls: 'gnum', anchor: 'end' }); }
  const curve = m.el('path', { d: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 }), lTr = m.el('line', { x1: px, y1: 0, x2: px + pw, y2: 0, stroke: '#ff5c5c', 'stroke-dasharray': '6 4' }), lTr2 = m.el('line', { x1: px, y1: 0, x2: px + pw, y2: 0, stroke: '#ffb347', 'stroke-dasharray': '6 4' }), dot = m.el('circle', { cx: 0, cy: 0, r: 5, fill: '#9bd64a' });
  m.text(px + 10, py + 12, 'T\u1d07(V) at this heading \u00b7 red T\u0280 \u00b7 amber T\u0280/2 \u00b7 the dot is the ship', { cls: 'note' });
  m.on((s) => { const c = conditions(s); let d = ''; for (let kn = 0; kn <= 20; kn += 0.5) { const te = (3 * c.S.tw * c.S.tw) / Math.max(1, 3 * c.S.tw + kn * Math.cos((c.alpha * Math.PI) / 180)); d += (d ? 'L' : 'M') + lx(kn).toFixed(1) + ' ' + ly(te).toFixed(1); } curve.setAttribute('d', d); lTr.setAttribute('y1', ly(c.tr)); lTr.setAttribute('y2', ly(c.tr)); lTr2.setAttribute('y1', ly(c.tr / 2)); lTr2.setAttribute('y2', ly(c.tr / 2)); dot.setAttribute('cx', lx(Math.max(0, Math.min(20, c.kn)))); dot.setAttribute('cy', ly(c.te)); });
  return m;
}
