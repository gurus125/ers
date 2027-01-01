// Second ship: the two clutches with the reduction gear and its oil, and the controllable-pitch propeller with its hydraulics, the local control
// and the forces at the blade.
import { Mimic } from '../svg.js';
import { operate } from '../act.js';
import { whileHeld } from '../held.js';
import { engineState } from '../msstate.js';
import { GB } from '../../models/gearbox.js';
import { CP, ratioOf } from '../../models/cpp.js';
import { fmt, clamp, sat01 } from '../../core/util.js';

/** Two filter housings of which one is in service; the button changes over. */
function duplex(m, x, y, o) {
  const r = [0, 1].map((q) => {
    const yy = y + q * 62, e = m.el('rect', { x, y: yy, width: 128, height: 42, rx: 4, class: 'eq' });
    m.text(x + 64, yy + 17, `FILTER ${q ? 'B' : 'A'}`, { cls: 'devlabel', anchor: 'middle' }); m.dyn(x + 64, yy + 33, (s) => `${o.of(s).side === q ? 'in service' : 'stand-by'} · ${fmt(clamp(o.of(s).dirt[q], 0, 1) * 100, 0)} % dirty`, { cls: 'note', anchor: 'middle' });
    m.pipe([[x - 50, y + 52], [x - 28, y + 52], [x - 28, yy + 21], [x, yy + 21]], o.kind, (s) => o.flow(s) && o.of(s).side === q); m.pipe([[x + 128, yy + 21], [x + 150, yy + 21], [x + 150, y + 52], [x + 168, y + 52]], o.kind, (s) => o.flow(s) && o.of(s).side === q); return e;
  });
  m.on((s) => r.forEach((e, q) => e.setAttribute('stroke', o.of(s).side !== q ? '#3a4857' : o.of(s).dp > o.al ? '#ff5b4a' : '#34d17a')));
  m.button(x, y + 116, 128, 28, 'CHANGE OVER', o.change);
}

// ============================================================ clutches and reduction gear
export function msGear(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, go = operate(ui, 'propulsion'), G = GB, cap = (c) => G.cap * sat01((c.p - G.pTouch) / (G.pHold - G.pTouch));
  m.title('Clutches & Reduction Gear', `Two multi-plate clutches closed by oil at ${G.pHold} bar · gear ${G.i} : 1 · thrust bearing in the casing · gear-driven and electric oil pump`);

  // ---- drive train ----
  m.box(30, 85, 1540, 410, 'DRIVE TRAIN, SEEN FROM ABOVE');
  const Y = [180, 384], CY = 282;
  m.el('rect', { x: 560, y: 116, width: 250, height: 336, rx: 8, fill: '#141d27', stroke: '#6f8194', 'stroke-width': 1.5 }); m.text(685, 136, 'REDUCTION GEAR', { cls: 'eqlabel', anchor: 'middle' });
  const spin = [];
  const shaftBar = (x, y, w, h, n) => { m.el('rect', { x, y: y - h / 2, width: w, height: h, fill: '#8fa3b6' }); const k = m.el('rect', { x, width: w, height: 2.5, fill: '#39495a' }); spin.push([k, y, h, n]); };
  [0, 1].forEach((i) => {
    const k = i + 1, y = Y[i], c = (s) => s.ms.g.cl[i], u = (s) => s.ms.c.e[i];
    m.box(60, y - 46, 210, 92, `MAIN ENGINE ${k}`); m.dyn(165, y + 4, (s) => `${fmt(s.ms.e[i].rpm, 0)} r/min`, { anchor: 'middle', cls: 'mid' }); m.dyn(165, y + 26, (s) => `${fmt(Math.max(s.ms.e[i].pe, 0) / 1000, 0)} kW`, { anchor: 'middle' });
    shaftBar(270, y, 96, 12, (s) => s.ms.e[i].rpm / 60); shaftBar(396, y, 198, 12, (s) => s.ms.g.n * G.i);
    // plates of the clutch: apart when it is open
    const L = [0, 1, 2].map((q) => m.el('rect', { x: 366 + q * 10, y: y - 32, width: 5, height: 64, fill: '#8fa3b6' })), R = [0, 1, 2].map(() => m.el('rect', { y: y - 32, width: 5, height: 64, fill: '#c98a2b' })); let was = '';
    m.on((s) => { const q = c(s), st = q.lock ? 'in' : q.p > G.pTouch ? 'slip' : 'out'; if (st !== was) { was = st; R.forEach((r, j) => { r.setAttribute('x', 371 + j * 10 + (st === 'out' ? 24 : 0)); r.setAttribute('fill', st === 'in' ? '#34d17a' : st === 'slip' ? '#ffb347' : '#6f8194'); }); } });
    m.text(396, y - 42, `CLUTCH ${k}`, { cls: 'devlabel', anchor: 'middle' });
    m.el('rect', { x: 594, y: y - 20, width: 70, height: 40, rx: 3, fill: '#1d2b38', stroke: '#8fa3b6' }); m.text(629, y + 4, 'pinion', { cls: 'note', anchor: 'middle' });
    const yb = i ? y + 50 : y - 76 + 124;
    m.val(290, yb, { label: 'Slip', fn: (s) => c(s).slip, unit: '%', dec: 2, w: 82, alarm: `M${k}-CL-SLIP` }); m.val(380, yb, { label: 'Plates', fn: (s) => c(s).t, unit: '°C', dec: 0, w: 80, alarm: `M${k}-CL-TH` }); m.val(468, yb, { label: 'Oil', fn: (s) => c(s).p, unit: 'bar', dec: 1, w: 82, alarm: `M${k}-CL-PL` });
    void u;
  });
  const wheel = m.el('rect', { x: 690, y: CY - 76, width: 66, height: 152, rx: 3, fill: '#1d2b38', stroke: '#8fa3b6' }); void wheel; m.text(723, CY + 4, 'wheel', { cls: 'note', anchor: 'middle' });
  m.pipe([[664, Y[0]], [690, CY - 60]], 'lo', null, { thin: true }); m.pipe([[664, Y[1]], [690, CY + 60]], 'lo', null, { thin: true });
  shaftBar(756, CY, 614, 16, (s) => s.ms.g.n);
  const thr = m.el('rect', { x: 768, y: CY - 30, width: 34, height: 60, rx: 3, fill: '#16212c', stroke: '#34d17a', 'stroke-width': 2 }); m.text(785, CY + 48, 'THRUST', { cls: 'devlabel', anchor: 'middle' }); m.text(785, CY + 62, 'BEARING', { cls: 'devlabel', anchor: 'middle' });
  m.on((s) => thr.setAttribute('stroke', s.ms.g.tThr > 78 ? '#ff5b4a' : '#34d17a'));
  m.valve(880, CY, 'shBrake', { name: 'Shaft brake', label: 'shaft brake (only at rest)', ly: -24 }); m.text(1000, CY - 18, 'propeller shaft', { cls: 'note' });
  m.el('ellipse', { cx: 1392, cy: CY, rx: 12, ry: 84, fill: '#8a6d2f', stroke: '#c9a24a', 'stroke-width': 1.5 }); m.el('rect', { x: 1366, y: CY - 20, width: 52, height: 40, rx: 14, fill: '#c9a24a' }); m.text(1392, CY + 106, 'PROPELLER', { cls: 'devlabel', anchor: 'middle' });
  m.box(848, 126, 150, 50, 'SHAFT GENERATOR'); m.dyn(923, 166, (s) => (s.el.sg.cb ? `${fmt(s.el.sg.p, 0)} kW` : 'not connected'), { anchor: 'middle', cls: 'note' }); m.pipe([[810, 158], [848, 158]], 'lo', null, { thin: true });
  m.val(1040, 130, { label: 'Shaft speed', fn: (s) => s.ms.g.n * 60, unit: 'rpm', dec: 1, w: 110 }); m.val(1164, 130, { label: 'Shaft power', fn: (s) => s.ms.g.pShaft / 1000, unit: 'kW', dec: 0, w: 110 }); m.val(1288, 130, { label: 'Propeller torque', fn: (s) => s.ms.cpp.Q / 1000, unit: 'kNm', dec: 0, w: 110 });
  m.val(1040, 340, { label: 'Thrust', fn: (s) => s.ms.cpp.T / 1000, unit: 'kN', dec: 0, w: 110 }); m.val(1164, 340, { label: 'Thrust bearing', fn: (s) => s.ms.g.tThr, unit: '°C', dec: 0, w: 110, alarm: ['RG-THR-TH', 'RG-THR-THH'] }); m.val(1040, 392, { label: 'Losses of the gear', fn: (s) => s.ms.g.loss / 1000, unit: 'kW', dec: 0, w: 110 });
  m.on((s) => spin.forEach((q) => { const a = ((s.t * q[3](s) * 0.25) % 1) * Math.PI * 2, on = Math.abs(q[3](s)) > 0.02; q[0].setAttribute('y', (q[1] + Math.cos(on ? a : 1) * (q[2] / 2 - 2) - 1).toFixed(1)); }));
  // torque asked of a clutch against what it can carry at its pressure
  m.text(1440, 124, 'Torque / capacity', { cls: 'note' });
  [0, 1].forEach((i) => { const x = 1440 + i * 62; m.bar(x, 134, 24, 200, { min: 0, max: G.cap / 1000, fn: (s) => cap(s.ms.g.cl[i]) / 1000, cls: 'g' }); m.bar(x + 27, 134, 24, 200, { min: 0, max: G.cap / 1000, fn: (s) => Math.abs(s.ms.g.cl[i].tq) / 1000, cls: 'o', warn: (s) => Math.abs(s.ms.g.cl[i].tq) > 0.95 * cap(s.ms.g.cl[i]) && s.ms.g.cl[i].p > 1 }); m.text(x + 26, 350, `CL ${i + 1}`, { cls: 'devlabel', anchor: 'middle' }); m.dyn(x + 26, 366, (s) => `${fmt(Math.abs(s.ms.g.cl[i].tq) / 1000, 0)}`, { anchor: 'middle' }); });
  m.text(1440, 386, 'green: what the', { cls: 'note' }); m.text(1440, 400, 'pressure can hold', { cls: 'note' }); m.text(1440, 414, 'orange: asked, kNm', { cls: 'note' });
  [0, 1].forEach((i) => { const k = i + 1, y = 446; m.button(840 + i * 300, y, 92, 32, `CLUTCH ${k} IN`, () => go('in', k, `ME${k}: clutch in ordered`), { active: (s) => s.ms.g.cl[i].cmd, color: 'green' }); m.button(938 + i * 300, y, 92, 32, `CLUTCH ${k} OUT`, () => go('out', k, `ME${k}: clutch out ordered`), { active: (s) => s.ms.c.e[i].out, color: 'amber' }); m.button(1036 + i * 300, y, 88, 32, 'DROP', () => go('drop', k, `ME${k}: clutch opened at once`), { cls: 'danger' }); });
  [0, 1].forEach((i) => m.dyn(60 + i * 390, 490, (s) => `ME${i + 1}: ${engineState(s, i)}${!s.ms.g.cl[i].cmd && s.ms.c.e[i].cin.length ? ' · clutch: ' + s.ms.c.e[i].cin[0] : ''}`, { cls: 'note', w: 376 }));

  // ---- oil ----
  const g = (s) => s.ms.g, flow = (s) => g(s).q > 1;
  m.box(30, 510, 980, 365, 'OIL OF GEAR AND CLUTCHES');
  m.tank(56, 700, 170, 120, { label: 'GEAR SUMP', level: (s) => g(s).lvl, text: (s) => `${fmt(g(s).lvl * 100, 0)} % · ${fmt(g(s).tS, 0)} °C`, kind: 'lo' }); m.valve(140, 676, 'gbFill', { rot: 90, name: 'Gear oil filling valve', label: 'fill', lx: 30, ly: 4 });
  m.pipe([[226, 770], [270, 770], [270, 600], [306, 600]], 'lo', flow); m.pipe([[270, 690], [306, 690]], 'lo', flow);
  m.el('circle', { cx: 324, cy: 600, r: 17, class: 'pbody' }); m.el('path', { d: 'M315 587 L340 600 L315 613 Z', fill: '#8fa3b6' }); m.text(324, 632, 'gear-driven', { cls: 'devlabel', anchor: 'middle' }); m.pump(324, 690, 'glp', { label: 'Electric pump' });
  m.button(286, 734, 78, 28, 'AUTO', () => go('gla', 0, sim.s.ms.g.auto ? 'Gear oil pump off automatic' : 'Gear oil pump automatic'), { active: (s) => g(s).auto, color: 'green' }); m.text(286, 780, 'AUTO: runs until the', { cls: 'note' }); m.text(286, 794, 'gear turns fast enough', { cls: 'note' });
  m.pipe([[341, 600], [392, 600], [392, 690], [341, 690]], 'lo', flow); m.pipe([[392, 640], [430, 640]], 'lo', flow);
  duplex(m, 476, 588, { of: g, kind: 'lo', flow, al: 0.9, change: () => go('gbf', 0, 'Gear oil filter changed over') });
  m.pipe([[644, 640], [690, 640]], 'lo', flow); m.hx(690, 616, 92, 48, 'cooler (LT water)'); m.pipe([[782, 640], [880, 640]], 'lo', flow); m.box(880, 600, 112, 80, 'BEARINGS,', { labelY: 634 }); m.text(936, 652, 'TOOTH MESHES', { cls: 'eqlabel', anchor: 'middle' });
  m.pipe([[660, 640], [660, 566], [830, 566]], 'lo', (s) => g(s).pCl > 2); m.box(830, 544, 162, 44, 'CLUTCH VALVES', { labelY: 571 });
  m.val(476, 756, { label: 'Filter Δp', fn: (s) => g(s).dp, unit: 'bar', dec: 2, w: 128, alarm: 'RG-LO-FDP' }); m.val(690, 700, { label: 'Oil pressure', fn: (s) => g(s).p, unit: 'bar', dec: 2, w: 92, alarm: ['RG-LO-PL', 'RG-LO-PLL'] }); m.val(796, 700, { label: 'Oil to gear', fn: (s) => g(s).tIn, unit: '°C', dec: 1, w: 92, alarm: 'RG-LO-TH' }); m.val(900, 700, { label: 'Flow', fn: (s) => g(s).q, unit: 'm³/h', dec: 0, w: 92 });
  m.val(690, 752, { label: 'Clutch oil', fn: (s) => g(s).pCl, unit: 'bar', dec: 1, w: 92 }); m.val(796, 752, { label: 'To LT water', fn: (s) => g(s).qC / 1000, unit: 'kW', dec: 0, w: 92 }); m.val(900, 752, { label: 'Sump level', fn: (s) => g(s).lvl * 100, unit: '%', dec: 0, w: 92, alarm: 'RG-LO-LVL' });
  m.text(56, 846, `The same pumps feed bearings, meshes and clutches. Alarm ${fmt(G.pAl + 0.3, 1)} bar, both engines shut down at ${G.pTrip} bar (shaft above 30 r/min). A clutch without`, { cls: 'note' }); m.text(56, 862, `its oil opens by itself; a clutch that slips more than ${G.slipO} % for ${G.slipT} s is opened by the safety system.`, { cls: 'note' });

  // ---- bearings, explanation ----
  m.box(1030, 510, 540, 365, 'BEARING TEMPERATURES · WHAT A CLUTCH DOES');
  ['Pinion 1', 'Pinion 2', 'Wheel fwd', 'Wheel aft', 'Output'].forEach((t, i) => m.val(1050 + i * 102, 556, { label: t, fn: (s) => g(s).brg[i], unit: '°C', dec: 0, w: 94 })); m.text(1050, 598, 'alarm 80 °C, load reduction 90 °C · thrust bearing alarm 78 °C, load reduction 88 °C', { cls: 'note' });
  ['As long as the two sides of a clutch turn at different speeds it drags with the', 'torque its oil pressure allows, and the work of slipping heats the plates.', 'At equal speeds it holds, as long as the torque asked of it stays below what it', 'can carry. So the engine is first brought to the speed of the shaft; with the', 'shaft at rest the pitch must be at zero before the first clutch closes.', '', 'Slipping under load: the engine turns a little faster than its pinion, the', 'plates get hot, the other engine takes over the load. Look for low clutch oil', 'pressure (valve, filter, pump) or worn plates, take load off, clutch out.'].forEach((t, i) => m.text(1050, 630 + i * 20, t, { cls: 't' }));
  m.dyn(1050, 840, (s) => { const a = s.ms.g.cl; return `Closed ${a[0].n} and ${a[1].n} times · wear of the plates ${fmt(a[0].wear * 100, 0)} and ${fmt(a[1].wear * 100, 0)} %`; }, { cls: 'note' });
  return m;
}

// ============================================================ controllable-pitch propeller
export function msPitch(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, go = operate(ui, 'propulsion'), c = (s) => s.ms.cpp, on = (s) => s.m.cph1.on || s.m.cph2.on;
  m.title('Controllable-Pitch Propeller', `Four blades, diameter ${CP.D} m · hydraulic power pack, proportional valve, oil distribution box, hub · local control, hand pump and mechanical lock`);

  // ---- power pack ----
  m.box(30, 85, 850, 460, 'HYDRAULIC POWER PACK');
  m.tank(56, 360, 190, 120, { label: 'OIL TANK', level: (s) => c(s).lvl, text: (s) => `${fmt(c(s).lvl * 100, 0)} % · ${fmt(c(s).lvl * CP.V * 1000, 0)} l`, kind: 'lo' }); m.valve(151, 336, 'cpFill', { rot: 90, name: 'Pitch hydraulics: tank filling valve', label: 'fill', lx: 28, ly: 4 });
  m.pipe([[96, 360], [96, 268]], 'lo', (s) => s.m.cph1.on, { thin: true }); m.pipe([[206, 360], [206, 268]], 'lo', (s) => s.m.cph2.on, { thin: true });
  m.pump(96, 250, 'cph1', { rot: -90, label: 'Pump 1', lx: 44, ly: 6 }); m.pump(206, 250, 'cph2', { rot: -90, label: 'Pump 2', lx: 44, ly: 6 });
  m.pipe([[96, 232], [96, 200], [206, 200], [206, 232]], 'lo', on); m.pipe([[151, 200], [151, 172], [250, 172]], 'lo', on);
  duplex(m, 300, 120, { of: c, kind: 'lo', flow: on, al: CP.dpAl, change: () => go('cpf', 0, 'Pitch hydraulics: filter changed over') });
  m.val(300, 290, { label: 'Filter Δp', fn: (s) => c(s).dp, unit: 'bar', dec: 2, w: 128, alarm: 'CP-FDP' }); m.val(56, 130, { label: 'Pressure', fn: (s) => c(s).p, unit: 'bar', dec: 0, w: 84, alarm: ['CP-PL', 'CP-PH'] });
  // relief valve, unloading, cooler, proportional valve
  m.pipe([[468, 172], [560, 172]], 'lo', on); const rel = m.el('rect', { x: 476, y: 216, width: 34, height: 34, rx: 3, fill: '#1b2733', stroke: '#8fa3b6', 'stroke-width': 1.5 }); m.pipe([[493, 172], [493, 216]], 'lo', on, { thin: true }); m.pipe([[493, 250], [493, 420], [246, 420]], 'lo', (s) => on(s) && Math.abs(c(s).u) < 0.02, { thin: true }); m.text(468, 270, 'relief', { cls: 'note', anchor: 'end' }); m.text(468, 284, `${CP.pRel} bar`, { cls: 'note', anchor: 'end' });
  m.on((s) => rel.setAttribute('stroke', c(s).p > CP.pRel - 3 ? '#ff5b4a' : '#8fa3b6'));
  m.hx(340, 398, 84, 44, 'cooler (LT water)'); m.val(340, 478, { label: 'Oil temperature', fn: (s) => c(s).t, unit: '°C', dec: 0, w: 100, alarm: 'CP-TH' });
  const VX = 560; m.el('rect', { x: VX, y: 146, width: 150, height: 52, rx: 4, fill: '#16212c', stroke: '#6f8194', 'stroke-width': 1.5 }); [50, 100].forEach((q) => m.el('line', { x1: VX + q, x2: VX + q, y1: 146, y2: 198, stroke: '#6f8194' })); m.text(VX + 75, 138, 'PROPORTIONAL VALVE', { cls: 'devlabel', anchor: 'middle' });
  m.text(VX + 25, 176, 'ahead', { cls: 'note', anchor: 'middle' }); m.text(VX + 75, 176, 'centre', { cls: 'note', anchor: 'middle' }); m.text(VX + 125, 176, 'astern', { cls: 'note', anchor: 'middle' }); const spool = m.el('path', { d: 'M0 203 L-8 217 L8 217 Z', fill: '#ffb347' });
  m.on((s) => spool.setAttribute('transform', `translate(${(VX + 75 - 50 * clamp(c(s).u, -1, 1)).toFixed(1)} 0)`));
  m.pipe([[VX + 40, 198], [VX + 40, 262]], 'lo', (s) => c(s).u > 0.02); m.pipe([[VX + 110, 198], [VX + 110, 262]], 'lo', (s) => c(s).u < -0.02);
  m.el('rect', { x: VX, y: 262, width: 150, height: 34, rx: 3, class: 'eq' }); m.text(VX + 75, 284, 'LOCKING VALVE', { cls: 'devlabel', anchor: 'middle' }); m.pipe([[VX + 40, 296], [VX + 40, 346]], 'lo', (s) => Math.abs(c(s).rate) > 0.05); m.pipe([[VX + 110, 296], [VX + 110, 346]], 'lo', (s) => Math.abs(c(s).rate) > 0.05);
  m.el('rect', { x: VX - 30, y: 346, width: 210, height: 46, rx: 4, class: 'eq' }); m.text(VX + 75, 374, 'OIL DISTRIBUTION BOX', { cls: 'devlabel', anchor: 'middle' });
  // the hub with its servo piston
  m.el('rect', { x: VX - 30, y: 430, width: 210, height: 84, rx: 10, fill: '#141d27', stroke: '#c9a24a', 'stroke-width': 1.5 }); m.text(VX + 75, 506, 'HUB: SERVO PISTON', { cls: 'devlabel', anchor: 'middle' }); m.pipe([[VX + 40, 392], [VX + 40, 430]], 'lo', (s) => Math.abs(c(s).rate) > 0.05); m.pipe([[VX + 110, 392], [VX + 110, 430]], 'lo', (s) => Math.abs(c(s).rate) > 0.05);
  const pist = m.el('rect', { y: 440, width: 14, height: 44, fill: '#c9a24a' }); m.on((s) => pist.setAttribute('x', (VX - 16 + 168 * sat01((c(s).pct - CP.min) / (CP.max - CP.min))).toFixed(1)));
  m.val(754, 132, { label: 'Valve', fn: (s) => c(s).u * 100, unit: '%', dec: 0, w: 104 }); m.val(754, 182, { label: 'Needed to move', fn: (s) => c(s).need, unit: 'bar', dec: 0, w: 104 }); m.val(754, 232, { label: 'Blades move', fn: (s) => c(s).rate, unit: '%/s', dec: 1, w: 104 });
  m.val(754, 352, { label: 'Order', fn: (s) => c(s).ord, unit: '%', dec: 0, w: 104, alarm: 'CP-DEV' }); m.val(754, 402, { label: 'Feedback', fn: (s) => c(s).fb, unit: '%', dec: 1, w: 104 }); m.val(754, 452, { label: 'Scale at the box', fn: (s) => c(s).pct, unit: '%', dec: 0, w: 104 });
  m.dyn(56, 524, (s) => (!on(s) ? 'No pump running: the locking valve keeps the blades where they are' : c(s).lock ? 'Blades locked mechanically' : Math.abs(c(s).u) < 0.02 ? 'Valve centred: the pump runs unloaded' : c(s).rate === 0 ? '▲ The pressure is too low to move the blades' : 'Oil to the hub, the blades turn'), { cls: 'mid' });

  // ---- the blade ----
  m.box(900, 85, 670, 460, 'THE BLADE AT 0.7 OF THE RADIUS');
  const bx = 1120, by = 300; m.el('line', { x1: bx - 200, x2: bx + 200, y1: by, y2: by, stroke: '#3a4857', 'stroke-dasharray': '4 4' }); m.text(bx + 120, by + 18, 'blade moves →', { cls: 'note' }); m.text(bx - 196, 128, '↑ ahead', { cls: 'note' });
  const flowL = m.el('line', { x1: -190, x2: 190, y1: 0, y2: 0, stroke: '#35b8ff', 'stroke-width': 2, 'stroke-dasharray': '8 5' }), prof = m.el('path', { d: 'M150 0 C140 -16 60 -24 -40 -16 C-90 -11 -130 -5 -150 0 C-120 4 -60 8 0 8 C70 8 135 8 150 0 Z', fill: '#8a6d2f', stroke: '#e6c34a', 'stroke-width': 1.5 }), thA = m.el('path', { fill: '#34d17a' });
  const ang = (r) => (Math.atan(r / (0.7 * Math.PI)) * 180) / Math.PI, adv = (s) => (Math.abs(s.ms.g.n) > 0.05 ? clamp(c(s).J, -2, 3) : 0);
  m.on((s) => {
    const a = ang(ratioOf(c(s).pct)), b = ang(adv(s)); prof.setAttribute('transform', `translate(${bx} ${by}) rotate(${(-a).toFixed(1)})`); flowL.setAttribute('transform', `translate(${bx} ${by}) rotate(${(-b).toFixed(1)})`);
    const q = clamp(c(s).T / 9e5, -1.4, 1.4) * 110, h = Math.abs(q) < 4 ? 0 : q; thA.setAttribute('d', h ? `M${bx - 5} ${by} L${bx - 5} ${by - h + Math.sign(h) * 14} L${bx - 13} ${by - h + Math.sign(h) * 14} L${bx} ${by - h} L${bx + 13} ${by - h + Math.sign(h) * 14} L${bx + 5} ${by - h + Math.sign(h) * 14} L${bx + 5} ${by} Z` : '');
  });
  m.text(930, 424, 'yellow: blade', { cls: 'note' }); m.text(1024, 424, 'blue: its path through the water', { cls: 'note' }); m.text(1214, 424, 'green: thrust', { cls: 'note' });
  m.dyn(930, 448, (s) => `Pitch ratio ${fmt(ratioOf(c(s).pct), 2)}, angle ${fmt(ang(ratioOf(c(s).pct)), 1)}° · path ${fmt(ang(adv(s)), 1)}° · angle of attack ${fmt(ang(ratioOf(c(s).pct)) - ang(adv(s)), 1)}°`, { cls: 't' });
  m.val(1360, 130, { label: 'Thrust', fn: (s) => c(s).T / 1000, unit: 'kN', dec: 0, w: 92 }); m.val(1462, 130, { label: 'Torque', fn: (s) => c(s).Q / 1000, unit: 'kNm', dec: 0, w: 92 }); m.val(1360, 182, { label: 'Shaft speed', fn: (s) => s.ms.g.n * 60, unit: 'rpm', dec: 0, w: 92 }); m.val(1462, 182, { label: 'Ship speed', fn: (s) => s.ship.kn, unit: 'kn', dec: 1, w: 92 });
  m.val(1360, 234, { label: 'Advance J', fn: (s) => c(s).J, dec: 2, w: 92 }); m.val(1462, 234, { label: 'Efficiency', fn: (s) => (c(s).eta > 0 ? c(s).eta * 100 : 0), unit: '%', dec: 0, w: 92 }); m.val(1360, 286, { label: 'K T', fn: (s) => c(s).kt, dec: 3, w: 92 }); m.val(1462, 286, { label: '10 K Q', fn: (s) => c(s).kq * 10, dec: 3, w: 92 });
  m.val(1360, 338, { label: 'Power', fn: (s) => (2 * Math.PI * s.ms.g.n * c(s).Q) / 1000, unit: 'kW', dec: 0, w: 92 });
  ['The thrust comes from the angle between the blade and its path through the water. The ship going ahead raises', 'the path: at speed the same pitch gives less thrust. At zero pitch the blade still stirs the water: at full shaft', 'speed this takes about a fifth of the power, so the combinator lowers the speed when little thrust is wanted.'].forEach((t, i) => m.text(930, 478 + i * 18, t, { cls: 'note' }));

  // ---- local control ----
  m.box(30, 560, 850, 315, 'LOCAL CONTROL AT THE POWER PACK');
  m.button(50, 596, 140, 42, 'LOCAL / REMOTE', () => go('ploc', 0, sim.s.ms.cpp.loc ? 'Propeller pitch: remote control' : 'Propeller pitch: local control at the power pack'), { active: (s) => c(s).loc, color: 'amber' });
  const held = (x, label, op, dir, text, active) => { const b = m.button(x, 596, 130, 42, label, () => {}, { active, color: 'green' }); whileHeld(b, () => go(op, dir, text), () => go(op, 0)); };
  held(206, 'VALVE ASTERN\n(hold)', 'pv', -1, 'Pitch valve by hand: astern', (s) => c(s).hand < 0); held(344, 'VALVE AHEAD\n(hold)', 'pv', 1, 'Pitch valve by hand: ahead', (s) => c(s).hand > 0);
  held(498, 'HAND PUMP\nASTERN (hold)', 'php', -1, 'Hand pump of the pitch: astern', (s) => c(s).hp < 0); held(636, 'HAND PUMP\nAHEAD (hold)', 'php', 1, 'Hand pump of the pitch: ahead', (s) => c(s).hp > 0);
  m.button(50, 654, 140, 42, 'MECHANICAL\nLOCK', () => go('lock', 0, sim.s.ms.cpp.lock ? 'Mechanical pitch lock taken out' : 'Blades locked mechanically'), { active: (s) => c(s).lock, color: 'amber' });
  m.val(214, 668, { label: 'Scale at the box', fn: (s) => c(s).pct, unit: '%', dec: 0, w: 110 }); m.val(340, 668, { label: 'Hydraulic oil', fn: (s) => c(s).p, unit: 'bar', dec: 0, w: 110 }); m.dyn(470, 684, (s) => (c(s).lock ? 'Locked: the shaft may turn, the pitch cannot be changed' : `The lock fits at ${CP.lock} % with the shaft at rest`), { cls: 't' });
  ['Pressure lost: start the stand-by pump by hand. It does not start by itself when the running pump is worn but still turns.', 'Remote control lost: LOCAL, then hold the valve lever until the scale shows the pitch ordered; keep the telegraph order in sight.', 'No pump at all: stop the shaft (both clutches out, shaft brake on), set the valves to LOCAL, work the hand pump until the scale shows', `${CP.lock} %, put in the mechanical lock, take the brake off, clutch in one engine at idling speed and raise the speed slowly. There is then`, 'no thrust astern: the bridge must know before the ship moves, and tugs are needed for berthing.'].forEach((t, i) => m.text(50, 730 + i * 22, t, { cls: 't' }));

  // ---- the last three minutes ----
  m.box(900, 560, 670, 315, 'PITCH ORDERED AND PITCH REACHED, LAST THREE MINUTES [%]');
  const gx = 950, gy = 592, gw = 560, gh = 232, T = 180, lo = -80, hi = 120, Yp = (v) => gy + gh - ((clamp(v, lo, hi) - lo) / (hi - lo)) * gh; m.el('rect', { x: gx, y: gy, width: gw, height: gh, class: 'vbox' });
  for (let v = lo; v <= hi; v += 40) { m.el('line', { x1: gx, x2: gx + gw, y1: Yp(v), y2: Yp(v), stroke: v === 0 ? '#3a4b5c' : '#1f2b37' }); m.text(gx - 8, Yp(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); } [180, 120, 60, 0].forEach((v) => m.text(gx + gw - (v / T) * gw, gy + gh + 16, v ? `−${v} s` : 'now', { cls: 'gnum', anchor: 'middle' }));
  const lines = ['#35b8ff', '#ffb347'].map((col) => m.el('path', { d: '', fill: 'none', stroke: col, 'stroke-width': 2 })), lab = ['order', 'pitch'].map((t, i) => { const e = m.text(gx + gw + 6, 0, t, { cls: 'note' }); void i; return e; }); let buf = [], last = -1e9;
  m.on((s) => {
    if (s.t < last) { buf = []; last = -1e9; } if (s.t - last < 1) return; last = s.t; buf.push([s.t, c(s).ord, c(s).pct]); while (buf.length && buf[0][0] < s.t - T) buf.shift();
    lines.forEach((l, k) => l.setAttribute('d', buf.map((q, i) => `${i ? 'L' : 'M'}${(gx + gw - ((s.t - q[0]) / T) * gw).toFixed(1)} ${Yp(q[1 + k]).toFixed(1)}`).join(' ')));
    const a = Yp(c(s).ord), b = Yp(c(s).pct), d = Math.abs(a - b) < 14 ? (14 - Math.abs(a - b)) / 2 : 0, up = a <= b ? 1 : -1; lab[0].setAttribute('y', (a + 4 - up * d).toFixed(1)); lab[1].setAttribute('y', (b + 4 + up * d).toFixed(1));
  });
  m.el('line', { x1: 950, x2: 980, y1: 858, y2: 858, stroke: '#35b8ff', 'stroke-width': 2 }); m.text(988, 862, 'order of the propulsion control', { cls: 'note' }); m.el('line', { x1: 1190, x2: 1220, y1: 858, y2: 858, stroke: '#ffb347', 'stroke-width': 2 }); m.text(1228, 862, 'position of the blades', { cls: 'note' });
  return m;
}
