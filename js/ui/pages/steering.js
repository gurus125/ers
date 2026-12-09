// Steering gear: rudder indicator, the four rams on the tiller with their two power units and
// the isolating valves, control positions, and the torque on the rudder stock against what the
// gear can give.
import { Mimic } from '../svg.js';
import { SG, waterTorque, gearK } from '../../models/steering.js';
import { clamp, fmt } from '../../core/util.js';

const RAD = Math.PI / 180;

export function steering(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, g = (s) => s.sg;
  m.title('Steering Gear', 'Four-ram electro-hydraulic gear · two power units (No.2 fed from the emergency switchboard) · automatic isolation of a leaking system');
  const side = (a) => (a > 0.05 ? 'S ' : a < -0.05 ? 'P ' : '') + fmt(Math.abs(a), 1) + '°';
  const works = (s, i) => (i === 0 ? s.m.sgp1.on && s.sg.t1 >= SG.lvlDry : s.m.sgp2.on && s.sg.t2 >= SG.lvlDry);
  const byp = (s, i) => !!s.sg.iso && !works(s, i);

  // ============================ rudder ============================
  m.box(20, 80, 440, 430, 'RUDDER ANGLE');
  const cx = 240, cy = 140, R = 228;
  for (let a = -35; a <= 35; a += 5) {
    const big = a % 10 === 0, sn = Math.sin(a * RAD), cs = Math.cos(a * RAD);
    m.el('line', { x1: cx - sn * R, y1: cy + cs * R, x2: cx - sn * (R - (big ? 22 : 12)), y2: cy + cs * (R - (big ? 22 : 12)), class: 'gtick' });
    if (big) m.text(cx - sn * (R + 16), cy + cs * (R + 16) + 4, Math.abs(a), { cls: 'gnum', anchor: 'middle' });
  }
  m.text(40, 350, 'PORT', { cls: 'state-bad mid' }); m.text(440, 350, 'STBD', { cls: 'state-ok mid', anchor: 'end' });
  const act = m.el('path', { d: `M-9 0 L0 ${R - 26} L9 0 Z`, fill: '#ff7b3a' }), ord = m.el('path', { d: `M-4 ${R - 60} L0 ${R - 30} L4 ${R - 60} Z`, fill: '#35b6ff' });
  m.el('circle', { cx, cy, r: 10, class: 'ghub' });
  m.on((s) => { act.setAttribute('transform', `translate(${cx} ${cy}) rotate(${-s.sg.rudder})`); ord.setAttribute('transform', `translate(${cx} ${cy}) rotate(${-s.sg.cmd})`); });
  m.val(40, 104, { label: 'ACTUAL', fn: (s) => side(s.sg.rudder), w: 100, alarm: 'SG-DEV' });
  m.val(340, 104, { label: 'ORDERED', fn: (s) => side(s.sg.cmd), w: 100 });
  m.text(40, 418, 'Helm on the bridge (by telephone, for tests):', { cls: 'note' });
  m.button(40, 426, 52, 26, 'AUTO', () => { sim.set('sg.course', Math.round(sim.s.ship.heading) % 360, null); sim.set('sg.src', 'auto', 'Steering mode AUTOPILOT'); }, { active: (s) => s.sg.src === 'auto', color: 'green' });
  [-35, -20, -10, 0, 10, 20, 35].forEach((a, i) => m.button(98 + i * 49, 426, 45, 26, a === 0 ? 'MID' : (a < 0 ? 'P' : 'S') + Math.abs(a), () => { sim.set('sg.src', 'hand', null); sim.set('sg.helm', a, null); sim.log(`BRIDGE Helm ${a === 0 ? 'midships' : (a < 0 ? 'port ' : 'starboard ') + Math.abs(a)}`, 'action'); }, { active: (s) => s.sg.src !== 'auto' && s.sg.helm === a, color: 'amber' }));
  m.text(40, 500, 'orange: rudder (seen from above, bow up) · blue: order', { cls: 'note' });
  m.dyn(40, 470, (s) => (s.sg.swT > 0 ? `Last swing 35° to 30° on the other side: ${fmt(s.sg.swT, 1)} s (${s.sg.swP === 3 ? 'both pumps' : 'pump No.' + s.sg.swP}), limit 28 s` : 'Swing test: hard over, then hard over the other way - the time to 30° is taken.'), { cls: 'note' });
  m.dyn(40, 486, (s) => `Rudder speed ${fmt(Math.abs(s.sg.rate), 1)} °/s · ship ${fmt(s.ship.kn, 1)} kn · heading ${fmt(s.ship.heading, 1)}° · ${fmt(s.ship.rot * 60, 0)} °/min`, { cls: 'note' });

  // ============================ rams and power units ============================
  m.box(475, 80, 700, 430, 'RAMS, POWER UNITS AND ISOLATING VALVES');
  const tx = 825, ty = 215, arm = 55, yF = ty - arm, yA = ty + arm;       // tiller: stock, forward and aft crosshead
  // cylinders: 1 forward port side, 2 forward starboard side, 3 aft port side, 4 aft starboard side
  const cyl = [[640, yF], [910, yF], [640, yA], [910, yA]].map(([x, y], i) => {
    const r = m.el('rect', { x, y: y - 16, width: 100, height: 32, rx: 3, fill: '#16212c', stroke: '#6f8194', 'stroke-width': 1.5 });
    m.text(x + 50, y - 22, `RAM ${i + 1}`, { cls: 'devlabel', anchor: 'middle' });
    return r;
  });
  const rods = [0, 1, 2, 3].map(() => m.el('line', { stroke: '#c8d2dc', 'stroke-width': 7, 'stroke-linecap': 'round' }));
  const tiller = m.el('line', { stroke: '#ff7b3a', 'stroke-width': 9, 'stroke-linecap': 'round' });
  const heads = [0, 1].map(() => m.el('rect', { width: 18, height: 26, rx: 3, fill: '#2b3a49', stroke: '#c8d2dc' }));
  m.el('circle', { cx: tx, cy: ty, r: 15, fill: '#0b1118', stroke: '#ff7b3a', 'stroke-width': 3 }); m.text(tx, ty + 4, 'stock', { cls: 'gnum', anchor: 'middle' });
  m.dyn(tx, yF - 36, (s) => `forward pair: system No.1${byp(s, 0) ? ' - BY-PASSED' : ''}`, { cls: 'note', anchor: 'middle' }); m.dyn(tx, yA + 36, (s) => `aft pair: system No.2${byp(s, 1) ? ' - BY-PASSED' : ''}`, { cls: 'note', anchor: 'middle' });
  m.on((s) => {
    const a = clamp(s.sg.rudder, -SG.stop, SG.stop), dx = arm * Math.tan(a * RAD) * 1.5, xf = tx - dx, xa = tx + dx;
    tiller.setAttribute('x1', xf); tiller.setAttribute('y1', yF); tiller.setAttribute('x2', xa); tiller.setAttribute('y2', yA);
    heads[0].setAttribute('x', xf - 9); heads[0].setAttribute('y', yF - 13); heads[1].setAttribute('x', xa - 9); heads[1].setAttribute('y', yA - 13);
    [[740, xf - 9, yF], [910, xf + 9, yF], [740, xa - 9, yA], [910, xa + 9, yA]].forEach(([x0, x1, y], i) => { rods[i].setAttribute('x1', x0); rods[i].setAttribute('x2', x1); rods[i].setAttribute('y1', y); rods[i].setAttribute('y2', y); });
    // starboard rudder: the forward arm of the tiller goes to port, pushed by ram 2; the aft arm to starboard, pushed by ram 3
    const pA = s.sg.pA, pB = s.sg.pB, pr = [pB, pA, pA, pB];
    cyl.forEach((r, i) => { const off = byp(s, i < 2 ? 0 : 1), p = off ? 0 : pr[i]; r.setAttribute('fill', off ? '#10161d' : `rgb(${Math.round(22 + 200 * clamp(p / 200, 0, 1))},${Math.round(33 + 40 * clamp(p / 200, 0, 1))},44)`); r.setAttribute('stroke-dasharray', off ? '5 4' : ''); });
  });
  m.val(490, 196, { label: 'Rams 1 + 4 (to port)', fn: (s) => s.sg.pB, unit: 'bar', dec: 0, w: 112 });
  m.val(1050, 196, { label: 'Rams 2 + 3 (to stbd)', fn: (s) => s.sg.pA, unit: 'bar', dec: 0, w: 112 });
  m.lamp(952, 356, { label: `Relief valves lifting (${SG.pRelief} bar)`, fn: (s) => !!s.sg.ovl, color: 'red' });
  // isolating valve block
  const blk = m.el('rect', { x: 720, y: 334, width: 210, height: 46, rx: 4, fill: '#16212c', stroke: '#6f8194', 'stroke-width': 1.5 });
  const blkT = m.text(825, 353, '', { cls: 'devlabel', anchor: 'middle' }), blkS = m.text(825, 371, '', { cls: 'note', anchor: 'middle' });
  m.on((s) => { blk.setAttribute('stroke', s.sg.iso ? '#ffb347' : '#6f8194'); blkT.textContent = 'ISOLATING VALVES'; blkS.textContent = s.sg.iso ? 'DIVIDED: 1 → forward, 2 → aft' : 'COMMON: all four rams'; });
  m.pipe([[805, 334], [805, 316], [612, 316], [612, yF], [640, yF]], 'lo', (s) => !byp(s, 0) && s.sg.pOil > 0, { thin: true }); m.pipe([[805, 316], [1038, 316], [1038, yF], [1010, yF]], 'lo', (s) => !byp(s, 0) && s.sg.pOil > 0, { thin: true });
  m.pipe([[845, 334], [845, 325], [626, 325], [626, yA], [640, yA]], 'lo', (s) => !byp(s, 1) && s.sg.pOil > 0, { thin: true }); m.pipe([[845, 325], [1024, 325], [1024, yA], [1010, yA]], 'lo', (s) => !byp(s, 1) && s.sg.pOil > 0, { thin: true });
  // power units
  m.tank(500, 400, 90, 92, { label: 'TANK 1', level: (s) => s.sg.t1, kind: 'lo' }); m.pump(660, 440, 'sgp1', { label: 'Pump No.1 (MSB)', ly: 40, r: 20 });
  m.tank(1060, 400, 90, 92, { label: 'TANK 2', level: (s) => s.sg.t2, kind: 'lo' }); m.pump(990, 440, 'sgp2', { label: 'Pump No.2 (ESB)', ly: 40, r: 20 });
  m.pipe([[590, 440], [640, 440]], 'lo', (s) => s.m.sgp1.on, { thin: true }); m.pipe([[680, 440], [765, 440], [765, 380]], 'lo', (s) => works(s, 0), { thin: true });
  m.pipe([[1060, 440], [1010, 440]], 'lo', (s) => s.m.sgp2.on, { thin: true }); m.pipe([[970, 440], [885, 440], [885, 380]], 'lo', (s) => works(s, 1), { thin: true });
  m.val(770, 404, { label: 'System pressure', fn: (s) => s.sg.pOil, unit: 'bar', dec: 0, w: 110, alarm: 'SG-RV' });
  m.val(770, 456, { label: 'Oil to the rams', fn: (s) => s.sg.q, unit: 'l/min', dec: 0, w: 110 });

  // ============================ control ============================
  m.box(1190, 80, 390, 430, 'CONTROL');
  m.dyn(1205, 118, (s) => `Bridge: ${s.sg.src === 'auto' ? 'AUTOPILOT, course ' + fmt(s.sg.course, 0) + '°' : 'HAND STEERING'}`, { cls: 'mid' });
  m.button(1205, 132, 176, 36, 'REMOTE (BRIDGE)', () => sim.set('sg.local', 0, 'Steering control REMOTE'), { active: (s) => !s.sg.local, color: 'green' });
  m.button(1389, 132, 176, 36, 'LOCAL (AT THE GEAR)', () => sim.set('sg.local', 1, 'Steering control LOCAL'), { active: (s) => s.sg.local, color: 'amber' });
  m.text(1205, 190, 'Local push buttons, pump stroke by hand (hold to move):', { cls: 'note' });
  const hold = (x, label, dir) => {
    const b = m.button(x, 198, 176, 56, label, () => {}, { active: (s) => s.sg.local && s.sg.localCmd === dir, color: 'amber' });
    const on = (e) => { e.preventDefault(); if (sim.s.sg.local) { sim.set('sg.localCmd', dir, null); sim.log(`ACTION Local steering: ${label.replace('\n', ' ')}`, 'action'); } };
    const off = () => { if (sim.s.sg.localCmd) sim.set('sg.localCmd', 0, null); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off);
  };
  hold(1205, '◀ PORT', -1); hold(1389, 'STARBOARD ▶', 1);
  m.lamp(1217, 280, { label: 'Follow-up control failure', fn: (s) => s.f.sg_ctl_fail, color: 'red' });
  m.lamp(1217, 304, { label: 'No pump running', fn: (s) => !s.m.sgp1.on && !s.m.sgp2.on, color: 'red' });
  m.lamp(1217, 328, { label: 'Rudder deviation', fn: (s) => s.sg.devT > 10, color: 'red' });
  m.lamp(1217, 352, { label: 'Gear divided (by hand or at low-low level)', fn: (s) => !!s.sg.iso, color: 'amber', alarm: 'SG-ISO' });
  m.button(1205, 366, 176, 30, 'COMMON', () => {
    const s = sim.s;
    if (!s.sg.iso) return;
    if (Math.min(s.sg.t1, s.sg.t2) < SG.lvlLow) { sim.log('ACTION Steering gear isolating valves to COMMON refused: oil level low in a tank', 'action'); return; }
    sim.set('sg.iso', 0, 'Steering gear isolating valves to COMMON');
  }, { active: (s) => !s.sg.iso, color: 'green' });
  m.button(1389, 366, 176, 30, 'DIVIDED', () => { if (!sim.s.sg.iso) sim.set('sg.iso', 1, 'Steering gear isolating valves to DIVIDED'); }, { active: (s) => !!s.sg.iso, color: 'amber' });
  m.button(1205, 402, 176, 30, 'RAM VENTS OPEN', () => sim.set('sg.vent', sim.s.sg.vent ? 0 : 1, 'Steering gear ram vents'), { active: (s) => !!s.sg.vent, color: 'amber' });
  m.dyn(1389, 422, (s) => (s.sg.air > 0.05 ? `air in the oil: ${fmt(s.sg.air * 100, 0)} %` : ''), { cls: 'note' });
  m.val(1205, 452, { label: 'Storage tank', fn: (s) => s.sg.stor, unit: 'l', dec: 0, w: 100 });
  [1, 2].forEach((k) => m.button(1318 + (k - 1) * 126, 462, 118, 32, `FILL TANK ${k}`, () => sim.set('sg.fill', sim.s.sg.fill === k ? 0 : k, `Steering gear oil to tank ${k}`), { active: (s) => s.sg.fill === k, color: 'green' }));
  m.text(1318, 452, 'hand pump; stops by itself at 90 %', { cls: 'note' });

  // ============================ torque chart ============================
  m.box(20, 522, 790, 358, 'TORQUE ON THE RUDDER STOCK');
  const gx = 80, gy = 560, GW = 490, GH = 250, AM = 37, TM = 1000;
  const X = (a) => gx + (clamp(a, 0, AM) / AM) * GW, Y = (t) => gy + GH - (clamp(t, 0, TM) / TM) * GH;
  m.el('rect', { x: gx, y: gy, width: GW, height: GH, class: 'barbg' });
  for (let t = 0; t <= TM; t += 200) { m.el('line', { x1: gx, x2: gx + GW, y1: Y(t), y2: Y(t), stroke: '#1f2b37' }); m.text(gx - 6, Y(t) + 4, String(t), { cls: 'gnum', anchor: 'end' }); }
  for (let a = 0; a <= 35; a += 5) { m.el('line', { x1: X(a), x2: X(a), y1: gy, y2: gy + GH, stroke: '#1f2b37' }); m.text(X(a), gy + GH + 16, `${a}°`, { cls: 'gnum', anchor: 'middle' }); }
  m.text(gx - 44, gy - 8, 'kNm', { cls: 'note' }); m.text(gx + GW, gy + GH + 34, 'rudder angle', { cls: 'note', anchor: 'end' });
  const ln = (col, w = 2, dash) => m.el('polyline', { fill: 'none', stroke: col, 'stroke-width': w, ...(dash ? { 'stroke-dasharray': dash } : {}) });
  const cap4 = ln('#34d17a'), cap2 = ln('#ffb347', 2, '6 4'), wat = ln('#35b8ff', 2.5), dot = m.el('circle', { r: 6, fill: '#ffffff', stroke: '#0b1118', 'stroke-width': 1.5 });
  let key = '';
  m.on((s) => {
    const G = g(s), cap = SG.pRelief * 1e5 * (1 - 0.55 * (s.f.sg_relief || 0)), k = [(G.u2 / 2).toFixed(0), cap.toFixed(0)].join('/');
    if (k !== key) {
      key = k; const p = [[], [], []];
      for (let a = 0; a <= AM + 1e-9; a += 1) { const x = X(a).toFixed(1); p[0].push(`${x},${Y((cap * gearK(a, 2)) / 1000).toFixed(1)}`); p[1].push(`${x},${Y((cap * gearK(a, 1)) / 1000).toFixed(1)}`); p[2].push(`${x},${Y(Math.abs(waterTorque(a, G.u2)) / 1000).toFixed(1)}`); }
      cap4.setAttribute('points', p[0].join(' ')); cap2.setAttribute('points', p[1].join(' ')); wat.setAttribute('points', p[2].join(' '));
    }
    dot.setAttribute('cx', X(Math.abs(G.rudder))); dot.setAttribute('cy', Y(Math.abs(G.torque) / 1000));
  });
  [['#35b8ff', 'water on the rudder at this speed', ''], ['#34d17a', 'gear at relief pressure, four rams', ''], ['#ffb347', 'the same with two rams', '6 4']].forEach(([col, t, dash], i) => { m.el('line', { x1: 590, x2: 614, y1: 580 + i * 22, y2: 580 + i * 22, stroke: col, 'stroke-width': 3, ...(dash ? { 'stroke-dasharray': dash } : {}) }); m.text(620, 584 + i * 22, t, { cls: 'note' }); });
  m.el('circle', { cx: 602, cy: 646, r: 5, fill: '#ffffff' }); m.text(620, 650, 'now', { cls: 'note' });
  m.dyn(590, 690, (s) => `Torque ${fmt(Math.abs(s.sg.torque) / 1000, 0)} kNm`, { cls: 'mid' });
  m.dyn(590, 714, (s) => (s.sg.pairs ? `held by ${s.sg.pairs * 2} rams with ${fmt(Math.abs(s.sg.dp), 0)} bar` : 'no oil behind the rams'), { cls: 'note' });
  m.dyn(590, 736, (s) => (s.sg.u2 < -1 ? 'Going astern: the water drives' : `Water at the rudder ${fmt(Math.sqrt(Math.abs(s.sg.u2)), 1)} m/s`), { cls: 'note' });
  m.dyn(590, 754, (s) => (s.sg.u2 < -1 ? 'the rudder further over.' : `(ship ${fmt(s.ship.v, 1)} m/s and propeller race)`), { cls: 'note' });
  m.dyn(590, 790, (s) => { const G = g(s); if (!G.pairs) return 'RUDDER FREE'; let lim = 0; for (let a = 1; a <= 35; a++) if (Math.abs(waterTorque(a, G.u2)) + SG.tFric <= G.tqMax / gearK(G.rudder, G.pairs) * gearK(a, G.pairs)) lim = a; else break; return lim >= 35 ? 'The gear can put the rudder hard over.' : `Reach at this speed: about ${lim}°.`; }, { cls: 'note' });
  m.text(40, 868, 'Where the blue line crosses a gear line the relief valves lift: the rudder goes no further and is pushed back.', { cls: 'note' });

  // ============================ readings and notes ============================
  m.box(825, 522, 755, 358, 'OIL, AND WHAT IS ASKED OF THE GEAR');
  m.val(845, 566, { label: 'Tank 1', fn: (s) => s.sg.t1 * 100, unit: '%', dec: 0, w: 90, alarm: 'SG-OIL' });
  m.val(945, 566, { label: 'Tank 2', fn: (s) => s.sg.t2 * 100, unit: '%', dec: 0, w: 90, alarm: 'SG-OIL' });
  m.val(1045, 566, { label: 'Oil temperature', fn: (s) => s.sg.tOil, unit: '°C', dec: 0, w: 110, alarm: 'SG-OIL-TH' });
  m.val(1165, 566, { label: 'Return filter Δp', fn: (s) => s.sg.flt, unit: 'bar', dec: 1, w: 110, alarm: 'SG-FLT' });
  m.val(1285, 566, { label: 'Pump 1', fn: (s) => (s.m.sgp1.on ? s.m.sgp1.lf * 30 : 0), unit: 'kW', dec: 0, w: 90 });
  m.val(1385, 566, { label: 'Pump 2', fn: (s) => (s.m.sgp2.on ? s.m.sgp2.lf * 30 : 0), unit: 'kW', dec: 0, w: 90 });
  m.dyn(845, 640, (s) => { const G = g(s); return G.air > 0.05 ? 'Air in the oil: the rudder answers late and overshoots. Vent the rams while it is moved from side to side.' : G.iso ? 'The gear is divided. The system whose tank goes on falling has the leak; the other one steers with two rams.' : ''; }, { cls: 'state-warn' });
  ['SOLAS II-1/29: from 35° on one side to 30° on the other in not more than 28 s, at the deepest draught and the',
    'maximum ahead service speed. One power unit is fed from the emergency switchboard.',
    'Tankers of 10 000 gross tonnage and more: after a single failure in the piping or in a power unit steering',
    'must be regained within 45 s. Here the isolating valves divide the gear when the oil level reaches low-low.',
    'SOLAS V/26: within 12 hours before departure test the gear, both power units, the control from the bridge,',
    'the emergency supply, the rudder angle indicators against the actual rudder, the alarms and the communication.',
    'Emergency steering drill at least every three months. In confined waters run both power units.',
    'The pressure is not set by the pump: it is what the water on the rudder asks for. It rises with the angle and',
    'with the square of the speed. On two rams the same torque needs twice the pressure: reduce speed.',
    'A storage tank holds enough oil to refill one system; it is connected by fixed pipes.'].forEach((t, j) => m.text(845, 668 + j * 21, t, { cls: 'note' }));
  return m;
}
