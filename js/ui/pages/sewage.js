// Sewage treatment plant in detail: aeration chamber with blower and diffusers, settling chamber with the
// sludge return, disinfection with the dosing pump, discharge pump with its float switches, holding tank,
// overboard and shore connection; the effluent sample with the test kit against the usual limits.
import { Mimic } from '../svg.js';
import { STP } from '../../models/sewage.js';
import { clamp, fmt } from '../../core/util.js';

export function sewage(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, w = (s) => s.wst, p = (s) => s.wst.stp;
  m.title('Sewage Treatment Plant', 'Aeration, settling with sludge return, disinfection · discharge pump, holding tank, overboard, shore connection · effluent sample');

  // ------------------------------------------------------------------ the plant
  m.box(20, 80, 800, 480, 'TREATMENT PLANT · extended aeration (activated sludge)');
  const X0 = 60, Y0 = 195, H = 215, WA = 280, WS = 180, WC = 120;
  m.pipe([[30, 160], [120, 160], [120, Y0]], 'blg', () => true, { thin: true }); m.text(34, 152, 'from the toilets', { cls: 'gnum' });
  const chamber = (x, wd, label, dx = 0) => {
    m.el('rect', { x, y: Y0, width: wd, height: H, fill: '#0b1118', stroke: '#5a6b7d', 'stroke-width': 1.5 });
    m.text(x + wd / 2 + dx, Y0 - 8, label, { cls: 'note', anchor: 'middle' });
    return m.el('rect', { x: x + 1, y: Y0 + H, width: wd - 2, height: 0, fill: '#6b5a3a' });
  };
  const rA = chamber(X0, WA, 'AERATION'), rS = chamber(X0 + WA, WS, 'SETTLING', 42), rC = chamber(X0 + WA + WS, WC, 'DISINFECTION');
  const rB = m.el('rect', { x: X0 + WA + 1, y: Y0 + H, width: WS - 2, height: 0, fill: '#3d2f1c' });
  const mix = (a, b, k) => '#' + [0, 2, 4].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  m.on((s) => {
    const h = (H - 2) * clamp(w(s).sew / STP.cap, 0, 1), y = Y0 + H - 1 - h;
    for (const r of [rA, rS, rC]) { r.setAttribute('y', y); r.setAttribute('height', h); }
    rA.setAttribute('fill', mix('3a3a3a', '7a5a2e', clamp(w(s).bio, 0, 1)));                       // brown: working, grey: dead
    rS.setAttribute('fill', mix('5d6d78', '6b5a3a', clamp((w(s).tss - 20) / 150, 0, 1)));
    rC.setAttribute('fill', mix('4f7f9a', '6b5a3a', clamp((w(s).tss - 20) / 150, 0, 1)));
    const hb = h * clamp(p(s).bl, 0, 1); rB.setAttribute('y', Y0 + H - 1 - hb); rB.setAttribute('height', hb);
  });
  m.text(300, 524, 'Aeration: brown is a working culture, grey a dead one.', { cls: 'gnum' }); m.text(300, 540, 'Settling: the dark layer is the sludge blanket.', { cls: 'gnum' });
  // blower, diffusers and the air lift
  m.pump(110, 480, 'sewb', { sym: 'fan', label: 'Aeration blower' });
  m.pipe([[127, 480], [300, 480], [300, Y0 + H]], 'air', (s) => s.m.sewb.on, { thin: true });
  m.pipe([[300, 480], [430, 480], [430, Y0 + H]], 'air', (s) => s.m.sewb.on, { thin: true });
  m.text(312, 498, 'diffusers', { cls: 'gnum' }); m.text(440, 498, 'air lift', { cls: 'gnum' });
  m.val(170, 500, { label: 'Blower pressure', fn: (s) => p(s).pBlow, unit: 'bar', dec: 2, w: 110, alarm: 'SEW-BLOW-PH' });
  m.pipe([[430, Y0 + 30], [430, Y0 - 28], [250, Y0 - 28], [250, Y0]], 'blg', (s) => !!p(s).ret, { thin: true });
  m.lamp(450, Y0 - 40, { label: 'SLUDGE RETURN FLOW (sight glass)', color: 'green', fn: (s) => !!p(s).ret });
  m.val(76, 225, { label: `Content (of ${STP.cap})`, fn: (s) => w(s).sew, unit: 'm³', dec: 2, w: 110, alarm: 'SEW-LH' });
  // dosing
  m.tank(690, 205, 90, 80, { label: 'DOSING TANK', level: (s) => p(s).clTank / STP.clCap, text: (s) => fmt(p(s).clTank, 1) + ' l', kind: 'fw' });
  m.pump(735, 335, 'sewd', { label: 'Dosing pump' });
  m.pipe([[735, 285], [735, 320]], 'fw', (s) => s.m.sewd.on && p(s).clTank > 0, { thin: true });
  m.pipe([[720, 335], [665, 335], [665, Y0 + 40], [X0 + WA + WS + WC, Y0 + 40]], 'fw', (s) => s.m.sewd.on && p(s).clTank > 0 && !s.f.sew_dose, { thin: true });
  m.val(668, 432, { label: 'Stroke', fn: (s) => 100 * p(s).set, unit: '%', dec: 0, w: 70 });
  m.button(748, 432, 30, 30, '−', () => sim.sewage('dose-'), {}); m.button(784, 432, 30, 30, '+', () => sim.sewage('dose+'), {});
  m.button(668, 478, 146, 30, 'FILL DOSING TANK', () => sim.sewage('refill'), {});
  m.text(570, 524, `Full stroke doses ${STP.doseMax} mg/l of chlorine; good`, { cls: 'gnum' });
  m.text(570, 540, `effluent uses up about ${STP.dem0} mg/l, poor effluent more.`, { cls: 'gnum' });
  m.lamp(60, 126, { label: 'Level high', fn: (s) => s.al.st['SEW-LH'] && s.al.st['SEW-LH'].a, color: 'red' });
  m.lamp(200, 126, { label: 'Aeration failure', fn: (s) => s.al.st['SEW-AIR'] && s.al.st['SEW-AIR'].a, color: 'red' });
  m.lamp(380, 126, { label: 'Dosing tank low', fn: (s) => s.al.st['SEW-CL-LL'] && s.al.st['SEW-CL-LL'].a, color: 'red' });

  // ------------------------------------------------------------------ discharge
  m.box(840, 80, 740, 480, 'DISCHARGE · pump on float switches, holding tank, overboard, shore connection');
  const flow = (s) => p(s).q > 0.1;
  m.pipe([[820, 380], [900, 380]], 'blg', (s) => flow(s) && s.v.sewSucP > 0);
  m.valve(880, 380, 'sewSucP', { label: 'From the plant', name: 'Sewage discharge pump suction from the plant' });
  m.tank(880, 150, 150, 150, { label: `HOLDING TANK ${STP.hold} m³`, level: (s) => p(s).hold / STP.hold, text: (s) => fmt(p(s).hold, 2) + ' m³', kind: 'blg' });
  m.pipe([[955, 300], [955, 380]], 'blg', (s) => flow(s) && s.v.sewSucH > 0 && p(s).hold > 0);
  m.valve(955, 340, 'sewSucH', { label: 'From the holding tank', name: 'Sewage discharge pump suction from the holding tank', lx: 78, ly: 4 });
  m.pipe([[900, 380], [1150, 380]], 'blg', flow);
  m.pump(1060, 380, 'sewp', { label: 'Discharge pump' });
  m.button(1005, 440, 110, 30, 'PUMP AUTO', () => sim.set('wst.sewAuto', sim.s.wst.sewAuto ? 0 : 1, 'Sewage discharge pump AUTO'), { active: (s) => s.wst.sewAuto, color: 'green' });
  m.text(1005, 490, `AUTO: starts at ${STP.lvlOn} m³, stops at ${STP.lvlOff} m³.`, { cls: 'gnum' });
  m.val(1140, 440, { label: 'Flow', fn: (s) => p(s).q, unit: 'm³/h', dec: 1, w: 90 });
  // header with three ways out
  m.pipe([[1150, 380], [1150, 220], [1030, 220]], 'blg', (s) => flow(s) && s.v.sewHoldV > 0 && !(s.v.sewSucH > 0 && p(s).hold > 0));
  m.valve(1100, 220, 'sewHoldV', { label: 'To the holding tank', name: 'Sewage plant discharge to the holding tank', ly: -14 });
  m.pipe([[1150, 380], [1480, 380]], 'blg', (s) => flow(s) && s.v.sewOvbV > 0 && !s.f.sew_block);
  m.valve(1300, 380, 'sewOvbV', { label: 'Overboard', name: 'Sewage plant overboard discharge valve' });
  m.arrow(1488, 380, 0, 'sw'); m.text(1440, 362, 'OVERBOARD', { cls: 'gnum' });
  m.pipe([[1220, 380], [1220, 300], [1480, 300]], 'blg', (s) => flow(s) && s.v.sewShore > 0 && !!s.env.inPort);
  m.valve(1300, 300, 'sewShore', { label: 'Shore connection', name: 'Sewage discharge to the shore connection' });
  m.arrow(1488, 300, 0, 'blg'); m.text(1400, 282, 'RECEPTION FACILITY', { cls: 'gnum' });
  m.val(1200, 132, { label: 'Overboard', fn: (s) => w(s).sewOvb, unit: 'm³', dec: 2, w: 100 });
  m.val(1320, 132, { label: 'Above the limits', fn: (s) => w(s).sewBad, unit: 'm³', dec: 2, w: 110, warn: (s) => w(s).sewBad > 0.01 });
  m.val(1450, 132, { label: 'Ashore', fn: (s) => p(s).shore, unit: 'm³', dec: 2, w: 100 });
  m.val(1200, 192, { label: 'Overboard in port', fn: (s) => p(s).portOvb, unit: 'm³', dec: 2, w: 110 });
  m.lamp(880, 126, { label: 'Holding tank high', fn: (s) => s.al.st['SEW-HOLD-LH'] && s.al.st['SEW-HOLD-LH'].a, color: 'red' });
  m.text(860, 520, 'The shore connection takes sewage only in port. Effluent pumped to the holding tank keeps its', { cls: 'gnum' });
  m.text(860, 536, 'quality: what went in above the limits counts as above the limits when it goes overboard.', { cls: 'gnum' });

  // ------------------------------------------------------------------ sample
  m.box(20, 580, 800, 300, 'SAMPLE · test kit: effluent after disinfection, aeration chamber');
  m.button(40, 620, 170, 40, 'TAKE A SAMPLE', () => sim.sewage('sample'), { color: 'green' });
  m.dyn(230, 646, (s) => (p(s).smp ? `sample No.${p(s).nSmp}, taken ${fmt((s.t - p(s).smp.t) / 60, 0)} min ago` : 'no sample taken yet'), { cls: 'note' });
  const ROWS = [
    ['Dissolved oxygen, aeration chamber', 'o2', 'mg/l', `about 2; below ${STP.doFull} the bacteria suffer`, (r) => r.o2 < STP.doFull],
    ['Suspended solids', 'tss', 'mg/l', `limit ${STP.lim.tss}`, (r) => r.tss > STP.lim.tss],
    ['BOD5 (five-day test, here estimated)', 'bod', 'mg/l', `limit ${STP.lim.bod}`, (r) => r.bod > STP.lim.bod],
    ['Thermotolerant coliforms', 'coli', '/100 ml', `limit ${STP.lim.coli}`, (r) => r.coli > STP.lim.coli],
    ['Residual chlorine', 'cl', 'mg/l', `limit ${STP.lim.cl}; below ${STP.clFull} it does not disinfect fully`, (r) => r.cl > STP.lim.cl],
    ['Settled sludge after 30 minutes', 'sv', 'ml/l', `desludge above about ${Math.round(150 + 700 * STP.blCarry)}`, (r) => r.sv > 150 + 700 * STP.blCarry],
  ];
  ROWS.forEach(([name, key, unit, note, bad], k) => {
    const y = 690 + 30 * k;
    m.text(40, y, name, { cls: 'note' });
    const t = m.dyn(400, y, (s) => (p(s).smp ? `${p(s).smp[key]} ${unit}` : '—'), { cls: 'note', anchor: 'end' });
    m.on((s) => t.setAttribute('fill', p(s).smp && bad(p(s).smp) ? '#ff6b5e' : '#cfd8e3'));
    m.text(420, y, note, { cls: 'gnum' });
  });

  // ------------------------------------------------------------------ notes
  m.box(840, 580, 740, 300, 'NOTES');
  [
    'The bacteria need air all the time: without the blower they suffer within the hour and need',
    'hours to recover. A blower pressure rising over the weeks means fouled diffusers.',
    'Disinfecting toilet cleaners kill the culture: oxygen stays high, the effluent turns bad.',
    'No flow in the sight glass of the sludge return: the blanket rises until solids carry over.',
    'Poor effluent uses up the chlorine: the residual falls and the coliforms rise; more stroke',
    'helps for a while, the cause is in the chambers. Too much chlorine is above the limit as well.',
    'While the effluent is above the limits: to the holding tank, not overboard.',
    `Limits usually quoted for type-approved plants: solids ${STP.lim.tss} mg/l, BOD5 ${STP.lim.bod} mg/l, coliforms`,
    `${STP.lim.coli} per 100 ml, residual chlorine ${STP.lim.cl} mg/l. Many ports allow no discharge at all:`,
    'holding tank or shore connection. The figures of this plant are the simulator\'s own.',
  ].forEach((t, k) => m.text(860, 616 + 24 * k, t, { cls: 'note' }));
  return m;
}
