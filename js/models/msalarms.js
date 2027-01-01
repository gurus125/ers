// Alarms and safety system of the second ship: its two engines, clutches and gear, the hydraulics of the propeller, the propulsion control.
//
// What is monitored, and which quantity only warns, reduces the load or stops an engine, follows IACS UR M35 table 2 (trunk-piston engines,
// unattended machinery spaces) and 46 CFR 62.35-50 (controllable-pitch propellers); the limits of the engines follow what is published for
// engines of this size (sources in docs/reference-data.md). Delays and the remaining limits are the simulator's own.
//   act  'sd1' 'sd2'  shut-down of the engine, its clutch opens      'lr1' 'lr2'  load reduction of the engine after a pre-warning
//        'sd' 'sld' 'sldc'  from the parts both ships have (water at the crankcase doors, shaft bearings): both engines
import { MS } from './msengine.js';
import { MA } from './msaux.js';
import { GB } from './gearbox.js';
import { CP } from './cpp.js';
import { MC } from './msctl.js';
import { SK } from './seakeeping.js';

const E = (s, k) => s.ms.e[k], X = (s, k) => s.ms.a[k], run = (s, k) => s.ms.e[k].rpm > 300;
/** Running for more than ten seconds: the pressures of the attached pumps have built up, the protection is in force. */
const up = (s, k) => s.ms.c.e[k].ph === 'run' && s.ms.c.e[k].t > 10;
/** Mean of the exhaust temperatures of an engine and the largest distance of a cylinder from it [K]. */
export const exhMean = (e) => e.cyl.reduce((a, c) => a + c.t, 0) / e.cyl.length;
export const exhDev = (e) => { const m = exhMean(e); return Math.max(...e.cyl.map((c) => Math.abs(c.t - m))); };

export function msAlarms(def) {
  for (const k of [0, 1]) {
    const n = k + 1, T = (x) => `M${n}-${x}`, N = `ME${n}`, sd = 'sd' + n, lr = 'lr' + n, still = (s) => !up(s, k);
    // lubricating oil
    def(T('LO-PL'), `${N} LO inlet pressure low`, 'ME', (s) => X(s, k).p, 'lo', 3.2, 4, still);
    def(T('LO-PLL'), `${N} LO inlet pressure low-low - SHUT DOWN`, 'ME', (s) => X(s, k).p, 'lo', 2.5, 2, still, sd);
    def(T('LO-TH'), `${N} LO inlet temperature high`, 'ME', (s) => X(s, k).tIn, 'hi', 70, 10);
    def(T('LO-THH'), `${N} LO inlet temperature high-high - LOAD REDUCTION`, 'ME', (s) => X(s, k).tIn, 'hi', 75, 10, still, lr);
    def(T('LO-FDP'), `${N} LO filter differential pressure high`, 'ME', (s) => X(s, k).dp, 'hi', 1.5, 10);
    def(T('LO-LVL'), `${N} LO sump level low`, 'ME', (s) => X(s, k).lvl, 'lo', MA.lo.low, 10);
    def(T('LO-WAT'), `${N} LO water content high`, 'ME', (s) => X(s, k).water, 'hi', 0.3, 30);
    def(T('LO-PRE'), `${N} pre-lubrication failure (stopped engine without oil pressure)`, 'ME', (s) => X(s, k).p, 'lo', MC.pre, 30, (s) => !s.el.bus.live || E(s, k).rpm > 100 || !s.ms.plA[k]);
    def(T('OMH'), `${N} crankcase oil mist concentration high`, 'ME', (s) => E(s, k).mist, 'hi', 0.5, 3, still);
    def(T('OMD'), `${N} crankcase oil mist concentration high-high - SHUT DOWN`, 'ME', (s) => E(s, k).mist, 'hi', 0.8, 3, still, sd);
    def(T('BRG-TH'), `${N} main bearing temperature high`, 'ME', (s) => Math.max(...E(s, k).brg), 'hi', 95, 5);
    def(T('BRG-THH'), `${N} main bearing temperature high-high - SHUT DOWN`, 'ME', (s) => Math.max(...E(s, k).brg), 'hi', 105, 3, still, sd);
    // high temperature water
    def(T('HT-PL'), `${N} HT cooling water pressure low`, 'ME', (s) => X(s, k).pHt, 'lo', 1.9, 5, still);
    def(T('HT-PLL'), `${N} HT cooling water pressure low-low - LOAD REDUCTION`, 'ME', (s) => X(s, k).pHt, 'lo', 1.5, 5, still, lr);
    def(T('HT-TH'), `${N} HT cooling water outlet temperature high`, 'ME', (s) => X(s, k).tHt, 'hi', 95, 5);
    def(T('HT-THH'), `${N} HT cooling water outlet temperature high-high - LOAD REDUCTION`, 'ME', (s) => X(s, k).tHt, 'hi', 98, 5, still, lr);
    def(T('HT-THS'), `${N} HT cooling water outlet temperature far too high - SHUT DOWN`, 'ME', (s) => X(s, k).tHt, 'hi', 106, 3, still, sd);
    def(T('HT-TL'), `${N} HT cooling water temperature low (stopped engine not kept warm)`, 'ME', (s) => X(s, k).tHt, 'lo', 50, 60, (s) => !s.el.bus.live || run(s, k) || s.ms.c.e[k].tg);
    def(T('HT-EXP'), `${N} HT expansion tank level low`, 'ME', (s) => X(s, k).exp, 'lo', 0.3, 5);
    // air, exhaust gas, turbocharger
    def(T('EXH-TH'), `${N} cylinder exhaust gas temperature high - LOAD REDUCTION`, 'ME', (s) => Math.max(...E(s, k).cyl.map((c) => c.t)), 'hi', 520, 15, still, lr);
    def(T('EXH-DEV'), `${N} cylinder exhaust gas temperature deviation high`, 'ME', (s) => exhDev(E(s, k)), 'hi', 50, 20, (s) => still(s) || E(s, k).load < 25);
    def(T('EXH-DEVH'), `${N} cylinder exhaust gas temperature deviation high-high - LOAD REDUCTION`, 'ME', (s) => exhDev(E(s, k)), 'hi', 80, 20, (s) => still(s) || E(s, k).load < 25, lr);
    def(T('TC-TIN'), `${N} turbocharger exhaust inlet temperature high`, 'ME', (s) => E(s, k).ter, 'hi', 560, 15);
    def(T('TC-LO'), `${N} turbocharger LO inlet pressure low`, 'ME', (s) => X(s, k).pTc, 'lo', 1.1, 5, still);
    def(T('TC-OVS'), `${N} turbocharger speed high`, 'ME', (s) => E(s, k).tcRpm, 'hi', MS.tcR * 1.06, 5);
    def(T('TC-SURGE'), `${N} turbocharger surging`, 'ME', (s) => E(s, k).surge, 'on', 1, 2);
    def(T('CA-TH'), `${N} charge air temperature high`, 'ME', (s) => E(s, k).tr, 'hi', 60, 15, still);
    def(T('CA-THH'), `${N} charge air temperature high-high - LOAD REDUCTION`, 'ME', (s) => E(s, k).tr, 'hi', 68, 15, still, lr);
    // fuel, speed, sequences
    def(T('FO-LEAK'), `${N} leakage from the high-pressure fuel pipes`, 'ME', (s) => E(s, k).lk, 'hi', 0.3, 3);
    def(T('OVSP'), `${N} overspeed - SHUT DOWN`, 'ME', (s) => E(s, k).rpm, 'hi', MS.rpmSd, 0);
    def(T('OVSP-H'), `${N} engine speed high`, 'ME', (s) => E(s, k).rpm, 'hi', MS.rpmAl, 0.5);
    def(T('SD'), `${N} SHUT DOWN ACTIVE`, 'ME', (s) => s.ms.c.e[k].sd, 'on', 1, 0);
    def(T('LR'), `${N} LOAD REDUCTION ACTIVE`, 'ME', (s) => s.ms.c.e[k].lr, 'on', 1, 0);
    def(T('LR-REQ'), `${N} load reduction pre-warning`, 'ME', (s) => (s.ms.c.e[k].lrT > 0 && !s.ms.c.e[k].lr && !s.ms.c.e[k].lrC ? 1 : 0), 'on', 1, 0);
    def(T('START'), `${N} start failure`, 'ME', (s) => (/^(Start failure|Slow turning failed)/.test(s.ms.c.e[k].fail) ? 1 : 0), 'on', 1, 0);
    def(T('CL-SLIP'), `Clutch ${n} slipping`, 'ME', (s) => (s.ms.g.cl[k].cmd && !s.ms.c.e[k].seq && s.ms.g.cl[k].p > GB.pHold * 0.25 ? s.ms.g.cl[k].slip : 0), 'hi', GB.slipAl, 4);
    def(T('CL-TH'), `Clutch ${n} plate temperature high`, 'ME', (s) => s.ms.g.cl[k].t, 'hi', GB.tWarn, 3);
    def(T('CL-PL'), `Clutch ${n} oil pressure low with the clutch engaged`, 'ME', (s) => (s.ms.g.cl[k].lock ? s.ms.g.cl[k].p : 99), 'lo', 17, 2);
  }
  // reduction gear
  def('RG-LO-PL', 'Reduction gear LO pressure low', 'ME', (s) => s.ms.g.p, 'lo', GB.pAl + 0.3, 5, (s) => Math.abs(s.ms.g.n) * 60 < 30);
  def('RG-LO-PLL', 'Reduction gear LO pressure low-low - SHUT DOWN of both engines', 'ME', (s) => s.ms.g.p, 'lo', GB.pTrip, 3, (s) => Math.abs(s.ms.g.n) * 60 < 30, 'sd');
  def('RG-LO-TH', 'Reduction gear LO temperature high', 'ME', (s) => s.ms.g.tIn, 'hi', 62, 20);
  def('RG-LO-FDP', 'Reduction gear LO filter differential pressure high', 'ME', (s) => s.ms.g.dp, 'hi', 0.9, 10);
  def('RG-LO-LVL', 'Reduction gear oil level low', 'ME', (s) => s.ms.g.lvl, 'lo', GB.lowLvl, 10);
  def('RG-BRG-TH', 'Reduction gear bearing temperature high', 'ME', (s) => Math.max(...s.ms.g.brg), 'hi', 80, 10);
  def('RG-BRG-THH', 'Reduction gear bearing temperature high-high - LOAD REDUCTION', 'ME', (s) => Math.max(...s.ms.g.brg), 'hi', 90, 10, (s) => Math.abs(s.ms.g.n) * 60 < 30, 'sldc');
  def('RG-THR-TH', 'Thrust bearing temperature high', 'ME', (s) => s.ms.g.tThr, 'hi', 78, 10);
  def('RG-THR-THH', 'Thrust bearing temperature high-high - LOAD REDUCTION', 'ME', (s) => s.ms.g.tThr, 'hi', 88, 10, (s) => Math.abs(s.ms.g.n) * 60 < 30, 'sldc');
  // propeller hydraulics
  def('CP-PL', 'Propeller pitch: hydraulic oil pressure low', 'ME', (s) => s.ms.cpp.p, 'lo', CP.pLow, 4, (s) => !s.el.bus.live || (Math.abs(s.ms.g.n) * 60 < 5 && !s.m.cph1.cmd && !s.m.cph2.cmd));
  def('CP-PH', 'Propeller pitch: hydraulic oil pressure high', 'ME', (s) => s.ms.cpp.p, 'hi', 62, 10);
  def('CP-TH', 'Propeller pitch: hydraulic oil temperature high', 'ME', (s) => s.ms.cpp.t, 'hi', 65, 20);
  def('CP-LVL', 'Propeller pitch: hydraulic oil tank level low', 'ME', (s) => s.ms.cpp.lvl, 'lo', CP.lowLvl, 10);
  def('CP-FDP', 'Propeller pitch: filter differential pressure high', 'ME', (s) => s.ms.cpp.dp, 'hi', CP.dpAl, 10);
  def('CP-DEV', 'Propeller pitch does not follow the order', 'ME', (s) => (s.ms.cpp.loc || s.ms.cpp.lock ? 0 : Math.abs(s.ms.cpp.dev)), 'hi', 8, 15);
  def('CP-LOC', 'Propeller pitch under local control at the power pack', 'ME', (s) => s.ms.cpp.loc, 'on', 1, 2);
  def('CP-LOCK', 'Propeller pitch locked mechanically', 'ME', (s) => s.ms.cpp.lock, 'on', 1, 2);
  // propulsion control
  def('PC-RC', 'Propulsion remote control failure - pitch and speed held, local control only', 'ME', (s) => s.mec.rcDead, 'on', 1, 2);
  def('PC-TELEG', 'Engine telegraph - order not acknowledged', 'ME', (s) => s.mec.tgMismatch, 'on', 1, 15);
  def('PC-WRONGWAY', 'WRONG WAY - pitch or levers opposite to the telegraph order', 'ME', (s) => s.mec.wrongWay, 'on', 1, 1);
  def('PC-SHARE', 'Load of the two engines not shared equally', 'ME', (s) => (s.ms.g.cl[0].lock && s.ms.g.cl[1].lock && !s.ms.c.e.some((u) => u.out || u.seq || u.lr) ? Math.abs(s.ms.e[0].load - s.ms.e[1].load) : 0), 'hi', 15, 45);
  def('PC-SMOKE', 'Exhaust smoke density high', 'ME', (s) => s.me.smoke, 'hi', 60, 10);
  def('PC-FO-PL', 'Fuel oil pressure at the engines low', 'ME', (s) => s.fo.eng.p, 'lo', 5.5, 4, (s) => !s.ms.e.some((e) => e.rpm > 300) && !s.m.fcp1.on && !s.m.fcp2.on);
  def('PC-FO-VH', 'Fuel oil viscosity at the engines high', 'ME', (s) => s.fo.viscMeas, 'hi', 20, 20, (s) => !s.m.fcp1.on && !s.m.fcp2.on);
  def('PC-FO-DT', 'Fuel oil temperature gradient at the engines high (thermal shock)', 'ME', (s) => Math.abs(s.fo.dTdt), 'hi', 2.5, 30, (s) => !s.ms.e.some((e) => e.rpm > 300));
  def('PC-SUMP-RL', 'Main engine LO sump suction at risk at the roll peaks: effective level low - fill up the sump', 'ME', (s) => (s.sk ? Math.min(s.ms.a[0].lvl, s.ms.a[1].lvl) - MA.lo.roll * SK.dg.kRoll * s.sk.rollAmp : 1), 'lo', 0.23, 5);
  def('PC-FO-VL', 'Fuel oil viscosity at the engines low', 'ME', (s) => s.fo.viscMeas, 'lo', 2, 20, (s) => !s.ms.e.some((e) => e.rpm > 300));
  def('PC-BRAKE', 'Shaft brake on, or turning gear of an engine engaged, with the clutch ordered in', 'ME', (s) => (s.ms.g.cl.some((c, i) => c.cmd && (s.v.shBrake || s.ms.c.e[i].tg)) ? 1 : 0), 'on', 1, 1);
}

/** The cause of an action out of the alarm's text: without the engine's name in front and the action behind. */
const cause = (t) => { const c = t.replace(/^ME\d /, '').replace(/ - (SHUT DOWN|LOAD REDUCTION).*$/, ''); return /^[a-z]/.test(c) ? c[0].toUpperCase() + c.slice(1) : c; };

/** What the standing alarms with an action ask of the engines. list: those alarms. The control (msctl.js) carries it out. */
export function stepMsSafety(s, list) {
  const al = s.al, q = { sd: ['', ''], lr: ['', ''] }; let canc = 1;
  for (const a of list) {
    const both = a.act === 'sd' || a.act === 'sld' || a.act === 'sldc', kind = a.act.startsWith('sd') ? 'sd' : 'lr';
    for (const i of both ? [0, 1] : [+a.act.slice(-1) - 1]) if (!q[kind][i]) q[kind][i] = cause(a.text);
    if (a.act === 'sld') canc = 0;
  }
  al.ms = q; al.sdReq = q.sd[0] || q.sd[1]; al.sldReq = q.lr[0] || q.lr[1]; al.sldCancellable = canc;
}
