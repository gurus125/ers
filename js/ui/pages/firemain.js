// Fire main: the ship seen from starboard with the two fire pumps, the engine room section, the
// isolating valve, the deck main and the hydrant stations at their heights; pump curves with the
// working points, and the suction side of the emergency fire pump (lift, priming, NPSH).
import { Mimic } from '../svg.js';
import { FM, pumpHead, npshAvail, npshReq, qCavitation, suctionLift, primeTime, barOf } from '../../models/firemain.js';
import { clamp, fmt } from '../../core/util.js';

export function firemain(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Fire Main & Emergency Fire Pump', 'Fire and general service pump in the engine room · emergency fire pump in its room under the steering gear room · isolating valve · hydrants with hoses and nozzles');

  // ------------------------------------------------------------------ ship
  m.box(20, 80, 1560, 470, 'FIRE MAIN (SHIP SEEN FROM STARBOARD, HEIGHTS TO SCALE)');
  const KY = 528, PX = 10, zy = (z) => KY - z * PX, DY = zy(FM.zDeck), MY = DY - 12;
  const sea = m.el('rect', { x: 30, y: 0, width: 1540, height: 0, fill: '#1c6fb5', 'fill-opacity': 0.22 });
  const wline = m.el('line', { x1: 30, x2: 1570, y1: 0, y2: 0, stroke: '#35b8ff', 'stroke-width': 1.2, 'stroke-dasharray': '8 5' });
  m.on((s) => { const y = clamp(zy(s.bal.dA), DY, KY); sea.setAttribute('y', y); sea.setAttribute('height', KY + 8 - y); wline.setAttribute('y1', y); wline.setAttribute('y2', y); });
  m.dyn(1566, KY + 4, (s) => `draught aft ${fmt(s.bal.dA, 1)} m`, { cls: 'gnum', anchor: 'end' });
  // hull, forecastle, accommodation, engine room and steering gear room
  m.el('path', { d: `M64 ${DY} L52 ${zy(9)} L110 ${zy(5)} L150 ${KY} L1440 ${KY} L1530 ${zy(21)} L1330 ${zy(21)} L1330 ${DY} Z`, fill: '#141d27', stroke: '#6f8194', 'stroke-width': 1.6 });
  m.el('rect', { x: 300, y: zy(31), width: 200, height: DY - zy(31), fill: '#141d27', stroke: '#6f8194', 'stroke-width': 1.4 });
  m.el('line', { x1: 262, x2: 262, y1: DY, y2: KY, stroke: '#3a4857' }); m.el('line', { x1: 800, x2: 800, y1: DY, y2: KY, stroke: '#3a4857' });
  m.text(276, DY + 18, 'ENGINE ROOM', { cls: 'gnum' }); m.text(166, DY + 18, 'STEERING', { cls: 'gnum' }); m.text(166, DY + 31, 'GEAR ROOM', { cls: 'gnum' }); m.text(1060, KY - 10, 'CARGO TANKS', { cls: 'gnum', anchor: 'middle' });
  m.text(400, zy(31) + 18, 'ACCOMMODATION', { cls: 'gnum', anchor: 'middle' });
  const flowing = (fn) => (s) => fn(s) > 0.5;
  // engine room section
  m.pipe([[282, zy(2.5)], [322, zy(2.5)]], 'sw', flowing((s) => s.fm.qFp));
  m.text(276, zy(2.5) - 10, 'sea', { cls: 'gnum' });
  m.pump(340, zy(2.5), 'firep', { label: 'Fire & GS pump', r: 17, ly: -26 });
  m.pipe([[357, zy(2.5)], [480, zy(2.5)]], 'sw', flowing((s) => s.fm.qFp));
  m.pipe([[480, zy(2.5)], [480, MY], [512, MY]], 'sw', flowing((s) => Math.max(s.fm.qFp, Math.abs(s.fm.qDeck))));
  m.dyn(276, zy(7), (s) => (s.fm.qRel > 0.5 ? `relief valve open: ${fmt(s.fm.qRel, 0)} m³/h overboard` : ''), { cls: 'gnum' });
  m.dyn(276, zy(8.8), (s) => (s.fm.qLeak > 0.5 ? `WATER INTO THE BILGE: ${fmt(s.fm.toBilge, 0)} m³/h` : s.fm.toBilge > 0.5 ? `hose water to the bilge: ${fmt(s.fm.toBilge, 0)} m³/h` : ''), { cls: 'gnum' });
  m.val(276, zy(12.2), { label: 'At the pump', fn: (s) => s.fm.pFp, unit: 'bar', w: 100 });
  m.valve(520, MY, 'fmIsoEr', { name: 'Fire main: isolating valve between engine room and deck', label: 'ISOLATING VALVE', lx: 26, ly: 26 });
  m.pipe([[528, MY], [580, MY]], 'sw', flowing((s) => Math.abs(s.fm.qDeck)));
  // emergency fire pump
  m.pipe([[150, zy(1.2)], [150, zy(4.2)]], 'sw', flowing((s) => s.fm.qEfp));
  m.valve(150, zy(4.6), 'efpSuc', { rot: 90, name: 'Emergency fire pump: sea suction valve', label: 'suction', lx: 44, ly: 4 });
  m.pipe([[150, zy(5)], [150, zy(7) + 15]], 'sw', flowing((s) => s.fm.qEfp));
  m.pump(150, zy(7), 'efp', { label: 'Emergency', r: 15, lx: 54, ly: -2 }); m.text(176, zy(7) + 14, 'fire pump', { cls: 'devlabel' });
  m.pipe([[150, zy(7) - 15], [150, zy(12.6)]], 'sw', flowing((s) => s.fm.qEfp));
  m.valve(150, zy(13), 'efpDis', { rot: 90, name: 'Emergency fire pump: discharge valve', label: 'discharge', lx: 50, ly: 4 });
  m.pipe([[150, zy(13.4)], [150, MY - 12], [580, MY - 12], [580, MY]], 'sw', flowing((s) => s.fm.qEfp));
  // deck main, riser to the bridge deck, forecastle
  m.pipe([[580, MY], [1002, MY]], 'sw', flowing((s) => s.fm.qHose - s.fm.st[0].q - s.fm.st[1].q - s.fm.st[3].q + s.fm.qAnchor));
  m.valve(1010, MY, 'fmIsoMid', { name: 'Fire main: section valve of the deck main', label: 'SECTION VALVE', ly: -18 });
  m.pipe([[1018, MY], [1310, MY], [1310, zy(21) - 12], [1480, zy(21) - 12]], 'sw', flowing((s) => s.fm.st[4].q + s.fm.st[5].q + s.fm.qAnchor));
  m.pipe([[580, MY - 12], [580, zy(32)], [510, zy(32)]], 'sw', flowing((s) => s.fm.st[3].q));
  m.val(640, MY - 116, { label: 'Deck main', fn: (s) => s.fm.pDeck, unit: 'bar', w: 110, alarm: 'FM-P-L' });
  // hydrant stations: [x, y, button dx, button dy, text x, text y, anchor]
  const lay = [[480, zy(4), 14, -13, 112, -2, 'start'], [480, zy(11), 14, -13, 112, -2, 'start'], [850, MY, -45, -42, 0, -66, 'middle'], [510, zy(32), 14, -40, 112, -30, 'start'], [1170, MY, -45, -42, 0, -66, 'middle'], [1400, zy(21) - 12, -45, 14, 0, 58, 'middle']];
  FM.stn.forEach((t, i) => {
    const [x, y, bx, by, tx, ty, an] = lay[i];
    m.el('circle', { cx: x, cy: y, r: 6, fill: '#c0392b', stroke: '#0b1118', 'stroke-width': 1.5 });
    const btn = m.button(x + bx, y + by, 90, 26, 'NO HOSE', () => sim.set(`fm.h.${i}`, ((sim.s.fm.h[i] | 0) + 1) % 3, `Fire hoses in use, ${t.name.toLowerCase()}`), { active: (s) => s.fm.h[i] > 0, color: 'blue' });
    const lbl = btn.querySelector('text'); let was = -1;
    m.on((s) => { const n = s.fm.h[i] | 0; if (n !== was) { lbl.textContent = n ? `${n} HOSE${n > 1 ? 'S' : ''}` : 'NO HOSE'; was = n; } });
    m.text(x + tx, y + ty, t.name, { cls: 'gnum', anchor: an });
    m.dyn(x + tx, y + ty + 16, (s) => { const r = s.fm.st[i]; return `${fmt(r.p, 1)} bar${r.q > 0.5 ? ` · nozzle ${fmt(r.pn, 1)} bar · ${fmt(r.q, 0)} m³/h` : ''}`; }, { cls: 'mid', anchor: an });
  });
  m.button(1452, zy(21) - 56, 110, 26, 'ANCHOR WASH', () => sim.set('fm.anchor', sim.s.fm.anchor ? 0 : 1, 'Anchor wash'), { active: (s) => !!s.fm.anchor, color: 'blue' });
  m.dyn(1507, zy(21) - 64, (s) => (s.fm.qAnchor > 0.5 ? `${fmt(s.fm.qAnchor, 0)} m³/h` : ''), { cls: 'gnum', anchor: 'middle' });
  m.button(770, MY - 132, 160, 26, 'SHORE CONNECTION', () => { if (sim.s.env.inPort) sim.set('fm.shore', sim.s.fm.shore ? 0 : 1, 'Fire main: international shore connection'); else ui.toast('The shore connection can only be used alongside'); }, { active: (s) => !!s.fm.shore, color: 'green' });
  m.dyn(850, MY - 140, (s) => (s.fm.shore ? `${fmt(s.fm.qShore, 0)} m³/h from the shore` : s.v.sealFm && s.fm.qSeal > 0.2 ? `deck water seal ${fmt(s.fm.qSeal, 1)} m³/h` : ''), { cls: 'gnum', anchor: 'middle' });
  // nozzle size and the total
  m.text(1010, 122, 'Nozzles in use', { cls: 'mid' });
  FM.nozzles.forEach((d, k) => m.button(1130 + k * 74, 104, 66, 26, `${d} mm`, () => sim.set('fm.noz', d, 'Nozzle size of the fire hoses'), { active: (s) => s.fm.noz === d, color: 'blue' }));
  m.dyn(1010, 152, (s) => `Hoses: ${fmt(s.fm.qHose, 0)} m³/h · ${fmt(s.fm.vol, 1)} m³ since the start`, { cls: 'mid' });
  m.dyn(1010, 178, (s) => { const on = s.fm.st.filter((r, i) => s.fm.h[i] > 0); if (!on.length) return ''; const lo = Math.min(...on.map((r) => r.p)); return lo >= FM.pMin ? `lowest hydrant in use ${fmt(lo, 1)} bar: enough (${fmt(FM.pMin, 1)} bar wanted)` : `LOWEST HYDRANT IN USE ${fmt(lo, 1)} bar: TOO LITTLE`; }, { cls: 'mid' });

  // ------------------------------------------------------------------ pump curves
  m.box(20, 566, 770, 320, 'PUMP CURVES AND WORKING POINTS');
  const X0 = 90, X1 = 470, Y0 = 850, Y1 = 612, QM = 250, HM = 120;
  const px = (q) => X0 + clamp(q, 0, QM) / QM * (X1 - X0), py = (h) => Y0 - clamp(h, 0, HM) / HM * (Y0 - Y1);
  m.el('rect', { x: X0, y: Y1, width: X1 - X0, height: Y0 - Y1, fill: '#0b1118', stroke: '#3a4857' });
  for (let q = 0; q <= QM; q += 50) { m.el('line', { x1: px(q), x2: px(q), y1: Y1, y2: Y0, stroke: '#1d2a36' }); m.text(px(q), Y0 + 16, String(q), { cls: 'gnum', anchor: 'middle' }); }
  for (let h = 0; h <= HM; h += 20) { m.el('line', { x1: X0, x2: X1, y1: py(h), y2: py(h), stroke: '#1d2a36' }); m.text(X0 - 6, py(h) + 4, String(h), { cls: 'gnum', anchor: 'end' }); }
  m.text(X1 + 18, Y0 + 16, 'm³/h', { cls: 'gnum' }); m.text(X0 - 50, Y1 - 10, 'Head of the pump [m] over the flow', { cls: 'note' });
  const curve = (p, qMax, col) => { const pts = []; for (let q = 0; q <= qMax; q += 5) pts.push(`${px(q).toFixed(1)},${py(pumpHead(p, q)).toFixed(1)}`); m.el('polyline', { points: pts.join(' '), fill: 'none', stroke: col, 'stroke-width': 2 }); };
  curve(FM.fp, 240, '#35b8ff'); curve(FM.efp, 125, '#ffb347');
  m.text(px(205), py(pumpHead(FM.fp, 205)) - 10, 'Fire & GS pump', { cls: 'gnum', anchor: 'middle' }); m.text(px(100), py(pumpHead(FM.efp, 100)) - 12, 'Emergency', { cls: 'gnum' });
  const dFp = m.el('circle', { cx: 0, cy: 0, r: 6, fill: '#35b8ff', stroke: '#0b1118', 'stroke-width': 1.5 }), dEfp = m.el('circle', { cx: 0, cy: 0, r: 6, fill: '#ffb347', stroke: '#0b1118', 'stroke-width': 1.5 });
  m.on((s) => {
    dFp.setAttribute('visibility', s.m.firep.on ? 'visible' : 'hidden'); dFp.setAttribute('cx', px(s.fm.qFp)); dFp.setAttribute('cy', py(s.fm.hpFp));
    dEfp.setAttribute('visibility', s.m.efp.on && s.fm.prime >= 1 ? 'visible' : 'hidden'); dEfp.setAttribute('cx', px(s.fm.qEfp)); dEfp.setAttribute('cy', py(s.fm.hpEfp)); dEfp.setAttribute('fill', s.fm.cav ? '#ff5b4a' : '#ffb347');
  });
  const rows = [
    ['', 'Main', 'Emergency'],
    ['Flow [m³/h]', (s) => fmt(s.fm.qFp, 0), (s) => fmt(s.fm.qEfp, 0)],
    ['Head [m]', (s) => fmt(s.fm.hpFp, 0), (s) => fmt(s.fm.hpEfp, 0)],
    ['By the curve [m]', (s) => (s.m.firep.on ? fmt(pumpHead(FM.fp, s.fm.qFp), 0) : '—'), (s) => (s.m.efp.on && s.fm.prime >= 1 ? fmt(pumpHead(FM.efp, s.fm.qEfp), 0) : '—')],
    ['Shaft power [kW]', (s) => fmt(s.fm.kwFp, 0), (s) => fmt(s.fm.kwEfp, 0)],
    ['Casing [°C]', (s) => fmt(s.fm.tFp, 0), (s) => fmt(s.fm.tEfp, 0)],
  ];
  rows.forEach(([name, a, b], i) => { const y = 626 + i * 28; m.text(500, y, name, { cls: 'mid' }); if (typeof a === 'string') { m.text(680, y, a, { cls: 'mid', anchor: 'end' }); m.text(775, y, b, { cls: 'mid', anchor: 'end' }); } else { m.dyn(680, y, a, { cls: 'mid', anchor: 'end' }); m.dyn(775, y, b, { cls: 'mid', anchor: 'end' }); } });
  m.text(500, 800, 'A pump against a closed main turns its power into', { cls: 'note' });
  m.text(500, 815, 'heat in the casing. The relief valve keeps a flow', { cls: 'note' });
  m.text(500, 830, 'through the main pump; the emergency pump needs', { cls: 'note' });
  m.text(500, 845, 'an open hydrant.', { cls: 'note' });
  m.lamp(520, 866, { label: 'CASING HOT', fn: (s) => Math.max(s.fm.tFp, s.fm.tEfp) > FM.tHigh, color: 'red' });

  // ------------------------------------------------------------------ suction of the emergency fire pump
  m.box(810, 566, 770, 320, 'EMERGENCY FIRE PUMP: SUCTION');
  const NX0 = 870, NX1 = 1170, NY0 = 850, NY1 = 612, NQ = 125, NH = 16;
  const nx = (q) => NX0 + clamp(q, 0, NQ) / NQ * (NX1 - NX0), ny = (h) => NY0 - clamp(h, 0, NH) / NH * (NY0 - NY1);
  m.el('rect', { x: NX0, y: NY1, width: NX1 - NX0, height: NY0 - NY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let q = 0; q <= NQ; q += 25) { m.el('line', { x1: nx(q), x2: nx(q), y1: NY1, y2: NY0, stroke: '#1d2a36' }); m.text(nx(q), NY0 + 16, String(q), { cls: 'gnum', anchor: 'middle' }); }
  for (let h = 0; h <= NH; h += 4) { m.el('line', { x1: NX0, x2: NX1, y1: ny(h), y2: ny(h), stroke: '#1d2a36' }); m.text(NX0 - 6, ny(h) + 4, String(h), { cls: 'gnum', anchor: 'end' }); }
  m.text(NX1 + 18, NY0 + 16, 'm³/h', { cls: 'gnum' }); m.text(NX0 - 40, NY1 - 10, 'NPSH [m] over the flow', { cls: 'note' });
  const reqPts = []; for (let q = 0; q <= NQ; q += 5) reqPts.push(`${nx(q).toFixed(1)},${ny(npshReq(q)).toFixed(1)}`);
  m.el('polyline', { points: reqPts.join(' '), fill: 'none', stroke: '#ff5b4a', 'stroke-width': 2 });
  const avail = m.el('polyline', { points: '', fill: 'none', stroke: '#34d17a', 'stroke-width': 2 });
  const nDot = m.el('circle', { cx: 0, cy: 0, r: 6, fill: '#ffb347', stroke: '#0b1118', 'stroke-width': 1.5 });
  m.el('line', { x1: 1050, x2: 1080, y1: 624, y2: 624, stroke: '#34d17a', 'stroke-width': 2 }); m.text(1086, 628, 'available', { cls: 'gnum' });
  m.el('line', { x1: 1050, x2: 1080, y1: 640, y2: 640, stroke: '#ff5b4a', 'stroke-width': 2 }); m.text(1086, 644, 'required', { cls: 'gnum' });
  m.on((s) => {
    // the line of the NPSH available as the suction gauge gives it: clean strainer at this draught, and the point measured
    const pts = []; for (let q = 0; q <= NQ; q += 5) pts.push(`${nx(q).toFixed(1)},${ny(npshAvail(s.bal.dA, q)).toFixed(1)}`); avail.setAttribute('points', pts.join(' '));
    nDot.setAttribute('visibility', s.m.efp.on && s.fm.prime >= 1 ? 'visible' : 'hidden'); nDot.setAttribute('cx', nx(s.fm.qEfp)); nDot.setAttribute('cy', ny(s.fm.npsha)); nDot.setAttribute('fill', s.fm.cav ? '#ff5b4a' : '#ffb347');
  });
  const R = [
    ['Pump against the water line', (s) => (suctionLift(s.bal.dA) > 0 ? `${fmt(suctionLift(s.bal.dA), 1)} m above (lift)` : `${fmt(-suctionLift(s.bal.dA), 1)} m below (flooded)`)],
    ['Priming', (s) => (s.fm.prime >= 1 ? 'suction pipe full' : s.m.efp.on ? `${fmt(100 * s.fm.prime, 0)} % (takes ${fmt(primeTime(s.bal.dA), 0)} s)` : 'not primed')],
    ['Suction gauge', (s) => `${fmt(s.fm.pSuc, 2)} bar`],
    ['NPSH available / required', (s) => (s.m.efp.on && s.fm.prime >= 1 ? `${fmt(s.fm.npsha, 1)} m / ${fmt(s.fm.npshr, 1)} m` : '—')],
    ['Largest flow at this draught', (s) => `${fmt(qCavitation(s.bal.dA), 0)} m³/h`],
    ['Discharge gauge', (s) => (s.m.efp.on && s.fm.prime >= 1 ? `${fmt(barOf(s.fm.hA - FM.zEfp), 1)} bar` : '—')],
  ];
  R.forEach(([name, fn], i) => { const y = 626 + i * 28; m.text(1200, y, name, { cls: 'mid' }); m.dyn(1568, y, fn, { cls: 'mid', anchor: 'end' }); });
  m.lamp(1220, 806, { label: 'NO SUCTION / CAVITATING', fn: (s) => s.m.efp.on && (s.fm.prime < 1 || s.fm.cav), color: 'red' });
  m.text(1200, 840, 'Fed from the emergency switchboard. The line of the NPSH', { cls: 'note' });
  m.text(1200, 855, 'available is that of a clean strainer at this draught.', { cls: 'note' });
  return m;
}
