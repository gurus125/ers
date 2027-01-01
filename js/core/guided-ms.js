// Guided procedures of the second ship: twin medium-speed engines, clutches, reduction gear, controllable-pitch propeller.
// The form is the one of guided.js, which adds these to its list.
import { CP } from '../models/cpp.js';
import { exhMean } from '../models/msalarms.js';

const U = (s, k) => s.ms.c.e[k - 1], E = (s, k) => s.ms.e[k - 1], A = (s, k) => s.ms.a[k - 1], CL = (s, k) => s.ms.g.cl[k - 1], P = (s) => s.ms.cpp;
const nGen = (s) => s.el.gen.filter((g) => g.cb).length, done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const pair = (s, a, b) => (s.m[a].on && !!s.m[b].stby) || (s.m[b].on && !!s.m[a].stby), rest = (s) => Math.abs(s.ms.g.n) < 0.002;
const both = (s) => CL(s, 1).lock && CL(s, 2).lock, equal = (s, d = 8) => both(s) && Math.abs(E(s, 1).load - E(s, 2).load) < d;
const off = (s, k) => U(s, k).ph === 'stop' && !CL(s, k).cmd && E(s, k).rpm < 1, zero = (s) => Math.abs(P(s).pct) < 4;
const told = (s, k) => s.com.know[k] !== undefined;
const ready = (s, k) => U(s, k).ph === 'run' || (U(s, k).ready && !U(s, k).block.length), stbyPumps = (s, k) => ['mls' + k, 'mht' + k].every((id) => s.m[id].stby || s.m[id].on);

export const MS_GUIDES = [
  {
    id: 'msready', ic: 'msinport', title: 'Medium-speed ship: two main engines made ready, started and clutched in',
    intro: 'The ship with two medium-speed engines lies alongside at one hour notice: the engines are warm and pre-lubricated, but starting air and control air are shut and the propeller pitch has no oil pressure. At the end both engines drive the shaft, the propeller turns with its blades at zero, and the ship can leave on the lever alone: no engine is started or reversed for a manoeuvre.',
    steps: [
      { text: 'Two generators on the main switchboard: power management set to a minimum of two', page: 'msb', done: (s) => nGen(s) >= 2 },
      { text: 'Both steering gear pumps running', page: 'steering', done: (s) => s.m.sgp1.on && s.m.sgp2.on },
      { text: 'Hydraulics of the propeller pitch: one pump running, the other one in STAND-BY, oil pressure above 12 bar', page: 'mscpp', done: (s) => pair(s, 'cph1', 'cph2') && P(s).p > 12 },
      { text: 'Stand-by pumps for lubricating oil and HT water of both engines selected', page: 'msoil', done: (s) => stbyPumps(s, 1) && stbyPumps(s, 2) },
      { text: 'Main starting air valve and control air to the engines open, at least 15 bar at the engines', page: 'air', done: (s) => s.v.meStartV > 0.5 && !!s.v.meCtlAir && s.air.pMe > 15 },
      { text: 'Nothing that blocks a start: turning gears out, pre-lubrication in automatic, shaft brake off, the panel shows READY for both engines', page: 'ecr', done: (s) => ready(s, 1) && ready(s, 2) && !s.v.shBrake },
      { text: 'START No.1 main engine: air, firing speed, fuel; it runs at 480 r/min', page: 'ecr', done: (s) => U(s, 1).ph === 'run' },
      { text: 'START No.2 main engine', page: 'ecr', done: (s) => U(s, 2).ph === 'run' },
      { text: 'A minute without load for each engine: oil pressure above 3.2 bar, HT water above 60 °C, every cylinder firing', page: 'mseng', done: (s) => [1, 2].every((k) => U(s, k).ph === 'run' && (U(s, k).t > 60 || CL(s, k).lock) && A(s, k).p > 3.2 && A(s, k).tHt > 60) },
      { text: 'CLUTCH IN No.1 with the blades at zero: the shaft comes up to 80 r/min', page: 'ecr', done: (s) => !!CL(s, 1).lock },
      { text: 'CLUTCH IN No.2: the governor brings the engine to the speed of the shaft, then the clutch closes', page: 'ecr', done: (s) => !!CL(s, 2).lock },
      { text: 'Gear oil above 1.5 bar, both clutches at full oil pressure and without slip', page: 'msgear', done: (s) => s.ms.g.p > 1.5 && both(s) && s.ms.g.cl.every((c) => c.p > 18 && c.slip < 0.3) },
      { keep: true, text: 'Blades at zero pitch until the bridge orders thrust', page: 'mscpp', done: zero },
    ],
  },
  {
    id: 'msoneoff', ic: 'mssea', title: 'Medium-speed ship: one engine taken off the shaft under way, kept ready, and back again',
    intro: 'Slow steaming, a repair, a quiet night: one of the two engines can be taken out while the other one goes on driving the ship. What matters is that the remaining engine is not overloaded, that the bridge knows that half the power is gone, and that the stopped engine can be back within minutes.',
    steps: [
      { text: 'Lever to FULL AHEAD: what both engines give now must be less than one of them can give alone', page: 'ecr', once: true, done: (s) => E(s, 1).load + E(s, 2).load < 92 || !both(s) },
      { text: 'STOP for No.2 main engine: unloaded, clutch opened, a minute without load, stopped', page: 'ecr', once: true, done: (s) => off(s, 2) && !!CL(s, 1).lock },
      { text: 'Bridge told: "We run on one engine only"', page: 'comms', once: true, done: (s) => told(s, 'oe') },
      { text: 'The stopped engine is pre-lubricated and its stand-by pumps are selected', page: 'msoil', done: (s) => (U(s, 2).ph === 'run' || (!!s.ms.plA[1] && A(s, 2).p > 0.25)) && stbyPumps(s, 2) },
      { text: 'HT cross connection open: the running engine keeps the stopped one warm', page: 'msoil', once: true, done: (s) => off(s, 2) && s.v.msCross > 0.5 && A(s, 2).tHt > 60 },
      { text: 'READY shown for No.2, then START and a minute without load', page: 'ecr', once: true, done: (s) => U(s, 2).ph === 'run' && U(s, 2).t > 60 && !CL(s, 2).lock },
      { text: 'CLUTCH IN: the load goes over until both engines carry the same', page: 'ecr', after: true, done: (s) => equal(s) },
      { text: 'Cross connection shut, lever back to NAV. FULL: the load programme raises the pitch', page: 'ecr', after: true, done: (s) => both(s) && !s.v.msCross && s.mec.ecrTg === 9 && P(s).pct > 88 },
      { text: 'Bridge told that the engine is ready again', page: 'comms', done: (s) => told(s, 'rd') },
      { keep: true, text: 'No.1 main engine below 105 % load throughout', page: 'mseng', done: (s) => E(s, 1).load < 105 },
    ],
  },
  {
    id: 'msconst', ic: 'mssea', title: 'Medium-speed ship: constant speed, the shaft generator alone on the switchboard, and back to the combinator',
    intro: 'On the combinator the shaft slows down with the lever, and a shaft generator would lose its speed. In CONSTANT mode the shaft stays at 120 r/min and the lever moves only the pitch: good for the shaft generator, bad for the propeller at low power, where turning the blades alone costs almost two megawatts. So it is for the open sea, and it is left in good order before the traffic.',
    steps: [
      { text: 'CONSTANT on the propulsion control panel: shaft at 120 r/min', page: 'ecr', once: true, done: (s) => s.ms.c.mode === 'const' && Math.abs(s.me.rpm - 120) < 3 },
      { text: 'Shaft generator: converter ON, then SYNC & CLOSE; it takes its share of the load', page: 'sgtg', once: true, done: (s) => !!s.el.sg.cb && s.el.sg.p > 100 },
      { text: 'Diesel generator unloaded and stopped; it stays in AUTO as the stand-by of the power management', page: 'msb', once: true, done: (s) => !!s.el.sg.cb && nGen(s) === 0 && !!s.el.bus.live && s.el.gen.some((g) => g.mode === 'auto' && g.phase === 'stop') },
      { text: 'Both engines with the same load, neither above 100 %', page: 'msload', done: (s) => equal(s) && E(s, 1).load < 100.5 },
      { text: 'Before the traffic: two diesel generators started, synchronised and on the board beside the shaft generator', page: 'msb', once: true, after: true, done: (s) => !!s.el.sg.cb && nGen(s) >= 2 },
      { text: 'Shaft generator breaker opened, converter OFF', page: 'sgtg', after: true, done: (s) => !s.el.sg.cb && !s.el.sg.on && nGen(s) >= 2 && !!s.el.bus.live },
      { text: 'COMBINATOR again: pitch and shaft speed follow the lever together', page: 'ecr', after: true, done: (s) => s.ms.c.mode === 'comb' && !s.el.sg.cb },
      { keep: true, text: 'Main switchboard live throughout', page: 'msb', done: (s) => !!s.el.bus.live },
    ],
  },
  {
    id: 'mspitchtest', ic: 'msstandby', title: 'Medium-speed ship: the propeller pitch tested before departure \u2013 pumps changed over, filter, local control at the power pack',
    intro: 'The ship is at stand-by, the engines are ready but not yet started, the shaft stands. Now the blades can be moved without moving the ship. The test shows what the next hours depend on: that either pump can do it alone, that the remote control follows, and that somebody can move the blades by hand at the power pack.',
    steps: [
      { text: 'Start No.2 hydraulic pump, then stop No.1 and select it as STAND-BY: the pressure stays above 12 bar', page: 'mscpp', once: true, done: (s) => s.m.cph2.on && !s.m.cph1.on && !!s.m.cph1.stby && P(s).p > 12 },
      { text: 'Change over the duplex filter; pressure loss below 1.5 bar on the new side', page: 'mscpp', once: true, done: (s) => P(s).side === 1 && P(s).dp < 1.5 },
      { text: 'LOCAL at the power pack: the remote control has no influence any more', page: 'mscpp', once: true, done: (s) => !!P(s).loc },
      { text: 'Hold VALVE AHEAD until the scale shows 40 %', page: 'mscpp', once: true, done: (s) => !!P(s).loc && P(s).pct > 38 },
      { text: 'Hold VALVE ASTERN until the scale shows 30 % astern', page: 'mscpp', once: true, done: (s) => !!P(s).loc && P(s).pct < -28 },
      { text: 'Back to zero, within 2 %; feedback and scale agree', page: 'mscpp', after: true, done: (s) => Math.abs(P(s).pct) < 2 && Math.abs(P(s).fb - P(s).pct) < 2 },
      { text: 'REMOTE: no deviation between order and feedback', page: 'mscpp', after: true, done: (s) => !P(s).loc && Math.abs(P(s).dev) < 2 && P(s).p > 12 },
      { keep: true, text: 'Shaft at rest, both clutches open', page: 'msgear', done: (s) => rest(s) && !CL(s, 1).cmd && !CL(s, 2).cmd },
    ],
  },
  {
    id: 'mspitchlock', ic: 'msinport', title: 'Medium-speed ship: the blades pumped to the ahead position by hand and locked \u2013 the drill for a ship without pitch hydraulics',
    intro: 'Without oil pressure a controllable-pitch propeller keeps the pitch it has. With the hand pump and the mechanical lock the blades are brought into a fixed ahead position, and the ship can sail with them like a ship with a fixed propeller, but without astern and without a stop. Nobody should do this for the first time at sea.',
    steps: [
      { text: 'Main engines stopped, clutches open, shaft at rest', page: 'msgear', once: true, done: (s) => off(s, 1) && off(s, 2) && rest(s) && !s.m.cph1.on && !s.m.cph2.on },
      { text: 'Shaft brake on: nobody turns the propeller while the blades are moved', page: 'msgear', once: true, done: (s) => !!s.v.shBrake && rest(s) },
      { text: 'Both electric pumps off and out of stand-by, LOCAL at the power pack', page: 'mscpp', once: true, done: (s) => !!P(s).loc && ['cph1', 'cph2'].every((id) => !s.m[id].on && !s.m[id].stby) },
      { text: `Hand pump AHEAD until the scale shows ${CP.lock} %: about two and a half minutes of work`, page: 'mscpp', once: true, done: (s) => Math.abs(P(s).pct - CP.lock) < 2 },
      { text: 'MECHANICAL LOCK in: the alarm "pitch locked" stands as long as it is in', page: 'mscpp', once: true, done: (s) => !!P(s).lock },
      { text: 'The drill is over: lock out, hand pump back to zero', page: 'mscpp', after: true, done: (s) => !P(s).lock && zero(s) },
      { text: 'REMOTE again, shaft brake off', page: 'mscpp', after: true, done: (s) => !P(s).loc && !s.v.shBrake },
      { text: 'One pump running and the other one in stand-by: no deviation, the ship can use her propeller again', page: 'mscpp', after: true, done: (s) => pair(s, 'cph1', 'cph2') && P(s).p > 12 && Math.abs(P(s).dev) < 2 },
      { keep: true, text: 'Shaft at rest throughout', page: 'msgear', done: rest },
    ],
  },
  {
    id: 'msfilters', ic: 'mssea', title: 'Medium-speed ship: three oil filters changed over and cleaned under way',
    intro: 'Each engine, the gear and the pitch hydraulics have a duplex filter: one side works, the other one is clean and waits. The pressure loss tells when it is time. The change-over is done at full speed, before the oil pressure behind the filter falls; only then may the dirty side be opened.',
    situation: 'The filters of No.1 main engine, of the gear and of the pitch hydraulics have been in service for a long time.',
    prepare: (sim) => { const m = sim.s.ms; m.a[0].dirt[0] = 0.55; m.a[0].side = 0; m.a[0].dirt[1] = 0.02; m.g.dirt[0] = 0.33; m.g.side = 0; m.g.dirt[1] = 0.02; m.cpp.dirt[0] = 0.5; m.cpp.side = 0; m.cpp.dirt[1] = 0.02; sim.s.mt.rate = 20; },
    steps: [
      { text: 'Read the pressure loss of the three filters; change over the oil filter of No.1 main engine first: it feeds ten bearings', page: 'msoil', once: true, done: (s) => A(s, 1).side === 1 && A(s, 1).p > 3.2 },
      { text: 'Dirty side cleaned under a permit to work', page: 'maint', done: done('ms1lofilt') },
      { text: 'Gear oil filter changed over', page: 'msgear', once: true, done: (s) => s.ms.g.side === 1 && s.ms.g.p > 1.5 },
      { text: 'Dirty side of the gear oil filter cleaned', page: 'maint', done: done('gbfilt') },
      { text: 'Filter of the pitch hydraulics changed over', page: 'mscpp', once: true, done: (s) => P(s).side === 1 && P(s).p > 12 },
      { text: 'Dirty side of the hydraulic filter cleaned', page: 'maint', done: done('cpfilt') },
      { keep: true, text: 'Both engines on the shaft, no shut-down', page: 'ecr', done: (s) => both(s) && !U(s, 1).sd && !U(s, 2).sd },
      { keep: true, text: 'Gear oil pressure above its alarm of 1.5 bar', page: 'msgear', done: (s) => s.ms.g.p > 1.5 },
    ],
  },
  {
    id: 'mswash', ic: 'mssea', title: 'Medium-speed ship: air side of an engine cleaned in service, the other engine as the yardstick',
    intro: 'Two equal engines on one shaft carry the same load and breathe the same air: what differs between them is their condition. A dirty air filter and a dirty compressor give less charge air and hotter exhaust. Both are cleaned at sea without stopping, and the comparison afterwards shows whether it has helped.',
    situation: 'Air filter and compressor of No.2 main engine have got dirty.',
    prepare: (sim) => { sim.s.f.ms2_filt = 0.7; sim.s.f.ms2_comp = 0.45; sim.s.mt.rate = 20; sim.run(600); },
    steps: [
      { text: 'Both engines with the same load, above 50 %: only then can they be compared', page: 'msload', done: (s) => equal(s, 6) && E(s, 1).load > 50 },
      { text: 'Filter mats of No.2 main engine changed: the pressure loss of the filter comes down to the one of No.1', page: 'maint', done: (s) => done('ms2filt')(s) && Math.abs(E(s, 1).dpF - E(s, 2).dpF) < 4 },
      { text: 'Compressor of No.2 main engine washed with water at full load', page: 'maint', once: true, done: done('ms2tcwc') },
      { text: 'Charge air of both engines within 0.1 bar: if not, wash once more', page: 'mseng', done: (s) => done('ms2tcwc')(s) && Math.abs(E(s, 1).pr - E(s, 2).pr) < 0.1 },
      { text: 'Mean exhaust temperatures of the two engines within 12 °C', page: 'mseng', done: (s) => done('ms2tcwc')(s) && Math.abs(exhMean(E(s, 1)) - exhMean(E(s, 2))) < 12 },
      { keep: true, text: 'Both engines stay on the shaft', page: 'ecr', done: (s) => !!both(s) },
    ],
  },
  {
    id: 'msisolate', ic: 'mssea', title: 'Medium-speed ship: one engine isolated for work inside while the other one drives the ship',
    intro: 'The crankcase of one engine can be opened at sea. Everything that could turn this engine or start it is taken away first: the clutch, the air, the fuel; and the crankcase is not opened before the hot parts have cooled down for twenty minutes. Afterwards the same list is gone through backwards.',
    situation: 'The crankcase inspection of No.2 main engine is due.',
    prepare: (sim) => { sim.s.mt.rate = 20; },
    steps: [
      { text: 'STOP for No.2 main engine; the other one takes the ship', page: 'ecr', once: true, done: (s) => off(s, 2) && !!CL(s, 1).lock },
      { text: 'Bridge told: "We run on one engine only"', page: 'comms', once: true, done: (s) => told(s, 'oe') },
      { text: 'Fuel valve of No.2 main engine shut', page: 'mseng', once: true, done: (s) => !s.v.msFo2 && off(s, 2) },
      { text: 'Oil goes on flowing until twenty minutes have passed since the engine stopped', page: 'msoil', once: true, done: (s) => off(s, 2) && E(s, 2).still > 1200 },
      { text: 'Turning gear of No.2 engaged, pre-lubrication off AUTO and both electric oil pumps of this engine off', page: 'mseng', once: true, done: (s) => off(s, 2) && !!U(s, 2).tg && !s.ms.plA[1] && ['mpl2', 'mls2'].every((id) => !s.m[id].on && !s.m[id].stby) },
      { text: 'Crankcase inspection under a permit to work', page: 'maint', once: true, done: done('ms2crank') },
      { text: 'Backwards: turning gear out, fuel valve open, pre-lubrication in AUTO with pressure, stand-by pumps selected; READY shown', page: 'mseng', once: true, done: (s) => done('ms2crank')(s) && !U(s, 2).tg && !!s.v.msFo2 && !!s.ms.plA[1] && stbyPumps(s, 2) && ready(s, 2) },
      { text: 'START, a minute without load with a look at the bearing temperatures, CLUTCH IN', page: 'ecr', done: (s) => done('ms2crank')(s) && equal(s, 12) },
      { keep: true, text: 'No.1 main engine drives the ship without a shut-down', page: 'ecr', done: (s) => !!CL(s, 1).lock && !U(s, 1).sd },
    ],
  },
];
