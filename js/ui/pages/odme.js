// The slop tank decanted through the oil discharge monitoring and control system: the tank and its interface, the
// pump, the monitor's display and alarms, the conditions of the regulation, the recorder and the Oil Record Book.
import { Mimic } from '../svg.js';
import { OD, odmeAction, waterHead, oilLayer } from '../../models/odme.js';
import { fmt, hms } from '../../core/util.js';

export function odme(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.od;
  const go = (op, arg, label) => { const why = odmeAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  m.title('Slop Tank Decanting and the Oil Discharge Monitor: the Interface, 30 l/nm, the Total, the Record', 'MARPOL Annex I regulation 34 (paraphrased) \u00b7 MEPC.108(49) \u00b7 the settled water decanted from the bottom while the oil layer comes down \u00b7 the monitor computes litres per nautical mile and the total \u00b7 the starting interlock and the automatic stop \u00b7 the recorder and the Oil Record Book');
  // ---------------------------------------------------------------- the slop tank
  m.box(20, 90, 420, 440, 'THE SLOP TANK \u00b7 THE INTERFACE \u00b7 THE DECANTING PUMP');
  const tx = 60, ty = 130, tw = 160, th = 300;
  m.el('rect', { x: tx, y: ty, width: tw, height: th, fill: '#101820', stroke: '#9fb3c8' });
  const water = m.el('rect', { x: tx + 1, y: ty + th, width: tw - 2, height: 0, fill: '#1e5f9a' }), oil = m.el('rect', { x: tx + 1, y: ty, width: tw - 2, height: 0, fill: '#4a3418' }), emul = m.el('rect', { x: tx + 1, y: ty, width: tw - 2, height: 0, fill: '#6b5a2a', opacity: 0.8 });
  m.el('rect', { x: tx + 60, y: ty + th - 8, width: 40, height: 8, fill: '#9fb3c8' }); m.text(tx + 80, ty + th + 14, 'suction', { cls: 'gnum', anchor: 'middle' });
  m.on((s) => { const tk = X(s).tank, H = 20; const hw = tk.vW / OD.tank.area, ho = tk.vO / OD.tank.area; const pw = (hw / H) * th, po = (ho / H) * th, pe = Math.min(pw, (OD.entrain.h / H) * th);
    water.setAttribute('height', pw); water.setAttribute('y', ty + th - pw); oil.setAttribute('height', po); oil.setAttribute('y', ty + th - pw - po); emul.setAttribute('height', pe * 0.5); emul.setAttribute('y', ty + th - pw); });
  m.val(240, 132, { label: 'WATER', fn: (s) => X(s).tank.vW, unit: 'm\u00b3', dec: 0, w: 90 }); m.val(340, 132, { label: 'OIL LAYER', fn: (s) => X(s).tank.vO, unit: 'm\u00b3', dec: 1, w: 90 });
  m.val(240, 186, { label: 'INTERFACE (OIL)', fn: (s) => oilLayer(X(s).tank), unit: 'm', dec: 2, w: 110 }); m.val(240, 240, { label: 'WATER ABOVE SUCTION', fn: (s) => waterHead(X(s).tank), unit: 'm', dec: 2, w: 150, alarm: 'OD-INTERFACE' });
  m.val(240, 294, { label: 'SETTLED FOR', fn: (s) => X(s).tank.tSettle / 3600, unit: 'h', dec: 1, w: 90 }); m.val(340, 294, { label: 'TRUE PPM', fn: (s) => X(s).ppmTrue, unit: '', dec: 0, w: 90 });
  m.text(240, 346, 'DECANTING PUMP (BOTTOM SUCTION)', { cls: 'gnum' });
  OD.pump.rates.forEach((q, j) => m.button(240 + j * 62, 354, 58, 24, `${q}`, () => go('pump', { on: 1, q }, `Decanting pump started at ${q} m³/h`), { active: (s) => X(s).pump.on && X(s).pump.q === q, color: 'green' }));
  m.button(240, 384, 120, 24, 'PUMP STOP', () => go('pump', { on: 0, q: X(sim.s).pump.q }, 'Decanting pump stopped'), { active: (s) => !X(s).pump.on });
  m.text(40, 456, 'the pump recirculates to the tank until the valve opens through the monitor', { cls: 'note' });
  m.text(40, 472, `dispersed oil settles over hours; the layer is drawn in below ${OD.entrain.h} m of water`, { cls: 'note' });
  m.dyn(40, 488, (s) => `discharged ${fmt(X(s).dischargedW, 0)} m\u00b3 \u00b7 previous cargo ${fmt(X(s).prevCargo, 0)} m\u00b3, 1/30 000 = ${fmt(X(s).limitTotal, 0)} l`, { cls: 'note' });
  m.dyn(40, 506, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 70)}` : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- the monitor
  m.box(460, 90, 640, 440, 'THE OIL DISCHARGE MONITORING AND CONTROL SYSTEM \u00b7 THE DISPLAY (6.10.1) \u00b7 THE CONTROL');
  m.val(480, 132, { label: 'RATE', fn: (s) => Math.min(X(s).rate, 999), unit: 'l/nm', dec: 1, w: 110, alarm: 'OD-RATE' }); m.val(600, 132, { label: 'LIMIT', fn: (s) => OD.rateLimit, unit: 'l/nm', dec: 0, w: 80 }); m.val(690, 132, { label: 'TOTAL', fn: (s) => X(s).total, unit: 'l', dec: 0, w: 100, alarm: 'OD-TOTAL' }); m.val(800, 132, { label: 'TOTAL LIMIT', fn: (s) => X(s).limitTotal, unit: 'l', dec: 0, w: 100 });
  m.val(480, 186, { label: 'OIL CONTENT', fn: (s) => X(s).ppm, unit: 'ppm', dec: 0, w: 110 }); m.val(600, 186, { label: 'FLOW', fn: (s) => X(s).flow, unit: 'm\u00b3/h', dec: 0, w: 90 }); m.val(700, 186, { label: 'SPEED', fn: (s) => X(s).speed, unit: 'kn', dec: 1, w: 90 }); m.val(800, 186, { label: 'DISTANCE RUN', fn: (s) => (s.ship && s.ship.dist) || 0, unit: 'nm', dec: 0, w: 110 });
  m.lamp(490, 238, { label: 'system operational', fn: (s) => X(s).mode === 'on' && !s.f.od_power }); m.lamp(660, 238, { label: 'overboard valve open', fn: (s) => !!X(s).ovb, color: '#ffb347' }); m.lamp(860, 238, { label: 'discharging', fn: (s) => !!X(s).discharging, color: '#ffb347' });
  m.lamp(490, 262, { label: 'ALARM', fn: (s) => !!X(s).alarm, color: '#ff5c5c' }); m.lamp(660, 262, { label: 'FAILURE', fn: (s) => !!X(s).fail, color: '#ff5c5c' }); m.lamp(860, 262, { label: 'manual override', fn: (s) => !!X(s).override, color: '#ff5c5c' });
  m.dyn(480, 292, (s) => { const x = X(s); return `mode ${x.mode === 'flush' ? `flushing (${fmt(OD.flush - x.seq, 0)} s)` : x.mode === 'zero' ? `zero check (${fmt(OD.zero - x.seq, 0)} s)` : x.mode} \u00b7 ${x.alarm ? 'ALARM: ' + x.alarm : x.fail ? 'FAILURE: ' + x.fail : 'no alarm'} \u00b7 stopped by the system ${x.stopped} time(s) \u00b7 oil type ${x.oilType}`; }, { cls: 'note' });
  m.button(480, 306, 110, 26, 'SYSTEM START', () => go('start', null, 'ODME started: flushing, zero check'), { active: (s) => X(s).mode !== 'off', color: 'green' }); m.button(596, 306, 110, 26, 'SYSTEM STOP', () => go('stop', null, 'ODME stopped'), {}); m.button(712, 306, 110, 26, 'ALARM RESET', () => go('reset', null, 'ODME alarm reset'), {}); m.button(828, 306, 120, 26, 'RECORD NOW', () => go('record', null, 'ODME record on command'), {});
  m.button(480, 340, 150, 26, 'OVERBOARD OPEN', () => go('ovb', 1, 'Slop discharge overboard valve opened through the ODME'), { active: (s) => !!X(s).ovb, color: 'amber' }); m.button(636, 340, 150, 26, 'OVERBOARD CLOSE', () => go('ovb', 0, 'Slop discharge overboard valve closed'), {});
  m.button(792, 340, 120, 26, 'OVERRIDE', () => go('override', X(sim.s).override ? 0 : 1, 'ODME manual override toggled'), { active: (s) => !!X(s).override, color: 'red' });
  m.button(480, 372, 90, 24, 'CRUDE', () => go('oiltype', 'crude', 'ODME oil type: crude'), { active: (s) => X(s).oilType === 'crude' }); m.button(576, 372, 90, 24, 'PRODUCT', () => go('oiltype', 'product', 'ODME oil type: product'), { active: (s) => X(s).oilType === 'product' });
  m.text(480, 420, 'THE CONDITIONS OF REGULATION 34 (instructor sets the place)', { cls: 'gnum' });
  m.lamp(490, 440, { label: 'en route (speed above 4 kn)', fn: (s) => !!X(s).enRoute }); m.lamp(700, 440, { label: 'more than 50 nm from land', fn: (s) => X(s).distLand > OD.landMin }); m.lamp(900, 440, { label: 'outside a special area', fn: (s) => !X(s).special });
  m.dyn(480, 470, (s) => `nearest land ${fmt(X(s).distLand, 0)} nm \u00b7 ${X(s).legal ? 'a discharge is permitted here with the monitor operating' : 'NO DISCHARGE PERMITTED HERE'} \u00b7 unlawful discharge so far ${fmt(X(s).illegal / 60, 0)} min`, { cls: 'note' });
  m.button(480, 482, 60, 22, '\u2212 10', () => go('land', X(sim.s).distLand - 10, 'Nearest land: 10 nm closer'), {}); m.button(546, 482, 60, 22, '+ 10', () => go('land', X(sim.s).distLand + 10, 'Nearest land: 10 nm farther'), {}); m.button(612, 482, 130, 22, 'SPECIAL AREA', () => go('special', X(sim.s).special ? 0 : 1, 'Special area toggled'), { active: (s) => !!X(s).special, color: 'amber' });
  m.button(748, 482, 170, 22, 'OIL RECORD BOOK ENTRY', () => go('orb', null, 'Oil Record Book entry made'), {});
  m.text(480, 514, 'rate = ppm \u00d7 flow (m\u00b3/h) / speed (kn) / 1000 \u00b7 the interlock holds the valve until the system is operational', { cls: 'note' });
  m.text(480, 526, 'the alarms stop the discharge: above 30 l/nm, the total at 1/30 000, a failure (power, sample, flow, speed, scale)', { cls: 'note' });
  // ---------------------------------------------------------------- the recorder and the book
  m.box(1120, 90, 460, 440, 'THE RECORDER (6.9.2\u20136.9.3) \u00b7 THE OIL RECORD BOOK');
  const COLS = [['GMT', 1140, (e) => clock(e.clock)], ['WHY', 1185, (e) => e.why], ['l/nm', 1265, (e) => `${e.rate}`], ['ppm', 1310, (e) => `${e.ppm}`], ['total l', 1350, (e) => `${e.total}`], ['kn', 1405, (e) => `${e.speed}`], ['m\u00b3/h', 1440, (e) => `${e.flow}`], ['valve', 1485, (e) => e.status], ['nm', 1530, (e) => `${e.pos}`]];
  COLS.forEach(([h, x]) => m.text(x, 132, h, { cls: 'gnum' }));
  for (let r = 0; r < 11; r++) { const y = 150 + r * 16; COLS.forEach(([h, x, fn], j) => m.dyn(x, y, (s) => { const R = X(s).rec, k = R.length - 1 - r; if (k < 0) return r === 0 && j === 0 ? 'no records' : ''; return fn(R[k]); }, { cls: 'note' })); }
  m.text(1140, 346, 'OIL RECORD BOOK PART II (the latest entries)', { cls: 'gnum' });
  for (let r = 0; r < 4; r++) { const y = 362 + r * 16; m.dyn(1140, y, (s) => { const L = X(s).orb, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no entries' : ''; return `${clock(L[k].clock)} ${L[k].text.slice(0, 64)}`; }, { cls: 'note' }); }
  ['Reg. 34 (paraphrased): more than 50 nm from land, en route, not more', 'than 30 l/nm, the total not more than 1/30 000 of the previous cargo,', 'the monitor and the slop tank arrangements in operation, outside special', 'areas. MEPC.108(49): the interlock 3.4, the fail-safe control 6.7.1, the', 'rate and total within 5 s 6.8.1, records at start, stop, 10 min, alarms,', '10 l/nm 6.9.3, kept 3 years. The tank, its settling, the entrainment and', 'the pump are the simulator\u2019s own.'].forEach((t, j) => m.text(1140, 436 + j * 13, t, { cls: 'note' }));
  return m;
}
