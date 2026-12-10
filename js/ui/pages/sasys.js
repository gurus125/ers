// Starting air at the main engine in detail: main starting valve and slow turning valve, the
// six cylinder units with their starting valves, branch pipes and bursting discs, the pistons
// at their present position with any water standing on them, the indicator cocks, the crank
// position on the flywheel scale, the start sequence with slow turning, and a record of speed
// and starting air pressure.
import { Mimic } from '../svg.js';
import { SA, cylVolume, thetaOf, valveOpen } from '../../models/startair.js';
import { clamp } from '../../core/util.js';

export function sasys(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, sa = (s) => s.sa;
  m.title('Starting Air at the Main Engine: Starting Valves, Crank Position & Slow Turning', 'Main starting valve and slow turning valve · starting valve, branch pipe and bursting disc of each cylinder · pistons and indicator cocks · flywheel scale · start sequence');
  const airOn = (s) => !!s.me.startAir && s.air.pMe > 3;

  // ------------------------------------------------------------------ the engine
  m.box(20, 80, 1560, 430, 'STARTING AIR AT THE ENGINE AND THE SIX CYLINDER UNITS');
  m.text(34, 112, 'from the receivers', { cls: 'gnum' });
  m.pipe([[34, 150], [240, 150]], 'air', (s) => airOn(s) && !s.me.slow);
  m.valve(150, 150, 'meStartV', { label: 'Main starting valve', ly: -24 });
  m.pipe([[70, 150], [70, 215], [240, 215], [240, 150]], 'air', (s) => airOn(s) && !!s.me.slow && !s.f.me_slow_valve, { thin: true });
  const slowSym = m.el('path', { d: 'M142 206 L168 224 L168 206 L142 224 Z', fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.4 });
  m.text(155, 246, 'Slow turning valve', { cls: 'devlabel', anchor: 'middle' });
  m.dyn(155, 262, (s) => (airOn(s) && s.me.slow && !s.f.me_slow_valve ? 'open' : 'shut'), { cls: 'gnum', anchor: 'middle' });
  m.pipe([[240, 150], [1540, 150]], 'air', airOn);
  m.val(40, 306, { label: 'Starting air at the engine', fn: (s) => s.air.pMe, unit: 'bar', w: 150 });
  m.val(40, 360, { label: 'Control air', fn: (s) => s.air.pCtl, unit: 'bar', w: 150 });
  m.val(40, 414, { label: 'Air used by the last start', fn: (s) => sa(s).last, unit: 'Nm³', w: 150 });
  m.val(40, 468, { label: 'Starts on air', fn: (s) => sa(s).n, dec: 0, w: 150 });

  const TOP = 244, STROKE = 110, pos = (th) => { const r = (th * Math.PI) / 180; return (1 - Math.cos(r) + (SA.lam / 2) * Math.sin(r) ** 2) / 2; };
  const units = [];
  for (let c = 1; c <= 6; c++) {
    const cx = 440 + 200 * (c - 1);
    m.pipe([[cx, 150], [cx, 212]], 'air', (s) => airOn(s) && valveOpen(sa(s).phi, c, s.me.startAir) && !s.f['sav_stuck' + c], { thin: true });
    m.el('line', { x1: cx, x2: cx + 20, y1: 176, y2: 176, stroke: '#8fa3b8', 'stroke-width': 1.4 });
    const disc = m.el('circle', { cx: cx + 26, cy: 176, r: 6, fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.4 });
    m.dyn(cx + 38, 180, (s) => (sa(s).burst === c ? 'DISC BLOWN' : 'disc'), { cls: 'gnum' });
    const sv = m.el('path', { d: `M${cx - 12} 212 L${cx + 12} 212 L${cx} 232 Z`, fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.4 });
    m.el('rect', { x: cx - 40, y: 234, width: 80, height: 150, fill: '#0b1118', stroke: '#8fa3b8', 'stroke-width': 1.6 });
    m.el('line', { x1: cx - 46, x2: cx - 40, y1: TOP + STROKE * pos(SA.ports[0]) + 8, y2: TOP + STROKE * pos(SA.ports[0]) + 8, stroke: '#8fa3b8', 'stroke-width': 3 });
    m.el('line', { x1: cx + 40, x2: cx + 46, y1: TOP + STROKE * pos(SA.ports[0]) + 8, y2: TOP + STROKE * pos(SA.ports[0]) + 8, stroke: '#8fa3b8', 'stroke-width': 3 });
    const water = m.el('rect', { x: cx - 37, y: TOP, width: 74, height: 0, fill: '#35b8ff', opacity: 0.85 });
    const piston = m.el('rect', { x: cx - 37, y: TOP, width: 74, height: 16, rx: 2, fill: '#5d6b7a', stroke: '#8fa3b8' });
    const rod = m.el('line', { x1: cx, x2: cx, y1: TOP + 16, y2: 384, stroke: '#8fa3b8', 'stroke-width': 4 });
    m.el('line', { x1: cx + 40, x2: cx + 58, y1: 240, y2: 240, stroke: '#8fa3b8', 'stroke-width': 1.4 });
    const cock = m.el('circle', { cx: cx + 63, cy: 240, r: 5, fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.4 });
    m.dyn(cx + 50, 262, (s) => (sa(s).out === c ? 'water out' : ''), { cls: 'gnum' });
    m.text(cx, 404, `Cylinder ${c}`, { cls: 'devlabel', anchor: 'middle' });
    m.dyn(cx, 422, (s) => `${Math.round(thetaOf(sa(s).phi, c))}° after the top`, { cls: 'gnum', anchor: 'middle' });
    m.dyn(cx, 438, (s) => (valveOpen(sa(s).phi, c, 1) ? 'air period ahead' : valveOpen(sa(s).phi, c, -1) ? 'air period astern' : '·'), { cls: 'gnum', anchor: 'middle' });
    m.val(cx - 50, 474, { label: 'Branch pipe', fn: (s) => sa(s).tPipe[c - 1], unit: '°C', dec: 0, w: 100 });
    units.push({ c, disc, sv, water, piston, rod, cock });
  }
  m.on((s) => {
    const a = sa(s);
    slowSym.setAttribute('fill', airOn(s) && s.me.slow && !s.f.me_slow_valve ? '#3ddc84' : '#232f3c');
    for (const u of units) {
      const th = thetaOf(a.phi, u.c), py = TOP + STROKE * pos(th), w = a.water[u.c - 1];
      u.piston.setAttribute('y', py.toFixed(1)); u.rod.setAttribute('y1', (py + 16).toFixed(1));
      const hw = w > 0.0005 ? Math.max(2, (py - 236) * clamp(w / cylVolume(th), 0, 1)) : 0;
      u.water.setAttribute('y', (py - hw).toFixed(1)); u.water.setAttribute('height', hw.toFixed(1));
      u.sv.setAttribute('fill', airOn(s) && valveOpen(a.phi, u.c, s.me.startAir) ? '#e6c34a' : '#232f3c');      // the pilot signal of the control system, not the valve itself
      u.disc.setAttribute('fill', a.burst === u.c ? '#ff5a5a' : '#232f3c');
      u.cock.setAttribute('fill', a.cocks ? '#3ddc84' : '#232f3c');
    }
  });

  // ------------------------------------------------------------------ flywheel
  m.box(20, 530, 500, 350, 'CRANK POSITION ON THE FLYWHEEL SCALE');
  const FX = 160, FY = 712, FR = 100;
  m.el('circle', { cx: FX, cy: FY, r: FR, fill: '#0b1118', stroke: '#8fa3b8', 'stroke-width': 1.8 });
  for (let k = 0; k < 36; k++) {
    const r = (k * 10 * Math.PI) / 180, r1 = k % 6 === 0 ? FR - 14 : FR - 7;
    m.el('line', { x1: FX + r1 * Math.sin(r), y1: FY - r1 * Math.cos(r), x2: FX + FR * Math.sin(r), y2: FY - FR * Math.cos(r), stroke: '#8fa3b8', 'stroke-width': k % 6 === 0 ? 2 : 1 });
  }
  SA.order.forEach((c, i) => { const r = (i * 60 * Math.PI) / 180; m.text(FX + (FR + 16) * Math.sin(r), FY - (FR + 16) * Math.cos(r) + 5, String(c), { cls: 'devlabel', anchor: 'middle' }); });
  const hand = m.el('line', { x1: FX, y1: FY, x2: FX, y2: FY - FR + 18, stroke: '#3ddc84', 'stroke-width': 3 });
  m.el('circle', { cx: FX, cy: FY, r: 5, fill: '#8fa3b8' });
  m.on((s) => { const r = (sa(s).phi * Math.PI) / 180; hand.setAttribute('x2', (FX + (FR - 18) * Math.sin(r)).toFixed(1)); hand.setAttribute('y2', (FY - (FR - 18) * Math.cos(r)).toFixed(1)); });
  m.text(34, 866, 'The numbers: that cylinder is at its top when the hand points there.', { cls: 'gnum' });
  m.val(330, 590, { label: 'Crank angle of cylinder 1', fn: (s) => sa(s).phi, unit: '°', dec: 0, w: 160 });
  m.val(330, 644, { label: 'Engine speed', fn: (s) => s.me.rpm, unit: 'rpm', w: 160 });
  m.val(330, 698, { label: 'Standing still since', fn: (s) => sa(s).tStill / 60, unit: 'min', dec: 0, w: 160 });
  const adm = (s, dir) => { const l = []; for (let c = 1; c <= 6; c++) if (valveOpen(sa(s).phi, c, dir)) l.push(c); return l.join(' and '); };
  m.text(330, 752, 'Air period at this position', { cls: 'vlabel' });
  m.dyn(330, 772, (s) => `ahead: cylinder ${adm(s, 1)}`, { cls: 'gnum' });
  m.dyn(330, 790, (s) => `astern: cylinder ${adm(s, -1)}`, { cls: 'gnum' });

  // ------------------------------------------------------------------ sequence
  m.box(540, 530, 520, 350, 'START SEQUENCE, TURNING GEAR AND INDICATOR COCKS');
  const L = [
    ['SLOW TURNING', (s) => s.mec.state === 'slow', 'amber'],
    ['STARTING AIR ON', (s) => airOn(s) && !s.me.slow, 'green'],
    ['FUEL ON', (s) => s.mec.state === 'fire' || s.mec.state === 'run', 'green'],
    ['START FAILURE', (s) => !!s.mec.startFail, 'red'],
    ['SLOW TURNING FAILURE', (s) => !!s.mec.slowFail, 'red'],
    ['SLOW TURNING DUE: STANDSTILL OVER 30 MINUTES', (s) => sa(s).tStill > SA.slowAfter && !s.mec.slowOff, 'amber'],
    ['TURNING GEAR ENGAGED', (s) => !!s.mec.tgEngaged, 'amber'],
    ['ENGINE HELD: DOES NOT TURN FURTHER', (s) => sa(s).lock > 0 || sa(s).dmg > 0, 'red'],
    ['INDICATOR COCKS OPEN', (s) => !!sa(s).cocks, 'amber'],
  ];
  L.forEach(([label, fn, color], i) => m.lamp(566, 572 + i * 26, { label, color, fn }));
  const tog = (x, label, path, name) => m.button(x, 822, 116, 44, label, () => sim.set(path, sim.get(path) ? 0 : 1, name(sim.get(path))), { active: () => !!sim.get(path), color: 'amber' });
  tog(554, 'SLOW TURNING\nCANCELLED', 'mec.slowOff', (v) => (v ? 'Slow turning in service' : 'Slow turning cancelled'));
  tog(678, 'INDICATOR\nCOCKS OPEN', 'sa.cocks', (v) => (v ? 'Indicator cocks shut' : 'Indicator cocks opened'));
  tog(802, 'TURNING GEAR\nENGAGED', 'mec.tgEngaged', (v) => (v ? 'Turning gear disengaged' : 'Turning gear engaged'));
  m.button(926, 822, 116, 44, 'TURNING GEAR\nMOTOR', () => sim.motor('tg', sim.s.m.tg.on ? 'stop' : 'start'), { active: (s) => !!s.m.tg.on });

  // ------------------------------------------------------------------ record and notes
  m.box(1080, 530, 500, 350, 'SPEED AND STARTING AIR, LAST TWO MINUTES');
  const RX0 = 1120, RX1 = 1560, RS = 120, RY0 = 720, RY1 = 570, rtx = (age) => RX1 - (RX1 - RX0) * clamp(age / RS, 0, 1), rpy = (v) => RY0 - ((RY0 - RY1) * clamp(v, 0, 60)) / 60;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 60; v += 20) { m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#1d2a36' }); m.text(RX0 - 6, rpy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  m.text(RX0, RY0 + 18, 'green: speed, rpm · blue: starting air at the engine, bar × 2', { cls: 'gnum' });
  const lN = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 1.6 }), lP = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.6 });
  const H = [];
  m.on((s) => {
    if (H.length && s.t < H[H.length - 1].t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 0.25) return;
    H.push({ t: s.t, a: Math.abs(s.me.rpm), b: s.air.pMe * 2 }); while (H.length && s.t - H[0].t > RS) H.shift();
    const pts = (k) => H.map((h) => `${rtx(s.t - h.t).toFixed(1)},${rpy(h[k]).toFixed(1)}`).join(' ');
    lN.setAttribute('points', pts('a')); lP.setAttribute('points', pts('b'));
  });
  m.text(1100, 760, 'No movement on air from one crank position only: a starting valve', { cls: 'gnum' });
  m.text(1100, 776, 'does not open. Compare the position with the air periods; a short start', { cls: 'gnum' });
  m.text(1100, 792, 'astern or the turning gear brings the engine out of it.', { cls: 'gnum' });
  m.text(1100, 812, 'Hot branch pipe with the engine running: that starting valve leaks.', { cls: 'gnum' });
  m.text(1100, 828, 'Slow turning failure: do not cancel and try again. Turning gear in,', { cls: 'gnum' });
  m.text(1100, 844, 'indicator cocks open, turn one revolution and watch the cocks.', { cls: 'gnum' });
  m.text(1100, 864, 'Never start on fuel with the indicator cocks open.', { cls: 'gnum' });
  return m;
}
