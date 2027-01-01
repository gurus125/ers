// The guided procedures of the second ship (js/core/guided-ms.js) carried out by a scripted watch-keeper; tools/guideplays.mjs runs them with the others.
import { CP } from '../js/models/cpp.js';

/** Helpers bound to one play. */
function hands({ sim, wait, refused }) {
  const s = sim.s, P = (op, a, label) => { const why = sim.act('propulsion', op, a, label); if (why) refused.push(`${op} ${a ?? ''}: ${why}`); return !why; };
  const done = (id) => (q) => q.mt.hist.some((h) => h.id === id && h.res === 'done'), job = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(3); wait(done(id), 4000, 5); };
  const talk = () => s.com.calls.find((c) => c.st === 'talk'), tell = (to, k) => { const why = sim.com('dial', { to, line: 'px' }); if (why) refused.push('telephone: ' + why); wait(() => !!talk(), 130, 1); const c = talk(); if (!c) return; sim.com('say', { id: c.id, k }); wait(() => !c.next, 20, 1); sim.run(4); sim.com('end', { id: c.id }); };
  const start = (k) => { P('start', k, `ME${k}: START`); wait((q) => q.ms.c.e[k - 1].ph === 'run', 90, 1); }, inn = (k) => { P('in', k, `ME${k}: CLUTCH IN`); wait((q) => q.ms.g.cl[k - 1].lock && !q.ms.c.e[k - 1].seq, 90, 1); };
  const stop = (k) => { P('stop', k, `ME${k}: STOP`); wait((q) => q.ms.c.e[k - 1].ph === 'stop' && q.ms.e[k - 1].rpm < 0.5, 400, 2); }, off = (...ids) => { for (const id of ids) { if (s.m[id].stby) sim.motor(id, 'stby'); if (s.m[id].on) sim.motor(id, 'stop'); } };
  return { s, P, done, job, tell, start, inn, stop, off };
}

export const MS_GUIDEPLAYS = {
  msready(x) {
    const { sim, wait } = x, { start, inn } = hands(x);
    sim.set('el.pms.minGens', 2, 'PMS minimum generators'); wait((s) => s.el.gen.filter((g) => g.cb).length >= 2, 240, 2); sim.motor('sgp1', 'start'); sim.motor('sgp2', 'start');
    sim.motor('cph1', 'start'); sim.motor('cph2', 'stby'); for (const id of ['mls1', 'mls2', 'mht1', 'mht2']) sim.motor(id, 'stby'); sim.valve('meStartV', 1); sim.valve('meCtlAir', 1);
    wait((s) => s.ms.c.e.every((u) => u.ready), 600, 2); start(1); start(2); sim.run(70); inn(1); sim.run(5); inn(2); sim.run(10);
  },
  msoneoff(x) {
    const { sim, wait } = x, { start, inn, stop, tell } = hands(x);
    sim.telegraph(8); wait((s) => s.ms.e[0].load + s.ms.e[1].load < 90, 600, 2); stop(2); tell('brd', 'oe'); sim.valve('msCross', 1); sim.run(120); start(2); sim.run(65); inn(2); sim.run(40);
    sim.valve('msCross', 0); sim.telegraph(9); wait((s) => s.ms.cpp.pct > 90, 900, 5); tell('brd', 'rd');
  },
  msconst(x) {
    const { sim, wait } = x, { s, P } = hands(x);
    P('mode', 'const', 'Propulsion control: CONSTANT speed'); wait((q) => Math.abs(q.me.rpm - 120) < 1, 300, 2); sim.sgen('on'); sim.sgen('close'); wait((q) => q.el.sg.cb && q.el.sg.p > 150, 400, 2);
    for (let i = 0; i < 3; i++) if (s.el.gen[i].cb) sim.gen(i, 'stop'); wait((q) => q.el.gen.every((g) => !g.cb) && q.el.gen.some((g) => g.phase === 'stop' && g.mode === 'auto'), 600, 2); sim.run(120);
    for (const i of [0, 1]) { sim.gen(i, 'start'); wait((q) => q.el.gen[i].phase === 'run', 400, 1); sim.run(10); sim.gen(i, 'sync'); wait((q) => q.el.gen[i].cb, 240, 1); }
    sim.sgen('open'); wait((q) => !q.el.sg.cb, 120, 1); sim.sgen('off'); sim.run(5); P('mode', 'comb', 'Propulsion control: COMBINATOR'); sim.run(20);
  },
  mspitchtest(x) {
    const { sim, wait } = x, { P } = hands(x), hold = (dir, until) => { P('pv', dir, `Pitch by hand ${dir > 0 ? 'AHEAD' : 'ASTERN'}`); wait(until, 120, 0.25); P('pv', 0, null); sim.run(3); };                 // the scale is read before the next movement
    sim.motor('cph2', 'start'); wait((s) => s.m.cph2.on, 20, 1); sim.run(3); sim.motor('cph1', 'stop'); sim.motor('cph1', 'stby'); sim.run(5); P('cpf', undefined, 'Pitch: hydraulic filter changed over'); sim.run(5);
    P('ploc', undefined, 'Propeller pitch: LOCAL'); hold(1, (s) => s.ms.cpp.pct > 40); hold(-1, (s) => s.ms.cpp.pct < -30); hold(1, (s) => s.ms.cpp.pct > -1.2); sim.run(5); P('ploc', undefined, 'Propeller pitch: REMOTE'); sim.run(20);
  },
  mspitchlock(x) {
    const { sim, wait } = x, { P, off } = hands(x), pump = (dir, until) => { P('php', dir, `Hand pump ${dir > 0 ? 'AHEAD' : 'ASTERN'}`); wait(until, 400, 0.5); P('php', 0, null); };
    off('cph1', 'cph2'); sim.valve('shBrake', 1, 'Shaft brake'); sim.run(3); P('ploc', undefined, 'Propeller pitch: LOCAL'); pump(1, (s) => s.ms.cpp.pct > CP.lock - 0.5); P('lock', undefined, 'Pitch locked mechanically'); sim.run(30);
    P('lock', undefined, 'Mechanical lock out'); pump(-1, (s) => s.ms.cpp.pct < 0.5); P('ploc', undefined, 'Propeller pitch: REMOTE'); sim.valve('shBrake', 0, 'Shaft brake'); sim.motor('cph1', 'start'); sim.motor('cph2', 'stby'); sim.run(30);
  },
  msfilters(x) {
    const { sim } = x, { P, job } = hands(x);
    P('lof', 1, 'ME1: oil filter changed over'); sim.run(10); job('ms1lofilt'); P('gbf', undefined, 'Gear oil filter changed over'); sim.run(10); job('gbfilt'); P('cpf', undefined, 'Pitch: hydraulic filter changed over'); sim.run(10); job('cpfilt'); sim.run(10);
  },
  mswash(x) {
    const { sim } = x, { s, job } = hands(x);
    job('ms2filt'); sim.run(60); for (let i = 0; i < 4 && (i === 0 || Math.abs(s.ms.e[0].pr - s.ms.e[1].pr) > 0.08); i++) { job('ms2tcwc'); sim.run(180); } sim.run(300);
  },
  msisolate(x) {
    const { sim, wait } = x, { P, job, tell, start, inn, stop, off } = hands(x);
    stop(2); tell('brd', 'oe'); sim.valve('msFo2', 0); wait((s) => s.ms.e[1].still > 1210, 1600, 5); P('tg', 2, 'ME2: turning gear engaged'); P('pla', 2, 'ME2: pre-lubrication off'); off('mpl2', 'mls2'); sim.run(5); job('ms2crank');
    P('tg', 2, 'ME2: turning gear disengaged'); sim.valve('msFo2', 1); P('pla', 2, 'ME2: pre-lubrication in automatic'); for (const id of ['mls2', 'mht2']) if (!sim.s.m[id].stby) sim.motor(id, 'stby'); wait((s) => s.ms.c.e[1].ready, 1200, 2); start(2); sim.run(65); inn(2); sim.run(60);
  },
};
