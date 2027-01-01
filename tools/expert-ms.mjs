// Scripted "competent trainee" for the exercises of the second ship (js/core/scenarios-ms.js); tools/expert.mjs plays them with the others.
import { combinator } from '../js/models/msctl.js';
import { CP } from '../js/models/cpp.js';

/** Helpers bound to one play: the propulsion commands, a job under permit, a call, an engine started and clutched in. */
export function hands({ sim, wait }) {
  const s = sim.s, P = (op, a, label) => { const why = sim.act('propulsion', op, a, label); if (why) sim.log(`Propulsion control: ${why}`, 'event'); return why; };
  const done = (id) => (q) => q.mt.hist.some((h) => h.id === id && h.res === 'done');
  const permit = (id, label) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + label); sim.run(3); if (!s.mt.jobs.some((j) => j.id === id)) sim.log('Work not started: ' + label, 'event'); };
  const job = (id, label) => { permit(id, label); wait(done(id), 3000, 5); };
  const talk = () => s.com.calls.find((c) => c.st === 'talk');
  const tell = (to, k) => { sim.com('dial', { to, line: 'px' }); wait(() => !!talk(), 120, 1); const c = talk(); if (!c) return; sim.com('say', { id: c.id, k }); wait(() => !c.next, 20, 1); sim.run(4); sim.com('end', { id: c.id }); };
  const start = (k) => { P('start', k, `ME${k}: START`); wait((q) => q.ms.c.e[k - 1].ph === 'run', 90, 1); };
  const inn = (k) => { P('in', k, `ME${k}: CLUTCH IN`); wait((q) => q.ms.g.cl[k - 1].lock && !q.ms.c.e[k - 1].seq, 90, 1); };
  const lever = (i) => sim.telegraph(i);
  const off = (...ids) => { for (const id of ids) { if (s.m[id].stby) sim.motor(id, 'stby'); if (s.m[id].on) sim.motor(id, 'stop'); } };
  /** Everything a permit for the inside of an engine asks for, and back again. */
  const isolate = (k) => { P('tg', k, `ME${k}: turning gear engaged`); sim.valve('msFo' + k, 0, `Fuel valve of main engine ${k}`); };
  const oilOff = (k) => { if (s.ms.plA[k - 1]) P('pla', k, `ME${k}: pre-lubrication off`); off('mpl' + k, 'mls' + k); };
  const restore = (k) => { if (s.ms.c.e[k - 1].tg) P('tg', k, `ME${k}: turning gear disengaged`); sim.valve('msFo' + k, 1, `Fuel valve of main engine ${k}`); if (!s.ms.plA[k - 1]) P('pla', k, `ME${k}: pre-lubrication in automatic`); for (const id of ['mls' + k, 'mht' + k]) if (!s.m[id].stby) sim.motor(id, 'stby'); wait((q) => q.ms.c.e[k - 1].ready, 1200, 2); };
  return { s, P, done, permit, job, tell, start, inn, lever, off, isolate, oilOff, restore };
}

export const MS_PLAYS = {
  msdepart({ sim, at, wait }) {
    const { s, P, start, inn, lever } = hands({ sim, wait });
    at(60); P('tg', 2, 'ME2: turning gear disengaged'); P('pla', 2, 'ME2: pre-lubrication in automatic'); sim.valve('shBrake', 0, 'Shaft brake');
    sim.set('el.pms.minGens', 2, 'PMS minimum generators'); sim.motor('sgp1', 'start'); sim.motor('sgp2', 'start'); sim.motor('cph1', 'start'); sim.motor('cph2', 'stby');
    for (const id of ['mls1', 'mls2', 'mht1', 'mht2']) sim.motor(id, 'stby');
    sim.valve('meStartV', 1, 'Main starting air valve'); sim.valve('meCtlAir', 1, 'Control air to the engines'); sim.motor('egc1', 'start'); sim.motor('egc2', 'stby');
    wait((q) => q.el.gen.filter((g) => g.cb).length >= 2, 180, 2); wait((q) => q.ms.a[1].p > 0.3, 120, 2);
    at(1200); start(1); start(2); sim.run(75); inn(1); sim.run(10); inn(2);
    for (const i of [5, 6, 7, 8]) { wait((q) => q.mec.bridgeOrder === i, 2400, 1); sim.run(4); lever(i); }
    wait((q) => Math.abs(q.ms.cpp.pct - combinator('comb', 8)[0]) < 2, 300, 2); if (s.al.unack) sim.ack();
  },
  msoneeng({ sim, wait }) {
    const { P, start, inn, lever, tell } = hands({ sim, wait });
    wait((q) => q.mec.bridgeOrder === 8, 90, 1); sim.run(5); lever(8); sim.set('mec.fine', -5, 'Fine setting of the pitch'); sim.run(240); P('stop', 2, 'ME2: STOP'); wait((q) => q.ms.c.e[1].ph === 'stop', 300, 2); tell('brd', 'oe');
    sim.valve('msCross', 1, 'HT cross connection'); wait((q) => q.mec.bridgeOrder === 9, 4300, 2); sim.run(5); start(2); sim.run(65); inn(2); sim.set('mec.fine', 0, 'Fine setting of the pitch'); lever(9); sim.valve('msCross', 0, 'HT cross connection');
  },
  msbearing({ sim, wait, report }) {
    const { s, P, job, tell, start, inn, isolate, oilOff, restore } = hands({ sim, wait });
    wait((q) => q.al.st['M1-BRG-TH'] && q.al.st['M1-BRG-TH'].a, 1200, 1); sim.run(15); sim.ack(); P('stop', 1, 'ME1: STOP'); wait((q) => !q.ms.g.cl[0].cmd, 90, 1); tell('brd', 'oe'); tell('che', 'oe'); report('ms1_brg');
    wait((q) => q.ms.c.e[0].ph === 'stop' && q.ms.e[0].still > 1230, 3000, 5); isolate(1); oilOff(1); sim.run(10); job('ms1crank', 'crankcase of ME1'); restore(1);
    if (s.ms.c.e[0].sd) P('reset', 1, 'ME1: shut-down reset'); start(1); sim.run(70); inn(1); tell('brd', 'rd');
  },
  mspitch({ sim, at, wait, report }) {
    const { s, P, lever, permit, done, off } = hands({ sim, wait }), follow = (i) => { wait((q) => q.mec.bridgeOrder === i, 1200, 1); sim.run(5); lever(i); };
    /** At the power pack: the valve held until the scale shows the pitch of the order. */
    const hand = (i) => { const to = combinator(s.ms.c.mode, i)[0], dir = Math.sign(to - s.ms.cpp.pct); P('pv', dir, `Pitch by hand ${dir > 0 ? 'AHEAD' : 'ASTERN'}`); wait((q) => (to - q.ms.cpp.pct) * dir < 1.5, 200, 0.25); P('pv', 0, null); };
    for (const i of [8, 7]) follow(i); wait((q) => q.al.st['CP-DEV'] && q.al.st['CP-DEV'].a, 120, 1); sim.ack();
    sim.motor('cph2', 'start'); wait((q) => q.m.cph2.on, 20, 0.5); sim.run(3); off('cph1'); report('cp_wear');
    follow(6); follow(5); wait((q) => q.al.st['CP-DEV'] && q.al.st['CP-DEV'].a, 120, 1); sim.ack(); P('ploc', undefined, 'Propeller pitch: LOCAL'); report('cp_valve'); hand(5);
    for (const i of [4, 3, 4]) { follow(i); hand(i); }
    at(2400); off('cph2'); sim.run(5); sim.set('m.cph1.iso', 1, 'No.1 CPP hydraulic pump isolated and locked off'); permit('cpvalve', 'proportional valve'); permit('m_cph1', 'hydraulic pump No.1'); wait((q) => done('cpvalve')(q) && done('m_cph1')(q), 1100, 5); sim.set('m.cph1.iso', 0, 'No.1 CPP hydraulic pump: isolation removed');
    sim.motor('cph2', 'start'); sim.motor('cph1', 'stby'); sim.run(10); P('ploc', undefined, 'Propeller pitch: REMOTE');
  },
  msclutch({ sim, wait, report }) {
    const { P, job, tell, start, inn } = hands({ sim, wait }), up = (tag) => wait((q) => q.al.st[tag] && q.al.st[tag].a, 1500, 1);
    up('RG-LO-FDP'); sim.run(10); sim.ack(); P('gbf', undefined, 'Gear oil filter changed over'); report('gb_filt'); job('gbfilt', 'gear oil filter');
    up('M2-CL-SLIP'); sim.run(20); sim.ack(); P('stop', 2, 'ME2: STOP'); wait((q) => !q.ms.g.cl[1].cmd, 90, 1); tell('brd', 'oe'); report('cl_valve2');
    wait((q) => q.ms.c.e[1].ph === 'stop' && q.ms.e[1].rpm < 0.5, 300, 2); job('cl2valve', 'solenoid valve of clutch 2'); wait((q) => q.ms.g.cl[1].t < 55, 1200, 5); wait((q) => q.ms.c.e[1].ready, 600, 2); start(2); sim.run(65); inn(2); tell('brd', 'rd');
  },
  mscompare({ sim, at, wait, report }) {
    const { s, P, job, tell, start, inn, isolate, restore } = hands({ sim, wait });
    at(120); report('ms2_filt'); job('ms2filt', 'air filter of ME2'); report('ms2_comp');
    for (let i = 0; i < 4 && s.ms.e[0].pr - s.ms.e[1].pr > 0.06; i++) { job('ms2tcwc', 'compressor of ME2, water washing'); sim.run(120); }
    report('ms1_inj'); P('stop', 1, 'ME1: STOP'); wait((q) => !q.ms.g.cl[0].cmd, 90, 1); tell('brd', 'oe'); wait((q) => q.ms.c.e[0].ph === 'stop' && q.ms.e[0].rpm < 0.5, 300, 2);
    isolate(1); job('ms1inj', 'injection valves of ME1'); restore(1); start(1); sim.run(70); inn(1); tell('brd', 'rd');
  },
  msshaftgen({ sim, at, wait, report }) {
    const { s, P, job, lever } = hands({ sim, wait });
    at(60); P('mode', 'const', 'Propulsion control: CONSTANT speed'); wait((q) => Math.abs(q.me.rpm - 120) < 1, 300, 2); sim.sgen('on'); sim.sgen('close'); wait((q) => q.el.sg.cb && q.el.sg.p > 250, 400, 2);
    for (let i = 0; i < 3; i++) if (s.el.gen[i].cb) sim.gen(i, 'stop');
    wait((q) => q.al.st['PC-SHARE'] && q.al.st['PC-SHARE'].a, 1900, 2); sim.ack(); sim.set('mec.fine', -14, 'Fine setting of the pitch'); report('mc_share'); job('msshare', 'load sharing line'); sim.run(30); sim.set('mec.fine', 0, 'Fine setting of the pitch');
    at(2760); sim.set('el.pms.minGens', 2, 'PMS minimum generators');
    for (const i of [0, 1]) { sim.gen(i, 'start'); wait((q) => q.el.gen[i].phase === 'run', 90, 1); sim.run(10); sim.gen(i, 'sync'); wait((q) => q.el.gen[i].cb, 180, 1); } sim.run(20); sim.sgen('open'); wait((q) => !q.el.sg.cb, 120, 1); sim.sgen('off'); P('mode', 'comb', 'Propulsion control: COMBINATOR');
    for (const i of [8, 6, 7]) { wait((q) => q.mec.bridgeOrder === i, 1200, 1); sim.run(4); lever(i); }
  },
  mslock({ sim, wait, report }) {
    const { s, P, tell, off, start, inn, lever } = hands({ sim, wait });
    wait((q) => q.al.st['CP-LVL'] && q.al.st['CP-LVL'].a, 2400, 2); sim.ack(); report('cp_leak'); tell('brd', 'qs'); lever(4); sim.run(5);
    P('stop', 1, 'ME1: STOP'); P('stop', 2, 'ME2: STOP'); wait((q) => q.ms.c.e.every((u) => u.ph === 'stop'), 300, 2); off('cph1', 'cph2');
    // the propeller windmills as long as the ship has way on her; the brake holds the shaft below 20 r/min
    wait((q) => Math.abs(q.me.rpm) < 19, 2400, 2); sim.valve('shBrake', 1, 'Shaft brake'); wait((q) => Math.abs(q.ms.g.n) < 0.001, 60, 1);
    P('ploc', undefined, 'Propeller pitch: LOCAL'); const dir = Math.sign(CP.lock - s.ms.cpp.pct); P('php', dir, `Hand pump ${dir > 0 ? 'AHEAD' : 'ASTERN'}`); wait((q) => (CP.lock - q.ms.cpp.pct) * dir < 0.5, 900, 0.5); P('php', 0, null); P('lock', undefined, 'Pitch locked mechanically'); sim.valve('shBrake', 0, 'Shaft brake');
    wait((q) => q.ms.c.e[0].ready, 600, 2); start(1); start(2); sim.run(60); inn(1); inn(2); tell('brd', 'rd'); lever(7); wait((q) => q.mec.bridgeOrder === 9, 900, 2); sim.run(4); lever(9);
  },
};
