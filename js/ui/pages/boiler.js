// Boiler combustion: fuel and air to the burner, the flue gas in the uptake, the combustion
// diagram over the air ratio and where the fuel heat goes.
import { Mimic } from '../svg.js';
import { BLR, fuelOf, lamSet, o2Dry, co2Dry, coPpm, smokeNo, furnace } from '../../models/boiler.js';
import { clamp, fmt } from '../../core/util.js';

const STATE = { off: 'STOPPED / STAND-BY', purge: 'PRE-PURGE', ign: 'IGNITION', fire: 'FIRING', post: 'POST-PURGE', lockout: 'LOCK-OUT' };

export function boiler(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui), c = (s) => s.stm.cmb, b = (s) => s.stm.brn;
  m.title('Boiler Combustion', 'Oil-fired auxiliary boiler · fuel and air at the burner · flue gas in the uptake · efficiency from the losses');
  const fire = (s) => s.stm.mFuel > 0, fan = (s) => !!s.m.bfd.on, pmp = (s) => !!s.m.bfp.on;
  const swi = (x, y, w, label, path, name) => m.button(x, y, w, 34, label, () => sim.set(path, sim.get(path) ? 0 : 1, name), { active: (s) => !!path.split('.').reduce((o, k) => o[k], s), color: 'green' });

  m.box(20, 80, 775, 800, 'BURNER AND FURNACE');
  // ---- burner management
  swi(40, 112, 100, 'BURNER ON', 'stm.brn.sw', 'Boiler burner switch'); swi(148, 112, 70, 'AUTO', 'stm.brn.auto', 'Boiler burner automatic mode');
  m.button(226, 112, 70, 34, 'RESET', () => sim.burnerReset());
  m.dyn(40, 172, (s) => 'State: ' + STATE[b(s).state], { cls: 'mid' });
  m.dyn(40, 192, (s) => (b(s).trip ? 'Trip: ' + b(s).trip : ''), { cls: 'state-bad' });
  m.text(40, 224, 'Firing rate by hand (AUTO off):', { cls: 'note' });
  [0.3, 0.5, 0.75, 1].forEach((v, i) => m.button(40 + i * 62, 234, 56, 28, v * 100 + '%', () => sim.set('stm.brn.manLoad', v, 'Boiler manual firing rate'), { active: (s) => !b(s).auto && Math.abs(b(s).manLoad - v) < 0.01 }));
  m.val(40, 300, { label: 'Steam pressure', fn: (s) => s.stm.p, unit: 'bar', dec: 2, w: 115, alarm: ['BLR-PL', 'BLR-PH'] });
  m.val(170, 300, { label: 'Drum level', fn: (s) => s.stm.level, unit: '%', dec: 0, w: 115, alarm: ['BLR-LL', 'BLR-LLL', 'BLR-LH'] });

  // ---- the boiler
  const bx = 400, by = 190, bw = 240, bh = 500;
  m.el('rect', { x: bx, y: by, width: bw, height: bh, rx: 22, fill: '#131c26', stroke: '#6f8194', 'stroke-width': 2 });
  m.el('rect', { x: bx + 3, y: by + 80, width: bw - 6, height: 210, fill: '#2b6f9e', opacity: 0.55 });                       // water round the tubes
  for (let k = 0; k < 7; k++) m.el('rect', { x: bx + 34 + k * 26, y: by + 40, width: 12, height: 262, fill: '#0e151d', stroke: '#6f8194', 'stroke-width': 1 });
  m.text(bx + bw / 2, by + 26, 'STEAM', { cls: 'devlabel', anchor: 'middle' }); m.text(bx - 8, by + 150, 'smoke tubes', { cls: 'devlabel', anchor: 'end' }); m.text(bx - 8, by + 166, 'in the water', { cls: 'devlabel', anchor: 'end' });
  m.el('rect', { x: bx + 3, y: by + 302, width: bw - 6, height: bh - 305, rx: 18, fill: '#0e151d' });                        // furnace
  m.text(bx + bw / 2, by + bh - 14, 'FURNACE', { cls: 'devlabel', anchor: 'middle' });
  const flame = m.el('path', { d: `M${bx + 4},${by + 400} Q${bx + 70},${by + 330} ${bx + 150},${by + 372} Q${bx + 205},${by + 392} ${bx + 222},${by + 400} Q${bx + 205},${by + 412} ${bx + 150},${by + 430} Q${bx + 70},${by + 468} ${bx + 4},${by + 400} Z`, fill: '#ff9a3c' });
  const haze = m.el('rect', { x: bx + 6, y: by + 306, width: bw - 12, height: bh - 330, rx: 16, fill: '#000', opacity: 0 });
  m.on((s) => { const C = c(s), on = fire(s); flame.style.display = on ? '' : 'none'; if (on) { flame.setAttribute('fill', C.lam < 1.06 || C.poor > 0.5 ? '#c2481e' : C.lam > 1.7 ? '#ffe9a8' : '#ff9a3c'); flame.setAttribute('opacity', 0.45 + 0.55 * b(s).load); } haze.setAttribute('opacity', on ? clamp((C.smoke - 2) / 9, 0, 0.6) : 0); });
  // uptake and funnel
  m.el('rect', { x: bx + 96, y: 108, width: 48, height: by - 106, fill: '#131c26', stroke: '#6f8194', 'stroke-width': 2 }); m.text(bx + 154, 124, 'UPTAKE', { cls: 'devlabel' });
  const puff = [0, 1, 2].map((k) => m.el('circle', { cx: bx + 120 + (k - 1) * 9, cy: 128 + k * 22, r: 11 + k * 2, fill: '#9aa6b2', opacity: 0 }));
  m.on((s) => { const sm = fire(s) ? c(s).smoke : 0, g = Math.round(150 - 15 * sm); puff.forEach((p, k) => { p.setAttribute('opacity', clamp(sm / 9, 0, 0.9) * (1 - 0.2 * k)); p.setAttribute('fill', `rgb(${g},${g},${g})`); }); });

  // ---- fuel to the burner
  m.text(40, 560, 'FUEL', { cls: 'vlabel' }); m.dyn(84, 560, (s) => (s.fo.blrSel ? 'residual fuel from the service tank' : 'diesel oil'), { cls: 'note' });
  m.pipe([[40, 590], [92, 590]], 'fo', pmp); m.pump(110, 590, 'bfp', { label: 'FO pump', ly: 34, r: 16 });
  m.pipe([[127, 590], [170, 590]], 'fo', pmp);
  m.el('rect', { x: 170, y: 572, width: 70, height: 36, rx: 4, fill: '#1b2733', stroke: '#6f8194', 'stroke-width': 1.5 }); m.text(205, 595, 'HEATER', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[240, 590], [bx, 590]], 'fo', fire);
  m.el('path', { d: 'M296,578 L320,602 L320,578 L296,602 Z', fill: '#1b2733', stroke: '#6f8194', 'stroke-width': 1.5 }); m.text(308, 570, 'fuel valve', { cls: 'devlabel', anchor: 'middle' });
  swi(40, 640, 110, 'FUEL HEATER', 'stm.cmb.htr', 'Boiler fuel heater');
  m.val(165, 640, { label: 'Heater set point', fn: (s) => c(s).tFoSp, unit: '°C', dec: 0, w: 105, set: () => ui.numPopup('Fuel temperature at the burner', 'stm.cmb.tFoSp', { min: 60, max: 150, step: 5, unit: '°C' }) });
  m.val(285, 640, { label: 'Fuel at burner', fn: (s) => c(s).tFuel, unit: '°C', dec: 0, w: 95, alarm: 'BLR-FO-TL' });
  m.val(40, 706, { label: 'Viscosity at burner', fn: (s) => c(s).visc, unit: 'cSt', dec: 0, w: 110 });
  m.val(165, 706, { label: 'Fuel valve', fn: (s) => (fire(s) ? b(s).load * 100 : 0), unit: '%', dec: 0, w: 105 });
  m.val(285, 706, { label: 'Fuel', fn: (s) => s.stm.mFuel * 3600, unit: 'kg/h', dec: 0, w: 95 });
  m.dyn(40, 772, (s) => { const C = c(s); return !s.fo.blrSel ? 'Diesel oil needs no heating.' : C.visc > BLR.viscNo ? 'Too viscous to atomise: no flame.' : C.visc > BLR.viscOk ? 'Too viscous for a fine spray: smoke, soot, unburnt oil.' : 'Viscosity right for a fine spray (below about 20 cSt).'; }, { cls: 'note' });

  // ---- air to the burner
  m.text(40, 388, 'AIR', { cls: 'vlabel' }); m.text(76, 388, 'from the engine room', { cls: 'note' });
  m.pipe([[40, 420], [92, 420]], 'air', fan); m.pump(110, 420, 'bfd', { sym: 'fan', label: 'FD fan', ly: 34, r: 16 });
  m.pipe([[127, 420], [bx - 30, 420], [bx - 30, 560], [bx, 560]], 'air', fan);
  const dmp = m.el('line', { x1: 296, x2: 320, y1: 420, y2: 420, stroke: '#cfd8e3', 'stroke-width': 4 }); m.text(308, 402, 'damper', { cls: 'devlabel', anchor: 'middle' });
  m.on((s) => { const a = 80 - 80 * clamp(c(s).air / 1.0, 0, 1); dmp.setAttribute('transform', `rotate(${a} 308 420)`); });
  m.val(40, 476, { label: 'Air', fn: (s) => c(s).air * 3600, unit: 'kg/h', dec: 0, w: 110 });
  m.val(165, 476, { label: 'Air setting (trim)', fn: (s) => c(s).trim * 100, unit: '%', dec: 0, w: 105, set: () => ui.numPopup('Air against the fuel: trim of the linkage (0 = as set by the maker)', 'stm.cmb.trim', { min: BLR.trimMin, max: BLR.trimMax, step: 0.01, unit: '' }) });
  m.val(285, 476, { label: 'Air ratio λ', fn: (s) => c(s).lam, dec: 2, w: 95 });

  // ---- flue gas
  m.text(668, 256, 'FLUE GAS', { cls: 'vlabel' });
  m.val(668, 290, { label: 'Oxygen', fn: (s) => c(s).o2, unit: '%', w: 105, alarm: 'BLR-O2-L' });
  m.val(668, 346, { label: 'Carbon dioxide', fn: (s) => c(s).co2, unit: '%', w: 105 });
  m.val(668, 402, { label: 'Carbon monoxide', fn: (s) => c(s).co, unit: 'ppm', dec: 0, w: 105 });
  m.val(668, 458, { label: 'Smoke number', fn: (s) => c(s).smoke, w: 105, alarm: 'BLR-SMOKE' });
  m.val(668, 514, { label: 'Uptake temperature', fn: (s) => c(s).tStack, unit: '°C', dec: 0, w: 105, alarm: 'BLR-UPT-TH' });
  m.val(668, 570, { label: 'Soot on the tubes', fn: (s) => clamp(c(s).soot + (s.f.blr_tube_foul || 0), 0, 2) * 100, unit: '%', dec: 0, w: 105 });
  m.val(668, 626, { label: 'Excess air', fn: (s) => (fire(s) ? (c(s).lam - 1) * 100 : 0), unit: '%', dec: 0, w: 105 });
  m.dyn(40, 820, (s) => { const C = c(s); if (!fire(s)) return 'No flame.'; return C.lam < 1 ? 'Flame dark red and long, black smoke: not enough air to burn the fuel.' : C.lam < 1.08 ? 'Flame dark, smoke at the funnel: air short.' : C.poor > 0.5 ? 'Flame with sparks and smoke: the oil is not atomised.' : C.lam > 1.7 ? 'Flame short and pale: far more air than the fuel needs.' : 'Flame bright orange, a light haze at the funnel.'; }, { cls: 'note' });
  m.text(40, 842, '"Soot on the tubes" is shown for teaching; on board it is read from the uptake temperature.', { cls: 'note' });
  m.dyn(40, 862, (s) => `Fuel: ${fuelOf(s.fo.blrSel).name} (selected on the page Fuel oil service) · the linkage gives λ ${fmt(BLR.lam25, 2)} at low fire and ${fmt(BLR.lam100, 2)} at full fire`, { cls: 'note' });

  // ============================ combustion diagram ============================
  m.box(810, 80, 770, 440, 'COMBUSTION DIAGRAM');
  const cx = 870, cy = 122, CW = 640, CH = 300, L0 = 0.9, L1 = 2.0, YM = 16;
  const X = (l) => cx + ((clamp(l, L0, L1) - L0) / (L1 - L0)) * CW, Y = (v) => cy + CH - (clamp(v, 0, YM) / YM) * CH, YE = (e) => cy + CH - (clamp(e, 0.7, 0.95) - 0.7) / 0.25 * CH;
  m.el('rect', { x: cx, y: cy, width: CW, height: CH, class: 'barbg' });
  m.el('rect', { x: cx, y: cy, width: X(1.06) - cx, height: CH, fill: '#ff5d5d', opacity: 0.08 }); m.el('rect', { x: X(1.12), y: cy, width: X(1.4) - X(1.12), height: CH, fill: '#34d17a', opacity: 0.07 }); m.el('rect', { x: X(1.6), y: cy, width: X(L1) - X(1.6), height: CH, fill: '#ffd166', opacity: 0.06 });
  m.text(cx + 6, cy + 14, 'air short', { cls: 'gnum' }); m.text(X(1.26), cy + 14, 'good', { cls: 'gnum', anchor: 'middle' }); m.text(X(1.8), cy + 14, 'heat up the funnel', { cls: 'gnum', anchor: 'middle' });
  for (let v = 0; v <= YM; v += 4) { m.el('line', { x1: cx, x2: cx + CW, y1: Y(v), y2: Y(v), stroke: '#1f2b37' }); m.text(cx - 6, Y(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  for (let e = 0.7; e <= 0.951; e += 0.05) m.text(cx + CW + 6, YE(e) + 4, (e * 100).toFixed(0), { cls: 'gnum' });
  for (let l = 1.0; l <= L1 + 1e-9; l += 0.2) { m.el('line', { x1: X(l), x2: X(l), y1: cy, y2: cy + CH, stroke: '#1f2b37' }); m.text(X(l), cy + CH + 16, l.toFixed(1), { cls: 'gnum', anchor: 'middle' }); }
  m.text(cx - 40, cy - 8, '%, number', { cls: 'note' }); m.text(cx + CW + 44, cy - 8, 'efficiency %', { cls: 'note', anchor: 'end' }); m.text(cx + CW, cy + CH + 34, 'air ratio λ (air supplied / air the fuel needs)', { cls: 'note', anchor: 'end' });
  const line = (col, w = 2, dash) => m.el('polyline', { fill: 'none', stroke: col, 'stroke-width': w, ...(dash ? { 'stroke-dasharray': dash } : {}) });
  const cO2 = line('#35b8ff'), cCO2 = line('#34d17a'), cCO = line('#ff5d5d'), cSm = line('#9aa6b2', 2, '5 4'), cEf = line('#ffd166', 2.5);
  const mark = m.el('line', { y1: cy, y2: cy + CH, stroke: '#ffffff', 'stroke-width': 1.5, opacity: 0.8 }), dots = ['#35b8ff', '#34d17a', '#ff5d5d', '#9aa6b2', '#ffd166'].map((col) => m.el('circle', { r: 5, fill: col, stroke: '#0b1118', 'stroke-width': 1.5 }));
  let key = '';
  m.on((s) => {
    const C = c(s), fu = fuelOf(s.fo.blrSel), ld = fire(s) ? b(s).load : 0.5, mF = (ld * BLR.qFuel) / fu.lhv, foul = C.soot + (s.f.blr_tube_foul || 0) + (s.chem ? s.chem.blr.scale : 0);
    const k = [s.fo.blrSel, ld.toFixed(2), foul.toFixed(2), C.poor.toFixed(1), (s.stm.t / 5).toFixed(0)].join('/');
    if (k !== key) {
      key = k; const p = [[], [], [], [], []];
      for (let l = L0; l <= L1 + 1e-9; l += 0.02) { const x = X(l).toFixed(1); p[0].push(`${x},${Y(o2Dry(l)).toFixed(1)}`); p[1].push(`${x},${Y(co2Dry(l, fu.co2)).toFixed(1)}`); p[2].push(`${x},${Y(coPpm(l, C.poor) / 100).toFixed(1)}`); p[3].push(`${x},${Y(smokeNo(l, C.poor, fu)).toFixed(1)}`); p[4].push(`${x},${YE(furnace(mF, l, fu, s.env.tER, s.stm.t, foul, C.poor).eff).toFixed(1)}`); }
      [cO2, cCO2, cCO, cSm, cEf].forEach((e, i) => e.setAttribute('points', p[i].join(' ')));
    }
    const on = fire(s), l = on ? C.lam : lamSet(ld); mark.setAttribute('x1', X(l)); mark.setAttribute('x2', X(l)); mark.setAttribute('opacity', on ? 0.8 : 0.25);
    const ys = [Y(o2Dry(l)), Y(co2Dry(l, fu.co2)), Y(coPpm(l, C.poor) / 100), Y(smokeNo(l, C.poor, fu)), YE(furnace(mF, l, fu, s.env.tER, s.stm.t, foul, C.poor).eff)];
    dots.forEach((d, i) => { d.setAttribute('cx', X(l)); d.setAttribute('cy', ys[i]); d.style.display = on ? '' : 'none'; });
  });
  [['#35b8ff', 'oxygen %'], ['#34d17a', 'carbon dioxide %'], ['#ff5d5d', 'CO in 100 ppm'], ['#9aa6b2', 'smoke number'], ['#ffd166', 'efficiency (right)']].forEach(([col, t], i) => { m.el('line', { x1: 830 + i * 146, x2: 850 + i * 146, y1: 486, y2: 486, stroke: col, 'stroke-width': 3 }); m.text(856 + i * 146, 490, t, { cls: 'note' }); });
  m.text(830, 510, 'Curves for the firing rate, the fuel and the state of the boiler now; the white line is the flame now.', { cls: 'note' });

  // ============================ heat balance ============================
  m.box(810, 532, 770, 348, 'WHERE THE FUEL HEAT GOES');
  const bx0 = 830, bwid = 730, byy = 572, seg = ['#34d17a', '#ffb347', '#ff5d5d'].map((col) => m.el('rect', { y: byy, height: 30, fill: col, opacity: 0.85 }));
  m.el('rect', { x: bx0, y: byy, width: bwid, height: 30, fill: 'none', stroke: '#6f8194' });
  m.on((s) => { const C = c(s), on = fire(s), parts = on ? [C.eff, C.lossS, C.lossU] : [0, 0, 0]; let x = bx0; seg.forEach((e, i) => { const w = clamp(parts[i], 0, 1) * bwid; e.setAttribute('x', x); e.setAttribute('width', w); x += w; }); });
  m.dyn(830, 628, (s) => { const C = c(s), qf = s.stm.mFuel * fuelOf(s.fo.blrSel).lhv / 1000; return fire(s) ? `Fuel heat ${fmt(qf, 0)} kW  =  ${fmt(C.q / 1000, 0)} kW to the water (${fmt(C.eff * 100, 1)} %)  +  ${fmt(C.lossS * qf, 0)} kW up the funnel (${fmt(C.lossS * 100, 1)} %)  +  ${fmt(C.lossU * qf, 0)} kW unburnt (${fmt(C.lossU * 100, 1)} %)` : 'Burner not firing.'; }, { cls: 'note' });
  m.el('rect', { x: 830, y: 644, width: 14, height: 10, fill: '#34d17a' }); m.text(850, 654, 'to the water', { cls: 'note' }); m.el('rect', { x: 960, y: 644, width: 14, height: 10, fill: '#ffb347' }); m.text(980, 654, 'flue gas up the funnel', { cls: 'note' }); m.el('rect', { x: 1150, y: 644, width: 14, height: 10, fill: '#ff5d5d' }); m.text(1170, 654, 'unburnt: CO, soot, oil', { cls: 'note' });
  m.dyn(830, 684, (s) => { const C = c(s); return fire(s) ? `Flame ${fmt(furnace(s.stm.mFuel, C.lam, fuelOf(s.fo.blrSel), s.env.tER, s.stm.t, 0, C.poor).tAd, 0)} °C, flue gas ${fmt(C.mGas * 3600, 0)} kg/h leaving at ${fmt(C.tStack, 0)} °C; the water boils at ${fmt(s.stm.t, 0)} °C.` : ''; }, { cls: 'note' });
  ['Air is set by oxygen: 3 to 5 % at full fire, more at low fire. Less, and CO and smoke come first, then soot',
    'on the tubes. More, and the extra air only carries heat up the funnel: a per cent of oxygen is nearly',
    'a per cent of the fuel. Smoke with normal oxygen is not an air problem: look at the fuel temperature',
    'and the atomiser.',
    'The uptake temperature belongs to a firing rate. 30 to 40 K above the clean value at the same rate:',
    'soot on the tubes, time for water washing; every 20 K cost about a per cent of the fuel.',
    'High oxygen at a firing rate that does not hold the pressure: the fuel is not coming (nozzle).'].forEach((t, j) => m.text(830, 722 + j * 19, t, { cls: 'note' }));
  return m;
}
