// Local water mist (local application) system: the pump unit with its break tank, stand-by pump and test
// valve, and the release panel of the seven sections with their detectors and section valves.
import { Mimic } from '../svg.js';
import { WM, SECTIONS, SEC_BY_ID, mistQuality, seatSection, sectionState } from '../../models/watermist.js';
import { fmt } from '../../core/util.js';

export function watermist(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Local Water Mist (Local Application) System', `High-pressure water mist over the fire hazards of the engine room · ${SECTIONS.length} sections · pump unit on the emergency switchboard · release automatic (flame and smoke detector) or by hand`);
  /** A valve of the system drawn as the usual symbol; click toggles the state at `path`. */
  const wvalve = (x, y, key, label, name, o = {}) => {
    const g = m.el('g', { transform: `translate(${x} ${y}) rotate(${o.rot || 0})`, class: 'valve click' });
    m.el('rect', { x: -16, y: -14, width: 32, height: 28, class: 'hit' }, g);
    const body = m.el('path', { d: 'M-13 -9 L13 9 L13 -9 L-13 9 Z', class: 'vbody' }, g);
    m.el('line', { x1: 0, y1: 0, x2: 0, y2: -13, class: 'vstem' }, g);
    m.el('line', { x1: -6, y1: -13, x2: 6, y2: -13, class: 'vstem' }, g);
    if (label) m.text(x + (o.lx ?? 0), y + (o.ly ?? 28), label, { cls: 'devlabel', anchor: o.anchor || 'middle' });
    let last = null;
    m.on((s) => { const op = s.wm && s.wm[key] ? 1 : 0; if (op !== last) { body.setAttribute('class', 'vbody ' + (op ? 'open' : 'closed')); last = op; } });
    g.addEventListener('click', () => { const v = sim.s.wm[key] ? 0 : 1; sim.set(`wm.${key}`, v, `${name} ${v ? 'opened' : 'shut'}`); });
    const tt = m.el('title', {}, g); tt.textContent = `${name} - click to open/close`;
  };
  const water = (s) => s.wm && (s.wm.qPump > 0.5 || s.m.wmjp.on);

  // ------------------------------------------------------------------ pump unit
  m.box(20, 90, 620, 480, 'PUMP UNIT');
  m.pipe([[60, 150], [105, 150], [105, 180]], 'fw', (s) => s.wm && s.wm.fw && s.wm.bt < WM.tank - 0.5);
  m.pipe([[60, 330], [40, 330], [40, 240], [60, 240]], 'sw', (s) => s.wm && s.wm.sw && s.wm.bt < WM.tank - 0.5);
  wvalve(60, 150, 'fw', '', 'Fresh water supply to the break tank');
  m.text(80, 136, 'Fresh water (float valve)', { cls: 'devlabel' });
  wvalve(60, 330, 'sw', '', 'Sea water back-up from the fire main');
  ['Sea water', '(fire main)', 'back-up'].forEach((l, i) => m.text(26, 360 + i * 14, l, { cls: 'devlabel' }));
  m.tank(70, 180, 80, 130, { label: 'Break tank', kind: 'fw', level: (s) => (s.wm ? s.wm.bt / WM.tank : 0), text: (s) => (s.wm ? `${fmt(s.wm.bt, 0)} l` : '') });
  // suction, filter, main pump and stand-by pump
  m.pipe([[150, 290], [200, 290], [200, 250], [300, 250]], 'fw', (s) => s.wm && s.wm.qPump > 0.5);
  m.pipe([[200, 290], [200, 400], [300, 400]], 'fw', (s) => s.m.wmjp.on);
  m.el('rect', { x: 186, y: 262, width: 28, height: 18, rx: 3, class: 'eq' });
  m.text(220, 276, 'Filter', { cls: 'devlabel' });
  m.pump(320, 250, 'wmp', { r: 20, label: `Main pump ${WM.qPump} l/min`, ly: -30 });
  m.pump(320, 400, 'wmjp', { r: 14, label: `Stand-by pump ${WM.qJ} l/min`, ly: 30 });
  m.pipe([[340, 250], [470, 250], [470, 400], [334, 400]], 'fw', water);
  m.pipe([[470, 250], [600, 250]], 'fw', (s) => s.wm && s.wm.qOut > 0.5);
  m.text(560, 240, 'To the section valves', { cls: 'devlabel', anchor: 'end' });
  // unloading valve back to the break tank
  m.pipe([[400, 250], [400, 200], [160, 200]], 'fw', (s) => s.m.wmp.on && s.wm && s.wm.p >= WM.pSet - 0.5, { thin: true });
  m.text(250, 192, `Unloading valve ${WM.pSet} bar`, { cls: 'devlabel' });
  // accumulator
  m.el('rect', { x: 500, y: 290, width: 30, height: 56, rx: 14, class: 'eq' });
  m.el('line', { x1: 515, y1: 290, x2: 515, y2: 250, class: 'vstem' });
  m.text(540, 316, `Accumulator ${WM.v0} l`, { cls: 'devlabel' });
  m.text(540, 332, `gas at ${WM.p0} bar`, { cls: 'devlabel' });
  // test valve back to the break tank
  m.pipe([[470, 400], [470, 450], [110, 450], [110, 310]], 'fw', (s) => s.wm && s.wm.test && s.wm.p > 1, { thin: true });
  wvalve(380, 450, 'test', '', 'Test valve of the pump unit');
  m.text(400, 476, 'Test valve (orifice, to the break tank)', { cls: 'devlabel' });
  m.val(40, 510, { label: 'System pressure', fn: (s) => (s.wm ? s.wm.p : 0), unit: 'bar', dec: 1, w: 120, alarm: ['WM-PLO', 'WM-PUMP'] });
  m.val(180, 510, { label: 'Main pump delivery', fn: (s) => (s.wm ? s.wm.qPump : 0), unit: 'l/min', dec: 1, w: 130 });
  m.val(330, 510, { label: 'Pump inlet', fn: (s) => (s.wm ? s.wm.pIn : 0), unit: 'bar', dec: 2, w: 110 });
  m.val(460, 510, { label: 'Stand-by starts/h', fn: (s) => (s.wm ? s.wm.starts : 0), dec: 1, w: 120, alarm: 'WM-JOCK' });

  // ------------------------------------------------------------------ release panel
  m.box(660, 90, 920, 560, 'SECTIONS · RELEASE PANEL');
  const COL = { name: 680, fl: 950, sm: 1010, st: 1060, q: 1150, rel: 1260, stop: 1360, lev: 1440 };
  m.text(COL.name, 136, 'Section (nozzles)', { cls: 'gnum' });
  m.text(COL.fl - 12, 136, 'Flame', { cls: 'gnum' });
  m.text(COL.sm - 10, 136, 'Smoke', { cls: 'gnum' });
  m.text(COL.st, 136, 'Valve', { cls: 'gnum' });
  m.text(COL.q, 136, 'Flow', { cls: 'gnum' });
  m.text(COL.rel, 136, 'Push button (control room)', { cls: 'gnum' });
  m.text(COL.lev, 136, 'Lever at the valve', { cls: 'gnum' });
  SECTIONS.forEach((c, i) => {
    const y = 170 + i * 54;
    m.text(COL.name, y + 4, `${c.name} (${c.n})`, { cls: 'devlabel' });
    m.lamp(COL.fl, y, { fn: (s) => s.wm && s.wm.flame[c.id], color: 'red', r: 8 });
    m.lamp(COL.sm + 10, y, { fn: (s) => s.fire.zones[c.zone] === 1, color: 'red', r: 8 });
    m.dyn(COL.st, y + 4, (s) => { if (!s.wm) return ''; const o = s.wm.open[c.id]; return o > 0.9 ? 'OPEN' : o > 0.05 ? 'OPENING' : s.wm.rel[c.id] ? 'NOT OPEN' : 'shut'; }, { cls: 'devlabel' });
    m.val(COL.q, y - 11, { fn: (s) => (s.wm ? s.wm.q[c.id] : 0), unit: 'l/min', dec: 1, w: 92 });
    m.button(COL.rel, y - 16, 90, 32, 'RELEASE', () => sim.set(`wm.rel.${c.id}`, 1, `Local water mist released by hand (control room): ${c.name}`), { active: (s) => s.wm && s.wm.rel[c.id], color: 'red' });
    m.button(COL.stop, y - 16, 66, 32, 'STOP', () => { if (sim.s.wm.rel[c.id]) sim.set(`wm.rel.${c.id}`, 0, `Local water mist stopped: ${c.name}`); });
    m.button(COL.lev, y - 16, 120, 32, 'OPEN / SHUT', () => { const v = sim.s.wm.hand[c.id] ? 0 : 1; sim.set(`wm.hand.${c.id}`, v, `Local water mist section valve ${v ? 'opened' : 'shut'} by hand at the valve: ${c.name}`); }, { active: (s) => s.wm && s.wm.hand[c.id], color: 'amber' });
  });
  // mode of release
  const yM = 560;
  m.text(680, yM - 6, 'Release', { cls: 'gnum' });
  m.button(680, yM + 4, 130, 36, 'AUTOMATIC', () => sim.set('wm.auto', 1, 'Local water mist release AUTOMATIC'), { active: (s) => s.wm && s.wm.auto, color: 'green' });
  m.button(820, yM + 4, 110, 36, 'MANUAL', () => sim.set('wm.auto', 0, 'Local water mist release MANUAL'), { active: (s) => s.wm && !s.wm.auto, color: 'amber' });
  m.lamp(960, yM + 12, { label: 'SYSTEM READY', fn: (s) => s.wm && s.wm.p >= WM.jOn - 1 && !s.m.wmp.trip && !s.m.wmjp.trip && s.wm.bt > 50 && !!s.el.esb.live, color: 'green' });
  m.lamp(960, yM + 34, { label: 'RELEASED', fn: (s) => s.wm && SECTIONS.some((c) => s.wm.open[c.id] > 0.5), color: 'red' });
  m.lamp(1130, yM + 12, { label: 'PRE-ALARM', fn: (s) => s.wm && SECTIONS.some((c) => sectionState(s, c.id) === 'pre-alarm'), color: 'amber' });
  m.lamp(1130, yM + 34, { label: 'MAIN PUMP RUNNING', fn: (s) => s.m.wmp.on, color: 'green' });
  m.lamp(1330, yM + 12, { label: 'SEA WATER IN THE SYSTEM', fn: (s) => s.wm && s.wm.salt > 0.02, color: 'amber' });
  m.lamp(1330, yM + 34, { label: 'UNATTENDED, NOT IN AUTO', fn: (s) => s.watch && s.watch.ums && s.wm && !s.wm.auto, color: 'red' });

  // ------------------------------------------------------------------ pressure and mist
  m.box(20, 590, 620, 290, 'PRESSURE AND MIST');
  const BX = 50, BW = 520, BY = 660, pc = (p) => BX + (BW * Math.min(p, 140)) / 140;
  m.el('rect', { x: BX, y: BY, width: BW, height: 20, fill: '#0b1118', stroke: '#2a3947' });
  const pf = m.el('rect', { x: BX, y: BY + 2, height: 16, fill: '#4aa3df' });
  m.on((s) => { if (s.wm) pf.setAttribute('width', (pc(s.wm.p) - BX).toFixed(1)); });
  [[WM.pStart, 'start'], [WM.jOff, 'stand-by'], [WM.pMist0, 'mist'], [WM.pMist1, 'full mist'], [WM.pSet, 'unloader']].forEach(([p, l], i) => {
    m.el('line', { x1: pc(p), x2: pc(p), y1: BY - 4, y2: BY + 24, stroke: '#ffd166', 'stroke-width': 1.5 });
    m.text(pc(p), i % 2 ? BY + 40 : BY - 10, `${l} ${p}`, { cls: 'gnum', anchor: 'middle' });
  });
  m.val(50, 740, { label: 'Discharged by the nozzles', fn: (s) => (s.wm ? s.wm.qOut : 0), unit: 'l/min', dec: 1, w: 150 });
  m.val(220, 740, { label: 'Mist quality', fn: (s) => (s.wm ? mistQuality(s.wm.p) * 100 : 0), unit: '%', dec: 0, w: 110 });
  m.val(350, 740, { label: 'Fresh water used', fn: (s) => (s.wm ? s.wm.fwUsed : 0), unit: 'l', dec: 0, w: 120 });
  m.val(490, 740, { label: 'Salt', fn: (s) => (s.wm ? s.wm.salt * 100 : 0), unit: '%', dec: 0, w: 90 });
  m.dyn(50, 800, (s) => { const k = seatSection(s.fire); return k ? `Fire at: ${SEC_BY_ID[k].name} · intensity ${fmt(s.fire.er * 100, 0)} % · mist on it ${fmt((s.wm ? s.wm.eff : 0) * 100, 0)} %` : s.fire.er > 0 ? `Fire at a place without local water mist · intensity ${fmt(s.fire.er * 100, 0)} %` : 'No fire'; }, { cls: 'mid' });
  m.text(50, 830, 'The mist works on a small fire at its own seat; a large fire needs the fire', { cls: 'note' });
  m.text(50, 848, 'party or the fixed CO₂ system. Page "Engine room fire": zones and CO₂.', { cls: 'note' });

  // ------------------------------------------------------------------ notes
  m.box(660, 670, 920, 210, 'NOTES');
  const N = [
    `Nozzle q = K √p with K = ${WM.K} l/min/bar^0.5 (${fmt(WM.K * 10, 0)} l/min at 100 bar). The main pump gives ${WM.qPump} l/min up to ${WM.pSet} bar: a generator section takes`,
    `${fmt(3 * WM.K * Math.sqrt(WM.pSet), 0)} l/min, the main engine section ${fmt(6 * WM.K * Math.sqrt(WM.pSet), 0)} l/min. Sections share the pump: main engine and one generator ${fmt((WM.qPump / (9 * WM.K)) ** 2, 0)} bar,`,
    `with a second generator ${fmt((WM.qPump / (12 * WM.K)) ** 2, 0)} bar and no useful mist. Release only where the fire is.`,
    `AUTOMATIC: a section is released when its flame detector and the smoke detection of its zone are both in alarm; one alone gives`,
    'the pre-alarm. MANUAL: by hand only. Usual practice: AUTOMATIC with the machinery space unattended, MANUAL while it is manned.',
    'The mist does not need the engines or the fans stopped, nor the space left: cut the fuel at its source and keep the mist on until',
    'the hot surfaces have cooled. A section valve that does not open is opened with its lever. After sea water flush with fresh water.',
  ];
  N.forEach((t, i) => m.text(680, 708 + i * 24, t, { cls: 'note' }));
  return m;
}
