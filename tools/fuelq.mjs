// Fuel quality (fuelq.js): the stems and their blends, the spot test, the delivery, the sludge and where it goes,
// the wax, the distillate's CFPP, the change-over's thermal shock, the repairs, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FQ, fuelqAction, propsOf, ratingOf, tspMix, stemOf, waxOf } from '../js/models/fuelq.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
const f2 = (v) => v.toFixed(2), f3 = (v) => v.toFixed(3);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);

console.log('Stability and compatibility');
{ const sim = load('inport'), s = sim.s; const A = s.fq.A;
  T('the fuel on board alone: rating 1', ratingOf(tspMix(A, A, 0.5)) === 1, `potential ${f3(tspMix(A, A, 0.5))} %`);
  sim.fault('fq_incompat', 0.8); sim.run(1); const B = stemOf(s);
  const r = [10, 50, 90].map((p) => ratingOf(tspMix(A, B, p / 100)));
  T('a paraffinic delivery into the aromatic fuel: 50:50 the worst (4), 90:10 and 10:90 milder', r[1] >= 4 && r[0] <= r[1] && r[2] <= r[1] && r[0] >= 2, `ratings at 10/50/90 % new: ${r.join('/')}`);
  sim.fault('fq_incompat', 0.1); sim.run(1); const B2 = stemOf(s);
  T('a delivery of the same family: compatible at every ratio', [10, 50, 90].every((p) => ratingOf(tspMix(A, B2, p / 100)) <= 2), `${[10, 50, 90].map((p) => ratingOf(tspMix(A, B2, p / 100))).join('/')}`);
  sim.fault('fq_incompat', 0); sim.fault('fq_unstable', 1); sim.run(1); const B3 = stemOf(s);
  T('an unstable delivery rates 4 by itself', ratingOf(tspMix(A, B3, 1)) >= 4, `tsp ${f3(B3.tsp)} %`); }

console.log('The spot test and the delivery');
{ const sim = load('inport'), s = sim.s; sim.fault('fq_incompat', 0.8); sim.fault('fq_alsi', 0.5); sim.fault('fq_pour', 1); s.fo.bunkS.vol = 25; sim.run(2);
  T('two different samples, a mix of 90:10, 50:50 or 10:90', /different/.test(fuelqAction(s, 'spot', { a: 'bunkS', b: 'bunkS', ratio: 50 })) && /mix/.test(fuelqAction(s, 'spot', { a: 'bunkS', b: 'new', ratio: 30 })));
  T('the test starts', fuelqAction(s, 'spot', { a: 'bunkS', b: 'new', ratio: 50 }) === '' && s.fq.test.on === 1);
  T('a second test must wait for the hour', /running/.test(fuelqAction(s, 'spot', { a: 'bunkP', b: 'new', ratio: 50 })));
  sim.run(3500); T('no result before the hour', s.fq.test.on === 1 && s.fq.test.log.length === 0); sim.run(200);
  T('after the hour: rating 4, incompatible, in the record; the alarm', s.fq.test.log.length === 1 && s.fq.test.log[0].rating >= 4 && al(s, 'FQ-SPOT'), JSON.stringify(s.fq.test.log[0]));
  T('the delivery goes into a bunker tank that has room', /bunker tank/.test(fuelqAction(s, 'bunker', { tank: 'sett', vol: 100 })) && /free/.test(fuelqAction(s, 'bunker', { tank: 'bunkP', vol: 150 })));
  const v0 = s.fo.bunkS.vol; T('bunkering starts', fuelqAction(s, 'bunker', { tank: 'bunkS', vol: 150, rate: 300 }) === '' && s.fq.bunker.on === 1);
  sim.run(1900); const tk = s.fo.bunkS, p = propsOf(s.fq, tk);
  T('150 m³ received at 300 m³/h: the tank 86 % new stem, its pour point and cat fines from the blend', !s.fq.bunker.on && Math.abs(tk.vol - v0 - 150) < 2 && tk.b > 0.8 && p.pp > 30 && tk.cat > 55, `${f2(tk.vol)} m³, b ${f2(tk.b)}, pour point ${f2(p.pp)} °C, Al+Si ${f2(tk.cat)}`);
  T('cat fines above the limit in the bunker tank: the alarm', al(s, 'FQ-ALSI') || tk.cat <= 60, `Al+Si ${f2(tk.cat)} (alarm ${al(s, 'FQ-ALSI')})`);
  // the heel's blend forms sludge over hours; the old stem in the port tank does not
  sim.run(4 * 3600); T('the heel blend forms sludge over hours; the port tank stays clean', tk.sed > 0.08 && s.fo.bunkP.sed < 0.045, `bunker S sediment ${f3(tk.sed)} %, bunker P ${f3(s.fo.bunkP.sed)} %`);
  // transferred into a settling tank that still holds the old stem: the blend there is the worst
  sim.valve('foBunkP', 0); sim.valve('foBunkS', 1); sim.motor('ftp', 'start'); sim.run(1800); sim.motor('ftp', 'stop');
  T('transfer into the settling tank with the old stem: the mix recorded with the heel it met', !!s.fq.mixed && s.fq.mixed.vol > 20 && s.fo.sett.b > 0.15, JSON.stringify(s.fq.mixed));
  sim.run(4 * 3600); T('the settling tank\u2019s blend past the aged limit: the alarm', s.fo.sett.sed > FQ.tspLimit && al(s, 'FQ-SETT'), `sediment ${f3(s.fo.sett.sed)} %`); }

console.log('The sludge at sea: the purifier, the filter, the pumps; the clean tank');
{ const sim = load('sea'), s = sim.s; sim.fault('fq_incompat', 0.8); s.fq.B = { ...stemOf(s) }; s.fo.bunkS.b = 0.86; s.fo.bunkS.sed = 0.13; s.fo.sett.b = 0.35; s.fo.sett.sed = 0.22; s.fo.serv.b = 0.3; s.fo.serv.sed = 0.17; s.fq.loop.sed = 0.16; s.fq.loop.b = 0.3; sim.run(2);
  const filt0 = s.fo.filt, sl0 = s.fo.sludge, fpw0 = [1, 2, 3, 4, 5, 6].reduce((a, k) => a + (s.f['fpw' + k] || 0), 0); sim.run(3600);
  const fpw1 = [1, 2, 3, 4, 5, 6].reduce((a, k) => a + (s.f['fpw' + k] || 0), 0);
  T('an hour on the blend: the auto filter clogs faster than clean oil would, the pumps begin to stick', s.fo.filt - filt0 > 0.3 && fpw1 - fpw0 > 0.1, `filter ${f2(filt0)} -> ${f2(s.fo.filt)}, pumps +${f2(fpw1 - fpw0)}`);
  T('the purifier shoots the sludge to the sludge tank', s.fo.sludge > sl0 + 0.002, `sludge tank +${f3(s.fo.sludge - sl0)} m³`);
  T('the alarm on the service tank', al(s, 'FQ-SED'), `sediment ${f3(s.fo.serv.sed)} %`);
  // the clean tank: the port suction only, the settling tank run down and refilled with clean oil
  sim.valve('foBunkP', 1); sim.valve('foBunkS', 0); s.fo.ftpAuto = 1; const b0 = s.fo.sett.b; sim.run(4 * 3600);
  T('four hours from the clean port tank: the blend in the settling tank diluted', s.fo.sett.b < b0 - 0.05, `settling ${f2(b0)} -> ${f2(s.fo.sett.b)} new`); }

console.log('Cold flow');
{ const sim = load('sea'), s = sim.s; sim.fault('fq_pour', 1); s.fq.B = { ...stemOf(s) }; s.fo.bunkS.b = 1; s.fo.bunkS.t = 42; sim.valve('stmBunk', 0); sim.run(2);
  const w0 = waxOf(s.fq, s.fo.bunkS); sim.run(2 * 3600);
  T('a tank within 10 °C of its pour point waxes up over hours; the alarm', w0 > 0.5 && s.fo.bunkS.wax > 0.4 && al(s, 'FQ-WAX'), `target ${f2(w0)}, wax ${f2(s.fo.bunkS.wax)}`);
  sim.valve('foBunkP', 0); sim.valve('foBunkS', 1); const v0 = s.fo.bunkS.vol; sim.motor('ftp', 'start'); sim.run(1800); const dvWax = v0 - s.fo.bunkS.vol; sim.motor('ftp', 'stop');
  const sim2 = load('sea'), q = sim2.s; sim2.valve('foBunkP', 0); sim2.valve('foBunkS', 1); const v1 = q.fo.bunkS.vol; sim2.motor('ftp', 'start'); sim2.run(1800); const dvClean = v1 - q.fo.bunkS.vol;
  T('the transfer pump starves on the waxed tank', dvWax < 0.4 * dvClean, `${f2(dvWax)} m³ against ${f2(dvClean)} m³ in half an hour`);
  sim.set('fo.spBunk', 52, null); sim.valve('stmBunk', 1); sim.run(8 * 3600);
  T('heated through (set point above the pour point + 10): the wax dissolves, slower than it formed', s.fo.bunkS.wax < 0.25 && s.fo.bunkS.t > 46, `wax ${f2(s.fo.bunkS.wax)}, ${f2(s.fo.bunkS.t)} °C`);
  const sim3 = load('sea'), r = sim3.s; sim3.fault('fq_cfpp', 1); sim3.set('fo.sel', 1, null); sim3.run(2); r.fo.doServ.t = 12; r.env.tER = 12; const flt = r.fo.filt; sim3.run(1800);
  T('distillate below its CFPP in a cold engine room: the filters wax, the alarm', r.fo.filt > flt + 0.1 && al(r, 'FQ-CFPP'), `CFPP ${r.fq.mgo.cfpp} °C, service tank ${f2(r.fo.doServ.t)} °C, filter ${f2(flt)} -> ${f2(r.fo.filt)}`); }

console.log('The change-over: 2 °C/min');
{ const sim = load('sea'), s = sim.s; sim.set('fo.dgSel', 0, null); sim.run(5); const t0 = s.fo.eng.temp;
  sim.set('fo.sel', 1, null); let worst = 0; for (let t = 0; t < 1200; t += 5) { sim.run(5); worst = Math.max(worst, Math.abs(s.fo.dTdt)); }
  T('the valve thrown over at full power: far more than 2 °C/min at the pumps, the alarm, pumps stuck by the shock', worst > 4 && s.fq.nStick >= 1 && al(s, 'FQ-STICK'), `from ${f2(t0)} °C, worst ${f2(worst)} °C/min, pumps stuck ${s.fq.nStick}`);
  const sim2 = load('sea'), q = sim2.s; sim2.set('fo.dgSel', 0, null); sim2.telegraph(7); sim2.run(600); sim2.valve('stmTrace', 0);
  let worst2 = 0; for (const x of [0.25, 0.5, 0.75, 1]) { sim2.set('fo.sel', x, null); for (let t = 0; t < 900; t += 5) { sim2.run(5); worst2 = Math.max(worst2, Math.abs(q.fo.dTdt)); } if (q.fo.eng.temp < 90) sim2.set('fo.sys.cool', 1, null); }
  sim2.run(600);
  T('in four steps at half power over an hour: the gradient held near the limit, no pump stuck, the engine on MDO', worst2 < 3.5 && q.fq.nStick === 0 && q.fo.sel === 1 && q.fo.eng.temp < 70 && Math.abs(q.me.rpm) > 50, `worst ${f2(worst2)} °C/min, ${f2(q.fo.eng.temp)} °C at the engine, rpm ${f2(Math.abs(q.me.rpm))}`); }

console.log('Saved states');
{ const sim = load('sea'); const snap = JSON.parse(sim.snapshot()); delete snap.fq; for (const k of ['bunkP', 'bunkS', 'sett', 'serv']) { delete snap.fo[k].b; delete snap.fo[k].sed; delete snap.fo[k].wax; } const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the model and the tanks\u2019 fields', !!sim2.s.fq && sim2.s.fo.bunkP.b === 0 && sim2.s.fo.sett.sed > 0, `sed ${sim2.s.fo.sett.sed}`);
  const sim3 = load('inport'); sim3.fault('fq_incompat', 0.8); fuelqAction(sim3.s, 'spot', { a: 'bunkS', b: 'new', ratio: 50 }); sim3.run(60); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(3600);
  T('a running spot test survives a save and completes', sim4.s.fq.test.log.length === 1 && sim4.s.fq.test.log[0].rating >= 4); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
