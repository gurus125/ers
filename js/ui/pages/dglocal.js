// Local control panels at the three generator engines: control position, local start and stop,
// starting air valve, pre-lubrication, engine readings and the exhaust temperature of every cylinder.
import { Mimic } from '../svg.js';
import { EL, DGE, dgStartBlock, dgExhDev } from '../../models/electrical.js';
import { fmt } from '../../core/util.js';

const PHASE = { stop: 'STOPPED', start: 'STARTING', run: 'RUNNING', cool: 'RUNNING DOWN', trip: 'SHUT DOWN' };

const lim_ = (d) => String(d.lim);
export function dglocal(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui);
  m.text(20, 34, 'Generator engines – local control panels', { cls: 'title' });
  m.text(20, 54, '3 × 7-cylinder four-stroke engines, 225 × 300 mm, 720 r/min, 900 kW generators. A set in LOCAL is not started or stopped from the switchboard or by the power management.', { cls: 'note' });
  for (let i = 0; i < 3; i++) {
    const x = 20 + i * 527, g = (s) => s.el.gen[i], k = i + 1, W = 150;
    const say = (r) => { if (r) ui.toast(`DG${k}: ${r}`, 'bad'); };
    m.box(x, 70, 512, 815, `DIESEL GENERATOR ${k} · LOCAL PANEL`);
    // state
    m.lamp(x + 30, 112, { label: 'Ready', fn: (s) => g(s).phase === 'stop' && !dgStartBlock(s, i, !!g(s).loc), color: 'green' });
    m.lamp(x + 130, 112, { label: 'Running', fn: (s) => g(s).phase === 'run' || g(s).phase === 'cool', color: 'green' });
    m.lamp(x + 240, 112, { label: 'On load', fn: (s) => g(s).cb, color: 'green' });
    m.lamp(x + 350, 112, { label: 'Shut-down', fn: (s) => !!g(s).trip, color: 'red' });
    m.dyn(x + 16, 146, (s) => { const G = g(s); return G.trip ? 'SHUT-DOWN: ' + G.trip : G.phase === 'stop' ? (dgStartBlock(s, i, !!G.loc) ? 'Start blocked: ' + dgStartBlock(s, i, !!G.loc) : 'Ready to start') : PHASE[G.phase] + (G.iso ? ' · isolated' : ''); }, { cls: 'mid' });
    // control position
    m.text(x + 16, 176, 'CONTROL POSITION', { cls: 'vlabel' });
    m.button(x + 16, 182, 110, 34, 'LOCAL', () => sim.set(`el.gen.${i}.loc`, 1, `DG${k} control position LOCAL (at the engine)`), { active: (s) => g(s).loc, color: 'amber' });
    m.button(x + 132, 182, 110, 34, 'REMOTE', () => sim.set(`el.gen.${i}.loc`, 0, `DG${k} control position REMOTE (switchboard, PMS)`), { active: (s) => !g(s).loc, color: 'green' });
    m.dyn(x + 256, 204, (s) => (g(s).loc ? 'switchboard and PMS locked out' : `switchboard · PMS ${g(s).mode === 'auto' ? 'AUTO' : 'MANUAL'}`), { cls: 'note' });
    // engine
    m.text(x + 16, 242, 'ENGINE', { cls: 'vlabel' });
    m.button(x + 16, 248, 90, 38, 'START', () => say(sim.gen(i, 'lstart')), { active: (s) => g(s).phase === 'start' || g(s).phase === 'run', color: 'green' });
    m.button(x + 112, 248, 90, 38, 'STOP', () => say(sim.gen(i, 'lstop')), { active: (s) => g(s).phase === 'cool', color: 'amber' });
    m.button(x + 208, 248, 110, 38, 'EMERGENCY\nSTOP', () => sim.gen(i, 'estop'), { active: (s) => /Emergency stop/.test(g(s).trip), color: 'red' });
    m.button(x + 324, 248, 80, 38, 'RESET', () => sim.gen(i, 'reset'), { active: (s) => !!g(s).trip, color: 'red' });
    m.dyn(x + 496, 242, (s) => `${g(s).hours.toFixed(0)} running hours`, { anchor: 'end', cls: 'note' });
    // starting air and pre-lubrication
    m.text(x + 16, 312, 'STARTING AIR', { cls: 'vlabel' });
    m.button(x + 16, 318, 110, 30, 'VALVE OPEN', () => sim.set(`el.gen.${i}.airV`, 1, `DG${k} starting air valve at the engine open`), { active: (s) => g(s).airV, color: 'green' });
    m.button(x + 132, 318, 110, 30, 'VALVE SHUT', () => sim.set(`el.gen.${i}.airV`, 0, `DG${k} starting air valve at the engine shut`), { active: (s) => !g(s).airV, color: 'amber' });
    m.val(x + 256, 322, { fn: (s) => (g(s).airV ? s.air.pDg : 0), unit: 'bar', w: 96 });
    m.text(x + 16, 374, 'PRE-LUBRICATING PUMP', { cls: 'vlabel' });
    m.button(x + 16, 380, 110, 30, 'AUTO', () => sim.set(`el.gen.${i}.pl`, 1, `DG${k} pre-lubricating pump AUTO`), { active: (s) => g(s).pl, color: 'green' });
    m.button(x + 132, 380, 110, 30, 'OFF', () => sim.set(`el.gen.${i}.pl`, 0, `DG${k} pre-lubricating pump OFF`), { active: (s) => !g(s).pl, color: 'amber' });
    m.lamp(x + 276, 395, { label: 'Pump running', fn: (s) => g(s).pl && s.el.bus.live && g(s).n < 0.3, color: 'green' });
    // readings
    const col = (n) => x + 16 + 166 * n;
    m.val(col(0), 446, { label: 'Engine speed', fn: (s) => g(s).n * 720, unit: 'rpm', dec: 0, w: W });
    m.val(col(1), 446, { label: 'Fuel rack', fn: (s) => (g(s).rack / (1 + EL.fric)) * 100, unit: '%', dec: 0, w: W });
    m.val(col(2), 446, { label: 'Generator load', fn: (s) => g(s).p, unit: 'kW', dec: 0, w: W });
    m.val(col(0), 496, { label: 'LO pressure', fn: (s) => g(s).pLo, unit: 'bar', w: W, alarm: `DG${k}-LO-PL` });
    m.val(col(1), 496, { label: 'LO inlet temperature', fn: (s) => g(s).tLo, unit: '°C', dec: 0, w: W, alarm: `DG${k}-LO-TH` });
    m.val(col(2), 496, { label: 'Cooling water outlet', fn: (s) => g(s).tHt, unit: '°C', dec: 0, w: W, alarm: `DG${k}-HT-TH` });
    m.val(col(0), 546, { label: 'Charge air pressure', fn: (s) => g(s).pCa || 0, unit: 'bar', dec: 2, w: W });
    m.val(col(1), 546, { label: 'Charge air temperature', fn: (s) => g(s).tCa ?? s.env.tER, unit: '°C', dec: 0, w: W, alarm: `DG${k}-CA-TH` });
    m.val(col(2), 546, { label: 'Exhaust after turbocharger', fn: (s) => g(s).tTc ?? s.env.tER, unit: '°C', dec: 0, w: W });
    // exhaust gas temperature after each cylinder
    const bx = x + 16, by = 610, bh = 170, t0 = 0, t1 = 500, Y = (t) => by + bh - (bh * Math.min(Math.max(t, t0), t1)) / (t1 - t0);
    m.text(bx, 596, 'EXHAUST GAS AFTER THE CYLINDERS', { cls: 'vlabel' });
    m.el('rect', { x: bx, y: by, width: 480, height: bh, class: 'barbg' });
    for (const t of [100, 200, 300, 400]) { m.el('line', { x1: bx, x2: bx + 480, y1: Y(t), y2: Y(t), stroke: '#1f2b37' }); m.text(bx + 476, Y(t) - 3, String(t), { cls: 'gnum', anchor: 'end' }); }
    m.el('line', { x1: bx, x2: bx + 480, y1: Y(DGE.exhAl), y2: Y(DGE.exhAl), stroke: '#ff5a4d', 'stroke-dasharray': '5 4' });
    const mean = m.el('line', { x1: bx, x2: bx + 480, y1: Y(0), y2: Y(0), stroke: '#35b8ff', 'stroke-width': 1.5 });
    const bars = [], nums = [], devs = [];
    const N = DGE.cyl.length;
    for (let c = 0; c < N; c++) {
      const cx = bx + 14 + c * 66;
      bars.push(m.el('rect', { x: cx, y: Y(0), width: 40, height: 0, rx: 2, fill: '#34d17a' }));
      nums.push(m.text(cx + 20, by + bh + 18, '', { anchor: 'middle', cls: 'mid' }));
      devs.push(m.text(cx + 20, by + bh + 36, '', { anchor: 'middle', cls: 'note' }));
      m.text(cx + 20, by + bh + 54, 'CYL ' + (c + 1), { anchor: 'middle', cls: 'devlabel' });
    }
    m.on((s) => {
      const G = g(s), t = G.cyl || [], { mean: avg, lim } = dgExhDev(G), al = s.al.st[`DG${k}-EXH-DEV`], on = al && al.a;
      mean.setAttribute('y1', Y(avg)); mean.setAttribute('y2', Y(avg));
      for (let c = 0; c < N; c++) {
        const v = t[c] ?? 0, d = v - avg, bad = on && Math.abs(d) > lim;
        bars[c].setAttribute('y', Y(v)); bars[c].setAttribute('height', Math.max(0, by + bh - Y(v)));
        bars[c].setAttribute('fill', bad ? '#ff5d5d' : v > DGE.exhAl ? '#ffb347' : '#34d17a');
        nums[c].textContent = fmt(v, 0); devs[c].textContent = G.n > 0.5 ? (d >= 0 ? '+' : '') + fmt(d, 0) : '';
      }
    });
    m.dyn(bx, 866, (s) => { const G = g(s); if (G.n < 0.5 || !(G.cyl || []).length) return 'blue: mean · red dashed: high temperature alarm · below each bar: difference from the mean'; const d = dgExhDev(G); return `mean ${fmt(d.mean, 0)} °C · largest difference ${fmt(d.dev, 0)} °C · alarm at ±${lim_(d)} °C after 1 min`; }, { cls: 'note' });
  }
  return m;
}
