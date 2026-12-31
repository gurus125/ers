// LNG bunkering: the road tanker at the bunkering station, the hose and line, the ship's tank with its
// loading limit and valves, the agreement and the checks before the transfer, the bunker safety
// checklist, the transfer and its emergency shutdown, the bunker delivery note.
import { Mimic } from '../svg.js';
import { LB, LB_PHASES, CHECKLIST, lngBunkerAction, loadingLimit, esdCloseLimit, checklistStatus } from '../../models/lngbunker.js';
import { GF, rhoCH4 } from '../../models/gasfuel.js';
import { fmt } from '../../core/util.js';

export function lngbunker(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const B = (s) => s.lb, T = (s) => s.gf.tank;
  const go = (op, arg, label) => { const why = lngBunkerAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); sim.log('ACTION ' + label, 'action'); };
  m.title('LNG Bunkering: Truck to Ship at the Bunkering Station', 'IGF Code: the loading limit by density, the line purged and gas-free, manual and remote valves in series, the ship-shore link, 20 / 40 % LEL at the station, the checklist signed by both persons in charge, the bunker delivery note \u00b7 the tanker and the timing are the simulator\u2019s own');
  // ------------------------------------------------------------------ tanker, hose, station
  m.box(20, 90, 520, 330, 'ROAD TANKER \u00b7 HOSE \u00b7 BUNKERING STATION');
  m.text(45, 118, 'TANKER', { cls: 'vlabel' });
  m.bar(45, 124, 34, 120, { fn: (s) => (B(s).truck.lng / LB.truck.vol) * 100, min: 0, max: 100, cls: 'fuel' });
  m.dyn(40, 262, (s) => `${fmt(B(s).truck.lng, 1)} m\u00b3`, { cls: 'note' });
  m.val(100, 124, { label: 'TANKER', fn: (s) => B(s).truck.p, unit: 'bar', dec: 1, w: 80 });
  m.val(190, 124, { label: 'LNG', fn: () => LB.truck.tL - 273.15, unit: '\u00b0C', dec: 0, w: 70 });
  m.val(270, 124, { label: 'PUMP RATE SET', fn: (s) => B(s).truck.rate, unit: 'm\u00b3/h', dec: 0, w: 110 });
  m.button(390, 124, 36, 26, '\u2212', () => go('rate', sim.s.lb.truck.rate - 5, 'Tanker pump rate lowered'), { active: () => false });
  m.button(432, 124, 36, 26, '+', () => go('rate', sim.s.lb.truck.rate + 5, 'Tanker pump rate raised'), { active: () => false });
  m.val(480, 124, { label: 'FLOW', fn: (s) => B(s).flow, unit: 'm\u00b3/h', dec: 1, w: 56, alarm: ['LB-RATE'] });
  m.lamp(110, 180, { label: 'tanker pump running', fn: (s) => !!B(s).truck.pump && B(s).flow > 0.5 });
  m.lamp(110, 204, { label: 'hose connected', fn: (s) => !!B(s).hose.connected });
  m.lamp(110, 228, { label: 'hose and couplings inspected', fn: (s) => !!B(s).hose.inspected });
  m.lamp(300, 180, { label: 'line inert (nitrogen)', fn: (s) => !!B(s).line.inert });
  m.lamp(300, 204, { label: 'liquid in the line', color: 'amber', fn: (s) => !!B(s).line.liquid });
  m.lamp(300, 228, { label: 'leak test passed', fn: (s) => !!B(s).line.tested });
  m.val(100, 250, { label: 'LINE TEMP', fn: (s) => B(s).hose.tLine, unit: '\u00b0C', dec: 0, w: 90, alarm: ['LB-SHOCK'] });
  m.val(200, 250, { label: 'GAS AT STATION', fn: (s) => B(s).gas.lel, unit: '% LEL', dec: 1, w: 120, alarm: ['LB-GAS', 'LB-GAS-SD'] });
  m.lamp(340, 262, { label: 'spill on the drip tray', color: 'red', fn: (s) => B(s).spill > 0.01 });
  m.dyn(100, 300, (s) => `${LB_PHASES[B(s).phase] || B(s).phase}${B(s).phase !== 'idle' ? ` \u00b7 ${fmt(B(s).tPh / 60, 1)} min` : ''}${B(s).esd.active ? ` \u00b7 ${B(s).esd.why}` : ''}`, { cls: 'mid' });
  const bt = (x, y, w, label, op, arg, log, o) => m.button(x, y, w, 26, label, () => go(op, arg, log), o || { active: () => false });
  bt(40, 318, 120, 'CONNECT HOSE', 'connect', null, 'Bunker hose connected to the tanker', { active: (s) => !!B(s).hose.connected, color: 'green' });
  bt(168, 318, 100, 'INSPECT', 'inspect', null, 'Hose and couplings inspected');
  bt(276, 318, 120, 'PURGE (N2)', 'purge', null, 'Bunker line purged of air and leak-tested', { active: (s) => B(s).phase === 'purging' || B(s).phase === 'leaktest', color: 'amber' });
  bt(404, 318, 116, 'COOL DOWN', 'cooldown', null, 'Cool-down of the bunker line started', { active: (s) => B(s).phase === 'cooldown', color: 'amber' });
  bt(40, 352, 120, 'START TRANSFER', 'start', null, 'LNG transfer STARTED', { active: (s) => B(s).phase === 'transfer', color: 'green' });
  bt(168, 352, 100, 'TOPPING', 'topping', null, 'Topping up at the reduced rate', { active: (s) => B(s).phase === 'topping', color: 'green' });
  bt(276, 352, 120, 'STOP', 'stop', null, 'LNG transfer STOPPED', { active: (s) => B(s).phase === 'stopped', color: 'amber' });
  bt(404, 352, 116, 'DRAIN LINE', 'drain', null, 'Bunker line drained to the tank', { active: (s) => B(s).phase === 'draining', color: 'amber' });
  bt(40, 386, 120, 'PURGE AFTER', 'purgeafter', null, 'Bunker line purged of gas', { active: (s) => B(s).phase === 'purge_after', color: 'amber' });
  bt(168, 386, 100, 'DISCONNECT', 'disconnect', null, 'Bunker hose disconnected and blanked');
  bt(276, 386, 120, 'BUNKER ESD', 'esd', null, 'BUNKERING EMERGENCY STOP pushed', { active: (s) => !!B(s).esd.active, color: 'red' });
  bt(404, 386, 116, 'RESET ESD', 'reset', null, 'Bunkering emergency shutdown reset');
  // ------------------------------------------------------------------ ship's tank and valves
  m.box(560, 90, 480, 330, 'SHIP\u2019S LNG TANK \u00b7 BUNKER VALVES');
  m.text(585, 118, 'TANK', { cls: 'vlabel' });
  m.bar(585, 124, 34, 160, { fn: (s) => T(s).lvl, min: 0, max: 100, cls: 'fuel', warn: (s) => T(s).lvl >= loadingLimit(s), mark: LB.level.hh });
  m.dyn(580, 302, (s) => `${fmt(T(s).lvl, 1)} %`, { cls: 'mid' });
  m.val(640, 124, { label: 'LEVEL', fn: (s) => T(s).lvl, unit: '%', dec: 1, w: 80, alarm: ['LB-LVL-HI', 'LB-LVL-HH'] });
  m.val(730, 124, { label: 'PRESSURE', fn: (s) => T(s).p, unit: 'bar', dec: 2, w: 90, alarm: ['LB-TK-P'] });
  m.val(830, 124, { label: 'LIQUID', fn: (s) => T(s).tL - 273.15, unit: '\u00b0C', dec: 1, w: 90 });
  m.val(930, 124, { label: 'LOADING LIMIT', fn: (s) => loadingLimit(s), unit: '%', dec: 1, w: 100 });
  m.dyn(640, 176, (s) => `loading limit = 98 % \u00d7 \u03c1(ref) / \u03c1(loading) \u00b7 agreed ${fmt(B(s).agreed.limit, 0)} %`, { cls: 'note' });
  m.dyn(640, 194, (s) => `delivered ${fmt(B(s).delivered, 2)} m\u00b3 \u00b7 ${fmt(B(s).mass / 1000, 2)} t \u00b7 tank ${fmt(T(s).lng * rhoCH4(T(s).tL) / 1000, 1)} t`, { cls: 'note' });
  m.lamp(650, 226, { label: 'manual stop valve open', fn: (s) => !!B(s).valves.manual });
  m.lamp(650, 250, { label: 'remote shutdown valve open', fn: (s) => B(s).valves.esdvPos > 0.95 });
  m.lamp(650, 274, { label: 'vapour return open', fn: (s) => !!B(s).valves.vapour });
  m.dyn(860, 254, (s) => `position ${fmt(B(s).valves.esdvPos * 100, 0)} %`, { cls: 'note' });
  bt(640, 290, 120, 'MANUAL VALVE', 'manual', null, 'Bunker manual stop valve toggled', { active: (s) => !!B(s).valves.manual, color: 'green' });
  bt(768, 290, 130, 'SHUTDOWN VALVE', 'esdv', null, 'Bunker remote shutdown valve toggled', { active: (s) => !!B(s).valves.esdv, color: 'green' });
  bt(906, 290, 120, 'VAPOUR RETURN', 'vapour', null, 'Vapour return to the tanker toggled', { active: (s) => !!B(s).valves.vapour, color: 'green' });
  m.dyn(640, 338, (s) => `shutdown valve closes in ${LB.esd.tClose} s \u00b7 the Code\u2019s limit 3600 \u00d7 ullage / rate = ${fmt(esdCloseLimit(s), 0)} s`, { cls: 'note' });
  m.dyn(640, 356, (s) => (B(s).valves.vapour ? 'vapour return: the tank follows the tanker\u2019s pressure' : 'no vapour return: the liquid entering compresses the vapour space'), { cls: 'note' });
  m.text(640, 380, 'Liquid at the full rate into a warm line is a thermal shock: cool the line at a small', { cls: 'note' });
  m.text(640, 396, 'rate first. The colder liquid delivered lowers the tank\u2019s saturation pressure.', { cls: 'note' });
  // ------------------------------------------------------------------ agreement, communication, link
  m.box(1060, 90, 520, 330, 'AGREEMENT \u00b7 COMMUNICATION \u00b7 SHIP-SHORE LINK \u00b7 DELIVERY NOTE');
  const ag = (y, label, k, step, unit, dec) => {
    m.val(1080, y, { label, fn: (s) => B(s).agreed[k], unit, dec, w: 120 });
    m.button(1210, y, 36, 26, '\u2212', () => go('agree', { k, v: sim.s.lb.agreed[k] - step }, `Agreed ${label.toLowerCase()} lowered`), { active: () => false });
    m.button(1252, y, 36, 26, '+', () => go('agree', { k, v: sim.s.lb.agreed[k] + step }, `Agreed ${label.toLowerCase()} raised`), { active: () => false });
  };
  ag(118, 'RATE', 'rate', 5, 'm\u00b3/h', 0); ag(158, 'VOLUME', 'volume', 5, 'm\u00b3', 0); ag(198, 'FILL LIMIT', 'limit', 1, '%', 0); ag(238, 'MAX PRESSURE', 'pMax', 0.5, 'bar', 1);
  m.lamp(1310, 130, { label: 'radio tested', fn: (s) => !!B(s).comm.tested });
  m.lamp(1310, 154, { label: 'communication kept', fn: (s) => !!B(s).comm.ok });
  m.lamp(1310, 178, { label: 'safety zone set', fn: (s) => !!B(s).zone.set });
  m.lamp(1310, 202, { label: 'ship-shore link connected', fn: (s) => !!B(s).ssl.connected });
  m.lamp(1310, 226, { label: 'link tested', fn: (s) => !!B(s).ssl.tested });
  m.lamp(1310, 250, { label: 'gas detector tested', fn: (s) => !!B(s).gas.tested });
  m.lamp(1310, 274, { label: 'shutdown tested', fn: (s) => !!B(s).esd.tested });
  bt(1080, 280, 100, 'RADIO TEST', 'radiotest', null, 'Radio to the tanker tested');
  bt(1188, 280, 100, 'SAFETY ZONE', 'zone', null, 'Safety zone set and marked', { active: (s) => !!B(s).zone.set, color: 'green' });
  bt(1080, 314, 100, 'LINK', 'ssl', null, 'Ship-shore link toggled', { active: (s) => !!B(s).ssl.connected, color: 'green' });
  bt(1188, 314, 100, 'LINK TEST', 'ssltest', null, 'Ship-shore link tested');
  bt(1296, 314, 130, 'GAS DET. TEST', 'gastest', null, 'Station gas detector tested');
  bt(1434, 314, 130, 'ESD TEST', 'esdtest', null, 'Bunkering shutdown tested');
  bt(1080, 348, 100, 'SIGN PART A', 'signA', null, 'Checklist part A signed by both persons in charge', { active: (s) => !!B(s).agreed.signA, color: 'green' });
  bt(1188, 348, 100, 'SIGN PART B', 'signB', null, 'Checklist part B signed by both persons in charge', { active: (s) => !!B(s).agreed.signB, color: 'green' });
  bt(1296, 348, 130, 'SIGN DELIVERY NOTE', 'signbdn', null, 'Bunker delivery note signed', { active: (s) => !!B(s).bdn.signed, color: 'green' });
  m.dyn(1080, 392, (s) => { const n = B(s).bdn; return n.vol > 0.05 ? `delivery note: ${fmt(n.vol, 2)} m\u00b3 \u00b7 ${fmt(n.mass / 1000, 2)} t at ${fmt((n.tL || LB.truck.tL) - 273.15, 0)} \u00b0C \u00b7 ${fmt((n.tStart || 0) / 60, 0)}-${fmt((n.tEnd || sim.s.t) / 60, 0)} min${n.signed ? ' \u00b7 SIGNED' : ''}` : 'delivery note: nothing delivered yet'; }, { cls: 'note' });
  m.dyn(1080, 410, (s) => `${CHECKLIST.filter((c) => c.part === 'C').every((c) => checklistStatus(s).find((x) => x.id === c.id).ok) ? 'repeated checks (part C) all met' : 'REPEATED CHECK (PART C) NOT MET - stop the transfer'} \u00b7 shutdowns ${B(s).stops}`, { cls: 'note' });
  // ------------------------------------------------------------------ checklist
  m.box(20, 440, 1560, 350, 'BUNKER SAFETY CHECKLIST (the simulator\u2019s own wording after the usual port checklists; items marked \u25cf are verified against the plant, the others attested by the person in charge)');
  const cols = { A: [40, 'A \u00b7 BEFORE THE OPERATION'], B: [430, 'B \u00b7 BEFORE THE TRANSFER'], C: [820, 'C \u00b7 REPEATED DURING THE TRANSFER'], D: [1210, 'D \u00b7 AFTER THE TRANSFER'] };
  for (const part of ['A', 'B', 'C', 'D']) {
    const [x, head] = cols[part]; m.text(x, 470, head, { cls: 'mid' });
    CHECKLIST.filter((c) => c.part === part).forEach((c, j) => {
      const y = 492 + j * 28;
      m.lamp(x + 8, y + 6, { fn: (s) => checklistStatus(s).find((q) => q.id === c.id).ok });
      const cut = c.auto ? 62 : 48;
      m.text(x + 22, y + 10, `${c.auto ? '\u25cf ' : ''}${c.text.length > cut ? c.text.slice(0, cut - 1) + '\u2026' : c.text}`, { cls: 'note' });
      if (!c.auto) m.button(x + 314, y - 4, 64, 20, 'ATTEST', () => go('attest', c.id, `Checklist ${c.id.toUpperCase()} attested: ${c.text}`), { active: (s) => !!B(s).cl[c.id], color: 'green' });
    });
  }
  // ------------------------------------------------------------------ events
  m.box(20, 800, 1560, 90, 'EVENTS OF THE BUNKERING (the log keeps them all)');
  for (let j = 0; j < 3; j++) m.dyn(40, 826 + j * 20, (s) => { const l = (s.log || []).filter((x) => /^BUNKER/.test(x.x)); const e = l[l.length - 3 + j]; return e ? `${fmt(e.t / 60, 0).padStart(5)} min  ${e.x.replace(/^BUNKER\s+/, '')}` : ''; }, { cls: 'note' });
  return m;
}
