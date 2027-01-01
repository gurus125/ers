// Alarm and monitoring system. Each alarm: tag, text, group, value function, type, limit, delay,
// inhibit function and safety action ('sd' shut-down, 'sld' slow-down, 'sldc' cancellable slow-down).
const run = (s) => Math.abs(s.me.rpm) > 20;
const bus = (s) => s.el.bus.live;
import { FS } from '../models/fosys.js';
import { FM } from '../models/firemain.js';
import { CC } from '../models/cooling.js';
import { FW } from '../models/feedwater.js';
import { LS } from '../models/losys.js';
import { JW } from '../models/jacket.js';
import { ECS } from '../models/ecs.js';
import { HP } from '../models/hullprot.js';
import { GF, gasInLine } from '../models/gasfuel.js';
import { LB, loadingLimit } from '../models/lngbunker.js';
import { TV, tauC, tauT } from '../models/torsion.js';
import { CK } from '../models/crank.js';
import { CX } from '../models/crankcase.js';
import { ESE, SPACE, drillOverdue } from '../models/ese.js';
import { FLD } from '../models/flooding.js';
import { SL } from '../models/steamline.js';
import { allSelective } from '../models/shortcircuit.js';
import { BM } from '../models/burner.js';
import { SK } from '../models/seakeeping.js';
import { BS } from '../models/bess.js';
import { VM, zoneOf, worst } from '../models/vibration.js';
import { FQ, TANKS, propsOf } from '../models/fuelq.js';
import { EW } from '../models/egcwash.js';
import { OD, waterHead } from '../models/odme.js';
import { ST } from '../models/strength.js';
import { CW, sourceOk } from '../models/cow.js';
import { TA, purged as taPurged } from '../models/tankatm.js';
import { FD, overdueTests as fdOverdue } from '../models/firedet.js';
import { CC as CCY, wearLimit, runInLoadMax, inspectionDue } from '../models/cylcond.js';
import { EP } from '../models/epl.js';
import { HV } from '../models/hvsc.js';
import { bvOverdue } from '../models/boilersurvey.js';
import { PL } from '../models/plume.js';
import { CC as CAMC } from '../models/cctv.js';
import { CH as CHT } from '../models/cargohyd.js';
import { GD, gasDetMax } from '../models/gasdet.js';
import { DGE, dgExhDev } from '../models/electrical.js';
import { DGA } from '../models/dgaux.js';
import { DGF } from '../models/dgfuel.js';
import { MOP, pmaxDeviation, sensorOffset } from '../models/mop.js';
import { ME } from '../models/mainengine.js';
import { CH } from '../models/cargohyd.js';
import { DK } from '../models/deckmach.js';
import { BAL } from '../models/hull.js';
import { FO } from '../models/fuel.js';
import { IGG } from '../models/inertgas.js';
import { INS } from '../models/insul.js';
import { MEC } from '../models/mecontrol.js';
import { AC } from '../models/hvac.js';
import { DW } from '../models/domestic.js';
import { PRV } from '../models/provision.js';
import { SEP } from '../models/separator.js';
import { CMP } from '../models/compressor.js';
import { FWG } from '../models/fwg.js';
import { BLR } from '../models/boiler.js';
import { SG } from '../models/steering.js';
import { BT } from '../models/thruster.js';
import { HPS } from '../models/hps.js';
import { SFT } from '../models/shaft.js';
import { EG } from '../models/economiser.js';
import { OW } from '../models/owsep.js';
import { CA } from '../models/ctlair.js';
import { EMG } from '../models/emgen.js';
import { INC } from '../models/incin.js';
import { STP } from '../models/sewage.js';
import { WM, SECTIONS } from '../models/watermist.js';
import { ERV } from '../models/ervent.js';
const A = [];
const def = (tag, text, grp, fn, type, lim, dly = 2, inh = null, act = '') => A.push({ tag, text, grp, fn, type, lim, dly, inh, act });

// ---- main engine ----
def('ME-LO-PL', 'ME LO inlet pressure low', 'ME', (s) => s.lo.pIn, 'lo', 1.8, 3, (s) => !run(s) && !s.m.lop1.on && !s.m.lop2.on);
def('ME-LO-PSL', 'ME LO inlet pressure low - SLOW DOWN', 'ME', (s) => s.lo.pIn, 'lo', 1.5, 3, (s) => !run(s), 'sld');
def('ME-LO-PLL', 'ME LO inlet pressure low-low - SHUT DOWN', 'ME', (s) => s.lo.pIn, 'lo', 1.2, 2, (s) => !run(s), 'sd');
def('ME-LO-TH', 'ME LO inlet temperature high', 'ME', (s) => s.lo.tIn, 'hi', 55, 5, null, '');
def('ME-LO-THH', 'ME LO inlet temperature high-high - SLOW DOWN', 'ME', (s) => s.lo.tIn, 'hi', 60, 5, (s) => !run(s), 'sldc');
def('ME-LO-FDP', 'ME LO filter differential pressure high', 'ME', (s) => s.lo.dpFilt, 'hi', 0.8, 5);
def('ME-LO-AF', 'ME LO automatic filter: back-flushing too frequent', 'ME', (s) => s.lo.af.rate, 'hi', LS.rateHi, 5);
def('ME-LO-AFF', 'ME LO automatic filter: back-flushing failure', 'ME', (s) => s.lo.af.stuck, 'on', 1, 10);
def('ME-LO-SUMP', 'ME LO sump tank level low', 'ME', (s) => s.lo.sump, 'lo', 9, 5);
def('ME-LO-WAT', 'ME LO water content high', 'ME', (s) => s.lo.water, 'hi', 0.5, 10);
def('ME-THR-TH', 'Thrust bearing temperature high - SLOW DOWN', 'ME', (s) => s.lo.tThrust, 'hi', 75, 5, null, 'sld');
def('ME-THR-THH', 'Thrust bearing temperature high-high - SHUT DOWN', 'ME', (s) => s.lo.tThrust, 'hi', 90, 3, (s) => !run(s), 'sd');
def('ME-BRG-TH', 'Main bearing temperature high', 'ME', (s) => Math.max(...s.lo.brg), 'hi', 75, 5, null, 'sld');
def('ME-ASPR', 'Exhaust valve air spring pressure low - SLOW DOWN', 'ME', (s) => s.air.ca.spring, 'lo', CA.pSpring, 3, (s) => !run(s), 'sld');
def('ME-PMAX-DEV', 'ME firing pressure deviation between cylinders high', 'ME', (s) => pmaxDeviation(s), 'hi', MOP.devAl, 30);
def('ME-PMAX-H', 'ME firing pressure above its limit', 'ME', (s) => (s.me.load > 20 ? Math.max(...s.me.cyl.map((c, i) => c.pmax + sensorOffset(s, i))) : 0), 'hi', ME.pMaxLim + MOP.pmaxHi, 5);
def('ME-ECS-SD', 'ME control system failed (no engine control unit) - SHUT DOWN', 'ME', (s) => (s.ecs && !s.ecs.alive ? 1 : 0), 'on', 1, 0, null, 'sd');
def('ME-ECS-ECU', 'ME control system: engine control unit failed - stand-by unit in control', 'ME', (s) => (s.ecs && !s.ecs.dead && (!s.ecs.ecu[0].ok || !s.ecs.ecu[1].ok) ? 1 : 0), 'on', 1, 0);
def('ME-ECS-CCU', 'ME control system: cylinder control unit failed - its cylinder cut out', 'ME', (s) => (s.ecs && !s.ecs.dead && s.ecs.ccu.some((c) => !c.ok) ? 1 : 0), 'on', 1, 0);
def('ME-ECS-ACU', 'ME control system: auxiliary control unit failed', 'ME', (s) => (s.ecs && !s.ecs.dead && s.ecs.acu.some((c) => !c.ok) ? 1 : 0), 'on', 1, 0);
def('ME-ECS-EICU', 'ME control system: interface unit failed', 'ME', (s) => (s.ecs && !s.ecs.dead && (!s.ecs.eicu[0].ok || !s.ecs.eicu[1].ok) ? 1 : 0), 'on', 1, 0);
def('ME-ECS-BRG', 'ME control system: bridge control not available (both interface units)', 'ME', (s) => (s.ecs && !s.ecs.dead && !s.ecs.bridgeOk ? 1 : 0), 'on', 1, 0);
def('ME-ECS-NET', 'ME control network: one network failed', 'ME', (s) => (s.ecs && !s.ecs.dead && (!s.ecs.net[0].ok || !s.ecs.net[1].ok) ? 1 : 0), 'on', 1, 0);
def('ME-ECS-MOP', 'ME main operating panel failed', 'ME', (s) => (s.ecs && !s.ecs.dead && (!s.ecs.mop[0].ok || !s.ecs.mop[1].ok) ? 1 : 0), 'on', 1, 0);
for (const i of [0, 1]) {
  const k = ['A', 'B'][i], p = (s) => (s.ecs ? s.ecs.ps[i] : null);
  def(`ME-ECS-PS${k}-AC`, `ME control power supply ${k}: AC power failed - UPS on battery`, 'ME', (s) => (p(s) && p(s).onBatt ? 1 : 0), 'on', 1, 2);
  def(`ME-ECS-PS${k}-BATT`, `ME control power supply ${k}: batteries not available (fuse)`, 'ME', (s) => (p(s) && !p(s).batt ? 1 : 0), 'on', 1, 0);
  def(`ME-ECS-PS${k}-LOW`, `ME control power supply ${k}: battery low`, 'ME', (s) => (p(s) ? p(s).soc : 1), 'lo', ECS.socLow, 5, (s) => !p(s) || !p(s).onBatt);
  def(`ME-ECS-PS${k}-OUT`, `ME control power supply ${k}: 24 V output failed`, 'ME', (s) => (p(s) && !p(s).out ? 1 : 0), 'on', 1, 0);
}
def('ME-OMD', 'Crankcase oil mist concentration high - SLOW DOWN', 'ME', (s) => s.lo.mist, 'hi', 0.8, 3, null, 'sld');
def('ME-CCX', 'Crankcase explosion: relief valve lifted - SHUT DOWN', 'ME', (s) => s.lo.ccx, 'on', 1, 0, null, 'sd');
def('ME-OMD-F', 'Oil mist detector failure', 'ME', (s) => (s.lo.omOk === 0 ? 1 : 0), 'on', 1, 5);
def('ME-JW-TH', 'ME jacket CW outlet temperature high', 'ME', (s) => s.ht.tOut, 'hi', 90, 5);
def('ME-JW-THH', 'ME jacket CW outlet temp high-high - SLOW DOWN', 'ME', (s) => s.ht.tOut, 'hi', 95, 5, (s) => !run(s), 'sldc');
def('ME-JW-PL', 'ME jacket CW inlet pressure low', 'ME', (s) => s.ht.p, 'lo', 1.8, 4, (s) => !run(s) && !s.m.jwp1.on && !s.m.jwp2.on, 'sldc');
def('ME-JW-TL', 'ME jacket CW temperature low (engine not preheated)', 'ME', (s) => s.ht.tOut, 'lo', 45, 30, (s) => !bus(s) || s.mec.tgEngaged);
def('ME-JW-EXP', 'JCW expansion tank level low', 'ME', (s) => s.ht.exp, 'lo', 0.3, 5);
def('ME-JW-EXPH', 'JCW expansion tank level high', 'ME', (s) => s.ht.exp, 'hi', 0.95, 10);
def('ME-JW-GAS', 'JCW deaerating tank: gas in the cooling water', 'ME', (s) => s.ht.gasOut, 'hi', JW.gasAl, 20);
def('ME-PCO-TH', 'Piston cooling oil outlet temperature high - SLOW DOWN', 'ME', (s) => Math.max(...s.me.cyl.map((c) => c.tPco)), 'hi', 70, 5, (s) => !run(s), 'sldc');
def('ME-PCO-NF', 'Piston cooling oil non-flow - SLOW DOWN', 'ME', (s) => Math.min(...s.me.cyl.map((c) => c.pcFlow || 0)), 'lo', 1.2, 4, (s) => !run(s), 'sld');
def('ME-EXH-TH', 'Cylinder exhaust gas temperature high - SLOW DOWN', 'ME', (s) => Math.max(...s.me.cyl.map((c) => c.texh)), 'hi', 470, 8, null, 'sldc');
// a cylinder whose fuel has been cut out on purpose is taken out of the mean and of the comparison (the simulator's own arrangement)
const meExhDev = (s) => { const t = s.me.cyl.filter((c, i) => !c.cut && !(s.ecs && s.ecs.ccu[i].warm > 0)).map((c) => c.texh); if (t.length < 2) return 0; const a = t.reduce((x, y) => x + y, 0) / t.length; return Math.max(...t.map((x) => Math.abs(x - a))); };
def('ME-EXH-DEV', 'Cylinder exhaust gas temperature deviation high', 'ME', meExhDev, 'hi', 50, 15, (s) => s.me.load < 25);
def('ME-EXH-DEVH', 'Cylinder exhaust gas temperature deviation high-high - SLOW DOWN', 'ME', meExhDev, 'hi', 70, 15, (s) => s.me.load < 25, 'sldc');
def('ME-TC-TIN', 'Turbocharger exhaust inlet temperature high', 'ME', (s) => s.me.tExh, 'hi', 500, 8);
def('ME-TC-TINH', 'Turbocharger exhaust inlet temperature high-high - SLOW DOWN', 'ME', (s) => s.me.tExh, 'hi', 530, 8, (s) => !run(s), 'sldc');
def('ME-SCAV-TH', 'Scavenge air temperature high', 'ME', (s) => s.me.tScav, 'hi', 60, 10, (s) => !run(s));
def('ME-SCAV-THH', 'Scavenge air temperature high-high - SLOW DOWN', 'ME', (s) => s.me.tScav, 'hi', 70, 10, (s) => !run(s), 'sldc');
def('ME-WMC', 'Water mist catcher water level high', 'ME', (s) => s.me.wmc || 0, 'hi', 0.6, 10);
def('ME-SCAV-FIRE', 'Scavenge box fire detected - SLOW DOWN', 'ME', (s) => Math.max(...s.me.cyl.map((c) => c.tScav)), 'hi', 110, 5, null, 'sld');
def('ME-LINER-TH', 'Cylinder liner temperature high', 'ME', (s) => Math.max(...s.me.cyl.map((c) => c.tLiner)), 'hi', 215, 10);
def('ME-CYL-LO', 'Cylinder lubricator non-flow - SLOW DOWN', 'ME', (s) => s.lo.cylFlow, 'lo', 0.00005, 20, (s) => !run(s), 'sldc');
def('ME-CYL-TK', 'Cylinder oil service tank 1 (BN 100) level low', 'ME', (s) => s.lo.cylTank, 'lo', 0.25, 5);
def('ME-CYL-TK2', 'Cylinder oil service tank 2 (BN 40) level low', 'ME', (s) => s.lo.cylTank2, 'lo', 0.25, 5);
def('ME-TC-LO', 'Turbocharger LO outlet temperature high', 'ME', (s) => s.lo.tTc, 'hi', 85, 5);
def('ME-TC-LOH', 'Turbocharger LO outlet temperature high-high - SLOW DOWN', 'ME', (s) => s.lo.tTc, 'hi', 95, 5, (s) => !run(s), 'sldc');
def('ME-TC-OVS', 'Turbocharger speed high', 'ME', (s) => s.me.tcRpm, 'hi', 15900, 5);
def('ME-TC-OVSS', 'Turbocharger overspeed - SLOW DOWN', 'ME', (s) => s.me.tcRpm, 'hi', 16300, 3, null, 'sld');
def('ME-EGB', 'Exhaust gas bypass valve: position deviates from the order', 'ME', (s) => Math.abs((s.me.egb || 0) - (s.me.egbCmd || 0)), 'hi', 0.3, 30, (s) => !run(s));
def('ME-TC-SURGE', 'Turbocharger surging', 'ME', (s) => s.me.surge, 'on', 1, 3);
def('ME-SMOKE', 'ME exhaust smoke density high', 'ME', (s) => s.me.smoke, 'hi', 60, 10);
def('ME-FO-PL', 'ME fuel oil inlet pressure low', 'ME', (s) => s.fo.eng.p, 'lo', 5.5, 4, (s) => !run(s) && !s.m.fcp1.on && !s.m.fcp2.on);
def('ME-FO-VH', 'ME fuel oil viscosity high', 'ME', (s) => s.fo.viscMeas, 'hi', 20, 20, (s) => !s.m.fcp1.on && !s.m.fcp2.on);
def('ME-FO-VL', 'ME fuel oil viscosity low', 'ME', (s) => s.fo.viscMeas, 'lo', 2.0, 20, (s) => !run(s));
def('ME-FO-DT', 'ME fuel oil temperature gradient high (thermal shock)', 'ME', (s) => Math.abs(s.fo.dTdt), 'hi', 2.5, 30, (s) => !run(s));
def('ME-OVSP', 'ME overspeed - SHUT DOWN', 'ME', (s) => Math.abs(s.me.rpm), 'hi', 131, 0, null, '');
def('ME-SD', 'ME SHUT DOWN ACTIVE', 'ME', (s) => s.mec.sd, 'on', 1, 0);
def('ME-SLD', 'ME SLOW DOWN ACTIVE', 'ME', (s) => s.mec.sld, 'on', 1, 0);
def('ME-SLD-REQ', 'ME slow down pre-warning', 'ME', (s) => (s.mec.sldT > 0 && !s.mec.sld ? 1 : 0), 'on', 1, 0);
def('ME-STARTFAIL', 'ME start failure', 'ME', (s) => s.mec.startFail, 'on', 1, 0);
def('ME-SLOWFAIL', 'ME slow turning failure', 'ME', (s) => s.mec.slowFail, 'on', 1, 0);
def('ME-RC-FAIL', 'ME remote control system failure - local control only', 'ME', (s) => s.mec.rcDead, 'on', 1, 2);
def('ME-GOV-LIM', 'ME governor fuel limiter active', 'ME', (s) => s.mec.limScav || s.mec.limTq, 'on', 1, 30);
// hydraulic power supply of the electronically controlled engine (hps.js)
def('ME-HPS-PL', 'ME hydraulic oil pressure low', 'ME', (s) => s.hps.p, 'lo', HPS.pLow, 3, (s) => !run(s));
def('ME-HPS-PLL', 'ME hydraulic oil pressure low-low - SHUT DOWN', 'ME', (s) => s.hps.p, 'lo', HPS.pLL, 3, (s) => !run(s), 'sd');
def('ME-HPS-PH', 'ME hydraulic oil pressure high', 'ME', (s) => s.hps.p, 'hi', HPS.pHigh, 3);
def('ME-HPS-DEV', 'ME hydraulic oil pressure below the set point', 'ME', (s) => s.hps.set - s.hps.p, 'hi', 25, 15, (s) => !run(s));
def('ME-HPS-LIM', 'ME load limited by the hydraulic power supply', 'ME', (s) => s.hps.limOn, 'on', 1, 5, (s) => !run(s));
def('ME-HPS-PMP', 'ME hydraulic main pump failure (swash plate does not follow)', 'ME', (s) => s.hps.dev, 'hi', 0.3, 5, (s) => !run(s));
def('ME-HPS-FLUC', 'ME hydraulic oil pressure fluctuating (accumulators)', 'ME', (s) => s.hps.rip, 'hi', HPS.ripHigh, 20, (s) => !run(s));
def('ME-HPS-LEAK', 'Leakage from hydraulic cylinder unit (high-pressure pipe)', 'ME', (s) => s.hps.qLeak, 'hi', HPS.leakAl, 5);
def('ME-HPS-FLT', 'ME hydraulic oil filter differential pressure high', 'ME', (s) => s.hps.dpFlt, 'hi', HPS.fltHigh, 5);
def('ME-HPS-NR', 'ME hydraulic power supply not ready: no start-up pressure', 'ME', (s) => (s.hps.p < HPS.pReady - 10 && !s.mec.tgEngaged && s.lo.pIn > 1.2 && s.mec.state === 'stop' ? 1 : 0), 'on', 1, 30, (s) => !s.el.wasLive);
def('ME-TELEG', 'Engine telegraph - order not acknowledged', 'ME', (s) => s.mec.tgMismatch, 'on', 1, 15);
def('ME-WRONGWAY', 'WRONG WAY - engine or levers opposite to the telegraph order', 'ME', (s) => s.mec.wrongWay, 'on', 1, 1);
def('ME-BARRED', 'ME running in the barred speed range 52-60 rpm (torsional vibration)', 'ME', (s) => (Math.abs(s.me.rpm) > MEC.barLo + 0.5 && Math.abs(s.me.rpm) < MEC.barHi - 0.5 && s.me.idx > 3 ? 1 : 0), 'on', 1, 30);
def('ME-BLW', 'Auxiliary blower failure', 'ME', (s) => (s.m.blw1.trip || s.m.blw2.trip ? 1 : 0), 'on', 1, 1);
def('ME-STERN-TH', 'Stern tube aft bearing temperature high', 'ME', (s) => s.lo.tStern, 'hi', 65, 10, null, 'sldc');
def('ME-STERN-TK', 'Stern tube LO gravity tank level low', 'ME', (s) => s.lo.stTank, 'lo', 0.3, 5);
def('ST-TK-H', 'Stern tube LO gravity tank level high (water entering at the aft seal?)', 'ME', (s) => s.lo.stTank, 'hi', 0.9, 30);
def('ST-DP-L', 'Stern tube oil pressure not above the sea pressure at the aft seal', 'ME', (s) => s.sft.dp, 'lo', SFT.dpLow, 60);
def('ST-DP-H', 'Stern tube oil pressure far above the sea pressure (gravity tank for this draught?)', 'ME', (s) => s.sft.dp, 'hi', SFT.dpHigh, 60, (s) => !run(s));
def('ST-FWD-TH', 'Stern tube forward bearing temperature high', 'ME', (s) => s.sft.tFwd, 'hi', 65, 10);
def('ST-FWD-TK', 'Stern tube forward seal tank level low', 'ME', (s) => s.sft.fwdTk, 'lo', 0.3, 10);
def('IB-TH', 'Intermediate shaft bearing temperature high', 'ME', (s) => s.sft.tIb, 'hi', 60, 10);
def('IB-THH', 'Intermediate shaft bearing temperature high-high - SLOW DOWN', 'ME', (s) => s.sft.tIb, 'hi', 75, 5, null, 'sldc');
def('IB-LVL', 'Intermediate shaft bearing oil level low', 'ME', (s) => s.sft.ibLvl, 'lo', 0.4, 10);
def('SH-EARTH', 'Shaft earthing device: potential between shaft and hull high', 'ME', (s) => s.sft.mV, 'hi', SFT.mvAlarm, 60);
// ---- cooling ----
def('SW-PL', 'Sea water cooling pressure low', 'COOL', (s) => s.sw.p, 'lo', 1.0, 4, (s) => !bus(s));
def('SW-STR', 'Sea chest strainer differential pressure high', 'COOL', (s) => s.sw.dpStr, 'hi', 0.5, 5);
def('LT-TH', 'LT cooling fresh water temperature high', 'COOL', (s) => s.lt.tSup, 'hi', 42, 10);
def('LT-PL', 'LT cooling fresh water pressure low', 'COOL', (s) => s.lt.p, 'lo', 1.4, 4, (s) => !bus(s));
def('CC-SW-TH', 'Central cooler sea water outlet temperature high', 'COOL', (s) => Math.max(s.sw.c[0].q > 5 ? s.sw.c[0].tSw : 0, s.sw.c[1].q > 5 ? s.sw.c[1].tSw : 0), 'hi', CC.tOutHigh, 30);
def('LT-TCV', 'LT temperature control valve: position differs from the controller output', 'COOL', (s) => (s.lt.hand || s.lt.flow < 20 || !s.ctl.ltT.auto ? 0 : Math.abs(s.lt.x - s.ctl.ltT.out)), 'hi', 0.15, 60);
def('LT-EXP', 'LT expansion tank level low', 'COOL', (s) => s.lt.exp, 'lo', 0.3, 5);
// ---- fuel ----
def('FO-SERV-L', 'HFO service tank level low', 'FUEL', (s) => s.fo.serv.vol, 'lo', 10, 5);
def('FO-SERV-TL', 'HFO service tank temperature low', 'FUEL', (s) => s.fo.serv.t, 'lo', 75, 30, (s) => s.fo.sel > 0.5);
def('FO-SETT-L', 'HFO settling tank level low', 'FUEL', (s) => s.fo.sett.vol, 'lo', 14, 5);
def('FO-SETT-H', 'HFO settling tank level high', 'FUEL', (s) => s.fo.sett.vol, 'hi', 57, 5);
def('FO-DO-L', 'MDO service tank level low', 'FUEL', (s) => s.fo.doServ.vol, 'lo', 4, 5);
def('FO-OVF', 'FO overflow tank level high', 'FUEL', (s) => s.fo.ovf, 'hi', 8, 5);
def('FO-SLUDGE', 'Sludge tank level high', 'FUEL', (s) => s.fo.sludge, 'hi', 8.5, 5);
def('SEW-LH', 'Sewage treatment plant level high', 'AUX', (s) => s.wst.sew, 'hi', 3.6, 10);
def('SEW-AIR', 'Sewage treatment plant aeration failure', 'AUX', (s) => (s.wst.airT > 120 ? 1 : 0), 'on', 1, 0, (s) => !s.el.bus.live);
def('SEW-BLOW-PH', 'Sewage treatment plant blower pressure high', 'AUX', (s) => s.wst.stp.pBlow, 'hi', 0.42, 30);
def('SEW-CL-LL', 'Sewage treatment plant dosing tank level low', 'AUX', (s) => s.wst.stp.clTank, 'lo', STP.clLow, 30);
def('SEW-HOLD-LH', 'Sewage holding tank level high', 'AUX', (s) => s.wst.stp.hold, 'hi', STP.holdHi, 10);
def('INC-TRIP', 'Incinerator tripped', 'AUX', (s) => (s.wst.inc.trip ? 1 : 0), 'on', 1, 0);
def('INC-FLUE-TH', 'Incinerator flue gas temperature high', 'AUX', (s) => s.wst.inc.tFlue, 'hi', INC.tFlueAl, 5);
def('INC-FUR-TL', 'Incinerator furnace temperature low with sludge burning', 'AUX', (s) => s.wst.inc.tFur, 'lo', 800, 240, (s) => !(s.wst.inc.rate > 0));
def('INC-PF', 'Incinerator furnace draught low', 'AUX', (s) => s.wst.inc.pF, 'hi', INC.pFAl, 10, (s) => s.wst.inc.ph !== 'fire');
def('INC-WO-TH', 'Incinerator waste oil tank temperature high', 'AUX', (s) => s.wst.inc.wo.t, 'hi', 98, 10);
def('INC-WO-TL', 'Incinerator waste oil temperature low for burning', 'AUX', (s) => s.wst.inc.wo.t, 'lo', 70, 20, (s) => !(s.wst.inc.rate > 0));
def('INC-WO-LL', 'Incinerator waste oil tank level low', 'AUX', (s) => s.wst.inc.wo.vol, 'lo', 0.08, 10);
def('INC-WO-LH', 'Incinerator waste oil tank level high', 'AUX', (s) => s.wst.inc.wo.vol, 'hi', 0.95, 10);
def('FO-FILT', 'FO automatic filter differential pressure high', 'FUEL', (s) => s.fo.dpFilt, 'hi', 0.9, 5);
def('FO-SUP-PL', 'FO supply pressure low (venting box)', 'FUEL', (s) => s.fo.pSup, 'lo', 3.0, 5, (s) => !s.m.fsp1.on && !s.m.fsp2.on);
def('FO-MIX-GAS', 'FO venting box: gas (level low)', 'FUEL', (s) => s.fo.sys.gas / FS.vBox, 'hi', FS.gasAl, 10);
def('FO-FINE-DP', 'FO fine filter differential pressure high', 'FUEL', (s) => s.fo.sys.dpFine, 'hi', 0.8, 5);
def('FO-WATER', 'Water in fuel oil detected', 'FUEL', (s) => s.fo.eng.water * 100, 'hi', 1.0, 10);
def('FO-PUR1', 'No.1 HFO purifier abnormal (oil leaking / no seal)', 'FUEL', (s) => (s.fo.pur[0].ok === 2 ? 1 : 0), 'on', 1, 10);
def('FO-PUR2', 'No.2 HFO purifier abnormal (oil leaking / no seal)', 'FUEL', (s) => (s.fo.pur[1].ok === 2 ? 1 : 0), 'on', 1, 10);
def('FO-PUR1-TL', 'No.1 HFO purifier feed temperature low', 'FUEL', (s) => (s.fo.pur[0].ph === 'sep' ? s.fo.pur[0].tFeed : 99), 'lo', SEP.tLo, 120);
def('FO-PUR1-VIB', 'No.1 HFO purifier vibration high', 'FUEL', (s) => s.fo.pur[0].vib, 'hi', SEP.vibAl, 30);
def('FO-PUR1-N', 'No.1 HFO purifier bowl speed low', 'FUEL', (s) => (s.m.hpur1.on && s.fo.pur[0].t > 2 * SEP.tUp && s.fo.pur[0].n < 0.95 ? 1 : 0), 'on', 1, 30);
def('FO-PUR2-TL', 'No.2 HFO purifier feed temperature low', 'FUEL', (s) => (s.fo.pur[1].ph === 'sep' ? s.fo.pur[1].tFeed : 99), 'lo', SEP.tLo, 120);
def('FO-PUR2-VIB', 'No.2 HFO purifier vibration high', 'FUEL', (s) => s.fo.pur[1].vib, 'hi', SEP.vibAl, 30);
def('FO-PUR2-N', 'No.2 HFO purifier bowl speed low', 'FUEL', (s) => (s.m.hpur2.on && s.fo.pur[1].t > 2 * SEP.tUp && s.fo.pur[1].n < 0.95 ? 1 : 0), 'on', 1, 30);
// ---- air ----
def('AIR-ST-L', 'Starting air pressure low', 'AIR', (s) => s.air.pMain, 'lo', 15, 3);
def('AIR-CTL-L', 'Control air pressure low', 'AIR', (s) => s.air.pCtl, 'lo', 5.5, 3);
def('AIR-CTL-H', 'Control air pressure high', 'AIR', (s) => s.air.pCtl, 'hi', CA.hiAl, 10);
def('AIR-CTL-DP', 'Control air filter differential pressure high', 'AIR', (s) => s.air.ca.dpF, 'hi', CA.dpAl, 30);
def('AIR-CTL-RV', 'Control air on the stand-by reducing valve', 'AIR', (s) => (s.air.ca.rv === 2 && s.air.pCtl < CA.set2 + 0.2 ? 1 : 0), 'on', 1, 20);
def('AIR-SV', 'Air receiver safety valve lifting', 'AIR', (s) => s.air.sv, 'on', 1, 1);
def('AIR-C1-T', 'No.1 air compressor air temperature high (second stage)', 'AIR', (s) => s.air.c[0].tHp, 'hi', CMP.tAl, 5);
def('AIR-C1-LO', 'No.1 air compressor lubricating oil pressure low', 'AIR', (s) => (s.m.mac1.on && s.air.c[0].tOn > 15 ? s.air.c[0].pLo : 9), 'lo', CMP.pLoAl, 3);
def('AIR-C1-TRIP', 'No.1 air compressor tripped', 'AIR', (s) => (s.air.c[0].trip ? 1 : 0), 'on', 1, 1);
def('AIR-C1-RUN', 'No.1 air compressor running long (stop pressure not reached)', 'AIR', (s) => (s.air.c[0].tOn > CMP.tLong ? 1 : 0), 'on', 1, 5);
def('AIR-C2-T', 'No.2 air compressor air temperature high (second stage)', 'AIR', (s) => s.air.c[1].tHp, 'hi', CMP.tAl, 5);
def('AIR-C2-LO', 'No.2 air compressor lubricating oil pressure low', 'AIR', (s) => (s.m.mac2.on && s.air.c[1].tOn > 15 ? s.air.c[1].pLo : 9), 'lo', CMP.pLoAl, 3);
def('AIR-C2-TRIP', 'No.2 air compressor tripped', 'AIR', (s) => (s.air.c[1].trip ? 1 : 0), 'on', 1, 1);
def('AIR-C2-RUN', 'No.2 air compressor running long (stop pressure not reached)', 'AIR', (s) => (s.air.c[1].tOn > CMP.tLong ? 1 : 0), 'on', 1, 5);
def('AIR-CTL-DEW', 'Control air dew point high (drier)', 'AIR', (s) => (s.air.pCtl > 1 ? s.air.dew : 0), 'hi', CMP.dewAl, 60);
// ---- electrical ----
def('EL-BLACKOUT', 'BLACK-OUT - main switchboard dead', 'ELEC', (s) => (s.el.bus.live ? 0 : 1), 'on', 1, 0, (s) => !s.el.wasLive);
def('EL-FL', 'Main bus frequency low', 'ELEC', (s) => s.el.bus.f, 'lo', 58, 3, (s) => !bus(s));
def('EL-FH', 'Main bus frequency high', 'ELEC', (s) => s.el.bus.f, 'hi', 62, 3, (s) => !bus(s));
def('EL-VL', 'Main bus voltage low', 'ELEC', (s) => s.el.bus.v * 450, 'lo', 425, 3, (s) => !bus(s));
def('EL-VH', 'Main bus voltage high', 'ELEC', (s) => s.el.bus.v * 450, 'hi', 475, 3, (s) => !bus(s));
def('EL-LOAD', 'Generator load high', 'ELEC', (s) => (s.el.bus.cap ? (s.el.bus.p / s.el.bus.cap) * 100 : 0), 'hi', 90, 5);
def('EL-PREF', 'Preferential trip - non-essential consumers tripped', 'ELEC', (s) => (s.el.ne1 && s.el.ne2 ? 0 : 1), 'on', 1, 0);
def('PMS-HC', 'Heavy consumer start request waiting for power', 'ELEC', (s) => (s.m.chp1.hcw || s.m.chp2.hcw || s.m.bt.hcw ? 1 : 0), 'on', 1, 60);
def('PMS-BTLIM', 'PMS: bow thruster load limitation not available', 'ELEC', (s) => (s.m.bt.on && s.bt && !s.bt.pmsOk ? 1 : 0), 'on', 1, 5);
def('BT-LIM', 'Bow thruster pitch limited by the power management', 'ELEC', (s) => (s.bt ? s.bt.limOn : 0), 'on', 1, 10);
def('BT-HYD', 'Bow thruster pitch hydraulic pressure low', 'AUX', (s) => (s.bt ? s.bt.hyd : 99), 'lo', BT.pHydLow, 5, (s) => !s.m.bt.on && !s.m.btp.on);
def('BT-TW', 'Bow thruster motor winding temperature high', 'ELEC', (s) => (s.bt ? s.bt.tw : 0), 'hi', BT.twAl, 10);
def('EL-EDG', 'Emergency generator running', 'ELEC', (s) => (s.el.edg.phase === 'run' ? 1 : 0), 'on', 1, 0);
def('EL-EDG-FAIL', 'Emergency generator start failure', 'ELEC', (s) => s.el.edg.fail, 'on', 1, 0);
def('EL-EDG-BATT', 'Emergency generator starting battery voltage low', 'ELEC', (s) => s.el.edg.vb, 'lo', EMG.battAl, 10);
def('EL-EDG-CHG', 'Emergency generator battery charger failure', 'ELEC', (s) => (s.f.edg_charger ? 1 : 0), 'on', 1, 5);
def('EL-EDG-LO', 'Emergency generator lubricating oil pressure low', 'ELEC', (s) => s.el.edg.pLo, 'lo', EMG.loAl, 4, (s) => !(s.el.edg.phase === 'run' && s.el.edg.n > 0.8 * EMG.nRated));
def('EL-EDG-TW', 'Emergency generator cooling water temperature high', 'ELEC', (s) => s.el.edg.tw, 'hi', EMG.twAl, 3);
def('EL-EDG-ROOM', 'Emergency generator room temperature high', 'ELEC', (s) => s.el.edg.tRoom, 'hi', 55, 10);
def('EL-EDG-FUEL', 'Emergency generator fuel tank level low', 'ELEC', (s) => s.el.edg.fuel, 'lo', EMG.fuelAl, 10);
def('EL-EDG-NV', 'Emergency generator running without voltage', 'ELEC', (s) => (s.el.edg.phase === 'run' && s.el.edg.n > 0.95 * EMG.nRated && !s.el.edg.ready ? 1 : 0), 'on', 1, 10);
def('EL-24V', '24 V DC battery voltage low', 'ELEC', (s) => s.el.v24, 'lo', INS.vLow, 5);
def('DGF-LEAK-LH', 'Generator clean leak fuel tank level high', 'ELEC', (s) => (s.dgf ? s.dgf.leakTank * 100 : 20), 'hi', 80, 10);
def('EL-CHG', '24 V DC battery charger failure - battery discharging', 'ELEC', (s) => (s.el.esb.live && s.el.iChg <= 0 ? 1 : 0), 'on', 1, 10);
def('EL-EF450', '450 V system insulation low - earth fault', 'ELEC', (s) => s.ins.r450, 'lo', INS.alarm, 5, (s) => !bus(s));
def('EL-EF220', '220 V system insulation low - earth fault', 'ELEC', (s) => s.ins.r220, 'lo', INS.alarm, 5, (s) => !bus(s) || s.el.fb.light === 0);
def('EL-EF24', '24 V DC system earth fault', 'ELEC', (s) => s.ins.r24, 'lo', INS.alarm24, 5);
for (let i = 0; i < 3; i++) {
  const g = (s) => s.el.gen[i];
  def(`DG${i + 1}-TRIP`, `DG${i + 1} tripped`, 'ELEC', (s) => (g(s).trip ? 1 : 0), 'on', 1, 0);
  // set points published by the maker of an auxiliary engine of this size (DGE in js/models/electrical.js)
  def(`DG${i + 1}-LO-PL`, `DG${i + 1} LO pressure low`, 'ELEC', (s) => g(s).pLo, 'lo', DGE.loAl, 3, (s) => g(s).n < 0.8);
  def(`DG${i + 1}-LO-TH`, `DG${i + 1} LO temperature high`, 'ELEC', (s) => g(s).tLo, 'hi', DGE.loTAl, 5);
  def(`DG${i + 1}-HT-TH`, `DG${i + 1} HT cooling water temperature high`, 'ELEC', (s) => g(s).tHt, 'hi', DGE.htAl, 3);
  def(`DG${i + 1}-EXH-TH`, `DG${i + 1} exhaust gas temperature after cylinders high`, 'ELEC', (s) => g(s).tExh, 'hi', DGE.exhAl, 5);
  // difference from the average; the wider limit below an average of 200 degC is taken off the reading so that one limit serves
  def(`DG${i + 1}-EXH-DEV`, `DG${i + 1} exhaust gas temperature deviation of a cylinder`, 'ELEC', (s) => { const d = dgExhDev(g(s)); return d.dev - (d.lim - DGE.exhDev); }, 'hi', DGE.exhDev, DGE.exhDevDly, (s) => g(s).n < 0.8 || (g(s).runT || 0) < DGE.exhDevStart - DGE.exhDevDly);
  def(`DG${i + 1}-CA-TH`, `DG${i + 1} charge air temperature high`, 'ELEC', (s) => g(s).tCa ?? 0, 'hi', DGE.tCaAl, 10);
  def(`DG${i + 1}-OC`, `DG${i + 1} overcurrent`, 'ELEC', (s) => g(s).i, 'hi', 1443, 3);
  // auxiliaries of the engine (dgaux.js): filter, sump, pre-lubrication and preheating of the stand-by set, expansion tank, oil mist, fuel leakage
  const x = (s) => (s.dga ? s.dga.g[i] : null), stby = (s) => g(s).phase === 'stop' && !!s.el.bus.live && g(s).mode === 'auto' && !g(s).loc && !g(s).iso;
  def(`DG${i + 1}-LO-DP`, `DG${i + 1} LO filter differential pressure high`, 'ELEC', (s) => (x(s) ? x(s).dp : 0), 'hi', DGA.filt.dpAl, 10);
  def(`DG${i + 1}-LO-LL`, `DG${i + 1} LO sump level low`, 'ELEC', (s) => (x(s) ? x(s).sump * 100 : 80), 'lo', DGA.sumpLo * 100, 30);
  def(`DG${i + 1}-LO-LH`, `DG${i + 1} LO sump level high`, 'ELEC', (s) => (x(s) ? x(s).sump * 100 : 80), 'hi', DGA.sumpHi * 100, 30);
  def(`DG${i + 1}-PL-PL`, `DG${i + 1} pre-lubrication pressure low - stand-by set`, 'ELEC', (s) => g(s).pLo, 'lo', 0.3, 60, (s) => !(stby(s) && !!g(s).pl));
  def(`DG${i + 1}-HT-TL`, `DG${i + 1} cooling water temperature low - stand-by set not preheated`, 'ELEC', (s) => g(s).tHt, 'lo', DGA.ht.stbyLow, 300, (s) => !stby(s) || !!(x(s) && x(s).ht.warming));   // held back while the preheater is warming the set
  def(`DG${i + 1}-EXP-LL`, `DG${i + 1} cooling water expansion tank level low`, 'ELEC', (s) => (x(s) ? x(s).ht.exp * 100 : 70), 'lo', DGA.exp.lo * 100, 10);
  def(`DG${i + 1}-OMD`, `DG${i + 1} crankcase oil mist high - SHUT DOWN`, 'ELEC', (s) => (x(s) ? x(s).mist : 0), 'hi', DGA.mist.al, 0);
  def(`DG${i + 1}-FUEL-LK`, `DG${i + 1} fuel leakage - leak-off tank of the injection pipes`, 'ELEC', (s) => (x(s) ? x(s).leak : 0), 'hi', DGA.leak.al, 2);
  // fuel at the engine, nozzle cooling, turbocharger, main bearings (dgfuel.js); published set points
  const y = (s) => (s.dgf ? s.dgf.g[i] : null), off = (s) => g(s).n < 0.8;
  def(`DG${i + 1}-FO-PL`, `DG${i + 1} fuel oil pressure after filter low`, 'ELEC', (s) => (y(s) ? y(s).pFo : 6), 'lo', DGF.fo.pAl, 10, off);
  def(`DG${i + 1}-FO-DP`, `DG${i + 1} fuel filter differential pressure high`, 'ELEC', (s) => (y(s) ? y(s).dp : 0), 'hi', DGF.fo.dpAl, 10);
  def(`DG${i + 1}-NZ-PL`, `DG${i + 1} nozzle cooling oil pressure low`, 'ELEC', (s) => (y(s) ? y(s).nz.p : 4), 'lo', DGF.nz.pAl, 10, off);
  def(`DG${i + 1}-TC-PL`, `DG${i + 1} turbocharger lubricating oil pressure low`, 'ELEC', (s) => (y(s) ? y(s).tc.p : 2), 'lo', DGF.tc.pAl, 5, off);
  def(`DG${i + 1}-TC-TH`, `DG${i + 1} turbocharger bearing temperature high`, 'ELEC', (s) => (y(s) ? y(s).tc.tBrg : 0), 'hi', DGF.tc.tBrgAl, 5);
  def(`DG${i + 1}-BRG-TH`, `DG${i + 1} main bearing temperature high`, 'ELEC', (s) => (y(s) ? Math.max(...y(s).brg) : 0), 'hi', DGF.brg.al, 5);
  def(`DG${i + 1}-EXH-TC`, `DG${i + 1} exhaust gas temperature before turbocharger high`, 'ELEC', (s) => (y(s) ? y(s).tc.tIn : 0), 'hi', DGF.exh.al, 5);
}
// ---- steam ----
def('BLR-LL', 'Boiler water level low', 'STEAM', (s) => s.stm.level, 'lo', 30, 5, (s) => s.stm.p < 0.5 && s.stm.brn.state === 'off');
def('BLR-LLL', 'Boiler water level low-low - burner trip', 'STEAM', (s) => (s.f.bv_lwl ? 50 : s.stm.lvl), 'lo', FW.llTrip, 2, (s) => s.stm.p < 0.5 && s.stm.brn.state === 'off');
def('BLR-LH', 'Boiler water level high', 'STEAM', (s) => s.stm.level, 'hi', 82, 5);
def('BLR-PL', 'Steam pressure low', 'STEAM', (s) => s.stm.p, 'lo', 4.5, 20, (s) => !s.v.stmMain);
def('BLR-PH', 'Steam pressure high', 'STEAM', (s) => s.stm.p, 'hi', 8.2, 3);
def('BLR-O2-L', 'Boiler flue gas oxygen low', 'STEAM', (s) => (s.stm.brn.state === 'fire' && s.stm.brn.t > 30 ? s.stm.cmb.o2 : 21), 'lo', BLR.o2Lo, 20);
def('BLR-SMOKE', 'Boiler smoke density high', 'STEAM', (s) => s.stm.cmb.smoke, 'hi', BLR.smokeHi, 15);
def('BLR-UPT-TH', 'Boiler uptake temperature high', 'STEAM', (s) => s.stm.cmb.tStack, 'hi', BLR.stackHi, 30);
def('BLR-FO-TL', 'Boiler fuel temperature at the burner low (residual fuel)', 'STEAM', (s) => (s.fo.blrSel && s.stm.cmb.x < 0.3 && s.stm.brn.state === 'fire' ? s.stm.cmb.tFuel : 999), 'lo', BLR.tFoLo, 30);
def('BLR-TRIP', 'Boiler burner lock-out', 'STEAM', (s) => (s.stm.brn.state === 'lockout' ? 1 : 0), 'on', 1, 0);
def('BLR-HW-L', 'Hotwell level low', 'STEAM', (s) => s.stm.hw.level, 'lo', 0.2, 5);
def('BLR-HW-TH', 'Hotwell temperature high', 'STEAM', (s) => s.stm.hw.t, 'hi', FW.hwTH, 60);
def('BFW-PL', 'Boiler feed water pressure low', 'STEAM', (s) => (s.m.bfw1.on || s.m.bfw2.on ? s.stm.pFw : 99), 'lo', FW.pLow, 3);
def('BLR-SAL', 'Condensate salinity high (salinometer of the hotwell)', 'STEAM', (s) => (s.chem ? s.chem.hw.cl : 0), 'hi', 15, 30);
def('BLR-OIL', 'Oil content in condensate high', 'STEAM', (s) => s.stm.oilCont, 'hi', 10, 5);
def('EGE-TH', 'Exhaust gas economiser outlet temperature high (soot fire)', 'STEAM', (s) => s.stm.tEgeOut, 'hi', 360, 5);
def('EGE-CIRC', 'EGE circulating pumps stopped with ME running', 'STEAM', (s) => (s.m.egc1.on || s.m.egc2.on ? 0 : 1), 'on', 1, 30, (s) => s.me.load < 20);
def('EGE-FLOW', 'EGE circulation low', 'STEAM', (s) => s.stm.ege.flow, 'lo', EG.flowLow, 10, (s) => !(s.m.egc1.on || s.m.egc2.on));
def('EGE-DP', 'Exhaust gas economiser gas side differential pressure high (soot)', 'STEAM', (s) => s.stm.ege.dp, 'hi', EG.dpAl, 30);
// ---- auxiliaries ----
def('FWG-SAL', 'Fresh water generator salinity high', 'AUX', (s) => s.fwg.sal, 'hi', FWG.salSet, 5);
def('FWG-TH', 'Fresh water generator shell temperature high', 'AUX', (s) => (s.v.fwgJw > 0.02 && s.ht.flow > 1 ? s.fwg.tB : 0), 'hi', FWG.tHigh, 60);
def('BLG-FWD', 'Bilge well forward level high', 'AUX', (s) => s.blg.wFwd, 'hi', 1.2, 5);
def('BLG-AFTP', 'Bilge well aft port level high', 'AUX', (s) => s.blg.wAftP, 'hi', 1.2, 5);
def('BLG-AFTS', 'Bilge well aft starboard level high', 'AUX', (s) => (s.f.blg_float ? 0 : s.blg.wAftS), 'hi', 1.2, 5);   // a stuck level switch gives nothing
def('BLGP-AIR', 'Bilge pump: no water, air in the suction', 'AUX', (s) => s.blg.air || 0, 'on', 1, 60, (s) => !s.m.blgp.on);
def('BLGP-VAC', 'Bilge pump suction vacuum high', 'AUX', (s) => s.blg.vac || 0, 'hi', 0.75, 30, (s) => !s.m.blgp.on);
def('BLG-FLOOD', 'ENGINE ROOM FLOODING - water above tank top', 'AUX', (s) => s.blg.flood, 'hi', 1, 2);
def('BLG-HOLD', 'Bilge holding tank level high', 'AUX', (s) => s.blg.hold, 'hi', 21, 5);
def('OWS-15', 'OWS oil content above 15 ppm', 'AUX', (s) => (s.ows.test > 0 && s.m.owsp.on ? Math.max(s.blg.ppm, 30) : s.blg.ppm), 'hi', OW.limit, 3);
def('OWS-OCM', '15 ppm alarm: fault or no sample flow', 'AUX', (s) => (s.m.owsp.on && s.ows.st === 2 ? 1 : 0), 'on', 1, 5);
def('OWS-3W', 'OWS three-way valve to overboard with the 15 ppm alarm active', 'AUX', (s) => (s.m.owsp.on && s.ows.st > 0 && s.ows.tw > 0.5 ? 1 : 0), 'on', 1, 8);
def('OWS-DP', 'OWS coalescer differential pressure high', 'AUX', (s) => s.ows.dp, 'hi', OW.dpAl, 20);
def('SG-FAIL', 'Steering gear - no pump running', 'AUX', (s) => (s.m.sgp1.on || s.m.sgp2.on ? 0 : 1), 'on', 1, 2, (s) => !s.el.wasLive || (s.env.inPort && s.mec.state === 'stop' && s.mec.tgEngaged));
def('SG-OIL', 'Steering gear hydraulic oil tank level low', 'AUX', (s) => s.sg.tank, 'lo', SG.lvlLow, 3);
def('SG-DEV', 'Rudder angle deviation - steering failure', 'AUX', (s) => s.sg.devT, 'hi', 10, 0);
def('SG-ISO', 'Steering gear divided - systems isolated from each other', 'AUX', (s) => (s.sg.iso ? 1 : 0), 'on', 1, 0);
def('SG-RV', 'Steering gear overload - relief valves lifting', 'AUX', (s) => s.sg.ovlT, 'hi', 3, 0);
def('SG-FLT', 'Steering gear return filter differential pressure high', 'AUX', (s) => s.sg.flt, 'hi', SG.fltHigh, 5);
def('SG-OIL-TH', 'Steering gear hydraulic oil temperature high', 'AUX', (s) => s.sg.tOil, 'hi', SG.tHigh, 10);
def('REF-TH', 'Provision meat room temperature high', 'REF', (s) => s.ref.tMeat, 'hi', PRV.thHi, 1200);
def('REF-FISH-TH', 'Provision fish room temperature high', 'REF', (s) => s.ref.tFish, 'hi', PRV.thHi, 1200);
def('REF-VEG-TH', 'Provision vegetable room temperature high', 'REF', (s) => s.ref.tVeg, 'hi', PRV.vegHi, 1200);
def('REF-VEG-TL', 'Provision vegetable room temperature low', 'REF', (s) => s.ref.tVeg, 'lo', PRV.vegLo, 600);
def('REF-HP', 'Provision plant high pressure trip', 'REF', (s) => (s.ref.hpTrip ? 1 : 0), 'on', 1, 0);
def('AC-ROOM-TH', 'Accommodation temperature high', 'AC', (s) => s.ac.tRoom, 'hi', AC.tHi, 300, (s) => !s.el.bus.live);
def('AC-ROOM-TL', 'Accommodation temperature low', 'AC', (s) => s.ac.tRoom, 'lo', AC.tLo, 300, (s) => !s.el.bus.live);
def('AC-RH', 'Accommodation humidity high', 'AC', (s) => s.ac.rh, 'hi', AC.rhHi, 600, (s) => !s.el.bus.live);
def('AC-HP', 'Air conditioning compressor high pressure trip', 'AC', (s) => (s.ac.hpTrip ? 1 : 0), 'on', 1, 0);
def('AC-LP', 'Air conditioning compressor low pressure cut-out', 'AC', (s) => (s.ac.lp ? 1 : 0), 'on', 1, 20, (s) => !s.ac.sw);
def('AC-FLOW', 'Air conditioning supply air flow low', 'AC', (s) => s.ac.mAir, 'lo', 0.5 * AC.mAir, 30, (s) => !s.ac.sw || !s.el.bus.live);
def('AC-FILT', 'Air conditioning air filter pressure drop high', 'AC', (s) => s.ac.dpF, 'hi', AC.dpFAl, 30);
def('FW-HYD-PL', 'Hydrophore pressure low', 'DW', (s) => s.fw.p, 'lo', 3.0, 10, (s) => !s.el.bus.live);
def('FW-HYD-PH', 'Hydrophore pressure high', 'DW', (s) => s.fw.p, 'hi', 6.3, 10);
def('FW-HYD-CYC', 'Hydrophore pump starting too often', 'DW', (s) => s.dw.sph, 'hi', DW.cycAl, 0);
def('FW-HYD-RUN', 'Hydrophore pump running without reaching the cut-out pressure', 'DW', (s) => s.dw.tRun, 'hi', DW.runAl, 0);
def('FW-HYD-SB', 'Stand-by hydrophore pump started', 'DW', (s) => (s.dw.sel && s.dw.sb ? 1 : 0), 'on', 1, 0);
def('FW-TANK-L', 'Fresh water tank level low', 'DW', (s) => s.fw.tank, 'lo', DW.tankLo, 30);
def('FW-UV', 'Fresh water steriliser: UV intensity low', 'DW', (s) => s.dw.uvI, 'lo', DW.uvMin, 30, (s) => !s.el.bus.live || s.fw.p < 1);
def('HW-TL', 'Hot water calorifier temperature low', 'DW', (s) => s.dw.tCal, 'lo', DW.hwLo, 600, (s) => !s.el.bus.live);
def('HW-TH', 'Hot water calorifier temperature high', 'DW', (s) => s.dw.tCal, 'hi', DW.hwHi, 30);
def('HW-RET-TL', 'Hot water return temperature low', 'DW', (s) => s.dw.tLoop, 'lo', DW.retLo, 600, (s) => !s.el.bus.live);
def('FIRE-ER', 'FIRE ALARM - ENGINE ROOM', 'FIRE', (s) => s.fire.detect, 'on', 1, 0);
def('FIRE-FAULT', 'Fire detection system fault (loop open or zone isolated)', 'FIRE', (s) => (s.fire.zones.some((z) => z >= 2) ? 1 : 0), 'on', 1, 5);
def('CO2-CAB', 'CO2 release cabinet open - engine room alarm sounding, ventilation stopped', 'FIRE', (s) => s.fire.cab, 'on', 1, 0);
def('CO2-DIS', 'CO2 DISCHARGED INTO THE ENGINE ROOM', 'FIRE', (s) => (s.fire.used ? 1 : 0), 'on', 1, 0);
def('ER-O2-L', 'Engine room atmosphere: oxygen low - do not enter', 'FIRE', (s) => s.fire.o2, 'lo', 19.5, 10);
def('FM-P-L', 'Fire main pressure low with a fire pump running', 'FIRE', (s) => (s.m.firep.on || s.m.efp.on ? s.fm.pDeck : 99), 'lo', FM.pLow, 45);
def('EFP-SUC', 'Emergency fire pump: no suction or cavitating', 'FIRE', (s) => (s.m.efp.on && (s.fm.prime < 1 || s.fm.cav) ? 1 : 0), 'on', 1, 45);
def('FP-TH', 'Fire pump casing temperature high (running without flow)', 'FIRE', (s) => Math.max(s.fm.tFp, s.fm.tEfp), 'hi', FM.tHigh, 10);
def('WM-REL', 'Local water mist released', 'FIRE', (s) => (s.wm && SECTIONS.some((c) => s.wm.open[c.id] > 0.5) ? 1 : 0), 'on', 1, 0);
def('WM-PRE', 'Local water mist: one detector of a section in alarm (pre-alarm)', 'FIRE', (s) => (s.wm && SECTIONS.some((c) => !!s.wm.flame[c.id] !== (s.fire.zones[c.zone] === 1)) ? 1 : 0), 'on', 1, 2);
def('WM-SV', 'Local water mist: section valve not open after release', 'FIRE', (s) => (s.wm && SECTIONS.some((c) => s.wm.rel[c.id] && s.wm.open[c.id] < 0.1) ? 1 : 0), 'on', 1, 5);
def('WM-PUMP', 'Local water mist: pressure below the start of the main pump, main pump not running', 'FIRE', (s) => (s.wm && s.wm.p < WM.pStart && !s.m.wmp.on ? 1 : 0), 'on', 1, 10);
def('WM-PLO', 'Local water mist: stand-by pressure low', 'FIRE', (s) => (s.wm ? s.wm.p : 99), 'lo', 18, 30, (s) => !!s.wm && (s.wm.test || SECTIONS.some((c) => s.wm.open[c.id] > 0)));
def('WM-JOCK', 'Local water mist: stand-by pump starts often (leakage)', 'FIRE', (s) => (s.wm ? s.wm.starts : 0), 'hi', WM.starts, 5);
def('WM-TANK', 'Local water mist: break tank level low', 'FIRE', (s) => (s.wm ? s.wm.bt : 100), 'lo', 30, 5);
def('WM-MAN', 'Local water mist release in MANUAL with the machinery space unattended', 'FIRE', (s) => (s.watch && s.watch.ums && s.wm && !s.wm.auto ? 1 : 0), 'on', 1, 10);
def('ER-TH', 'Engine room temperature high', 'AUX', (s) => s.env.tER, 'hi', 50, 30);
def('ER-TL', 'Engine room temperature low', 'AUX', (s) => s.env.tER, 'lo', 8, 60, (s) => !s.el.bus.live);
def('ER-DP-L', 'Engine room under-pressure: air drawn in through casing and doors', 'AUX', (s) => s.erv.dp, 'lo', ERV.dpLow, 30, (s) => !s.m.erf1.on && !s.m.erf2.on);
def('ER-DP-H', 'Engine room over-pressure: doors hard to open', 'AUX', (s) => s.erv.dp, 'hi', 130, 30);
def('ERF1-DPF', 'No.1 engine room fan: filter differential pressure high', 'AUX', (s) => s.erv.dpF[0], 'hi', ERV.dpFiltAl, 60);
def('ERF2-DPF', 'No.2 engine room fan: filter differential pressure high', 'AUX', (s) => s.erv.dpF[1], 'hi', ERV.dpFiltAl, 60);
// ---- shaft and turbo generator ----
def('SG-TRIP', 'Shaft generator tripped', 'ELEC', (s) => (s.el.sg.trip ? 1 : 0), 'on', 1, 0);
def('SG-RPM', 'Shaft generator: shaft speed low - prepare diesel generator', 'ELEC', (s) => (s.el.sg.cb && s.me.rpm < 82 ? 1 : 0), 'on', 1, 2);
def('SG-OVL', 'Shaft generator load above converter capacity', 'ELEC', (s) => (s.el.sg.cb && s.el.sg.p > s.el.sg.cap ? 1 : 0), 'on', 1, 3);
def('TG-TRIP', 'Turbo generator tripped', 'ELEC', (s) => (s.el.tg.phase === 'trip' || /Island/.test(s.el.tg.trip) ? 1 : 0), 'on', 1, 0);
def('TG-VAC', 'Turbo generator condenser vacuum low', 'ELEC', (s) => s.el.tg.vac, 'hi', 0.3, 5, (s) => s.el.tg.phase === 'stop' || s.el.tg.phase === 'trip');
// ---- ballast, bunkering, deck machinery ----
def('BAL-HEEL', 'Vessel list above 3 degrees', 'AUX', (s) => Math.abs(s.bal.heel), 'hi', 3, 10);
def('BAL-TKH', 'Ballast tank level high (98 %)', 'AUX', (s) => (BAL.tanks.some((t) => s.bal.t[t.id] > 0.98 * t.cap) && s.bal.dir > 0 ? 1 : 0), 'on', 1, 2);
def('BWTS-UV', 'Ballast water treatment: UV intensity low', 'AUX', (s) => (s.bal.flow > 20 && !s.v.balByp && s.bal.uvi < BAL.uvMin ? 1 : 0), 'on', 1, 5);
def('BWTS-BYP', 'Ballast water treatment plant by-passed', 'AUX', (s) => (s.bal.flow > 20 && s.v.balByp ? 1 : 0), 'on', 1, 2);
def('BWTS-FDP', 'Ballast water filter differential pressure high', 'AUX', (s) => s.bal.dpF, 'hi', 0.7, 5);
def('BWTS-DOSE', 'Ballast water treatment: UV dose below the type-approved dose', 'AUX', (s) => (s.bal.flow > 20 && !s.v.balByp && s.bal.doseM > 0 && s.bal.doseM < 0.95 ? 1 : 0), 'on', 1, 10);
def('BWTS-RDY', 'Ballast water treatment plant not ready: ballast flow held', 'AUX', (s) => ((s.m.bap1.on || s.m.bap2.on) && ((s.v.balSea && s.v.balDis) || (s.v.balSuc && s.v.balOvb)) && !s.v.balByp && !s.bal.ready ? 1 : 0), 'on', 1, 30);
def('BWTS-TEMP', 'Ballast water treatment: UV reactor temperature high', 'AUX', (s) => s.bal.tR, 'hi', BAL.tWarn, 2);
def('BWTS-LAMP', 'Ballast water treatment: UV lamp failure', 'AUX', (s) => (s.m.bwts.on && s.f.bwts_lamp ? 1 : 0), 'on', 1, 5);
def('BWTS-WIPE', 'Ballast water treatment: wiper drive failure', 'AUX', (s) => (s.m.bwts.on && s.f.bwts_wiper ? 1 : 0), 'on', 1, 30);
def('BAL-SUC', 'Ballast pump suction lost (air drawn from a tank): stop the pump', 'AUX', (s) => ((s.m.bap1.on || s.m.bap2.on) && (s.bal.air > 0.3 || s.bal.bound) ? 1 : 0), 'on', 1, 10);
def('BAL-OVF', 'Ballast tank overflowing through its air pipe', 'AUX', (s) => (s.bal.ovfQ > 1 ? 1 : 0), 'on', 1, 3);
def('CH-P-LO', 'Cargo hydraulic ring main pressure low', 'AUX', (s) => (s.chy && (s.m.chp1.on || s.m.chp2.on) && s.chy.qDem > 50 && s.chy.p < CH.pSet - 30 ? 1 : 0), 'on', 1, 10);
def('CH-P-HI', 'Cargo hydraulic ring main pressure high (relief valve)', 'AUX', (s) => (s.chy ? s.chy.p : 0), 'hi', CH.pRelief - 10, 5);
def('CH-TOIL', 'Cargo hydraulic oil temperature high', 'AUX', (s) => (s.chy ? s.chy.tOil : 0), 'hi', CH.tAlarm, 5);
def('CH-LVL', 'Cargo hydraulic oil tank level low', 'AUX', (s) => (s.chy && s.chy.lvl < CH.lvlAlarm ? 1 : 0), 'on', 1, 5);
def('CH-FDP', 'Cargo hydraulic return filter differential pressure high', 'AUX', (s) => (s.chy ? s.chy.dpF : 0), 'hi', CH.dpAlarm, 10);
def('CH-RATE', 'Cargo discharge rate below the rate requested (power packs)', 'AUX', (s) => (s.chy && s.cargo && (s.env.cargoRate || 0) > 100 && s.chy.p > 1 && s.cargo.rate < 0.85 * Math.min(s.env.cargoRate, CH.tanks.length * CH.qr) && s.bal.cargo > 0.03 && !s.cargo.stop ? 1 : 0), 'on', 1, 60);
def('BK-TKH', 'Fuel bunker tank level high (90 %)', 'FUEL', (s) => Math.max(s.fo.bunkP.vol, s.fo.bunkS.vol) / FO.capBunk, 'hi', 0.9, 2, (s) => s.bk.rate < 1);
def('BK-TKHH', 'Fuel bunker tank level high-high (95 %)', 'FUEL', (s) => Math.max(s.fo.bunkP.vol, s.fo.bunkS.vol) / FO.capBunk, 'hi', 0.95, 1, (s) => s.bk.rate < 1);
def('BK-DOH', 'MDO storage tank level high (90 %)', 'FUEL', (s) => s.fo.doStor.vol / FO.capDoStor, 'hi', 0.9, 2, (s) => s.bk.rate < 1);
def('BK-PH', 'Bunker manifold pressure high', 'FUEL', (s) => s.bk.pLine, 'hi', 7, 1);
def('BK-SPILL', 'OIL SPILL - fuel overflow on deck', 'FUEL', (s) => s.bk.spill, 'hi', 0.001, 0);
def('DECK-HYD-PL', 'Deck machinery hydraulic pumps cannot keep up: pressure low', 'AUX', (s) => s.deck.low, 'on', 1, 4);
def('DECK-HYD-PH', 'Deck machinery hydraulic pressure at the relief valve', 'AUX', (s) => (s.deck.relief > 1 ? 1 : 0), 'on', 1, 3);
def('WL-STALL', 'Windlass stalled: pull above what the motor gives', 'AUX', (s) => s.deck.wl.stall, 'on', 1, 3);
def('WL-RUN', 'Anchor chain running out: brake not holding', 'AUX', (s) => s.deck.wl.run, 'on', 1, 2);
def('WL-DRAG', 'Anchor dragging', 'AUX', (s) => s.deck.wl.drag, 'on', 1, 20);
def('MW-RENDER', 'Mooring winch rendering: line at the brake holding load', 'AUX', (s) => s.deck.mw.render, 'on', 1, 3);
def('MW-TENS', 'Mooring line tension high', 'AUX', (s) => (s.deck.mw.tMax || 0), 'hi', 0.5 * DK.mw.mbl, 2);
def('MW-WALK', 'Mooring winches walking out in autotension: more wind than the set tension holds', 'AUX', (s) => s.deck.mw.walk, 'on', 1, 10);
def('FIRE-DECK', 'FIRE on the cargo deck - manifold', 'FIRE', (s) => (s.foam ? s.foam.fire.det : 0), 'on', 1, 0);
def('FOAM-LVL', 'Deck foam concentrate tank level low', 'FIRE', (s) => (s.foam ? s.foam.lvl : 1), 'lo', 0.3, 5);
def('FOAM-RAT', 'Deck foam: mixing ratio out of range', 'FIRE', (s) => (s.foam && s.foam.qSol > 5 && s.foam.inj && (s.foam.ratio < 0.025 || s.foam.ratio > 0.04) ? 1 : 0), 'on', 1, 10);
def('FOAM-P', 'Deck foam pump pressure below the deck main: no foam injected', 'FIRE', (s) => (s.foam && s.m.foamp.on && s.v.foamProp > 0 && !s.foam.inj ? 1 : 0), 'on', 1, 5);
def('CARGO-ESD', 'Cargo emergency shut-down activated', 'FIRE', (s) => (s.foam ? s.foam.esd : 0), 'on', 1, 0);
def('DECK-HYD-TH', 'Deck machinery hydraulic oil temperature high', 'AUX', (s) => s.deck.tOil, 'hi', 65, 20);
def('DECK-HYD-L', 'Deck machinery hydraulic oil tank level low', 'AUX', (s) => s.deck.tank, 'lo', 0.4, 3);
// ---- inert gas and cargo tanks ----
def('IGG-O2', 'Inert gas oxygen content high - vented to atmosphere', 'AUX', (s) => s.igg.o2Ind, 'hi', IGG.o2Max, 10, (s) => (s.igg.state !== 'run' || s.igg.t < 60) && s.igg.tst !== 'o2');      // not while the gas is vented at start-up
def('IGG-TRIP', 'Inert gas generator shut down', 'AUX', (s) => (s.igg.trip ? 1 : 0), 'on', 1, 0);
def('IGG-TEMP', 'Inert gas temperature high', 'AUX', (s) => s.igg.tInd, 'hi', IGG.tAlarm, 5, (s) => s.igg.state !== 'run' && s.igg.tst !== 'temp');
def('IGG-SW', 'Inert gas scrubber sea water pressure low', 'AUX', (s) => s.igg.swInd, 'lo', IGG.swMin, 3, (s) => (s.igg.state === 'stop' || s.igg.state === 'trip') && s.igg.tst !== 'sw');
def('IGG-SEAL', 'Deck water seal level low', 'AUX', (s) => s.igg.sealInd, 'lo', IGG.sealLow, 10);
def('IGG-PL', 'Inert gas deck main pressure low', 'AUX', (s) => s.igg.pInd, 'lo', IGG.pLow, 5);
def('IGG-PH', 'Inert gas deck main pressure high', 'AUX', (s) => s.igg.pInd, 'hi', IGG.pHigh, 5);
def('TK-O2', 'Cargo tank atmosphere oxygen content high', 'AUX', (s) => s.igg.o2Tk, 'hi', IGG.o2Tank, 30);
def('CARGO-STOP', 'Cargo pumps stopped - tank pressure low-low', 'AUX', (s) => s.cargo.stop, 'on', 1, 0);
// ---- exhaust gas cleaning and emission monitoring ----
const egOn = (s) => s.me.mFuel > 0.005 && s.me.load > 15;
def('EGC-SO2', 'Exhaust SO2/CO2 ratio above the limit for the sea area', 'AUX', (s) => s.egc.ratio / ratioLimit(s), 'hi', 1, 90, (s) => !egOn(s));
def('EGC-PH', 'Scrubber wash water discharge pH low', 'AUX', (s) => s.egc.pH, 'lo', 6.5, 30, (s) => s.egc.mode !== 'open' || s.egc.wash < 10);
def('EGC-PAH', 'Scrubber wash water PAH high', 'AUX', (s) => s.egc.pah, 'hi', 50, 60);
def('EGC-TURB', 'Scrubber wash water turbidity high', 'AUX', (s) => s.egc.turb, 'hi', 25, 60);
def('EGC-DP', 'Scrubber differential pressure high', 'AUX', (s) => s.egc.dp, 'hi', 2.6, 10);
def('EGC-TRIP', 'Scrubber by-passed: outlet temperature high (no wash water)', 'AUX', (s) => (s.egc.trip ? 1 : 0), 'on', 1, 0);
def('EGC-PROC', 'Scrubber process water pH low (closed loop)', 'AUX', (s) => s.egc.procPh, 'lo', 6, 30, (s) => s.egc.mode !== 'closed' || s.egc.wash < 10);
def('EGC-NAOH', 'Caustic soda tank level low', 'AUX', (s) => s.egc.naoh, 'lo', 1.5, 5);
def('EGC-HOLD', 'Scrubber bleed-off holding tank level high', 'AUX', (s) => s.egc.hold / EGC.capHold, 'hi', 0.85, 5);
def('SCR-NOX', 'NOx emission above the Tier III limit in the NOx control area', 'AUX', (s) => s.egc.nox, 'hi', EGC.noxTier3, 120, (s) => (s.env.eca || 0) < 2 || !egOn(s) || s.me.load < 25);
def('SCR-NOX2', 'NOx emission above the Tier III limit in the NOx control area', 'AUX', (s) => s.egc.nox, 'hi', EGC.noxMs[1], 120, (s) => (s.env.eca || 0) < 2 || !egOn(s) || s.me.load < 25);      // the limit of engines of 720 r/min
def('SCR-NH3', 'SCR ammonia slip high', 'AUX', (s) => s.egc.slip, 'hi', 10, 30);
def('SCR-DP', 'SCR reactor differential pressure high', 'AUX', (s) => s.egc.dpScr, 'hi', 4, 10);
def('SCR-UREA', 'Urea tank level low', 'AUX', (s) => s.egc.urea, 'lo', 4, 5);
// ---- watch-keeping: engineer's dead-man alarm, unattended machinery space ----
def('WATCH-DM', 'DEAD MAN ALARM - engineer in the engine room does not respond', 'AUX', (s) => (s.watch && s.watch.dm && s.watch.dmT > WATCH.period ? 1 : 0), 'on', 1, 0);
// ---- hull protection and gas detection ----
for (const k of [0, 1]) {
  const Z = ['FWD', 'AFT'][k], z = (s) => (s.hp ? s.hp.z[k] : null);
  def(`HP-${Z}-UNDER`, `ICCP ${Z.toLowerCase()} zone: hull potential more positive than -0.75 V - under-protection`, 'AUX', (s) => (z(s) ? z(s).e : -0.85), 'hi', HP.eUnder, 600, (s) => !s.hp || !s.hp.on || !!s.hp.dry);
  def(`HP-${Z}-OVER`, `ICCP ${Z.toLowerCase()} zone: hull potential more negative than -1.10 V - over-protection`, 'AUX', (s) => (z(s) ? -z(s).e : 0.85), 'hi', -HP.eOver, 60);
  def(`HP-${Z}-REF`, `ICCP ${Z.toLowerCase()} zone: controlling reference electrode failed - output regulated to zero`, 'AUX', (s) => (z(s) && !z(s).refOk[z(s).ctl] ? 1 : 0), 'on', 1, 5, (s) => !s.hp || !s.hp.on);
  def(`HP-${Z}-TR`, `ICCP ${Z.toLowerCase()} zone: rectifier failure`, 'AUX', (s) => (z(s) && !z(s).trOk ? 1 : 0), 'on', 1, 5, (s) => !s.hp || !s.hp.on);
  def(`HP-${Z}-ANODE`, `ICCP ${Z.toLowerCase()} zone: anode failure`, 'AUX', (s) => (z(s) && z(s).anodes.some((a) => !a) ? 1 : 0), 'on', 1, 5, (s) => !s.hp || !s.hp.on);
  def(`HP-${Z}-LIM`, `ICCP ${Z.toLowerCase()} zone: output at its voltage limit - current short (fresh water?)`, 'AUX', (s) => (z(s) && z(s).lim && z(s).e > HP.eSet + 0.03 ? 1 : 0), 'on', 1, 300);
}
def('HP-PROP', 'ICCP: propeller without protection (shaft earthing device)', 'AUX', (s) => (s.hp ? -s.hp.eProp : 0.85), 'lo', -HP.eUnder, 600, (s) => !s.hp || !s.hp.on || !!s.hp.dry);
def('DOCK-WATER', 'Dry dock: water into the engine room through the sea valves open for overhaul', 'AUX', (s) => (s.dock && s.dock.wet > 0.05 ? 1 : 0), 'on', 1, 0);
// ---- gas fuel (gasfuel.js): the published 30 / 60 % LEL levels, the rest the simulator's own limits
const gfOn = (s) => !!s.gf && gasInLine(s.gf);
def('GF-TK-P-HI', 'LNG tank pressure high', 'AUX', (s) => (s.gf ? s.gf.tank.pInd : 0), 'hi', GF.tank.pHi, 5);
def('GF-TK-P-LO', 'LNG tank pressure low for the fuel gas pump', 'AUX', (s) => (s.gf ? s.gf.tank.pInd : 9), 'lo', GF.tank.pLo, 5, (s) => !gfOn(s));
def('GF-TK-LVL-LO', 'LNG tank level low', 'AUX', (s) => (s.gf ? s.gf.tank.lvl : 99), 'lo', GF.tank.lvlLo, 5);
def('GF-P-DEV', 'Fuel gas supply pressure deviating from its set point', 'ME', (s) => (s.gf && s.gf.st === 'running' ? Math.abs(s.gf.pGas - s.gf.hpp.pSet) : 0), 'hi', GF.pDev, 5);
def('GF-T-LO', 'Fuel gas temperature at the engine low', 'ME', (s) => (gfOn(s) ? s.gf.vap.t : 99), 'lo', GF.tLo, 5, (s) => !gfOn(s));
def('GF-T-HI', 'Fuel gas temperature at the engine high', 'ME', (s) => (gfOn(s) ? s.gf.vap.t : 0), 'hi', GF.tHi, 5);
def('GF-HC-HI', 'Hydrocarbons in the double-wall gas pipe duct above 30 % LEL', 'ME', (s) => (s.gf ? s.gf.hc.lel : 0), 'hi', GF.hc.alarm, 0);
def('GF-HC-SD', 'Hydrocarbons in the duct reached 60 % LEL: gas shutdown', 'ME', (s) => (s.gf && /hydrocarbons/.test(s.gf.trip) ? 1 : 0), 'on', 1, 0);
def('GF-HC-FAULT', 'Hydrocarbon detector of the double wall failed', 'ME', (s) => (s.gf ? s.gf.hc.fault : 0), 'on', 1, 0);
def('GF-VENT-FLOW', 'No ventilation flow in the double-wall gas pipes with gas in the line', 'ME', (s) => (gfOn(s) && !s.gf.vent.flow ? 1 : 0), 'on', 1, 0);
def('GF-SEAL-DP', 'Sealing oil pressure above the gas pressure low', 'ME', (s) => (s.gf && (s.gf.st === 'running' || s.gf.st === 'ready') ? s.gf.seal.dp : 99), 'lo', GF.seal.dpLo, 3);
def('GF-N2-LO', 'Nitrogen bank for the purging low', 'AUX', (s) => (s.gf ? s.gf.n2.bank : 99), 'lo', GF.n2.lo, 5);
def('GF-GLY-T-LO', 'Vaporiser glycol water temperature low with gas in the line', 'AUX', (s) => (gfOn(s) ? s.gf.gly.t : 99), 'lo', GF.gly.min, 10);
def('GF-HPP', 'High-pressure fuel gas pump: no pressure with the pump ordered', 'AUX', (s) => (s.gf && s.gf.hpp.on && s.gf.hpp.p < 20 ? 1 : 0), 'on', 1, 20);
def('GF-GIV-LEAK', 'Gas injection valve leaking: the cylinder\u2019s gas cut out', 'ME', (s) => (s.gf && s.gf.cyl.some((c) => c.why === 'leak') ? 1 : 0), 'on', 1, 0);
def('GF-MISFIRE', 'Misfiring on gas: the cylinder\u2019s gas cut out', 'ME', (s) => (s.gf && s.gf.cyl.some((c) => c.why === 'misfire') ? 1 : 0), 'on', 1, 0);
def('GF-STOP', 'Gas shutdown by the safety system - engine on fuel oil', 'ME', (s) => (s.gf && s.gf.trip ? 1 : 0), 'on', 1, 0);
def('GF-ESD', 'Fuel gas emergency shutdown pushed', 'ME', (s) => (s.gf && s.gf.esd ? 1 : 0), 'on', 1, 0);
def('GF-FVT', 'Fuel valve train leak test failed', 'ME', (s) => (s.gf && s.gf.fvt.test === 'fail' ? 1 : 0), 'on', 1, 0);
// ---- LNG bunkering (lngbunker.js): the published 20 / 40 % LEL of the station, the loading limit; the rest the simulator's own
const lbOn = (s) => !!s.lb && !!s.lb.hose.connected;
def('LB-LVL-HI', 'LNG tank at the loading limit for this loading temperature - stop the transfer', 'AUX', (s) => (lbOn(s) ? s.gf.tank.lvl - loadingLimit(s) : -99), 'hi', 0, 0);
def('LB-LVL-HH', 'LNG tank level high-high 98 %: overflow control, emergency shutdown', 'AUX', (s) => (s.gf ? s.gf.tank.lvl : 0), 'hi', LB.level.hh, 0);
def('LB-TK-P', 'LNG tank pressure above the maximum agreed for the bunkering', 'AUX', (s) => (lbOn(s) ? s.gf.tank.p - s.lb.agreed.pMax : -99), 'hi', 0, 3);
def('LB-GAS', 'Gas at the bunkering station above 20 % LEL', 'AUX', (s) => (s.lb ? s.lb.gas.lel : 0), 'hi', LB.gas.alarm, 0);
def('LB-GAS-SD', 'Gas at the bunkering station reached 40 % LEL: emergency shutdown', 'AUX', (s) => (s.lb && /gas at the bunkering/.test(s.lb.esd.why) ? 1 : 0), 'on', 1, 0);
def('LB-COMM', 'Bunkering: communication with the tanker lost', 'AUX', (s) => (lbOn(s) && s.lb.comm.tested && !s.lb.comm.ok ? 1 : 0), 'on', 1, 0);
def('LB-ESD', 'Bunkering: emergency shutdown active', 'AUX', (s) => (s.lb && s.lb.esd.active ? 1 : 0), 'on', 1, 0);
def('LB-SHOCK', 'Bunkering: hose damaged by the thermal shock of liquid into a warm line', 'AUX', (s) => (s.lb ? s.lb.shock : 0), 'on', 1, 0);
def('LB-SPILL', 'Bunkering: LNG spilled at the manifold (coupling parted)', 'AUX', (s) => (s.lb && s.lb.spill > 0.01 ? 1 : 0), 'on', 1, 0);
def('LB-RATE', 'Bunkering: transfer rate above the agreed rate', 'AUX', (s) => (lbOn(s) ? s.lb.flow - s.lb.agreed.rate : -99), 'hi', 1, 10);
def('LB-ESDV', 'Bunkering: shutdown valve not closed after the shutdown signal', 'AUX', (s) => (s.lb && s.lb.esd.active && s.lb.esd.t > LB.esd.tManual && s.lb.valves.esdvPos > 0.1 ? 1 : 0), 'on', 1, 0);
def('LB-LEAKTEST', 'Bunkering: leak test of the connection failed', 'AUX', (s) => (lbOn(s) && s.lb.line.tested === 0 && s.lb.phase === 'connected' && s.lb.tPh < 600 && s.lb.line.inert && (s.f.lb_hose_leak || 0) > 0 ? 1 : 0), 'on', 1, 0);
// ---- torsional vibrations (torsion.js): the limits of UR M68 for this shaft, the rest the simulator's own
def('TV-VIB-HI', 'Torsional vibration: stress above the continuous limit outside the barred range (damper degraded, or a cylinder cut out near the 3rd-order critical)', 'ME', (s) => (s.tv && !s.tv.inBar ? s.tv.tau - tauC(s.me.rpm) : -99), 'hi', 0, 10);
def('TV-VIB-HH', 'Torsional vibration: stress above the transient limit - leave this speed at once', 'ME', (s) => (s.tv ? s.tv.tau - tauT(s.me.rpm) : -99), 'hi', 0, 3);
def('TV-PASS', 'Barred speed range not passed within 60 s: shaft fatigue', 'ME', (s) => (s.tv && s.tv.inBar && s.tv.tIn > TV.passMax ? 1 : 0), 'on', 1, 0);
def('TV-FATIGUE', 'Shaft fatigue budget half used by slow passages - inspect the shaft', 'ME', (s) => (s.tv ? s.tv.damage : 0), 'hi', TV.fatigue.alarm, 0);
def('TV-DAMPER-T', 'Torsional vibration damper temperature high', 'ME', (s) => (s.tv ? s.tv.damper.t : 0), 'hi', TV.damper.tHi, 30);
def('TV-AXIAL', 'Axial vibration of the crankshaft high (axial damper)', 'ME', (s) => (s.tv ? s.tv.axial.amp : 0), 'hi', TV.axial.lim, 10);
def('TV-TORS', 'Torsiograph failed', 'ME', (s) => (s.tv && !s.tv.tors.ok ? 1 : 0), 'on', 1, 5);
def('TV-CUT', 'A cylinder cut out: keep below 100 rpm (3rd-order critical near 112 rpm)', 'ME', (s) => (s.tv && s.tv.cut > 0 && Math.abs(s.me.rpm) > 100 ? 1 : 0), 'on', 1, 5);
// ---- crankshaft alignment (crank.js): the records of the last measurement, the bearing temperature deviation
const ckLast = (s) => (s.ck && s.ck.hist.length ? s.ck.hist[s.ck.hist.length - 1] : 0);
def('CK-BRG-DEV', 'Main bearing temperature deviation: one bearing more than 5 K above the mean of the others (a worn or damaged shell)', 'ME', (s) => (s.ck ? s.ck.dev : 0), 'hi', CK.devLim, 300);
def('CK-DEFL-HI', 'Crankshaft deflections (last record): a unit beyond the realignment limit', 'ME', (s) => { const r = ckLast(s); return r && Math.max(...r.cls) >= 2 ? 1 : 0; }, 'on', 1, 0);
def('CK-DEFL-HH', 'Crankshaft deflections (last record): a unit beyond the absolute maximum - do not run the engine', 'ME', (s) => { const r = ckLast(s); return r && Math.max(...r.cls) >= 3 ? 1 : 0; }, 'on', 1, 0);
def('CK-CLR-HI', 'Main bearing clearance (last measurement) above the limit - renew the shells', 'ME', (s) => (s.ck && s.ck.clr.some((c) => c > CK.clr.max) ? 1 : 0), 'on', 1, 0);
// ---- the crankcase after an explosion (crankcase.js)
def('CCX-HOT', 'Crankcase hot after the explosion - do not open the doors, keep clear of the relief valves', 'ME', (s) => (s.cx && s.cx.state === 'after' && s.cx.tHot > CX.hot.tIgn ? 1 : 0), 'on', 1, 0);
def('CCX-AIR', 'Air entering the hot crankcase (doors open or a relief valve not re-seated) - SECONDARY EXPLOSION DANGER', 'ME', (s) => (s.cx ? s.cx.air : 0), 'on', 1, 0);
def('CCX-2ND', 'SECONDARY CRANKCASE EXPLOSION', 'ME', (s) => { const e = s.cx && s.cx.events[s.cx.events.length - 1]; return e && e.kind === 'secondary' && s.t - e.t < 120 ? 1 : 0; }, 'on', 1, 0);
def('CCX-FIRE', 'FIRE at the main engine crankcase (relief valves / doors) - fire party, water mist on the main engine', 'FIRE', (s) => (s.cx ? s.cx.fire : 0), 'on', 1, 0);
// ---- enclosed space entry (ese.js)
const eseAny = (s, fn) => (s.ese ? Object.values(s.ese.sp).some(fn) : false);
def('ESE-PGD', 'Personal gas detector alarm inside an occupied enclosed space - everybody out', 'AUX', (s) => (eseAny(s, (x) => x.inside > 0 && x.pgd) ? 1 : 0), 'on', 1, 0);
def('ESE-VENT', 'Ventilation of an occupied enclosed space stopped - everybody out at once', 'AUX', (s) => (eseAny(s, (x) => x.inside > 0 && x.ventLost) ? 1 : 0), 'on', 1, 0);
def('ESE-MAN', 'PERSON DOWN in an enclosed space - rescue team with breathing apparatus; nobody enters without', 'AUX', (s) => (eseAny(s, (x) => x.down > 0) ? 1 : 0), 'on', 1, 0);
def('ESE-PERMIT', 'Persons inside an enclosed space without a valid entry permit', 'AUX', (s) => (s.ese && eseAny(s, (x) => x.inside > 0 && !(s.ese.permit.valid && s.ese.permit.space === x.id)) ? 1 : 0), 'on', 1, 0);
def('ESE-DRILL', 'Enclosed space entry and rescue drill overdue (two months)', 'AUX', (s) => (drillOverdue(s) ? 1 : 0), 'on', 1, 0);
void ESE; void SPACE;
// ---- flooding of the engine room (flooding.js)
def('FLD-RISE', 'ENGINE ROOM FLOODING: the water is rising - find and stop the ingress; emergency bilge suction, ballast pumps on the bilge', 'AUX', (s) => (s.fld && s.fld.rising && s.fld.z > FLD.tankTop + 0.1 ? 1 : 0), 'on', 1, 0);
def('FLD-PUMPS', 'Pump motors under water: the sea water, ballast, fire and LO pumps in the engine room lost', 'AUX', (s) => (s.fld ? s.fld.motorsLost : 0), 'on', 1, 0);
def('FLD-ME', 'Water at the main engine crankcase doors - SHUT DOWN', 'ME', (s) => (s.fld ? s.fld.meFlooded : 0), 'on', 1, 0, null, 'sd');
def('FLD-GEN', 'Water at the generator flat: generators tripped', 'ELEC', (s) => (s.fld ? s.fld.gensLost : 0), 'on', 1, 0);
def('FLD-GM', 'Stability: the free surface of the flooded engine room has taken more than half a metre of metacentric height', 'AUX', (s) => (s.fld ? s.fld.dGM : 0), 'hi', FLD.gmLoss, 0);
def('FLD-WTD', 'Watertight door to the steering gear room open at sea', 'AUX', (s) => (s.fld && s.fld.wtd && !s.env.inPort ? 1 : 0), 'on', 1, 30);
def('FLD-SG', 'Water on the floor of the steering gear room', 'AUX', (s) => (s.fld && s.fld.sgV > 2.5 ? 1 : 0), 'on', 1, 5);
// ---- the deck steam line (steamline.js)
def('STL-HAMMER', 'WATER HAMMER in the deck steam line - shut the valve, open the drains, warm the line through', 'STEAM', (s) => (s.stl && s.t - s.stl.tHammer < 120 ? 1 : 0), 'on', 1, 0);
def('STL-COND', 'Condensate collecting in the deck steam line (drains shut, trap not coping)', 'STEAM', (s) => (s.stl ? s.stl.mCond : 0), 'hi', 10, 20);
def('STL-FAST', 'Deck steam line opened wide on a cold wall - crack it and warm through', 'STEAM', (s) => (s.stl ? s.stl.fastCold : 0), 'on', 1, 5);
def('STL-DAMAGE', 'Deck steam line flange blown: steam leak on deck - isolate the line', 'STEAM', (s) => (s.stl ? s.stl.damaged : 0), 'on', 1, 0);
void SL;
// ---- a short circuit on the 440 V system (shortcircuit.js)
def('SC-TRIP', 'SHORT CIRCUIT on the 440 V system - see the record on the short-circuit page', 'ELEC', (s) => (s.sc && s.t - s.sc.last.t < 120 ? 1 : 0), 'on', 1, 0);
def('SC-NONSEL', 'Short circuit cleared by the generator breakers, not the nearest one: protection NOT selective', 'ELEC', (s) => (s.sc && s.t - s.sc.tNonSel < 300 ? 1 : 0), 'on', 1, 0);
def('SC-DAMAGE', 'Short-circuit damage not repaired: faulted circuit dead to earth, keep it isolated', 'ELEC', (s) => (s.sc && s.sc.damagedId ? 1 : 0), 'on', 1, 5);
def('SC-MSB', 'MAIN SWITCHBOARD DAMAGED by the short circuit: busbars out of service until repaired', 'ELEC', (s) => (s.sc && s.sc.busDamaged ? 1 : 0), 'on', 1, 0);
def('SC-GEN', 'Generator stator damaged by a short circuit', 'ELEC', (s) => (s.sc && s.sc.genDamaged.some((d) => d) ? 1 : 0), 'on', 1, 0);
// ---- the burner management and the furnace (burner.js)
def('BMS-LOCK', 'Boiler burner LOCK-OUT by the flame safeguard (46 CFR 63.15-7): see the reason on the burner page, reset by hand', 'STEAM', (s) => (s.stm.brn.state === 'lockout' ? 1 : 0), 'on', 1, 0);
def('BMS-VAP', 'Unburnt fuel in the boiler furnace (vapour above a quarter of the explosive limit): no light-up, inspect and purge', 'STEAM', (s) => (s.bm ? s.bm.lel / BM.arm : 0), 'hi', 1, 5);
def('BMS-PUFF', 'Boiler furnace PUFF / EXPLOSION', 'STEAM', (s) => (s.bm && s.t - s.bm.last.t < 120 ? 1 : 0), 'on', 1, 0);
def('BMS-BLOWN', 'Boiler furnace casing blown: boiler out of service until renewed', 'STEAM', (s) => (s.bm && s.bm.blown ? 1 : 0), 'on', 1, 0);
def('BMS-REPEAT', 'Repeated failed boiler starts: find the cause before another trial', 'STEAM', (s) => (s.bm && s.bm.fails >= 2 ? 1 : 0), 'on', 1, 0);
def('BMS-PURGE', 'Boiler pre-purge short of the five air changes (timer tampered?)', 'STEAM', (s) => (s.bm && s.bm.lastPurge < 4 ? 1 : 0), 'on', 1, 0);
// ---- heavy weather (seakeeping.js)
def('SK-ROLL', 'Heavy rolling: sump suctions and the boiler level at risk - top up, keep the level high, advise the bridge', 'AUX', (s) => (s.sk ? s.sk.rollAmp : 0), 'hi', 20, 30);
def('SK-SYNC', 'Synchronous rolling: encounter period near the roll period (MSC.1/Circ.1228, 4.2.3) - course or speed', 'AUX', (s) => (s.sk && s.sk.warn.sync ? 1 : 0), 'on', 1, 20);
def('SK-PARAM', 'Parametric rolling possible: encounter period near the roll period or half of it in long high seas (4.2.3)', 'AUX', (s) => (s.sk && s.sk.warn.par ? 1 : 0), 'on', 1, 20);
def('SK-SURF', 'Surf-riding and broaching-to possible in the following sea at this speed (4.2.1) - speed or course', 'AUX', (s) => (s.sk && s.sk.warn.surf ? 1 : 0), 'on', 1, 20);
def('SK-RACE', 'Propeller racing: the stern lifts out of the troughs - reduce speed', 'ME', (s) => (s.sk ? s.sk.emer : 0), 'hi', 0.2, 20);
def('SK-SUMP', 'ME LO sump suction at risk at the roll peaks: effective level low - top up the sump', 'ME', (s) => (s.sk ? s.lo.sump - SK.sump.kRoll * s.sk.rollAmp : 20), 'lo', 4.5, 5);
// ---- the battery energy storage system (bess.js)
def('BS-TEMP', 'Battery module temperature high', 'ELEC', (s) => (s.bs ? Math.max(...s.bs.tMod) : 25), 'hi', BS.lim.tAl, 10);
def('BS-TRIP', 'Battery disconnected by its management system - see the battery page', 'ELEC', (s) => (s.bs && s.bs.trip ? 1 : 0), 'on', 1, 0);
def('BS-SOC-L', 'Battery state of charge low', 'ELEC', (s) => (s.bs ? s.bs.soc * 100 : 70), 'lo', BS.lim.socLo * 100, 10);
def('BS-H2', 'Battery space: hydrogen detected (off-gas) - no entry, ventilate, suppress', 'ELEC', (s) => (s.bs ? (s.bs.h2 / BS.h2lel) * 100 : 0), 'hi', 20, 2);
def('BS-CO', 'Battery space: carbon monoxide detected - no entry', 'ELEC', (s) => (s.bs ? s.bs.co : 0), 'hi', BS.coAl, 2);
def('BS-RUNAWAY', 'BATTERY THERMAL RUNAWAY - battery isolated, space closed, ventilation and suppression', 'ELEC', (s) => (s.bs && s.bs.run ? 1 : 0), 'on', 1, 0);
def('BS-VENT', 'Battery space ventilation not running', 'ELEC', (s) => (s.bs && (!s.bs.vent || s.f.bs_vent) ? 1 : 0), 'on', 1, 30);
def('BS-EXPL', 'BATTERY SPACE EXPLOSION - space and fan wrecked, fire parties', 'ELEC', (s) => (s.bs && s.bs.exploded ? 1 : 0), 'on', 1, 0);
def('BS-CARRY', 'Battery alone carrying the switchboard (blackout ride-through) - a set is being started', 'ELEC', (s) => (s.bs && s.bs.carrying ? 1 : 0), 'on', 1, 0);
// ---- the boiler survey (boilersurvey.js)
def('BV-GAG', 'BOILER SAFETY VALVE GAGGED with steam in the boiler', 'STEAM', (s) => (s.bv && s.stm.p > 0.5 && s.bv.sv.some((v) => v.gag) ? 1 : 0), 'on', 1, 0);
def('BV-BYP', 'Boiler high-pressure trip by-passed or dump valve isolated (safety valve test)', 'STEAM', (s) => (s.bv && (s.bv.byp || s.bv.dumpIso) ? 1 : 0), 'on', 1, 0);
def('BV-DUE', 'Boiler survey item overdue - see the calendar on the boiler survey page', 'STEAM', (s) => (s.bv ? bvOverdue(s).length : 0), 'hi', 0.5, 60);
def('BV-OVER', 'Boiler pressure has been more than 10 % above the allowable pressure: to be surveyed again', 'STEAM', (s) => (s.bv && s.bv.over ? 1 : 0), 'on', 1, 0);
def('BV-SET', 'Boiler safety valve sealed at a setting above the allowable pressure of the gauged plates', 'STEAM', (s) => (s.bv && s.bv.sv.some((v) => v.sealed && v.set > s.bv.mawp + 0.005) ? 1 : 0), 'on', 1, 10);
def('BV-LWL', 'Boiler low-water cut-off failed its test: no trip', 'STEAM', (s) => (s.bv && /^FAILED/.test(s.bv.lw.res) ? 1 : 0), 'on', 1, 0);
def('BV-SEAL', 'Boiler safety valve setting not proved and sealed', 'STEAM', (s) => (s.bv && s.stm.p > 1 && s.bv.sv.some((v) => !v.sealed) ? 1 : 0), 'on', 1, 300);
// ---- the funnel and the cameras (plume.js, cctv.js)
def('FUN-OPAC', 'Funnel: opacity of the main engine exhaust above 20 %', 'AUX', (s) => (s.fu ? s.fu.meter : 0), 'hi', PL.lim, 30, (s) => s.stm.sootBlow > 0 || (s.fu && s.fu.st.me.hold > 0.05));
def('FUN-MIN', 'Funnel: two thirds of the minutes allowed for dark smoke in this hour used', 'AUX', (s) => (s.fu && s.env.smz && s.fu.over >= 0.66 * s.fu.allow ? 1 : 0), 'on', 1, 0);
def('FUN-RULE', 'Funnel: dark smoke for longer than the rule of these waters allows', 'AUX', (s) => (s.fu && s.fu.viol ? 1 : 0), 'on', 1, 0);
def('CAM-OUT', 'Camera system: no picture from one or more cameras', 'AUX', (s) => (s.cam ? s.cam.out : 0), 'hi', 0.5, 30, (s) => !s.el.esb.live);
def('CAM-LENS', 'Camera system: a lens is dirty, the picture is poor', 'AUX', (s) => (s.cam ? s.cam.worst : 0), 'hi', CAMC.poor, 60);
// ---- internal communication (comms.js)
def('COM-PX', 'Telephone exchange dead: use the sound-powered line and the talk-back', 'AUX', (s) => (s.com && !s.com.px.up ? 1 : 0), 'on', 1, 10);
def('COM-BATT', 'Telephone exchange: battery discharged', 'AUX', (s) => (s.com ? 30 - 100 * s.com.px.batt : 0), 'hi', 0, 60);
def('COM-PA', 'Public address: amplifier fault', 'AUX', (s) => (s.f.com_pa ? 1 : 0), 'on', 1, 10);
// ---- the high-voltage shore connection (hvsc.js)
def('HV-LIVE', 'Shore cable LIVE at 6.6 kV: no access to the cable compartment, the earthing switch locked open', 'ELEC', (s) => (s.hv && s.hv.live ? 1 : 0), 'on', 1, 0);
def('HV-PAR', 'Parallel running with the shore supply beyond the transfer window', 'ELEC', (s) => (s.hv && s.hv.parallel && s.hv.tPar > HV.parallelMax * 0.8 ? 1 : 0), 'on', 1, 0);
def('HV-LOST', 'Shore supply LOST while feeding the ship: the board dead until a generator is started', 'ELEC', (s) => (s.hv && s.hv.lost > 0 && !s.el.bus.live ? 1 : 0), 'on', 1, 0);
def('HV-OVER', 'Ship\u2019s load above 90 % of the shore supply capacity - the shore protection will trip', 'ELEC', (s) => (s.hv && s.el.shore.cb ? s.el.bus.p - HV.demandMargin * s.hv.cap : -1), 'hi', 0, 20);
def('HV-IR', 'Shore cable insulation resistance low (earth fault developing)', 'ELEC', (s) => (s.hv && s.hv.cable ? HV.irLow - s.hv.ir : -1), 'hi', 0, 30);
def('HV-FREQ', 'Shore supply frequency outside the synchronising window', 'ELEC', (s) => (s.hv && s.hv.live ? Math.abs(s.hv.fShore - HV.f) - HV.sync.df : -1), 'hi', 0, 30);
// ---- the engine power limitation (epl.js)
def('EPL-UNLIM', 'Engine power limitation RELEASED (unlimited mode): the power reserve available - for the safety of the ship only', 'ME', (s) => (s.ep && s.ep.override ? 1 : 0), 'on', 1, 0);
def('EPL-OVER', 'Engine power EXCEEDS the limited power while the limit is in force: limiter malfunction (2.2.2)', 'ME', (s) => (s.ep && s.ep.over ? 1 : 0), 'on', 1, 0);
def('EPL-NOTIFY', 'Power reserve used: the Administration/RO and the port not yet notified (3.4)', 'ME', (s) => (s.ep && s.ep.pendingNotify && (s.ep.pendingT || 0) > EP.notifyWithin ? 1 : 0), 'on', 1, 0);
def('EPL-CONFIRM', 'Limit reactivated after a use of the reserve: the reactivation not yet confirmed by the RO (3.5)', 'ME', (s) => (s.ep && !s.ep.override && !s.ep.confirmed && s.ep.nOverride > 0 && s.ep.notified ? 1 : 0), 'on', 1, 1800);
def('EPL-TQM', 'Shaft torque meter disagrees with the engine power by more than 10 %', 'ME', (s) => (s.ep && s.ep.pNow > 1000 && Math.abs(s.ep.pShaft - s.ep.pNow) / s.ep.pNow > 0.1 ? 1 : 0), 'on', 1, 120);
// ---- the cylinder condition (cylcond.js)
def('CC-WEAR', 'Main engine: a cylinder liner within 10 % of its wear limit', 'ME', (s) => (s.cc ? Math.max(...s.cc.u.map((u) => u.wear)) - 0.9 * wearLimit() : -1), 'hi', 0, 60);
def('CC-RATE', 'Main engine: a cylinder liner wearing above 0.2 mm per 1 000 h (cold corrosion, cat fines, scuffing or a dry liner)', 'ME', (s) => (s.cc ? Math.max(...s.cc.u.map((u) => u.rate)) - CCY.rateHigh : -1), 'hi', 0, 120);
def('CC-RUNIN', 'Main engine: load above the running-in programme of a unit just overhauled', 'ME', (s) => (s.cc && s.cc.u.some((u) => u.runIn < 1 && (s.me.load || 0) / 100 > runInLoadMax(u.runIn) + 0.08) && Math.abs(s.me.rpm) > 20 ? 1 : 0), 'on', 1, 30);
def('CC-INSP', 'Main engine: scavenge port inspection overdue on one or more units (2 500 h)', 'ME', (s) => (s.cc && inspectionDue(s).length ? 1 : 0), 'on', 1, 120);
def('CC-FE', 'Main engine: iron in a unit\u2019s drain oil above 200 mg/kg', 'ME', (s) => (s.cc ? Math.max(...s.cc.u.map((u) => u.fe)) - CCY.feLimit : -1), 'hi', 0, 300);
// ---- the fire detection and fire alarm system (firedet.js)
def('FD-FIRE', 'FIRE DETECTION: fire signal at the control panel (see the panel for the detector)', 'FIRE', (s) => (s.fd && s.fd.panel.fire && !s.fd.panel.testMode ? 1 : 0), 'on', 1, 0);
def('FD-GA', 'FIRE DETECTION: general alarm sounding throughout (fire signal not acknowledged within two minutes, or raised)', 'FIRE', (s) => (s.fd && s.fd.panel.general ? 1 : 0), 'on', 1, 0);
def('FD-FAULT', 'Fire detection: fault signal at the control panel (section circuit or power supply)', 'FIRE', (s) => (s.fd && s.fd.panel.fault ? 1 : 0), 'on', 1, 5);
def('FD-ISO', 'Fire detection: detectors disconnected and no fire patrol posted (2.1.1)', 'FIRE', (s) => (s.fd && Object.values(s.fd.sec).some((z) => z.isoNoPatrol) ? 1 : 0), 'on', 1, 0);
def('FD-POWER', 'Fire detection panel on its battery (mains supply lost)', 'FIRE', (s) => (s.fd && !s.fd.panel.mains ? 1 : 0), 'on', 1, 10);
def('FD-BATT', 'Fire detection panel battery low', 'FIRE', (s) => (s.fd ? FD.batt.low - s.fd.panel.batt : -1), 'hi', 0, 5);
def('FD-TEST', 'Fire detection: more than ten detectors with their periodic test overdue (2.5.2)', 'FIRE', (s) => (s.fd && fdOverdue(s).length > 10 ? 1 : 0), 'on', 1, 60);
// ---- the cargo tank atmosphere (tankatm.js)
def('TA-FLAM', 'Cargo tank atmosphere FLAMMABLE (hydrocarbon within the flammable range with enough oxygen)', 'AUX', (s) => (s.ta ? Object.values(s.ta.tanks).some((x) => x.flam) ? 1 : 0 : 0), 'on', 1, 0);
def('TA-MAIN', 'Gas-freeing fans running on a tank still open to the inert gas main: air into the main', 'AUX', (s) => (s.ta ? Object.values(s.ta.tanks).some((x) => x.fans > 0 && x.igv) ? 1 : 0 : 0), 'on', 1, 5);
def('TA-PURGE', 'Gas-freeing started before the tank was purged to 2 % hydrocarbon by volume', 'AUX', (s) => (s.ta ? CHT.tanks.some((t) => s.ta.tanks[t.id].fans > 0 && !taPurged(s, t.id) && s.ta.tanks[t.id].stage !== 'gas-free') ? 1 : 0 : 0), 'on', 1, 5);
def('TA-PORT', 'Ullage port open during the cargo transfer (MSC/Circ.387 5.5.2)', 'AUX', (s) => (s.ta && s.ta.portOpen && s.cargo && s.cargo.rate > 50 ? 1 : 0), 'on', 1, 10);
def('IGR-O2', 'Inert gas plant space: oxygen below 19 % (FSS Code 15/2.2.4.5.4) - leave the space, ventilate', 'AUX', (s) => (s.ta ? TA.room.o2Alarm - s.ta.roomO2 : -1), 'hi', 0, 2);
def('TA-REC', 'Inert gas recorder (oxygen and pressure of the main) failed while gas is supplied', 'AUX', (s) => (s.ta && s.f.ta_rec > 0 && s.igg.toDeck ? 1 : 0), 'on', 1, 30);
// ---- crude oil washing (cow.js)
def('CW-O2', 'Crude oil washing: oxygen in the tank above 8 % at a sample point while washing (157.164)', 'AUX', (s) => (s.cw && s.cw.tankNow && s.cw.tanks[s.cw.tankNow].washing ? Math.max(s.cw.o2Deck, s.cw.o2Centre) : 0), 'hi', CW.ig.o2Max, 10);
def('CW-PRESS', 'Crude oil washing: inert gas pressure not positive while washing', 'AUX', (s) => (s.cw && s.cw.tankNow && s.cw.tanks[s.cw.tankNow].washing ? CW.ig.pMin - s.cw.pIg : -1), 'hi', 0, 10);
def('CW-POOL', 'Crude oil washing: oil pooling on the tank bottom - the stripping is not keeping up', 'AUX', (s) => (s.cw && s.cw.tankNow ? s.cw.tanks[s.cw.tankNow].pool : 0), 'hi', CW.pool.layer, 30);
def('CW-SUPPLY', 'Crude oil washing: supply pressure to the machines below 8 bar', 'AUX', (s) => (s.cw && s.cw.tankNow && s.cw.tanks[s.cw.tankNow].washing ? CW.pump.pMin - s.cw.pump.p : -1), 'hi', 0, 30);
def('CW-SOURCE', 'Crude oil washing: the source is not lowered a metre or is a slop tank with water (157.155(a)(1)-(2))', 'AUX', (s) => (s.cw && s.cw.pump.on && !sourceOk(s) ? 1 : 0), 'on', 1, 10);
def('CW-ANALYSER', 'Crude oil washing: the portable instrument reads oxygen above the analyser - analyser suspect', 'AUX', (s) => (s.cw && s.cw.o2Checked && s.t - s.cw.o2Checked < 1800 && s.cw.o2Deck - s.cw.o2Ind > 1.5 ? 1 : 0), 'on', 1, 0);
// ---- the loading computer and the ballast exchange (strength.js)
def('ST-BM', 'Still-water bending moment above the permissible value of the loading manual', 'AUX', (s) => (s.str ? s.str.pctBM : 0), 'hi', 100, 10);
def('ST-SF', 'Still-water shear force above the permissible value of the loading manual', 'AUX', (s) => (s.str ? s.str.pctSF : 0), 'hi', 100, 10);
def('ST-GM', 'Metacentric height with free surface below 1.0 m', 'AUX', (s) => (s.str ? s.str.gm : 9), 'lo', ST.gm.min, 30);
def('ST-DRAFT', 'Forward draught below the minimum (slamming) or the propeller not immersed', 'AUX', (s) => (s.str && !s.env.inPort && (!s.str.fwdOk || !s.str.propOk) ? 1 : 0), 'on', 1, 60);
def('BWE-COND', 'Ballast exchange under way where the conditions are not met (200 nm, 200 m, the weather)', 'AUX', (s) => (s.str && s.str.bwe.active && !s.str.bwe.condOk ? 1 : 0), 'on', 1, 30);
def('BWE-SLOSH', 'Partially filled ballast tank in a sea above 3 m: sloshing loads', 'AUX', (s) => (s.str && s.str.bwe.slosh ? 1 : 0), 'on', 1, 60);
// ---- slop tank decanting and the oil discharge monitor (odme.js)
def('OD-RATE', 'ODME: instantaneous rate of discharge above 30 litres per nautical mile - discharge stopped', 'AUX', (s) => (s.od && /above 30/.test(s.od.alarm) ? 1 : 0), 'on', 1, 0);
def('OD-TOTAL', 'ODME: total quantity of oil discharged at 1/30 000 of the previous cargo - no further discharge this voyage', 'AUX', (s) => (s.od && /total quantity/.test(s.od.alarm) ? 1 : 0), 'on', 1, 0);
def('OD-FAIL', 'ODME: system failure (power, sample, flow, speed or scale) - discharge stopped', 'AUX', (s) => (s.od && s.od.fail ? 1 : 0), 'on', 1, 5);
def('OD-ILLEGAL', 'Slop water discharged where or how the regulation does not allow (within 50 nm, not en route, special area, monitor not operating)', 'AUX', (s) => (s.od && s.od.discharging && !s.od.legal ? 1 : 0), 'on', 1, 5);
def('OD-INTERFACE', 'Slop tank: oil/water interface close to the suction (less than 0.3 m of water) - stop decanting', 'AUX', (s) => (s.od && s.od.pump.on ? 0.3 - waterHead(s.od.tank) : -1), 'hi', 0, 5);
def('OD-OVERRIDE', 'ODME manual override engaged: manual observation and recording required', 'AUX', (s) => (s.od && s.od.override ? 1 : 0), 'on', 1, 0);
void OD;
// ---- scrubber wash water against the guidelines (egcwash.js)
def('EW-PH', 'Scrubber discharge pH below the overboard limit of the technical manual (the plume criterion)', 'AUX', (s) => (s.ew && s.ew.exceed.ph ? 1 : 0), 'on', 1, 30);
def('EW-PAH', 'Scrubber discharge PAH (15-min) above the flow-normalised limit beyond the allowance', 'AUX', (s) => (s.ew && s.ew.exceed.pah ? 1 : 0), 'on', 1, 10);
def('EW-TURB', 'Scrubber discharge turbidity (15-min rolling) above 25 FNU over the inlet beyond the allowance', 'AUX', (s) => (s.ew && s.ew.exceed.turb ? 1 : 0), 'on', 1, 10);
def('EW-BAN', 'Open-loop wash water discharged where the port prohibits it', 'AUX', (s) => (s.ew && s.ew.exceed.ban ? 1 : 0), 'on', 1, 5);
def('EW-REC', 'EGC recorder: data gap while the system operates', 'AUX', (s) => (s.ew ? s.ew.gap : 0), 'hi', 600, 0);
def('EW-RESIDUE', 'EGC residue tank high: land ashore in port (not overboard, not incinerated)', 'AUX', (s) => (s.ew ? s.ew.residue / EW.botu.cap : 0), 'hi', 0.85, 5);
def('EW-NITR', 'Nitrate in the discharge above 80 % of the limit (to be recorded in the technical manual)', 'AUX', (s) => (s.ew && s.ew.discharging ? s.ew.nitr : 0), 'hi', EW.nitr.limit * EW.nitr.warn, 120);
def('EW-INLET', 'Inlet turbidity high (estuary): the 15-min rolling difference applies', 'AUX', (s) => (s.ew ? s.ew.turbIn : 0), 'hi', 20, 60);
// ---- fuel quality: stability, compatibility, cold flow, the change-over (fuelq.js)
def('FQ-SED', 'Sediment in the HFO service tank above the aged limit: an unstable blend forming sludge (filters, purifier, pumps)', 'FUEL', (s) => (s.fq ? s.fo.serv.sed : 0), 'hi', FQ.tspLimit, 60);
def('FQ-SETT', 'Sediment in the HFO settling tank above the aged limit (purifier at 98 C, throughput and discharge interval reduced)', 'FUEL', (s) => (s.fq ? s.fo.sett.sed : 0), 'hi', FQ.tspLimit, 60);
def('FQ-WAX', 'Fuel tank within 10 C of its pour point: wax forming (heat the tank, the coils and the transfer suffer)', 'FUEL', (s) => (s.fq ? Math.max(...TANKS.map((k) => s.fo[k].wax || 0)) : 0), 'hi', 0.25, 120);
def('FQ-CFPP', 'Distillate in service colder than its cold filter plugging point: wax in the filters', 'FUEL', (s) => (s.fq && s.fq.mgo && s.fo.sel > 0.5 ? s.fq.mgo.cfpp + 1 - s.fo.doServ.t : -99), 'hi', 0, 120);
def('FQ-ALSI', 'Cat fines in a bunker tank above the ISO 8217 limit of 60 mg/kg (settle, purify at 98 C with reduced throughput)', 'FUEL', (s) => Math.max(s.fo.bunkP.cat, s.fo.bunkS.cat), 'hi', 60, 60);
def('FQ-SHOCK', 'Fuel temperature at the pumps changing faster than 2 C/min during the change-over (thermal shock index rising)', 'FUEL', (s) => (s.fq ? Math.abs(s.fo.dTdt) : 0), 'hi', FQ.dtLimit, 20);
def('FQ-STICK', 'Fuel pump sticking: thermal shock or sludge (fuel index and power lost; overhaul the pump)', 'ME', (s) => (s.fq && s.fq.nStick > 0 ? 1 : 0), 'on', 1, 0);
def('FQ-SPOT', 'Spot test result: the blend incompatible (rating 4-5) - do not commingle these fuels', 'FUEL', (s) => (s.fq && s.fq.test.log.length && s.fq.test.log[s.fq.test.log.length - 1].rating >= 4 && s.t - s.fq.test.log[s.fq.test.log.length - 1].t < 1800 ? 1 : 0), 'on', 1, 0);
void propsOf;
// ---- condition monitoring by vibration (vibration.js)
def('VB-C', 'Vibration zone C on a machine measured: restricted operation, plan the repair (ISO 20816-3)', 'AUX', (s) => (s.vm && worst(s).some((r) => r.z === 'C') ? 1 : 0), 'on', 1, 2);
def('VB-D', 'Vibration zone D on a machine measured: damage probable - stop it, change over', 'AUX', (s) => (s.vm && worst(s).some((r) => r.z === 'D') ? 1 : 0), 'on', 1, 2);
def('VB-FAIL', 'Bearing failure: a monitored machine tripped (vibration page)', 'AUX', (s) => (s.vm && Object.values(s.vm.m).some((m) => m.failed) ? 1 : 0), 'on', 1, 0);
def('VB-ROUND', 'Vibration round overdue (planned every 720 running hours)', 'AUX', (s) => (s.vm && s.vm.hours - s.vm.roundH > VM.round ? 1 : 0), 'on', 1, 60);
void zoneOf;
def('SC-SET', 'Generator breaker settings not selective for a consumer or generator fault (short-circuit page)', 'ELEC', (s) => (s.sc && s.el.bus.live && !allSelective(s) ? 1 : 0), 'on', 1, 30);
def('MGPS-LOW', 'MGPS: copper dosing of the sea chest in use below 1 ppb', 'AUX', (s) => { if (!s.hp || !s.hp.mgps.on) return 9; const u = s.hp.mgps.chest.filter((c) => c.inUse); return u.length ? Math.min(...u.map((c) => c.ppb)) : 9; }, 'lo', 1.0, 120, (s) => !s.hp || !s.hp.mgps.on);
def('MGPS-ANODE', 'MGPS: anode consumed - renew (below 10 %)', 'AUX', (s) => (s.hp ? Math.min(...s.hp.mgps.chest.map((c) => Math.min(c.cu / HP.mgps.cuMass, c.al / HP.mgps.alMass))) : 1), 'lo', HP.mgps.lifeAl, 60);
def('GD-LEL', 'Gas detection: flammable vapour in a ballast tank or void space above the set point', 'AUX', (s) => (s.gd ? gasDetMax(s).lel - s.gd.set : -99), 'hi', 0, 0);
def('GD-FLOW', 'Gas detection: sampling line clogged - flow low', 'AUX', (s) => (s.gd && GD.points.some((p) => s.gd.rd[p.id].st === 'lowflow') ? 1 : 0), 'on', 1, 0);
def('GD-CAB', 'Gas detection: vapour in the analyser cabinet - unit shut down', 'AUX', (s) => (s.gd && s.gd.shutdown ? 1 : 0), 'on', 1, 0);
def('GD-FAULT', 'Gas detection: analysing unit failed', 'AUX', (s) => (s.gd && s.f.gd_unit ? 1 : 0), 'on', 1, 0);
def('GD-OFF', 'Gas detection out of service for 30 min - monitor with portable instruments and record', 'AUX', (s) => (s.gd ? s.gd.offT : 0), 'hi', GD.offAlarm, 0);
def('WATCH-CALL', 'Alarm not acknowledged in UMS mode - all engineers called', 'AUX', (s) => (s.watch && s.watch.call ? 1 : 0), 'on', 1, 0);
// motor trips
import { MOTORS } from './plant.js';
import { EGC, ratioLimit } from '../models/emission.js';
import { msAlarms, stepMsSafety } from '../models/msalarms.js';
import { alarmShip, fits, shipOf } from './ships.js';
for (const id in MOTORS) def('TRIP-' + id.toUpperCase(), MOTORS[id].name + ' tripped', 'ELEC', (s) => s.m[id].trip, 'on', 1, 0);
for (const a of A) if (a.tag.startsWith('TRIP-')) a.held = 1;            // a tripped motor stays tripped until it is reset
msAlarms(def);                                                            // the engines, clutches, gear and propeller of the second ship
for (const a of A) { const m = a.tag.startsWith('TRIP-') && MOTORS[a.tag.slice(5).toLowerCase()], ship = m ? m.ship : alarmShip(a.tag); if (ship) a.ship = ship; }

// Alarms of slow quantities whose evaluation goes over many parts: once a second is enough for them.
const SLOW = new Set(['SC-SET', 'SC-NONSEL', 'FD-TEST', 'FD-ISO', 'CC-WEAR', 'CC-RATE', 'CC-FE', 'CC-INSP', 'CC-RUNIN', 'VB-C', 'VB-D', 'VB-FAIL', 'FQ-WAX', 'FQ-CFPP', 'FQ-SETT', 'TA-PURGE', 'TA-MAIN', 'TA-PORT', 'GD-LEL', 'MGPS-LOW', 'MGPS-ANODE']);
for (const a of A) if (SLOW.has(a.tag)) a.slow = 1;
export const ALARMS = A;
export const ALARM_BY_TAG = Object.fromEntries(A.map((a) => [a.tag, a]));

// Watch-keeping functions of the alarm system (class rules for periodically unattended machinery spaces):
//  - dead-man alarm: with one engineer alone in the engine room the timer must be reset at intervals;
//    a pre-warning sounds in the engine room, then the alarm goes to the bridge and the accommodation;
//  - UMS: an alarm not acknowledged within three minutes calls all engineers; acknowledging an alarm in
//    the engine room starts the dead-man timer automatically.
export const WATCH = { period: 1800, warn: 1620, call: 180 };
export function initWatch(s) { s.watch = { ums: 0, dm: 0, dmT: 0, warn: 0, callT: 0, call: 0 }; }
export function stepWatch(s, dt) {
  const w = s.watch;
  if (w.dm) { w.dmT += dt; w.warn = w.dmT > WATCH.warn ? 1 : 0; } else { w.dmT = 0; w.warn = 0; }
  if (w.ums && s.al.unack > 0) w.callT += dt; else w.callT = 0;
  w.call = w.callT > WATCH.call ? 1 : 0;
}
/** Reasons why the machinery space may not be left unattended (empty list = ready for UMS). */
export function umsReady(s) {
  const r = [], m = s.m;
  if (s.al.n > 0) r.push(`${s.al.n} alarm(s) standing`);
  if (s.mec.loc !== 'bridge') r.push('main engine control not on the bridge');
  if (!s.el.pms.auto) r.push('power management not in AUTO');
  if (!s.el.gen.some((g) => g.mode === 'auto' && g.phase === 'stop' && !g.trip && !g.iso && !g.test) && !(s.el.gen.filter((g) => g.cb).length > 1)) r.push('no stand-by generator in AUTO');
  if (!s.el.edg.auto) r.push('emergency generator not in AUTO');
  if (s.el.gen.some((g) => g.loc)) r.push('a generator engine in LOCAL control');
  for (const [a, b, n] of [['swp1', 'swp2', 'sea water'], ['ltp1', 'ltp2', 'LT cooling'], ...(s.ms ? [['cph1', 'cph2', 'propeller pitch']] : [['jwp1', 'jwp2', 'jacket water'], ['lop1', 'lop2', 'main LO']]), ['fsp1', 'fsp2', 'FO supply'], ['fcp1', 'fcp2', 'FO circulating'], ['sgp1', 'sgp2', 'steering gear']]) {
    if (!((m[a].on && (m[b].stby || m[b].on)) || (m[b].on && (m[a].stby || m[a].on)))) r.push(`no stand-by ${n} pump`);
  }
  if (s.ms) for (const k of [1, 2]) { const u = s.ms.c.e[k - 1]; for (const [id, n] of [['mls', 'LO'], ['mht', 'HT water']]) if (u.ph === 'run' && !m[id + k].stby && !m[id + k].on) r.push(`no stand-by ${n} pump for main engine ${k}`); if (u.loc) r.push(`main engine ${k} in LOCAL control`); }
  if (Math.max(s.blg.wFwd, s.blg.wAftP, s.blg.wAftS) > 0.4) r.push('bilge wells not empty');
  if (s.fire.detect) r.push('fire alarm');
  if (s.wm && !s.wm.auto) r.push('local water mist not in AUTOMATIC release');
  return r;
}

export function initAlarms() { return { st: {}, n: 0, unack: 0, horn: 0, sdReq: '', sldReq: '', sldCancellable: 0, hist: 0, test: '', testT: 0, tests: 0 }; }
/** Channel test: the monitoring system simulates the transmitter signal of one channel for its delay plus this time [s]. */
export const CHANNEL_TEST = 15;
const five = (v) => +v.toPrecision(5);

// The points are scanned in turns, as the alarm system of a ship does it: those that act on the engine and those without a delay in
// every step (group 0), the delayed ones and the motor trips four times a second (groups 1 to 5), the slow quantities once a second (groups 6 to 25).
// Each of the two ships has its own list of points.
const scanOf = (A) => {
  const SCAN = Array.from({ length: 26 }, () => []), GROUP = new Uint8Array(A.length), INDEX = new Map(A.map((a, i) => [a.tag, i])), ACT = A.map((a, i) => (a.act ? i : -1)).filter((i) => i >= 0); let p = 0, q = 0;
  A.forEach((a, i) => { GROUP[i] = a.slow ? 6 + (q++ % 20) : a.act || (a.dly < 0.5 && !a.held) ? 0 : 1 + (p++ % 5); SCAN[GROUP[i]].push(i); }); return { A, SCAN, GROUP, INDEX, ACT };
};
const POINTS = { ls: scanOf(A.filter((a) => fits(a, { plant: 'ls' }))), ms: scanOf(A.filter((a) => fits(a, { plant: 'ms' }))) };
/** The alarm points of the ship of a state. */
export const alarmsOf = (s) => POINTS[shipOf(s)].A;

/** The records of a state's alarms in the order of the list (found once, not by name in every time step), and for each group the
 *  number of standing and of unacknowledged alarms. */
const RECORDS = new WeakMap();
const count = (L, g) => { let n = 0, u = 0; for (const i of L.P.SCAN[g]) { const x = L.r[i]; if (x.a) n++; if (!x.k) u++; } L.n[g] = n; L.u[g] = u; };
const recordsOf = (s) => {
  const st = s.al.st; let L = RECORDS.get(st);
  if (!L) { const P = POINTS[shipOf(s)]; L = { P, r: P.A.map((a) => st[a.tag] || (st[a.tag] = { a: 0, k: 1, c: 0, t: 0, v: NaN })), n: new Int32Array(26), u: new Int32Array(26) }; for (let g = 0; g < 26; g++) count(L, g); RECORDS.set(st, L); }
  return L;
};
/** One point: its value, its condition for longer than the delay, the return to normal with a small hysteresis. */
function point(s, al, a, st, dt, log, tst) {
  const val = +a.fn(s); st.v = val;
  const inh = a.inh ? a.inh(s) : false, on = st.a;
  let cond = !inh && (a.type === 'hi' ? val > (on ? a.lim * 0.985 : a.lim) : a.type === 'lo' ? val < (on ? a.lim * 1.015 + 1e-9 : a.lim) : val >= 1);
  // w: the worst value since the condition began; the log keeps the value that raised the alarm and, when it is over, the worst one
  const num = a.type !== 'on' && !tst; if (cond && num) st.w = st.c > 0 && st.w !== undefined ? (a.type === 'lo' ? Math.min(st.w, val) : Math.max(st.w, val)) : val;
  if (tst) cond = true;                                         // channel test: simulated input, alarm path only
  if (cond) { st.c += dt; if (!on && st.c >= a.dly) { st.a = 1; st.k = 0; st.t = s.t; al.horn = 1; if (tst) { al.tests = (al.tests || 0) + 1; st.w = undefined; } log(`ALARM  ${a.tag}  ${a.text}${tst ? '  (CHANNEL TEST)' : ''}`, 'alarm', num ? five(val) : undefined); } }
  else { if (st.c) st.c = 0; if (on) { st.a = 0; log(`NORMAL ${a.tag}  ${a.text}`, 'normal', num && st.w !== undefined ? five(st.w) : undefined); } }
}
function scan(s, al, L, g, dt, log, test) {
  const list = L.P.SCAN[g], A = L.P.A; let n = 0, u = 0;
  for (let j = 0; j < list.length; j++) { const i = list[j], st = L.r[i]; if (i !== test) point(s, al, A[i], st, dt, log, false); if (st.a) n++; if (!st.k) u++; }
  L.n[g] = n; L.u[g] = u;
}

/** The alarm system. log(text, kind) records events. */
export function stepAlarms(s, dt, log) {
  const al = s.al, L = recordsOf(s), { A, GROUP, INDEX, ACT } = L.P, k = Math.round(s.t / dt);
  if (al.test) { al.testT = (al.testT || 0) + dt; const a = ALARM_BY_TAG[al.test]; if (!a || !INDEX.has(al.test) || al.testT > a.dly + CHANNEL_TEST) { al.test = ''; al.testT = 0; } }
  const test = al.test ? INDEX.get(al.test) : -1;
  if (test >= 0) { point(s, al, A[test], L.r[test], dt, log, true); count(L, GROUP[test]); }
  scan(s, al, L, 0, dt, log, test); scan(s, al, L, 1 + (k % 5), 5 * dt, log, test); scan(s, al, L, 6 + (k % 20), 20 * dt, log, test);
  let n = 0, un = 0, sd = '', sld = '', canc = 1; for (let g = 0; g < 26; g++) { n += L.n[g]; un += L.u[g]; }
  if (s.ms) { stepMsSafety(s, ACT.filter((i) => L.r[i].a && i !== test).map((i) => A[i])); al.n = n; al.unack = un; if (!un) al.horn = 0; return; }
  for (const i of ACT) if (L.r[i].a && i !== test) { const a = A[i]; if (a.act === 'sd') sd = sd || a.text; else { sld = sld || a.text; if (a.act === 'sld') canc = 0; } }
  al.n = n; al.unack = un; al.sdReq = sd; al.sldReq = sld; al.sldCancellable = canc;
  if (!un) al.horn = 0;
}

export function ackAlarms(s) {
  const had = s.al.unack > 0;
  for (const t in s.al.st) s.al.st[t].k = 1; s.al.horn = 0; s.al.unack = 0; recordsOf(s).u.fill(0);
  if (s.watch) { if (s.watch.ums && had) s.watch.dm = 1; s.watch.dmT = 0; }     // UMS: the engineer answering the alarm is alone below
}
