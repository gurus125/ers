// Fuel separators: interface and gravity disc, Stokes' law, start sequence, sludge discharge,
// effect of throughput, temperature and fuel density, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SEP, interfaceR, discFor, discOf, stokes, cutRel, rhoW } from '../js/models/separator.js';
import { rhoHFO, fuelVisc } from '../js/core/props.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk) >= 0;
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), mm = (r) => (r * 1000).toFixed(1);
const job = (sim, id, sec = 6 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5); };
const lockOff = (sim, k) => { sim.valve(`hpur${k}Feed`, 0); sim.motor('hpur' + k, 'stop'); sim.set(`m.hpur${k}.iso`, 1, 'Isolator locked off'); return until(sim, (s) => s.fo.pur[k - 1].n < 0.02, 1200, 5); };
const sepOn = (sim, i) => until(sim, (s) => s.fo.pur[i].ph === 'sep' && s.fo.pur[i].ok === 1, 240, 1);
const backOn = (sim, k) => { sim.set(`m.hpur${k}.iso`, 0, 'Isolator closed'); sim.motor('hpur' + k, 'start'); sim.valve(`hpur${k}Feed`, 1); return until(sim, (s) => s.fo.pur[k - 1].ok === 1, 1500, 2); };

// ---------------- relations ----------------
{
  const T0 = 98, d = 122, q = SEP.qMax, ri = interfaceR(991, T0, d, q), ro = rhoHFO(T0, 991), rw = rhoW(T0), w = (SEP.rpm * Math.PI) / 30;
  const res = rw * (ri * ri - (d / 2000) ** 2) - ro * (ri * ri - SEP.rOil ** 2) - (2 * SEP.dpRef * ((fuelVisc(T0, 0) * 1e-6 * ro) / SEP.muRef)) / (w * w);
  T('interface: the two liquid columns balance in the centrifugal field', Math.abs(res) < 1e-9 && ri > SEP.rStack && ri < SEP.rTop, `${mm(ri)} mm with the Ø ${d} mm disc, residual ${res.toExponential(1)} kg/m`);
  T('  ... colder oil and a higher throughput push it outwards, a lighter fuel and a smaller disc pull it inwards', interfaceR(991, 75, d, q) > ri + 0.003 && interfaceR(991, T0, d, 1.2) < ri - 0.001 && interfaceR(960, T0, d, q) < ri - 0.01 && interfaceR(991, T0, 121, q) < ri - 0.01,
    `75 °C ${mm(interfaceR(991, 75, d, q))}, 1.2 m³/h ${mm(interfaceR(991, T0, d, 1.2))}, 960 kg/m³ ${mm(interfaceR(960, T0, d, q))}, Ø 121 ${mm(interfaceR(991, T0, 121, q))} mm`);
  let ok = true, last = -1; const tab = [];
  for (let r = 920; r <= 991; r += (r < 990 ? 10 : 1)) {
    const k = discFor(r), a = interfaceR(r, T0, SEP.discs[k], q), b = k + 1 < SEP.discs.length ? interfaceR(r, T0, SEP.discs[k + 1], q) : 1;
    if (!(a > SEP.rStack && a <= SEP.rTop - 0.006 && b > SEP.rTop - 0.006)) ok = false; if (last >= 0 && k > last) ok = false; last = k; if (r % 20 === 0 || r === 991) tab.push(`${r}: Ø ${SEP.discs[k]}`);
  }
  T('gravity disc: for every density the disc chosen keeps the interface between disc stack and top disc, the next size does not; lighter fuel, larger disc', ok, tab.join(', '));
  T('Stokes: everything is caught at no throughput, less of a mix of sizes as the cut size grows', stokes(0) === 1 && stokes(0.2) > stokes(0.5) && stokes(0.5) > stokes(1) && Math.abs(stokes(1e-4) - stokes(1.0001e-4)) < 1e-6 && Math.abs(stokes(SEP.xCat) - 0.7) < 0.01, `${f2(stokes(0.2))} / ${f2(stokes(0.5))} / ${f2(stokes(1))}`);
  T('  ... cut size with the square root of throughput and viscosity, inversely with the bowl speed', Math.abs(cutRel(SEP.qMax, SEP.muRef, 1) - 1) < 1e-9 && Math.abs(Math.sqrt(cutRel(SEP.qMax / 4, SEP.muRef, 1)) - 0.5) < 1e-9 && Math.abs(Math.sqrt(cutRel(SEP.qMax, 4 * SEP.muRef, 1)) - 2) < 1e-9 && Math.abs(Math.sqrt(cutRel(SEP.qMax, SEP.muRef, 0.5)) - 2) < 1e-9);
}

// ---------------- start of the stand-by separator ----------------
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[1];
  const seen = []; let lfMax = 0, early = 0, t = 0, tSpeed = -1, tSep = -1;
  sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1);
  for (; t < 600 && tSep < 0; t += 1) { sim.run(1); if (seen[seen.length - 1] !== p.ph) seen.push(p.ph); lfMax = Math.max(lfMax, s.m.hpur2.lf); if (p.flow > 0 && !p.seal) early++; if (tSpeed < 0 && p.n >= 0.97) tSpeed = t; if (p.ok === 1) tSep = t; }
  sim.run(60);
  T('start: run-up through the friction clutch in about five minutes with the motor above its rated load', tSpeed > 260 && tSpeed < 320 && lfMax > 1.2 && s.m.hpur2.lf < 0.8, `${tSpeed} s to full speed, load up to ${f0(lfMax * 100)} %, then ${f0(s.m.hpur2.lf * 100)} %`);
  T('  ... then bowl closed, water seal made, and only then the oil let in', seen.join(' ') === 'up close seal sep' && early === 0 && tSep - tSpeed >= SEP.tClose + SEP.tSeal - 2 && tSep - tSpeed < SEP.tClose + SEP.tSeal + 5, `${seen.join(' → ')}, ${tSep - tSpeed} s after reaching the speed`);
  sim.run(600);
  T('  ... delivering: back pressure at the clean oil outlet, interface between disc stack and top disc, no alarm', p.pOut > 1.6 && p.ri > SEP.rStack && p.ri < SEP.rTop && !al(s, 'FO-PUR2') && !al(s, 'FO-PUR2-TL'), `${f1(p.pOut)} bar, ${mm(p.ri)} mm, feed ${f1(p.tFeed)} °C`);
  sim.valve('hpur2Feed', 0); sim.motor('hpur2', 'stop'); const sl = s.fo.sludge; const rest = until(sim, (x) => x.fo.pur[1].n === 0, 1200, 5);
  T('stop: the bowl runs down for minutes and empties itself into the sludge tank', rest && s.fo.sludge > sl && !p.closed, `at rest ${f0(p.t)} s`);
}

// ---------------- six hours of service ----------------
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[0];
  const sh0 = p.shots, sl0 = s.fo.sludge; let slMax = 0, feed = 0, catIn = 0, catOut = 0, n = 0, dip = 1, away = 0;
  for (let t = 0; t < 6 * 3600; t += 2) { sim.run(2); slMax = Math.max(slMax, p.sl); feed += (p.flow / 3600) * 2; if (p.ok === 1) { catIn += s.fo.sett.cat; catOut += p.cat; n++; } else away += 2; if (p.ph === 'shoot') dip = Math.min(dip, p.n); }
  const shots = p.shots - sh0, loss = (s.fo.sludge - sl0) / feed;
  T('six hours: a sludge discharge every hour, sludge space never more than two thirds full', shots === 6 && slMax < 0.67 * SEP.vSl && slMax > 0.2 * SEP.vSl, `${shots} discharges, up to ${f0((slMax / SEP.vSl) * 100)} % full`);
  T('  ... each discharge takes about a minute of delivery and is seen as a dip of the bowl speed', away / shots > 25 && away / shots < 90 && dip < 0.975 && dip > 0.9, `${f0(away / shots)} s without delivery, speed down to ${f0(dip * SEP.rpm)} r/min`);
  T('  ... oil and sludge lost to the sludge tank: between 0.1 and 1 % of the throughput', loss > 0.001 && loss < 0.01, `${f2(loss * 100)} % of ${f1(feed)} m³`);
  T('  ... about 70 % of the cat fines caught at the rated throughput, water down to a few hundredths of a per cent', catOut / catIn < 0.34 && catOut / catIn > 0.26 && p.wat < 0.0005, `cat fines ${f1(catIn / n)} → ${f1(catOut / n)} mg/kg, water ${f2(s.fo.sett.water * 100)} → ${(p.wat * 100).toFixed(3)} %`);
  T('  ... no alarm of the purifiers', !Object.keys(s.al.st).some((k) => k.startsWith('FO-PUR') && s.al.st[k].a));
}

// ---------------- throughput and temperature ----------------
{
  const eff = (set, steam = 1) => { const sim = load('sea'), s = sim.s; sim.set('fo.purSet', set, 'Purifier throughput'); if (!steam) sim.valve('stmPur', 0); sim.run(900); const p = s.fo.pur[0]; return { e: p.eC, ri: p.ri, t: p.tFeed, ok: p.ok, al: al(s, 'FO-PUR1-TL') }; };
  const a = eff(2.3), b = eff(1.2), c = eff(0.6), d = eff(1.2, 0);
  T('lower throughput: more of the cat fines caught', b.e > a.e + 0.04 && c.e > b.e + 0.03, `${f0(a.e * 100)} % at 2.3, ${f0(b.e * 100)} % at 1.2, ${f0(c.e * 100)} % at 0.6 m³/h`);
  T('steam to the heaters shut: oil at the temperature of the settling tank, less caught, interface further out, alarm', d.t < 75 && d.e < b.e - 0.08 && d.ri > b.ri + 0.002 && d.ok === 1 && d.al, `${f1(d.t)} °C: ${f0(d.e * 100)} % caught, interface ${mm(b.ri)} → ${mm(d.ri)} mm`);
  // cold oil at full throughput: the seal breaks
  const sim = load('sea'), s = sim.s, p = s.fo.pur[0]; sim.valve('stmPur', 0); sim.valve('stmSett', 0); s.fo.sett.t = 64; const sl = s.fo.sludge;
  const br = until(sim, (x) => x.fo.pur[0].ok === 2, 900, 1); const shut = until(sim, (x) => x.fo.pur[0].al === 1, 120, 1); sim.run(60);
  T('cold oil at full throughput: the interface passes the top disc, the water seal is lost, alarm', br && al(s, 'FO-PUR1'), `feed ${f1(p.tFeed)} °C`);
  T('  ... the control unit shuts the feed after half a minute: a few litres lost, not the content of the tank', shut && p.flow === 0 && s.fo.sludge - sl < 0.04 && s.fo.sludge - sl > 0.01, `${f0((s.fo.sludge - sl) * 1000)} l to the sludge tank`);
  sim.run(600); T('  ... and nothing restarts by itself', p.ok === 2 && p.flow === 0);
  sim.set('fo.purSet', 0.8, 'Purifier throughput'); sim.set('fo.pur.0.req', 'reset', 'Alarm reset'); const again = until(sim, (x) => x.fo.pur[0].ok === 1, 120, 1); sim.run(600);
  T('  ... throughput reduced, alarm reset: the purifier seals again and holds its seal on the cold oil', again && p.ok === 1 && p.ri < SEP.rTop, `interface ${mm(p.ri)} mm at ${f1(p.flow)} m³/h`);
}

// ---------------- a lighter fuel and the gravity disc ----------------
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[0]; sim.run(600); const w0 = p.wat / s.fo.sett.water;
  s.fo.sett.rho = 960; sim.run(600);
  T('lighter fuel on the old disc: interface inside the disc stack, several times more water left in the oil', p.ri < SEP.rStack && p.ok === 1 && p.wat / s.fo.sett.water > 4 * w0, `interface ${mm(p.ri)} mm, ${(w0 * 100).toFixed(1)} → ${((p.wat / s.fo.sett.water) * 100).toFixed(1)} % of the water passes`);
  const want = discFor(960); sim.set('fo.pur.0.discSel', want, 'Gravity disc selected');
  sim.motor('hpur1', 'stop'); sim.valve('hpur1Feed', 0); sim.set('m.hpur1.iso', 1, 'Isolator locked off'); sim.run(30);
  T('  ... the disc cannot be changed while the bowl still turns', !job(sim, 'disc_hpur1', 120) && p.n > 0.5);
  until(sim, (x) => x.fo.pur[0].n < 0.02, 1200, 5); const okJ = job(sim, 'disc_hpur1'); const on = backOn(sim, 1); sim.run(600); sepOn(sim, 0);
  T('  ... disc for the new fuel fitted: interface back between disc stack and top disc, water caught again', okJ && on && discOf(s, 0) === SEP.discs[want] && p.ri > SEP.rStack && p.ri < SEP.rTop && p.wat / s.fo.sett.water < 2 * w0, `Ø ${discOf(s, 0)} mm, interface ${mm(p.ri)} mm`);
  s.fo.sett.rho = 991; const br = until(sim, (x) => x.fo.pur[0].al === 1, 600, 1);
  T('  ... heavy fuel on the large disc: the seal is lost at once', br && al(s, 'FO-PUR1'));
}

// ---------------- malfunctions ----------------
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[0]; const sl = s.fo.sludge;
  sim.fault('pur_seal1', 1); const a = until(sim, (x) => al(x, 'FO-PUR1'), 4000, 2); until(sim, (x) => x.fo.pur[0].al === 1, 120, 1);
  T('seal ring of the bowl leaking: no water seal after the next discharge, alarm, feed shut', a && p.al === 1 && s.fo.sludge - sl < 0.08, `${f0((s.fo.sludge - sl) * 1000)} l to the sludge tank`);
  sim.set('fo.pur.0.req', 'reset', 'Alarm reset'); const again = until(sim, (x) => x.fo.pur[0].al === 1, 300, 1);
  T('  ... reset: the same again', again);
  const rest = lockOff(sim, 1), okJ = job(sim, 'bowl_hpur1'); sim.set('fo.pur.0.req', 'reset', 'Alarm reset'); const on = backOn(sim, 1); sim.run(1200);
  T('  ... bowl overhauled: purifier back in service', rest && okJ && on && p.ok === 1 && !al(s, 'FO-PUR1'));
}
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[0]; sim.run(60);
  sim.fault('pur_shoot1', 1); let dip = 1, e0 = p.eC; const full = until(sim, (x) => { if (x.fo.pur[0].ph === 'shoot') dip = Math.min(dip, x.fo.pur[0].n); return x.fo.pur[0].sl > SEP.vSl; }, 8 * 3600, 2), tFull = s.t;
  T('sludge discharge incomplete: no dip of the bowl speed at the discharge, the sludge space fills up within hours', full && dip > 0.99 && p.shots >= 2, `full after ${f1(tFull / 3600)} h and ${p.shots} discharges`);
  const vib = until(sim, (x) => al(x, 'FO-PUR1-VIB'), 10 * 3600, 5), eA = p.eC, foul = p.foul;
  T('  ... sludge packs into the disc stack: vibration alarm, fewer cat fines caught', vib && eA < e0 - 0.15 && foul > 0.2, `${f1(p.vib)} mm/s, ${f0(e0 * 100)} → ${f0(eA * 100)} % caught, after ${f1(s.t / 3600)} h`);
  const trip = until(sim, (x) => x.m.hpur1.trip, 6 * 3600, 5);
  T('  ... left running: tripped on vibration', trip && al(s, 'TRIP-HPUR1'), `after ${f1(s.t / 3600)} h`);
  sim.motor('hpur1', 'reset'); const rest = lockOff(sim, 1), okJ = job(sim, 'bowl_hpur1'), on = backOn(sim, 1); sim.run(900); sepOn(sim, 0);
  T('  ... bowl and disc stack cleaned: vibration and separation as before', rest && okJ && on && p.vib < 4 && p.eC > e0 - 0.03 && p.foul < 0.05, `${f1(p.vib)} mm/s, ${f0(p.eC * 100)} % caught`);
}
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[1];
  sim.fault('pur_clutch2', 1); sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1); sim.run(3 * SEP.tUp);
  T('friction clutch slipping: still running up after three times the normal time, motor load high', p.ph === 'up' && p.n < 0.9 && s.m.hpur2.lf > 0.8, `${f0(p.n * SEP.rpm)} r/min, load ${f0(s.m.hpur2.lf * 100)} %`);
  const a = until(sim, (x) => al(x, 'FO-PUR2-N'), 1800, 5); sim.run(600);
  T('  ... never reaches its speed: alarm, no oil let into the bowl', a && p.ok === 0 && p.flow === 0 && p.n < 0.9, `${f0(p.n * SEP.rpm)} r/min`);
  const rest = lockOff(sim, 2), okJ = job(sim, 'clutch_hpur2'); sim.set('m.hpur2.iso', 0, 'Isolator closed'); sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1); const t0 = s.t; const up = until(sim, (x) => x.fo.pur[1].ok === 1, 600, 1);
  T('  ... friction pads renewed: at speed and separating in the normal time', rest && okJ && up && s.t - t0 < SEP.tUp + 40, `${f0(s.t - t0)} s`);
  const b = load('sea'), q = b.s; q.fo.pur[0].tc = 600; /* well away from the next discharge */ b.run(300); const e0 = q.fo.pur[0].eC; b.fault('pur_clutch1', 0.5); b.run(300);
  T('partly slipping clutch in service: bowl speed low alarm, still separating, fewer cat fines caught', q.fo.pur[0].n < 0.95 && q.fo.pur[0].n > 0.9 && q.fo.pur[0].eC < e0 - 0.015 && q.fo.pur[0].ok === 1 && al(q, 'FO-PUR1-N'), `${f0(q.fo.pur[0].n * SEP.rpm)} r/min, ${f0(e0 * 100)} → ${f0(q.fo.pur[0].eC * 100)} %`);
  const out = until(b, (x) => x.fo.pur[0].shots > 0 && x.fo.pur[0].ph === 'up', 4000, 2); b.run(900);
  T('  ... at the next discharge the bowl loses speed it cannot regain: the control unit lets no more oil in', out && q.fo.pur[0].ok === 0 && q.fo.pur[0].flow === 0 && q.fo.pur[0].n < 0.95, `${f0(q.fo.pur[0].n * SEP.rpm)} r/min`);
}
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[0]; sim.run(300); const e0 = p.eC;
  sim.fault('pur_heat1', 1); const a = until(sim, (x) => al(x, 'FO-PUR1-TL'), 1800, 2);
  T('feed heater fouled: feed temperature low alarm with the steam valve open, fewer cat fines caught', a && p.tFeed < SEP.tLo && !!s.v.stmPur && p.eC < e0 - 0.05, `${f1(p.tFeed)} °C, ${f0(e0 * 100)} → ${f0(p.eC * 100)} %`);
  const rest = lockOff(sim, 1), okJ = job(sim, 'heat_hpur1'), on = backOn(sim, 1); sim.run(900);
  T('  ... heater cleaned: feed back at its temperature', rest && okJ && on && p.tFeed > 96 && !al(s, 'FO-PUR1-TL'), `${f1(p.tFeed)} °C`);
}
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[1];
  sim.fault('pur_disc2', 1); sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1); const a = until(sim, (x) => x.fo.pur[1].al === 1, 900, 1);
  T('gravity disc one size too large: seal lost as soon as the oil is let in; the disc fitted can be read', a && al(s, 'FO-PUR2') && discOf(s, 1) === SEP.discs[2] && discOf(s, 1) > SEP.discs[discFor(s.fo.sett.rho)], `fitted Ø ${discOf(s, 1)} mm, for this fuel Ø ${SEP.discs[discFor(s.fo.sett.rho)]} mm`);
  const rest = lockOff(sim, 2), okJ = job(sim, 'disc_hpur2'); sim.set('fo.pur.1.req', 'reset', 'Alarm reset'); const on = backOn(sim, 2); sim.run(600);
  T('  ... right disc fitted: purifier holds its seal', rest && okJ && on && p.ok === 1 && discOf(s, 1) === SEP.discs[1], `Ø ${discOf(s, 1)} mm, interface ${mm(p.ri)} mm`);
}
{
  const sim = load('sea'), s = sim.s, p = s.fo.pur[0]; sim.run(60);
  sim.set('dw.sel', 0, 'Hydrophore pumps: MANUAL'); sim.motor('fwhp', 'stop'); sim.motor('fwhp2', 'stop'); sim.valve('dwVent', 1); const lost = until(sim, (x) => x.fw.p < 2, 3600, 2); const a = until(sim, (x) => x.fo.pur[0].al === 1, 300, 1);
  T('no operating water: the bowl cannot be kept closed, seal lost, feed shut', lost && a && al(s, 'FO-PUR1'), `hydrophore ${f1(s.fw.p)} bar`);
}

// ---------------- states of earlier releases ----------------
{
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8'));
  old.fo.pur = [{ t: 5000, ok: 1, tFeed: 98, flow: 2.3, cat: 7.5 }, { t: 0, ok: 0, tFeed: 60, flow: 0 }]; delete old.fo.purInt; delete old.fo.purT; for (const k of ['bunkP', 'bunkS', 'sett', 'serv']) delete old.fo[k].rho;
  const o = new Sim(); o.restore(JSON.stringify(old)); const p = o.s.fo.pur;
  T('state saved by an earlier release: the running purifier goes on separating, the other one is at rest', p[0].ph === 'sep' && p[0].n === 1 && p[0].seal === 1 && p[1].ph === 'stop' && o.s.fo.sett.rho === 991 && o.s.fo.purInt === SEP.int, '');
  o.run(3600); T('  ... and runs on', p[0].ok === 1 && p[0].shots >= 1 && p[0].ri > SEP.rStack, `${p[0].shots} discharge, interface ${mm(p[0].ri)} mm`);
}

console.log(fails ? `\n${fails} FAILED` : '\nall fuel separator checks passed');
process.exit(fails ? 1 : 0);
