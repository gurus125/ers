// Training exercises of the second ship: two medium-speed engines, clutches, reduction gear, controllable-pitch propeller.
// The form of an exercise is the one of scenarios.js, which adds these to its list.
import { TG_STOP } from './plant.js';
import { combinator } from '../models/msctl.js';
import { exhDev, exhMean } from '../models/msalarms.js';
import { CP } from '../models/cpp.js';

const msg = (text) => (sim) => sim.log('BRIDGE ' + text, 'msg');
const ring = (i, text) => (sim) => { sim.bridge(i); if (text) sim.log('BRIDGE ' + text, 'msg'); };
const fault = (id, sev = 1) => (sim) => sim.fault(id, sev);
const jobDone = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const U = (s, k) => s.ms.c.e[k - 1], E = (s, k) => s.ms.e[k - 1], A = (s, k) => s.ms.a[k - 1], CL = (s, k) => s.ms.g.cl[k - 1];
const both = (s) => CL(s, 1).lock && CL(s, 2).lock, near = (a, b, d) => Math.abs(a - b) <= d;
const nGen = (s) => s.el.gen.filter((g) => g.cb).length;
/** Pitch and shaft speed of an order reached; the pitch of the order, not a pitch held back by the load control. */
const reached = (i, dp = 4, dn = 4) => (s) => { const [p, n] = combinator(s.ms.c.mode, i); return near(s.ms.cpp.pct, p, dp) && (p === 0 || near(s.me.rpm, n, dn)); };
const equal = (s, d = 10) => both(s) && near(E(s, 1).load, E(s, 2).load, d);
/** Engine ready for the next start, or running: warm, pre-lubricated, nothing that blocks it, its stand-by pumps selected. */
const keptReady = (s, k) => (U(s, k).ph === 'run' || U(s, k).ready) && !!s.ms.plA[k - 1] && (s.m['mls' + k].stby || s.m['mls' + k].on) && (s.m['mht' + k].stby || s.m['mht' + k].on);
const told = (s, k, t, within) => s.com.know[k] > s.scn.t0 && (!t || s.com.know[k] - t <= within);
const pair = (s, a, b) => (s.m[a].on && !!s.m[b].stby) || (s.m[b].on && !!s.m[a].stby);
const quiet = (s) => s.ms.c.e.every((u) => !u.sd);
/** Seconds since the last step of an exercise's own counters. */
const tickOf = (s, st) => { const dt = s.t - (st.tLast ?? s.t); st.tLast = s.t; return dt; };
/** Time each engine has run with its clutch open before it was clutched in: st.inOk[i] 1 when it was a minute or more, -1 when not, 0 for an engine that
 *  has been on the shaft from the beginning. */
const idling = (s, st, dt) => {
  st.idle = st.idle || [0, 0]; st.inOk = st.inOk || [0, 0];
  [0, 1].forEach((i) => { const u = s.ms.c.e[i], l = s.ms.g.cl[i].lock; if (u.ph === 'stop') st.idle[i] = 0; if (u.ph === 'run' && !l) { st.idle[i] += dt; st.inOk[i] = 0; } else if (l && st.idle[i] > 0) { st.inOk[i] = st.idle[i] >= 60 ? 1 : -1; st.idle[i] = 0; } });
};

export const MS_SCENARIOS = [
  {
    id: 'msdepart', title: '99. Medium-speed ship, departure: two engines made ready, started and clutched in, out of port on the combinator', level: 'Operational', ic: 'msinport', minutes: 62,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 maintain a safe engineering watch',
    brief: 'MT TRAINING MOON: two medium-speed engines on one reduction gear, each with its own clutch, and a controllable-pitch propeller. Alongside, steam up, heavy fuel circulating, one hour notice. The day team has worked on No.2 main engine and in the shaft tunnel and says that everything is finished. Make engines, gear and propeller ready, let each engine run for a moment without load, clutch them in and have both on the shaft before the pilot comes on board in 35 minutes. Then follow the telegraph out of the port.',
    hints: [
      'Page "Propulsion control panel": for each engine it writes out what still blocks the start, and what still keeps the clutch open. Believe the panel, not the day team.',
      'Before the engines: second generator, both steering gear pumps, one pitch pump running and the other in STAND-BY, stand-by pumps for the oil and the HT water of both engines, main starting valve and control air open.',
      'A stopped engine is pre-lubricated by its own small pump on AUTO. Without oil pressure it does not start.',
      'The first engine is clutched in with the shaft at rest: pitch at zero, engine at idling speed. Once the first clutch is in, the propeller turns, with the blades at zero: nobody near it. The second engine is synchronised by its governor before its clutch closes.',
      'One lever orders pitch and shaft speed together. There is no starting and no reversing for a manoeuvre.',
    ],
    setup: (sim) => { const s = sim.s; s.ms.c.e[1].tg = 1; s.ms.plA[1] = 0; s.m.mpl2.cmd = 0; s.v.shBrake = 1; },
    events: [{ at: 2100, run: ring(5, 'Pilot on board, all lines let go. DEAD SLOW AHEAD.') }, { at: 2460, run: ring(6, 'Clear of the berth. SLOW AHEAD.') }, { at: 2760, run: ring(7) }, { at: 3060, run: ring(8, 'In the fairway. FULL AHEAD, manoeuvring.') }],
    tick: (sim, st) => idling(sim.s, st, tickOf(sim.s, st)),
    tasks: [
      { text: 'No.2 main engine like No.1: turning gear out, pre-lubrication in automatic with pressure; shaft brake off', pts: 15, check: (s) => !U(s, 2).tg && !!s.ms.plA[1] && A(s, 2).p > 0.25 && !s.v.shBrake },
      { text: 'Main starting valve and control air open, no start interlock standing for either engine', pts: 10, check: (s) => s.v.meStartV > 0.5 && !!s.v.meCtlAir && s.ms.c.e.every((u) => u.ph !== 'stop' || !u.block.length) },
      { text: 'Propeller pitch: one hydraulic pump running, the other one in stand-by', pts: 10, check: (s) => pair(s, 'cph1', 'cph2') && s.ms.cpp.p > 12 },
      { text: 'Stand-by pumps for the oil and the HT water of both engines selected', pts: 10, check: (s) => ['mls1', 'mls2', 'mht1', 'mht2'].every((id) => s.m[id].stby || s.m[id].on) },
      { text: 'Two generators on the switchboard, both steering gear pumps running', pts: 10, check: (s) => nGen(s) >= 2 && s.m.sgp1.on && s.m.sgp2.on },
      { text: 'Each engine run for at least a minute without load before its clutch was closed', pts: 15, check: (s) => both(s) && !!s.scn.inOk && s.scn.inOk.every((x) => x === 1) },
      { text: 'Both engines on the shaft with the pitch at zero before the pilot is on board', pts: 15, within: 2100, check: (s) => both(s) && Math.abs(s.ms.cpp.pct) < 4 && s.mec.ecrTg === TG_STOP },
      { text: 'DEAD SLOW AHEAD answered, the pitch on its way within a minute and a quarter', pts: 5, from: 2100, within: 75, check: (s) => s.mec.ecrTg === 5 && s.ms.cpp.pct > 30 },
      { text: 'FULL AHEAD: pitch and shaft speed of the order, both engines with the same load', pts: 10, from: 3060, check: (s) => s.mec.ecrTg === 8 && reached(8)(s) && equal(s) },
      { text: 'No start failure, no shut-down, no black-out', pts: 5, maintain: true, check: (s) => quiet(s) && !s.ms.c.e.some((u) => u.fail === 'Start failure') && !!s.el.bus.live },
    ],
  },
  {
    id: 'msoneeng', title: '100. Medium-speed ship, slow steaming: one engine or two? An engine taken off the shaft, kept ready, and back in service when the plan changes', level: 'Operational / Management', ic: 'mssea', minutes: 95,
    stcw: 'A-III/2 \u00b7 manage the operation of propulsion plant machinery \u00b7 monitor and control fuel consumption \u00b7 A-III/1 \u00b7 operate main and auxiliary machinery',
    brief: 'Sea passage with both engines at full sea speed. The berth will not be free before tomorrow noon, and the bridge wants to arrive just in time: a little over ten knots is enough. The engine department is asked to do that with the least fuel. Two engines at a third of their load, or one at two thirds? Decide, do it, and keep the other engine ready: plans change.',
    hints: [
      'FULL AHEAD on the combinator (104 r/min) with the fine setting of the pitch a few per cent down gives a little over ten knots with either one or two engines. Page "Energy efficiency" and the fuel figures of the overview show what it costs; give the plant ten minutes to settle before you read.',
      'STOP on the panel of an engine does everything in order: unload, open the clutch, one minute without load, stop.',
      'Tell the bridge that the ship runs on one engine: half the power is gone for them, and the steering and stopping distances are different.',
      'The stopped engine stays ready with its pre-lubrication on AUTO, its stand-by pumps selected and its HT water warm: by the preheater, or by the cross connection with the engine that runs.',
      'Back to two engines: start, one minute without load, CLUTCH IN. Then sea speed; the load programme takes its seven minutes.',
    ],
    events: [
      { at: 60, run: ring(8, 'The berth is not free before tomorrow noon. FULL AHEAD, manoeuvring: ten to ten and a half knots is enough. Please do it with as little fuel as you can.') },
      { at: 4200, run: ring(9, 'The berth is free at once. Full sea speed as soon as you can, please.') },
    ],
    tick: (sim, st) => {
      const s = sim.s, dt = tickOf(s, st), one = CL(s, 1).lock !== CL(s, 2).lock, k = CL(s, 1).lock ? 1 : 2; idling(s, st, dt);
      if (one && U(s, 3 - k).ph === 'stop' && s.ship.kn > 9.9 && s.ship.kn < 10.9 && E(s, k).load > 50 && E(s, k).load < 90) { st.eco = (st.eco || 0) + dt; st.fuel = (st.fuel || 0) + s.me.mFuel * dt; st.nm = (st.nm || 0) + (s.ship.kn * dt) / 3600; } else if (!st.perNm) { st.eco = 0; st.fuel = 0; st.nm = 0; }
      if (!st.perNm && st.eco >= 600) st.perNm = st.fuel / st.nm;
    },
    tasks: [
      { text: 'One engine unloaded, clutched out and stopped, the other one carries the ship', pts: 20, from: 60, within: 1800, check: (s) => [1, 2].some((k) => U(s, k).ph === 'stop' && !CL(s, k).cmd && CL(s, 3 - k).lock) },
      { text: 'The bridge told that the ship runs on one engine', pts: 10, from: 60, within: 2400, check: (s) => told(s, 'oe') },
      { text: 'Ten minutes at 10 to 11 knots on one engine at 50 to 90 % load', pts: 15, from: 60, within: 3900, check: (s) => s.scn.perNm > 0 },
      { text: 'Fuel over these ten minutes below 58 kg per mile (two engines need about 60)', pts: 10, from: 60, within: 3900, check: (s) => s.scn.perNm > 0 && s.scn.perNm < 58 },
      { text: 'The stopped engine kept ready: warm, pre-lubricated, stand-by pumps selected, nothing that blocks its start', pts: 15, from: 2400, within: 1800, check: (s) => [1, 2].some((k) => U(s, k).ph === 'stop' && U(s, k).ready && keptReady(s, k)) },
      { text: 'After the new order: the engine started, run for a minute without load and clutched in within ten minutes', pts: 15, from: 4200, within: 600, check: (s) => both(s) && !!s.scn.inOk && s.scn.inOk.every((x) => x === 1 || x === 0) && s.scn.inOk.some((x) => x === 1) },
      { text: 'Both engines at sea speed with the same load', pts: 10, from: 4200, check: (s) => s.mec.ecrTg === 9 && s.ms.cpp.pct > 90 && s.me.rpm > 116 && equal(s) },
      { text: 'No shut-down, no load reduction, no black-out', pts: 5, maintain: true, check: (s) => quiet(s) && s.ms.c.e.every((u) => !u.lr) && !!s.el.bus.live },
    ],
  },
  {
    id: 'msbearing', title: '101. Medium-speed ship, at sea: a main bearing getting hot, the engine taken off before the safety system does it, the crankcase opened when it has cooled down', level: 'Operational / Management', ic: 'mssea', minutes: 100,
    stcw: 'A-III/1 \u00b7 maintain a safe engineering watch \u00b7 maintenance and repair of shipboard machinery \u00b7 A-III/2 \u00b7 detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage at full sea speed, both engines on the shaft, a quiet watch. Keep an eye on both engines: the best instrument for one of them is the other one. Whatever happens: this ship has two engines, and a shut-down that the watch prevents costs less than one that the safety system makes. Repairs at sea are possible, under permit.',
    hints: [
      'Page "Main engines: lubricating oil & HT water": ten bearing temperatures for each engine. One that leaves the others is not a matter of the cooling water or of the oil temperature.',
      'Alarm at 95 °C, shut-down at 105. Between them is time for one thing: CLUTCH OUT and STOP for this engine. The other engine takes the ship, and the load control takes the pitch back to what it can carry.',
      'Tell the bridge at once that one engine is left.',
      'The oil has to go on flowing through a hot bearing: pre-lubricating pump on. No crankcase door is opened for at least 20 minutes: oil mist and a hot spot need only air.',
      'Permit for the crankcase: engine stopped, clutch open, turning gear engaged, fuel valve shut, oil pumps off. Afterwards all of it back, in particular the pre-lubrication and the stand-by pumps.',
    ],
    setup: (sim) => { sim.s.mt.rate = 20; },
    events: [{ at: 240, run: fault('ms1_brg') }],
    tick: (sim, st) => {
      const s = sim.s, dt = tickOf(s, st), u = U(s, 1); idling(s, st, dt);
      if (u.sd) st.sd1 = 1; if (!st.outT && st.t0 + 240 < s.t && !CL(s, 1).cmd) st.outT = s.t;
      if (st.outT && u.ph === 'stop' && A(s, 1).p > 0.25 && !s.mt.hist.length) st.oil = (st.oil || 0) + dt;
    },
    diag: ['ms1_brg'], allowSlowdowns: 1,
    tasks: [
      { text: 'No.1 main engine taken off the shaft before the safety system shuts it down', pts: 25, from: 240, within: 900, check: (s) => !CL(s, 1).cmd && !s.scn.sd1 },
      { text: 'The bridge told within three minutes that one engine is left', pts: 10, from: 240, within: 1200, check: (s) => !!s.scn.outT && told(s, 'oe', s.scn.outT, 180) },
      { text: 'Oil kept flowing through the stopped engine for ten minutes', pts: 10, from: 240, check: (s) => s.scn.oil > 600 },
      { text: 'Crankcase opened after 20 minutes at the earliest, the bearing renewed under a permit', pts: 20, from: 240, check: jobDone('ms1crank') },
      { text: 'No.1 main engine ready again: turning gear out, fuel valve open, pre-lubrication and stand-by pumps in automatic', pts: 10, from: 240, check: (s) => jobDone('ms1crank')(s) && !U(s, 1).tg && !!s.v.msFo1 && keptReady(s, 1) },
      { text: 'Started, run for a minute without load, clutched in; both engines at sea speed with the same load', pts: 15, from: 240, check: (s) => jobDone('ms1crank')(s) && !!s.scn.inOk && s.scn.inOk[0] === 1 && s.ms.cpp.pct > 88 && equal(s) },
      { text: 'No.2 main engine without shut-down and load reduction throughout, no black-out', pts: 10, maintain: true, check: (s) => !U(s, 2).sd && !U(s, 2).lr && !!s.el.bus.live },
    ],
  },
  {
    id: 'mspitch', title: '102. Medium-speed ship, arrival: the propeller pitch does not follow \u2013 a worn pump, then a sticking valve, and the blades moved by hand at the power pack', level: 'Operational', ic: 'mssea', minutes: 62,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 operate pumping and hydraulic systems \u00b7 maintain a safe engineering watch',
    brief: 'End of the sea passage. The bridge reduces for the pilot, and from now on every order has to become thrust: with this propeller that means oil pressure, a valve and a feedback. Answer the telegraph and look at the blades, not only at the lever. When the bridge has anchored there is time for repairs.',
    hints: [
      'Page "Controllable-pitch propeller": order, feedback, oil pressure, both pumps, the proportional valve, the local panel.',
      'A worn pump can still hold the idling pressure of 18 bar. When the blades have to move it needs 30 to 50 bar and does not get there. It still runs, so the stand-by pump does not start by itself: start it by hand, then stop the worn one.',
      'Pressure good and the blades still do not move: the proportional valve. LOCAL at the power pack, then hold VALVE AHEAD or VALVE ASTERN until the scale shows the pitch of the order: 39 % for dead slow ahead, zero for stop, 32 % astern for dead slow astern.',
      'In local control nobody moves the blades for you: every new order of the bridge is yours.',
      'The valve is changed with both pumps stopped and the pitch under local control, when the bridge no longer needs the propeller.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; s.el.pms.minGens = 2; },
    events: [
      { at: 60, run: ring(8, 'End of passage. FULL AHEAD, manoeuvring.') }, { at: 420, run: fault('cp_wear') }, { at: 480, run: ring(7, 'HALF AHEAD.') }, { at: 960, run: ring(6, 'SLOW AHEAD.') },
      { at: 1260, run: fault('cp_valve') }, { at: 1320, run: ring(5, 'DEAD SLOW AHEAD.') }, { at: 1740, run: ring(4, 'Stop.') }, { at: 2040, run: ring(3, 'DEAD SLOW ASTERN, the anchor goes now.') }, { at: 2340, run: ring(4, 'Stop. The anchor holds. We lie here for two hours, you can have the propeller.') },
    ],
    tick: (sim, st) => {
      const s = sim.s; tickOf(s, st); const o = s.mec.bridgeOrder;
      if (st.ord !== o) { st.ord = o; st.ordT = s.t; st.ordOk = 0; }
      if (!st.ordOk && s.f.cp_valve && s.ms.cpp.loc && near(s.ms.cpp.pct, combinator(s.ms.c.mode, o)[0], 4) && s.t - st.ordT <= 180) { st.ordOk = 1; st.byHand = (st.byHand || 0) + 1; }
    },
    diag: ['cp_wear', 'cp_valve'],
    tasks: [
      { text: 'Pitch does not follow: No.2 hydraulic pump started, the pitch of HALF AHEAD reached within four minutes of the order', pts: 20, from: 480, within: 240, check: (s) => s.m.cph2.on && near(s.ms.cpp.pct, combinator(s.ms.c.mode, 7)[0], 4) },
      { text: 'The worn pump stopped and not left in stand-by', pts: 10, from: 480, within: 1500, check: (s) => s.m.cph2.on && !s.m.cph1.on && !s.m.cph1.stby },
      { text: 'The valve sticks: pitch taken over at the power pack within three minutes of the next order', pts: 15, from: 1320, within: 180, check: (s) => !!s.ms.cpp.loc },
      { text: 'Three orders of the bridge carried out by hand, each within three minutes and 4 % of pitch', pts: 20, from: 1320, within: 1300, check: (s) => s.scn.byHand >= 3 },
      { text: 'Telegraph answered throughout the manoeuvre: lever and order the same after the last one', pts: 5, from: 2340, within: 120, check: (s) => s.mec.ecrTg === s.mec.bridgeOrder },
      { text: 'At anchor: pump overhauled and proportional valve renewed under permit', pts: 15, from: 2340, check: (s) => !s.f.cp_wear && !s.f.cp_valve },
      { text: 'Pitch back under remote control, one pump running, the other one in stand-by, no deviation', pts: 10, from: 2340, check: (s) => !s.f.cp_valve && !s.ms.cpp.loc && pair(s, 'cph1', 'cph2') && Math.abs(s.ms.cpp.dev) < 2 },
      { text: 'No shut-down of an engine, no black-out', pts: 5, maintain: true, check: (s) => quiet(s) && !!s.el.bus.live },
    ],
  },
  {
    id: 'msclutch', title: '103. Medium-speed ship, at sea: the gear oil filter clogs, and a clutch that slips', level: 'Operational / Management', ic: 'mssea', minutes: 75,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 maintenance and repair \u00b7 A-III/2 \u00b7 detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage at full sea speed. Everything between the engines and the propeller goes through one casing: two clutches, the gear, its oil. What happens there concerns both engines at the same time. Find out early what is developing, keep the ship moving and repair what can be repaired at sea.',
    hints: [
      'Page "Clutches and reduction gear": pressure before the filter and after it, the clutch oil, slip and temperature of the plates of each clutch.',
      'Below 1.5 bar gear oil there is an alarm, below 0.8 bar BOTH engines are shut down. The filter has two sides: change over while the pressure is still there, then clean the dirty side.',
      'A clutch that slips: this engine carries less than the other, the plates get warm. Look at the oil pressure of this clutch: full pressure and slip means worn plates, low pressure means its valve.',
      'Take the engine off the shaft before the plates are burnt, tell the bridge, change the solenoid valve with the clutch open and the engine stopped. Close the clutch again when the plates have cooled down.',
    ],
    setup: (sim) => { sim.s.mt.rate = 20; },
    events: [{ at: 60, run: fault('gb_filt') }, { at: 1500, run: fault('cl_valve2') }],
    tick: (sim, st) => {
      const s = sim.s, c = CL(s, 2); idling(s, st, tickOf(s, st)); st.hot = Math.max(st.hot || 0, c.t); st.pMin = Math.min(st.pMin ?? 9, s.me.rpm > 60 ? s.ms.g.p : 9);
      if (s.f.cl_valve2 && !c.cmd && !st.outT) st.outT = s.t; if (c.lock && st.outT && !st.inT && jobDone('cl2valve')(s)) { st.inT = s.t; st.inHot = c.t; }
    },
    diag: ['gb_filt', 'cl_valve2'], allowSlowdowns: 1,
    tasks: [
      { text: 'Gear oil filter changed over to the clean side before the oil pressure falls to its alarm', pts: 20, from: 60, within: 900, check: (s) => s.ms.g.side === 1 && s.scn.pMin > 1.5 && s.ms.g.dp < 0.9 },
      { text: 'The dirty side cleaned', pts: 10, from: 60, check: jobDone('gbfilt') },
      { text: 'The slipping clutch opened within six minutes, its plates never above 120 °C', pts: 20, from: 1500, within: 360, check: (s) => !!s.scn.outT && s.scn.hot < 120 },
      { text: 'The bridge told within three minutes that one engine is left', pts: 10, from: 1500, within: 600, check: (s) => !!s.scn.outT && told(s, 'oe', s.scn.outT, 180) },
      { text: 'Solenoid valve of clutch 2 renewed with the engine stopped and the clutch open', pts: 15, from: 1500, check: jobDone('cl2valve') },
      { text: 'Clutch 2 closed again with its plates below 60 °C', pts: 10, from: 1500, check: (s) => s.scn.inT > 0 && s.scn.inHot < 60 },
      { text: 'Both engines at sea speed with the same load, no slip', pts: 10, from: 1500, check: (s) => s.scn.inT > 0 && s.ms.cpp.pct > 88 && equal(s) && s.ms.g.cl.every((c) => c.slip < 0.3) },
      { text: 'No shut-down of an engine, no black-out', pts: 5, maintain: true, check: (s) => quiet(s) && !!s.el.bus.live },
    ],
  },
  {
    id: 'mscompare', title: '104. Medium-speed ship, at sea: two engines, one load, and both have something \u2013 compared with each other and with the shop trial, washed, and an injector changed under way', level: 'Management', ic: 'mssea', minutes: 110,
    stcw: 'A-III/2 \u00b7 manage the operation of propulsion plant machinery \u00b7 detect and identify the cause of machinery malfunctions and correct faults \u00b7 plan maintenance and repairs',
    brief: 'Sea passage at full sea speed, no alarm standing. The chief engineer wants the exhaust temperatures of both engines down before the tropics: No.2 runs hotter than No.1, and on No.1 one cylinder is off. Find out why with what the instruments show, do in service what can be done in service, and use the quiet sea for the rest: this ship can go on with one engine.',
    hints: [
      'Page "Load diagram, combinator & performance": both engines against their shop trial, corrected for air and fuel. Page "Main engines": air filter, charge air pressure, turbocharger speed, exhaust temperatures of all nine cylinders.',
      'All cylinders hot and the charge air low: the air side. The pressure loss of the air filter is measured; a dirty compressor gives less pressure at the same speed.',
      'The filter mats are changed in service. The compressor is washed in service above half load; once is not always enough: read again after each washing.',
      'One cylinder hotter than the other eight: its injection valve. That needs the engine at rest, the turning gear in and the fuel valve shut. Tell the bridge before the ship gets slower.',
      'After the work both engines go back to sea speed, and the comparison is made again. That reading is the proof.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; s.f.ms2_filt = 0.9; s.f.ms2_comp = 0.7; s.f.ms1_inj = 0.62; },
    events: [{ at: 30, run: (sim) => sim.log('CHIEF ENGINEER No.2 runs hotter than No.1, and one cylinder of No.1 is off. I want to know why, and I want it gone before we are in warm water.', 'msg') }],
    tick: (sim, st) => idling(sim.s, st, tickOf(sim.s, st)),
    diag: ['ms2_filt', 'ms2_comp', 'ms1_inj'],
    tasks: [
      { text: 'Air filter mats of No.2 main engine changed', pts: 10, check: jobDone('ms2filt') },
      { text: 'Compressor of No.2 main engine washed in service until its charge air is within 0.1 bar of No.1 at the same load', pts: 20, check: (s) => jobDone('ms2tcwc')(s) && equal(s, 6) && E(s, 1).load > 60 && near(E(s, 1).pr, E(s, 2).pr, 0.1) },
      { text: 'The bridge told that the ship runs on one engine while the injection valves are changed', pts: 10, check: (s) => told(s, 'oe') },
      { text: 'Injection valves of No.1 main engine changed under a permit', pts: 20, check: jobDone('ms1inj') },
      { text: 'Both engines back at sea speed with the same load; No.1 run for a minute without load before', pts: 15, check: (s) => jobDone('ms1inj')(s) && s.ms.cpp.pct > 88 && equal(s) && !!s.scn.inOk && s.scn.inOk[0] === 1 },
      { text: 'The proof: every cylinder within 25 °C of the mean of its engine, the two means within 12 °C of each other', pts: 20, check: (s) => jobDone('ms1inj')(s) && jobDone('ms2tcwc')(s) && equal(s) && E(s, 1).load > 60 && exhDev(E(s, 1)) < 25 && exhDev(E(s, 2)) < 25 && near(exhMean(E(s, 1)), exhMean(E(s, 2)), 12) },
      { text: 'No shut-down, no load reduction, no black-out', pts: 5, maintain: true, check: (s) => quiet(s) && s.ms.c.e.every((u) => !u.lr) && !!s.el.bus.live },
    ],
  },
  {
    id: 'msshaftgen', title: '105. Medium-speed ship, constant speed: the shaft generator alone on the switchboard, load sharing lost, and back to the combinator before the traffic', level: 'Operational', ic: 'mssea', minutes: 75,
    stcw: 'A-III/1 \u00b7 operate electrical, electronic and control systems \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 maintain a safe engineering watch',
    brief: 'Long leg in open water. The chief engineer wants the diesel generators stopped: the shaft generator shall carry the switchboard. It needs a shaft speed that does not change when the lever moves. Later the traffic gets dense: then the switchboard must no longer hang on the propulsion, and the propeller shall turn slowly again at low speed.',
    hints: [
      'CONSTANT on the propulsion control panel: the shaft stays at 120 r/min and the lever moves only the pitch. Then converter ON and SYNC & CLOSE on the page "Shaft & turbo generator"; the diesel generator is taken off afterwards.',
      'One diesel generator stays in AUTO: it has to start by itself when the shaft generator is lost.',
      'One engine carries more than the other and the sum is right: the load sharing. The higher one must not go over its limit: pitch back until the repair is done. It can be done in service.',
      'Before the traffic: two diesel generators on the switchboard, shaft generator breaker open, converter off, then COMBINATOR. In the wrong order the control refuses, or the switchboard goes dark.',
    ],
    setup: (sim) => { sim.s.mt.rate = 20; },
    events: [
      { at: 30, run: (sim) => sim.log('CHIEF ENGINEER Open water until this afternoon. Put the shaft generator on the switchboard and stop the diesel generator, one set stays in automatic.', 'msg') },
      { at: 1500, run: fault('mc_share') },
      { at: 2700, run: msg('Fishing fleet and crossing traffic ahead. In ten minutes I need manoeuvring speed, and I want the diesel generators on the board before.') },
      { at: 3300, run: ring(8, 'FULL AHEAD, manoeuvring.') }, { at: 3600, run: ring(6, 'SLOW AHEAD.') }, { at: 3900, run: ring(7, 'HALF AHEAD.') },
    ],
    tick: (sim, st) => { const s = sim.s, dt = tickOf(s, st); if (s.f.mc_share && Math.max(E(s, 1).load, E(s, 2).load) > 104) st.over = (st.over || 0) + dt; if (s.el.sg.cb && nGen(s) === 0) st.sgT = (st.sgT || 0) + dt; },
    diag: ['mc_share'],
    tasks: [
      { text: 'Constant speed mode, shaft at 120 r/min', pts: 10, from: 30, within: 900, check: (s) => s.ms.c.mode === 'const' && near(s.me.rpm, 120, 3) },
      { text: 'Shaft generator alone on the switchboard for ten minutes, a diesel generator in automatic stand-by', pts: 20, from: 30, within: 2400, check: (s) => s.scn.sgT > 600 && !!s.el.pms.auto && s.el.gen.some((g) => g.mode === 'auto' && g.phase === 'stop') },
      { text: 'Load sharing repaired, both engines with the same load again', pts: 20, from: 1500, within: 1500, check: (s) => jobDone('msshare')(s) && equal(s) },
      { text: 'Before the traffic: two diesel generators on the switchboard, shaft generator off', pts: 20, from: 2700, within: 720, check: (s) => nGen(s) >= 2 && !s.el.sg.cb },
      { text: 'Then back to the combinator: shaft speed follows the lever', pts: 15, from: 2700, within: 900, check: (s) => s.ms.c.mode === 'comb' && !s.el.sg.cb },
      { text: 'The orders in the traffic carried out: HALF AHEAD with its pitch and shaft speed', pts: 10, from: 3900, within: 300, check: (s) => s.mec.ecrTg === 7 && reached(7)(s) },
      { text: 'No black-out, no shut-down; no engine above 104 % load for more than two minutes', pts: 5, maintain: true, check: (s) => quiet(s) && !!s.el.bus.live && !(s.scn.over > 120) },
    ],
  },
  {
    id: 'mslock', title: '106. Medium-speed ship, open sea: the pitch hydraulics lost \u2013 the shaft stopped, the blades pumped to the ahead position by hand and locked, under way again', level: 'Operational / Management', ic: 'mssea', minutes: 70,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 operate pumping and hydraulic systems \u00b7 A-III/2 \u00b7 develop emergency and damage control plans and handle emergency situations',
    brief: 'Sea passage in calm weather, 60 miles off the coast. The hydraulic oil of the propeller pitch gets lost in the shaft tunnel faster than it can be filled up. Without oil the blades stay where they are, and the next order of the bridge will not be carried out. Get the ship into a state in which she can reach the anchorage with what is left.',
    hints: [
      'The level of the hydraulic tank tells how much time is left. Filling up buys minutes. Use them to tell the bridge and to choose the moment.',
      'The blades can only be moved by hand with the shaft at rest: both engines off the shaft. The ship drifts meanwhile: the bridge has to agree.',
      'A propeller without an engine goes on turning as long as the ship has way on her. The shaft brake holds it below 20 r/min, at about three knots. Who takes the way off her with the pitch astern while there is still pressure, waits less; who brings the blades to the locking position with the last oil, pumps less.',
      'Both electric pumps off and out of stand-by: they only pump the rest of the oil into the tunnel. Then LOCAL at the power pack, HAND PUMP until the scale shows 62 %, MECHANICAL LOCK.',
      'With the lock in, an engine is clutched in against a propeller that already stands at ahead pitch: a heavy load for one engine at idling speed, and its exhaust gets hot within half a minute. Have both engines running before the first clutch closes, and close the second one right after it. Shaft brake off before.',
      'Tell the bridge what it has now: ahead only, no stop by the pitch, no astern. The shaft speed follows the lever.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; s.env.distLand = 60; },
    events: [{ at: 90, run: fault('cp_leak') }],
    tick: (sim, st) => { const s = sim.s, dt = tickOf(s, st), c = s.ms.cpp; idling(s, st, dt); if (Math.abs(s.ms.g.n) < 0.002 && !st.restT && s.ship.kn < 14) st.restT = s.t; if (c.lock && s.me.rpm > 60 && s.ship.kn > 6) st.way = (st.way || 0) + dt; },
    diag: ['cp_leak'], allowShutdowns: 0,
    tasks: [
      { text: 'The bridge asked before the propeller is stopped', pts: 15, from: 90, check: (s) => { const p = s.com.perm.stop; return !!p && !!p.ok && p.t > s.scn.t0 && (!s.scn.restT || p.t < s.scn.restT); } },
      { text: 'Both clutches open, the shaft at rest', pts: 10, from: 90, check: (s) => s.scn.restT > 0 && s.ms.g.cl.every((c) => !c.cmd || c.lock) },
      { text: 'Both hydraulic pumps stopped and out of stand-by, so that the rest of the oil stays in the ship', pts: 10, from: 90, check: (s) => !s.m.cph1.on && !s.m.cph2.on && !s.m.cph1.stby && !s.m.cph2.stby },
      { text: `Blades pumped to ${CP.lock} % ahead by hand and locked mechanically`, pts: 25, from: 90, check: (s) => !!s.ms.cpp.lock && near(s.ms.cpp.pct, CP.lock, 2.5) },
      { text: 'Under way again with the pitch locked: ten minutes above 6 knots', pts: 25, from: 90, check: (s) => s.scn.way > 600 },
      { text: 'No engine above 100 % load with the pitch locked, no shut-down, no black-out', pts: 10, maintain: true, check: (s) => quiet(s) && !!s.el.bus.live && !(s.ms.cpp.lock && s.ms.e.some((e) => e.load > 102)) },
    ],
  },
];
