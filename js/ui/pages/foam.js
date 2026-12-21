// Fixed deck foam system: concentrate tank, foam pump, proportioner on the deck main, the two monitors and
// the applicators; the fire at the manifold with its coverage; the cargo emergency shut-down.
import { Mimic } from '../svg.js';
import { FOAM } from '../../models/foam.js';
import { FM } from '../../models/firemain.js';
import { fmt } from '../../core/util.js';

export function foam(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Deck Foam System & Fire on Deck', `Foam solution ${FOAM.qSol} m³/h for ${FOAM.minutes} minutes at ${fmt(100 * FOAM.ratio, 0)} % · two monitors of ${FM.qMon} m³/h on the fire main · applicators at the deck hydrants`);
  const x = (s) => s.foam, fm = (s) => s.fm, fire = (s) => s.foam.fire;
  const bar = (h, z) => Math.max((h - z) * 0.1006, 0);

  // ------------------------------------------------------------------ the deck: a plan view
  m.box(20, 90, 1000, 400, 'CARGO DECK · MONITORS · THE FIRE');
  m.el('path', { d: 'M60 170 L900 170 Q990 290 900 410 L60 410 Z', class: 'eq' });
  m.text(80, 300, 'AFT', { cls: 'note' }); m.text(960, 300, 'FWD', { cls: 'note', anchor: 'end' });
  m.el('rect', { x: 440, y: 240, width: 110, height: 100, rx: 4, class: 'eq dark' }); m.text(495, 265, 'MANIFOLD', { cls: 'devlabel', anchor: 'middle' });
  const flame = m.el('circle', { cx: 495, cy: 305, r: 0, class: 'lamp l-red' });
  m.on((s) => { const a = fire(s).area; flame.setAttribute('r', a > 0 && !fire(s).out ? 8 + Math.sqrt(a) * 2.5 : 0); });
  const blanket = m.el('circle', { cx: 495, cy: 305, r: 0, class: 'tfill f-fw' });
  m.on((s) => { blanket.setAttribute('r', fire(s).out && fire(s).blanket > 0 ? 8 + Math.sqrt(Math.max(fire(s).area, 1)) * 2.5 : 0); });
  // monitors: midships (over the manifold) and forecastle
  const mon = (px, py, id, label, aimX, aimY) => {
    m.el('circle', { cx: px, cy: py, r: 9, class: 'eq' }); m.text(px, py - 16, label, { cls: 'devlabel', anchor: 'middle' });
    const throwP = m.el('path', { d: `M${px} ${py} Q${(px + aimX) / 2} ${Math.min(py, aimY) - 40} ${aimX} ${aimY}`, class: 'pipe p-fw thin' }); throwP.setAttribute('stroke-dasharray', '5 4');
    m.on((s) => { throwP.style.display = (id === 'M' ? fm(s).qMonM : fm(s).qMonF) > 5 ? '' : 'none'; });
    m.valve(px, py + 32, id === 'M' ? 'foamMonM' : 'foamMonF', { label: 'valve', ly: 26, name: `${label} valve` });
    m.val(px - 50, py + 70, { label: 'flow', fn: (s) => (id === 'M' ? fm(s).qMonM : fm(s).qMonF), unit: 'm³/h', dec: 0, w: 100 });
  };
  mon(620, 220, 'M', 'Midships monitor', 500, 300); mon(850, 220, 'F', 'Forecastle monitor', 880, 320);
  m.val(60, 440, { label: 'Deck main at midships', fn: (s) => bar(fm(s).hM, FM.zDeck), unit: 'bar', dec: 1, w: 120 });
  m.val(195, 440, { label: 'Applicator hoses', fn: (s) => (fm(s).h ? fm(s).h[4] : 0), unit: '', dec: 0, w: 150 });
  m.val(360, 440, { label: 'Fire area', fn: (s) => fire(s).area, unit: 'm²', dec: 0, w: 100, alarm: 'FIRE-DECK' });
  m.val(475, 440, { label: 'Heat release', fn: (s) => fire(s).q / 1000, unit: 'MW', dec: 1, w: 100 });
  m.val(590, 440, { label: 'Foam on the fire', fn: (s) => x(s).cover, unit: 'l/min/m²', dec: 1, w: 110 });
  m.val(715, 440, { label: 'Needed to put it out', fn: (s) => x(s).need, unit: 'l/min/m²', dec: 1, w: 110 });
  m.val(840, 440, { label: 'Held for', fn: (s) => x(s).held, unit: 's', dec: 0, w: 80 });
  m.lamp(940, 455, { label: 'OUT', fn: (s) => fire(s).out && fire(s).area > 0, color: 'green' });
  m.dyn(60, 480, (s) => (fire(s).area > 0 && !fire(s).out ? `FIRE AT THE MANIFOLD: ${fmt(fire(s).area, 0)} m² ${fire(s).re ? '(re-ignited)' : ''} · detected by the flame detector · cargo ESD, fire pumps, foam` : fire(s).out && fire(s).area > 0 ? `Fire out: foam blanket ${fmt(fire(s).blanket, 0)} s · the spill stays hot ${fmt(fire(s).hot, 0)} s – keep the foam on or it re-ignites` : 'No fire on deck'), { cls: 'mid' });

  // ------------------------------------------------------------------ foam supply
  m.box(20, 510, 1000, 370, 'FOAM CONCENTRATE · FOAM PUMP · PROPORTIONER');
  m.tank(40, 560, 110, 120, { label: 'CONCENTRATE', kind: 'fo', level: (s) => x(s).lvl, text: (s) => `${fmt(100 * x(s).lvl, 0)} % · ${fmt(x(s).lvl * FOAM.tank, 2)} m³` });
  m.pipe([[150, 640], [210, 640]], 'fo', (s) => s.m.foamp.on); m.pump(230, 640, 'foamp', { r: 16, label: 'Foam pump', ly: 30 });
  m.pipe([[250, 640], [330, 640]], 'fo', (s) => x(s).qCon > 0.01); m.valve(330, 640, 'foamProp', { label: 'Proportioner', ly: 30, name: 'Foam proportioner valve (concentrate to the deck main)' });
  m.pipe([[350, 640], [430, 640]], 'fo', (s) => x(s).inj);
  m.box(430, 600, 140, 80, 'PROPORTIONER', { labelY: 620 }); m.dyn(500, 650, (s) => `${fmt(100 * x(s).ratio, 1)} %`, { cls: 'mid', anchor: 'middle' });
  m.pipe([[360, 560], [430, 560], [430, 600]], 'sw', (s) => fm(s).qDeck > 5); m.text(425, 548, 'water from the fire pumps', { cls: 'devlabel', anchor: 'end' });
  m.pipe([[570, 640], [680, 640]], 'fw', (s) => x(s).inj && x(s).qSol > 5); m.arrow(686, 640, 0, 'fw'); m.text(694, 644, 'solution to the deck main', { cls: 'devlabel' });
  m.pipe([[330, 580], [330, 600]], 'fo', (s) => s.v.foamTest > 0); m.valve(280, 580, 'foamTest', { rot: 0, label: 'Test line to the tank', ly: 30, name: 'Foam proportioner test line (concentrate back to the tank)' }); m.pipe([[150, 580], [262, 580]], 'fo', (s) => s.v.foamTest > 0);
  m.val(60, 720, { label: 'Foam pump pressure', fn: (s) => x(s).pPump, unit: 'bar', dec: 1, w: 110, alarm: 'FOAM-P' });
  m.val(185, 720, { label: 'Deck main at the proportioner', fn: (s) => bar(fm(s).hA, FM.zDeck), unit: 'bar', dec: 1, w: 140 });
  m.val(340, 720, { label: 'Solution flow', fn: (s) => x(s).qSol, unit: 'm³/h', dec: 0, w: 100 });
  m.val(455, 720, { label: 'Concentrate', fn: (s) => x(s).qCon, unit: 'm³/h', dec: 2, w: 100 });
  m.val(570, 720, { label: 'Ratio', fn: (s) => 100 * x(s).ratio, unit: '%', dec: 1, w: 90, alarm: 'FOAM-RAT' });
  m.val(675, 720, { label: 'Minutes left at this rate', fn: (s) => (x(s).qCon > 0.01 ? (x(s).lvl * FOAM.tank * 60) / x(s).qCon : 0), unit: 'min', dec: 0, w: 120, alarm: 'FOAM-LVL' });
  m.val(810, 720, { label: 'Foam used', fn: (s) => x(s).used, unit: 'm³', dec: 2, w: 100 });
  m.lamp(50, 775, { label: 'Injecting', fn: (s) => x(s).inj, color: 'green' }); m.lamp(170, 775, { label: 'Foam line not flushed', fn: (s) => !x(s).flushed, color: 'amber' }); m.lamp(360, 775, { label: 'Flushing', fn: (s) => x(s).flush > 0, color: 'blue' });
  m.button(480, 762, 190, 30, 'FLUSH THE FOAM LINE', () => { if (sim.s.m.foamp.on) return ui.toast('Stop the foam pump first.', 'bad'); sim.set('foam.flush', FOAM.flush, 'Deck foam line flushed with water'); }, { active: (s) => x(s).flush > 0 });
  m.button(690, 762, 150, 30, 'CARGO ESD', () => sim.set('foam.esd', 1, 'Cargo emergency shut-down activated'), { active: (s) => x(s).esd, color: 'red' });
  m.button(850, 762, 150, 30, 'ESD RESET', () => sim.set('foam.esd', 0, 'Cargo emergency shut-down reset'), { active: (s) => !x(s).esd });
  m.text(40, 815, `The fire pumps supply the water (one monitor on the main pump, both pumps for two); the foam pump injects only above the deck main pressure plus ${FOAM.pMargin} bar.`, { cls: 'note' });
  m.text(40, 831, `Put out at ${FOAM.rate} l/min per m² held for ${fmt(FOAM.hold, 0)} s – twice that with degraded concentrate, nothing below 2 %. Keep the foam on until the spill has cooled (${fmt(FOAM.hot / 60, 0)} min); the blanket lasts ${fmt(FOAM.blanket / 60, 0)} min.`, { cls: 'note' });
  m.text(40, 847, 'Cargo ESD stops the cargo pumps (the packs run on destroked). After use: foam pump stopped, proportioner shut, the foam line flushed, the tank refilled.', { cls: 'note' });
  m.text(40, 863, 'Monthly: water through a monitor, the proportioner on its test line to check the ratio and the pump pressure; a concentrate sample tested yearly.', { cls: 'note' });

  // ------------------------------------------------------------------ fire main summary
  m.box(1040, 90, 540, 790, 'FIRE MAIN · PUMPS · ESD');
  m.pump(1100, 150, 'firep', { r: 16, label: 'Main fire pump', ly: 30 }); m.pump(1250, 150, 'efp', { r: 16, label: 'Emergency fire pump', ly: 30 });
  m.val(1340, 135, { label: 'Fire main at the pump', fn: (s) => fm(s).pFp, unit: 'bar', dec: 1, w: 110 });
  m.val(1460, 135, { label: 'Deck main aft', fn: (s) => bar(fm(s).hA, FM.zDeck), unit: 'bar', dec: 1, w: 100 });
  m.val(1060, 215, { label: 'Main fire pump', fn: (s) => fm(s).qFp, unit: 'm³/h', dec: 0, w: 100 });
  m.val(1175, 215, { label: 'Emergency fire pump', fn: (s) => fm(s).qEfp, unit: 'm³/h', dec: 0, w: 120 });
  m.val(1310, 215, { label: 'To the deck', fn: (s) => fm(s).qDeck, unit: 'm³/h', dec: 0, w: 100 });
  m.val(1425, 215, { label: 'Monitors + hoses', fn: (s) => fm(s).qMonM + fm(s).qMonF + fm(s).qHose, unit: 'm³/h', dec: 0, w: 130 });
  m.lamp(1070, 270, { label: 'Engine room isolating valve open', fn: (s) => s.v.fmIsoEr > 0, color: 'green' }); m.lamp(1330, 270, { label: 'Deck section valve open', fn: (s) => s.v.fmIsoMid > 0, color: 'green' });
  m.lamp(1070, 300, { label: 'Emergency fire pump primed', fn: (s) => fm(s).prime >= 1, color: 'green' }); m.lamp(1330, 300, { label: 'Cargo ESD', fn: (s) => x(s).esd, color: 'red' });
  m.val(1060, 350, { label: 'Cargo rate', fn: (s) => s.cargo.rate, unit: 'm³/h', dec: 0, w: 100 });
  m.val(1175, 350, { label: 'Power packs', fn: (s) => (s.m.chp1.on ? 1 : 0) + (s.m.chp2.on ? 1 : 0), unit: '', dec: 0, w: 100 });
  m.val(1290, 350, { label: 'Tank pressure (IG)', fn: (s) => s.igg.pDeck, unit: 'kPa', dec: 1, w: 120 });
  m.val(1425, 350, { label: 'Generator reserve', fn: (s) => Math.max(0, s.el.bus.cap - s.el.bus.p), unit: 'kW', dec: 0, w: 130 });
  const notes = [
    'A fire at the manifold during a discharge:',
    '1. Cargo ESD – the cargo pumps stop; the inert gas keeps the tanks under pressure.',
    '2. Fire pumps: the main pump, and the emergency fire pump (primed, suction and discharge open)',
    '   for a second monitor; engine room isolating valve and deck section valve open.',
    '3. Foam: foam pump started, proportioner open, the ratio at 3 %.',
    '4. The deck opens the midships monitor and takes hoses with applicators to the manifold;',
    '   the forecastle monitor only wastes foam on a manifold fire.',
    '5. Keep the foam on the spill until it has cooled; then stop, flush and refill.',
    'Generator reserve: fire pumps 55 + 30 kW, foam pump 11 kW; the cargo packs destroked.',
  ];
  notes.forEach((l, i) => m.text(1060, 410 + i * 18, l, { cls: 'note' }));
  m.dyn(1060, 600, (s) => `Fire main pressure wanted at the hydrants in use ${FM.pMin} bar; monitors ${FM.qMon} m³/h at ${fmt(FM.hMon * 0.1006, 0)} bar`, { cls: 'note' });
  m.text(1060, 640, `Foam figures (${fmt(FOAM.qSol, 0)} m³/h of solution for ${FOAM.minutes} min, ${FOAM.rate} l/min/m²) follow the rules usually quoted from the FSS Code`, { cls: 'note' });
  m.text(1060, 656, 'for tankers; sizes and rates are typical of this ship, the rest is the simulator\'s own.', { cls: 'note' });
  return m;
}
