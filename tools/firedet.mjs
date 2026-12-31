// Fire detection and fire alarm system (firedet.js): the thresholds and the nuisance sources, the two-minute general alarm,
// acknowledge / silence / reset, the loop faults that survive and the one that loses detectors, the disconnection with the
// timer and the patrol, the test mode and the tests, the power supplies and the battery, the engine room fire through the
// panel into the fire model, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FD, DETS, fireDetAction as A, overdueTests, anyIsolated } from '../js/models/firedet.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const f1 = (v) => v.toFixed(1);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const load = (ic = 'sea') => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };

console.log('Signals: the galley smoke, the two minutes, acknowledge, reset');
{ const sim = load(), s = sim.s, x = s.fd;
  T('at sea the panel is normal, on the mains, battery full, no fault', !x.panel.fire && !x.panel.fault && x.panel.mains && x.panel.batt > 95, `src ${x.panel.src}, batt ${f1(x.panel.batt)} %`);
  sim.fault('fd_galley', 1); let tA = 0; while (tA < 400 && x.det['S4-02'].st !== 1) { sim.run(5); tA += 5; } sim.run(5); T('cooking smoke: the galley lobby smoke detector alarms (when the smoke comes), the panel shows FIRE and the alarm system too', x.det['S4-02'].st === 1 && x.panel.fire === 1 && x.panel.newAlarm === 1 && al(s, 'FD-FIRE'), `after ${tA} s: S4-02 smoke ${x.det['S4-02'].smoke} %/m against ${x.det['S4-02'].thr}`);
  T('the galley heat detector (2.4.2.4) is not fooled by the smoke', x.det['S4-01'].st === 0, `S4-01 ${x.det['S4-01'].temp} °C`);
  sim.run(60); T('not yet two minutes: no general alarm', x.panel.general === 0 && x.panel.tNew > 60, `${x.panel.tNew.toFixed(0)} s`); sim.run(70); T('two minutes unacknowledged: the general alarm sounds of itself (2.5.1.1)', x.panel.general === 1 && al(s, 'FD-GA') && x.panel.nGa === 1);
  T('a reset with the detector still in smoke is refused for it', /still in alarm/.test(A(s, 'reset')) && x.det['S4-02'].st === 1);
  A(s, 'ack'); sim.run(5); T('acknowledged: the signal stays, the two-minute clock stops', x.det['S4-02'].ack === 1 && x.panel.newAlarm === 0);
  A(s, 'silence'); T('silenced: the state shown', x.panel.silenced === 1);
  sim.fault('fd_galley', 0); let t = 0; while (t < 1200 && x.det['S4-02'].smoke > 2) { sim.run(10); t += 10; } T('the smoke gone the detector still latches until reset (2.5.1.7 clears what has cleared)', x.det['S4-02'].st === 1 && x.det['S4-02'].smoke < 2);
  T('reset: back to normal, the general alarm stops', A(s, 'reset') === '' && x.det['S4-02'].st === 0 && (sim.run(2), x.panel.general === 0 && x.panel.fire === 0));
  sim.fault('fd_galley', 1); sim.run(30); A(s, 'ack'); T('a second alarm is a new signal (2.1.6.3): counted, acknowledged again', x.det['S4-02'].nAl === 2 && x.nuisance === 2); sim.fault('fd_galley', 0); sim.run(600); A(s, 'reset'); }

{ const sim = load(), s = sim.s, p = s.fd.panel; sim.fault('fire_er', 1); let t0 = -1, n0 = 0, later = 0, tG = -1; for (let t = 0; t < 300 && tG < 0; t++) { sim.run(1); const n = Object.values(s.fd.det).filter((d) => d.st === 1).length; if (t0 < 0 && n) { t0 = t; n0 = n; } else if (n > n0) { n0 = n; later = t - t0; } if (p.general) tG = t; }
  T('a growing fire: further detectors do not start the two minutes again, the general alarm comes two minutes after the first signal', t0 >= 0 && later > 5 && Math.abs(tG - t0 - 120) <= 2, `first signal after ${t0} s, ${n0} detectors, the last ${later} s later; general alarm after another ${tG - t0} s`); }

console.log('Faults: the open circuit, the wire-to-wire fault, the earth fault, the charger');
{ const sim = load(), s = sim.s, x = s.fd;
  sim.fault('fd_open', 1); sim.run(10); T('an open circuit on S2: a fault signal distinct from fire, every detector still identified (2.1.6.1)', x.panel.fault === 1 && !x.panel.fire && /open circuit/.test(x.sec.S2.fault) && DETS.filter((d) => d.sec === 'S2').every((d) => x.det[d.id].st !== 4) && al(s, 'FD-FAULT'));
  sim.fault('fd_open', 0); sim.fault('fd_short', 1); sim.run(10); T('a wire-to-wire fault: the isolators cut detectors 04 to 06 out of surveillance', x.det['S2-04'].st === 4 && x.det['S2-05'].st === 4 && x.det['S2-06'].st === 4 && x.det['S2-03'].st === 0 && x.zone[4] === 2, `zones ${x.zone.join('')}`);
  sim.fault('fd_hotwork', 1); sim.run(30); T('welding smoke at a detector cut out: nothing seen (the space needs a patrol)', x.det['S2-05'].st === 4 && !x.panel.fire); sim.fault('fd_hotwork', 0); sim.fault('fd_short', 0); sim.run(10);
  sim.fault('fd_earth', 1); sim.run(10); T('an earth fault on S3: a fault signal, the detectors working', /earth/.test(x.sec.S3.fault) && x.det['S3-01'].st === 0 && x.panel.fault === 1); sim.fault('fd_earth', 0); sim.run(10); T('the fault cleared: the fault signal resets of itself (2.5.1.7)', x.panel.fault === 0 && !x.sec.S3.fault);
  sim.fault('fd_loop', 1); sim.run(10); T('the older loop fault (purifier room and boiler flat) still works through the panel and the fire model', x.det['S1-01'].st === 4 && x.det['S2-03'].st === 4 && s.fire.zones[0] === 2 && s.fire.zones[3] === 2); sim.fault('fd_loop', 0); }

console.log('The disconnection for hot work, the patrol, the timer, the tests');
{ const sim = load(), s = sim.s, x = s.fd;
  T('call points are not disconnected', /call points/.test(A(s, 'iso', { id: 'S2-09', hours: 1 })));
  A(s, 'iso', { id: 'S2-05', hours: 1 }); A(s, 'iso', { id: 'S2-06', hours: 1 }); sim.run(5); T('the workshop detectors disconnected for an hour: isolated, the zone shows it', x.det['S2-05'].st === 3 && x.det['S2-06'].st === 3 && x.zone[4] === 3 && anyIsolated(s));
  sim.fault('fd_hotwork', 1); sim.run(60); T('the welding smoke gives no alarm', !x.panel.fire && x.nuisance === 0);
  sim.run(600); T('ten minutes without a patrol posted: the alarm (2.1.1)', al(s, 'FD-ISO') && x.sec.S2.isoNoPatrol === 1); A(s, 'patrol', 'S2'); sim.run(5); T('the patrol posted: the alarm clears', !x.sec.S2.isoNoPatrol);
  sim.fault('fd_hotwork', 0); sim.run(3000); T('the timer restores the detectors after the hour; the patrol flag drops', !x.det['S2-05'].iso && x.det['S2-05'].st === 0 && !x.sec.S2.patrol && x.log.some((e) => /restored to surveillance by the timer/.test(e.text)));
  T('a detector test needs the panel in TEST mode', /TEST mode/.test(A(s, 'test', 'S2-07'))); A(s, 'testmode', 1); T('under test the detector shows, the general alarm never comes', A(s, 'test', 'S2-07') === '' && (sim.run(5), x.det['S2-07'].st === 1 && x.det['S2-07'].test === 1 && !al(s, 'FD-FIRE')) && (sim.run(150), x.panel.general === 0 && x.det['S2-07'].st === 0), `after the test: state ${x.det['S2-07'].st}`);
  const over0 = overdueTests(s).length; for (const d of DETS) if (d.type !== 'M' && s.mt.h.cal - x.det[d.id].lastTest > FD.test.interval) A(s, 'test', d.id); sim.run(30); T('the overdue tests cleared by testing the detectors on the round', over0 > 0 && overdueTests(s).length === 0, `${over0} were overdue`); A(s, 'testmode', 0);
  sim.fault('fd_dirty', 1); let t = 0; while (t < 2 * 3600 && x.det['S3-02'].st !== 1) { sim.run(60); t += 60; } T('a dirty cabin detector grows over-sensitive and alarms on nothing within about an hour', x.det['S3-02'].st === 1 && x.det['S3-02'].thr < 1 && t < 5400, `after ${f1(t / 60)} min, threshold ${f1(x.det['S3-02'].thr)} %/m`);
  A(s, 'ack'); A(s, 'testmode', 1); A(s, 'test', 'S3-02'); T('the test of the dirty detector says so', x.log.some((e) => /dirty/.test(e.text))); A(s, 'testmode', 0); sim.fault('fd_dirty', 0); }

console.log('The power supplies and the battery; the engine room fire through the panel');
{ const sim = load(), s = sim.s, x = s.fd;
  sim.fault('fd_power', 1); sim.run(30); T('the mains breaker tripped: the panel changes over to its battery (2.2.1), alarm, working', !x.panel.mains && x.panel.src === 'battery' && al(s, 'FD-POWER') && !x.panel.dead);
  sim.run(3600 * 2); T('two hours on the battery in standby: about four per cent gone', x.panel.batt > 94 && x.panel.batt < 97.5, `${f1(x.panel.batt)} %`);
  x.panel.batt = 30.4; sim.run(1800); T('the battery low alarm', al(s, 'FD-BATT') && x.panel.batt < 30, `${f1(x.panel.batt)} %`);
  const b0 = x.panel.batt; A(s, 'mains'); sim.run(600); T('the breaker closed: back on the mains, the battery charging', x.panel.mains && x.panel.batt > b0 + 1, `${f1(b0)} -> ${f1(x.panel.batt)} %`);
  x.panel.batt = 0.1; sim.fault('fd_power', 1); sim.run(400); T('mains lost with the battery exhausted: the panel dead, every zone not monitored', x.panel.dead === 1 && x.zone.every((z) => z === 2)); sim.fault('fd_power', 0); A(s, 'mains'); sim.run(60);
  sim.fault('fire_er', 1); let t = 0; while (t < 300 && x.det['S1-01'].st !== 1) { sim.run(5); t += 5; } T('a purifier room fire: the smoke detector first, the fire model\u2019s zone from the panel', x.det['S1-01'].st === 1 && s.fire.zones[0] === 1 && s.fire.detect === 1, `after ${t} s`);
  while (t < 600 && x.det['S1-02'].st !== 1) { sim.run(5); t += 5; } T('then the heat detector of the same room', x.det['S1-02'].st === 1, `after ${t} s`);
  A(s, 'ack'); T('the general alarm raised by hand once the fire is confirmed', A(s, 'ga') === '' && x.panel.general === 1 && x.panel.out.fans === 1); }

console.log('Saved states');
{ const sim = load(); const snap = JSON.parse(sim.snapshot()); delete snap.fd; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the panel in normal surveillance', !!sim2.s.fd && sim2.s.fd.panel.fire === 0 && Object.keys(sim2.s.fd.det).length === DETS.length);
  const sim3 = load(); A(sim3.s, 'iso', { id: 'S2-05', hours: 2 }); sim3.run(600); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(60);
  T('a disconnection in progress survives a save with its timer', sim4.s.fd.det['S2-05'].iso === 1 && sim4.s.fd.det['S2-05'].isoT > sim3.s.fd.det['S2-05'].isoT); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
