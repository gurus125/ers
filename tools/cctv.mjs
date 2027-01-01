// The camera system: the renderer on its own (depth, projection, haze, the optical depth of a plume, the horizon of a ship
// that rolls), what the cameras see (light, smoke, water, dirt, supply), the alarms that call a camera, the malfunctions and
// their repair, the nine pictures in every condition of the plant, and that the pictures follow the simulation.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CAMS, CC, camsOf, cctvAction, camView, daylight, flameHeight, flamesAt, poolOf, quality, stepCctv, visibility } from '../js/models/cctv.js';
import { Mesh, Raster, rowTau } from '../js/ui/raster.js';
import { SCENES, render, sceneOf, turn } from '../js/ui/scenes.js';
import { until } from '../js/core/procedures.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0; const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(104)} ${info}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol, f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const W = 160, H = 90, mid = (R) => (R.h >> 1) * R.w + (R.w >> 1);

console.log('The renderer');
{
  const R = new Raster(320, 180), c = mid(R); R.camera([0, 0, 0], 0, 0, 60); const nearB = new Mesh().box(5, -1, -1, 6, 1, 1, [1, 0, 0]), farB = new Mesh().box(10, -4, -3, 11, 4, 3, [0, 1, 0]); let ok = 1;
  for (const o of [[nearB, farB], [farB, nearB]]) { R.clear(); for (const m of o) R.mesh(m); if (!(R.r[c] === 1 && R.g[c] === 0 && R.g[c + 75] === 1 && near(R.depth(160, 90), 5, 0.01))) ok = 0; } T('the nearer body hides the farther one whatever the order of drawing', ok);
  const p = R.project([10, 2, 1]); T('a point 2 m to port and 1 m up, 10 m ahead: its place follows from the angles', near(160 - p[0], (160 / Math.tan(Math.PI / 6)) * 0.2, 1e-6) && near(90 - p[1], (160 / Math.tan(Math.PI / 6)) * 0.1, 1e-6), p.map((v) => f1(v)).join(' '));
  R.clear(); R.mesh(farB); const g = R.g[c]; R.haze(0.2, [0, 0, 0]); T('smoke of K = 0.2 1/m before a wall 10 m away lets exp(-2) of its light through', near(R.g[c] / g, Math.exp(-2), 1e-4), (R.g[c] / g).toFixed(4));
  const K = 0.4, D = 0.4; let sum = 0, n = 0; for (let q = 0; q < 24; q++) { R.time = q * 0.37; R.clear(); R.r.fill(1); R.g.fill(1); R.b.fill(1); for (let y = -8; y <= 8.001; y += D) R.puff([12, y, 0], 1, rowTau(K, D), [0, 0, 0]); for (let x = 40; x < 280; x += 2) { sum -= Math.log(R.r[90 * 320 + x]); n++; } }
  T('a row of puffs has, on the average, the optical depth of the plume it stands for', near(sum / n, 2 * K, 0.07), `${f2(sum / n)} for ${f2(2 * K)}`);
  const sky = { top: [0, 0, 1], hor: [0, 0, 1], sea: [0, 1, 0] }; R.U = [0, Math.sin(0.2), Math.cos(0.2)]; R.clear(sky); const isSea = (x, y) => R.g[y * 320 + x] > 0.5, edge = (x) => { for (let y = 0; y < 180; y++) if (isSea(x, y)) return y; return 180; }, slope = Math.atan((edge(60) - edge(260)) / 200); R.U = [0, 0, 1];
  T('the horizon tilts by the angle of the roll', near(Math.abs(slope), 0.2, 0.012), `${f1((Math.abs(slope) * 180) / Math.PI)}° for ${f1((0.2 * 180) / Math.PI)}°`);
}
console.log('What can be seen');
{
  T('visibility in smoke: 3 / K for things that reflect light, 8 / K for lamps and flames', visibility(1) === 3 && visibility(1, 1) === 8 && visibility(0) === CC.far); T('Heskestad: 1 MW on a pool of 1 m burns 2.7 m high', near(flameHeight(1000, 1), 0.235 * 1000 ** 0.4 - 1.02, 1e-9), `${f2(flameHeight(1000, 1))} m`); T('pool of the heat it gives, 1.5 MW per square metre', near((Math.PI / 4) * poolOf(3000) ** 2, 2, 1e-9));
  const s = load('sea').s; s.clock = 12 * 3600; const d = daylight(s); s.clock = 1 * 3600; T('daylight at noon, darkness after midnight', d === 1 && daylight(s) === 0);
}
/** Mean and spread of the brightness of a picture. */
const look = (R) => { let a = 0, b = 0; const n = R.w * R.h; for (let i = 0; i < n; i++) { const v = (R.out[4 * i] + R.out[4 * i + 1] + R.out[4 * i + 2]) / 3; a += v; b += v * v; } a /= n; return { m: a, sd: Math.sqrt(Math.max(b / n - a * a, 0)) }; };
const picture = (s, id, tm = 50) => { const R = new Raster(W, H), st = {}; turn(st, s, 0.1); const v = render(R, s, id, st, tm, undefined, {}); return { R, v, ...(v.sig ? { m: 0, sd: 0 } : look(R)) }; };
console.log('The nine cameras in all conditions');
{
  T('nine cameras, each with its scene', CAMS.length === 9 && CAMS.every((c) => SCENES[c.id]) && Object.keys(SCENES).length === 9);
  { const s = load('mssea').s, own = camsOf(s); T('the second ship: nine cameras too, the two of the engine room with scenes of their own', own.length === 9 && own.every((c) => sceneOf(s, c.id)) && own.filter((c) => sceneOf(s, c.id) !== SCENES[c.id]).map((c) => c.id).join() === 'top,bot', own.filter((c) => sceneOf(s, c.id) !== SCENES[c.id]).map((c) => c.name).join('; ')); }
  for (const ic of ['cold', 'inport', 'power', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea']) { const sim = load(ic), s = sim.s; sim.run(30); let bad = '', lo = 255; for (const c of CAMS) { const p = picture(s, c.id); lo = Math.min(lo, p.m); if (p.v.sig ? s.el.esb.live : !(p.m > 12 && p.sd > 6 && p.R.gain > 0 && Number.isFinite(p.m))) bad += `${c.id}(${p.v.sig || f0(p.m) + '/' + f0(p.sd)}) `; } T(`${ic}: nine pictures, neither black nor without content`, !bad, bad || `darkest mean ${f0(lo)}`); }
}
console.log('The pictures follow the plant');
{
  const sim = load('sea'), s = sim.s; sim.run(5); const st = {}; turn(st, s, 0); const a = st.phi || 0; turn(st, s, 0.5); T('the flywheel turns with the engine: 6 degrees a second per rpm', near((((st.phi - a) % 360) + 360) % 360, (6 * s.me.rpm * 0.5) % 360, 0.5), `${f0(st.phi - a)}° in half a second at ${f0(s.me.rpm)} rpm`);
  const diff = (x, y) => { let n = 0; for (let i = 0; i < x.R.out.length; i += 4) if (Math.abs(x.R.out[i] - y.R.out[i]) > 25) n++; return n / (W * H); };
  const r0 = picture(s, 'sgr'); s.sg.rudder = 30; const r1 = picture(s, 'sgr'); T('the tiller stands where the rudder is', diff(r0, r1) > 0.01, `${f1(100 * diff(r0, r1))} % of the picture changed`); s.sg.rudder = 0;
  {
    // the second ship: engines at their own speed, the shaft six times slower; a clutch that is out lets its engine stand or run on alone; the hand of the pitch scale
    const q = load('mssea'), z = q.s; q.run(5); const w = {}, d = (a, b) => (((b - a) % 360) + 360) % 360; turn(w, z, 0); const e0 = w.e.slice(), p0 = w.phi || 0; turn(w, z, 0.1); T('second ship: engines and propeller shaft turn at their own speeds', near(d(e0[0], w.e[0]), (0.6 * z.ms.e[0].rpm) % 360, 0.5) && near(d(e0[1], w.e[1]), (0.6 * z.ms.e[1].rpm) % 360, 0.5) && near(d(p0, w.phi), (0.6 * z.me.rpm) % 360, 0.5) && near(z.ms.e[0].rpm / z.me.rpm, 6, 0.01), `${f0(z.ms.e[0].rpm)}, ${f0(z.ms.e[1].rpm)} and ${f0(z.me.rpm)} r/min`);
    const g0 = picture(z, 'bot'); z.ms.cpp.pct = -40; z.ms.cpp.fb = -40; const g1 = picture(z, 'bot'); T('... the hand on the oil distribution box stands at the pitch', diff(g0, g1) > 0.0005, `${f2(100 * diff(g0, g1))} % of the picture changed`);
    const big = (id) => { const R = new Raster(640, 360), st = {}; turn(st, z, 0); render(R, z, id, st, 50, undefined, {}); return R.out.slice(); }, green = (x, y) => { let n = 0; for (let i = 1; i < x.length; i += 4) if (x[i] - y[i] > 40) n++; return n; };      // lamps are small: looked at in the picture of full size
    const c0 = big('bot'); z.ms.g.cl[1].lock = 0; z.ms.g.cl[1].cmd = 0; z.ms.g.cl[1].p = 0; const c1 = big('bot'); T('... the lamp of a clutch goes out with the clutch', green(c0, c1) > 3, `${green(c0, c1)} points less green`);
    const r2 = big('top'); z.ms.e[0].rpm = 0; z.ms.c.e[0].ph = 'stop'; const r3 = big('top'); T('... and the running lamp of an engine with the engine', green(r2, r3) > 3, `${green(r2, r3)} points less green`);
  }
  const b0 = picture(s, 'blr'); s.stm.brn.state = 'fire'; s.stm.mFuel = 0.04; s.stm.cmb.lam = 1.2; const b1 = picture(s, 'blr'); T('the sight glass of the burner shows the flame', diff(b0, b1) > 0.0002, `${f2(100 * diff(b0, b1))} %`);
}
console.log('Fire, blackout, water');
{
  const sim = load('sea'), s = sim.s, x = s.cam; x.sel = 'sgr'; sim.fault('fire_er', 1); const t = until(sim, (q) => q.cam.sel === 'pur', 120, 1); T('fire in the purifier room: its alarm puts the camera on the large screen', t > 10 && t < 60, `after ${f0(t)} s`);
  T('... flames in the picture, height by their heat', flamesAt(s, 'pur') && flamesAt(s, 'pur').h > 0.2 && !flamesAt(s, 'dg'), `${f1(flamesAt(s, 'pur').h)} m`); const p0 = picture(s, 'pur'); sim.run(240); const v = camView(s, 'pur'), p1 = picture(s, 'pur');
  T('... four minutes later the camera is blind, lamps are seen farther than walls', v.vis < 3 && v.visLamp > 2.5 * v.vis && p1.sd < p0.sd && /smoke/.test(quality(v)), `walls ${f1(v.vis)} m, lamps ${f1(v.visLamp)} m, contrast ${f0(p0.sd)} to ${f0(p1.sd)}`);
  const up = camView(s, 'top').K, low = camView(s, 'bot').K; T('... smoke fills the space from the top', up > low && low > 0, `K ${f2(up)} above, ${f2(low)} at the floor plates`); T('... no smoke in the steering gear and on deck', camView(s, 'sgr').K === 0 && camView(s, 'man').K < 0.02);
}
{
  const sim = load('sea'), s = sim.s, x = s.cam; x.auto = 0; x.sel = 'sgr'; sim.fault('fire_er', 1); sim.run(60); T('without the link the operator’s camera stays', x.sel === 'sgr' && s.fire.detect === 1); T('camera chosen, unknown camera refused, system switched off and on', cctvAction(s, 'sel', 'dg') === '' && x.sel === 'dg' && /no such/.test(cctvAction(s, 'sel', 'zz')) && cctvAction(s, 'power') === '' && camView(s, 'dg').sig === 'SYSTEM OFF' && cctvAction(s, 'power') === '');
}
{
  const sim = load('sea'), s = sim.s, x = s.cam; sim.run(5); s.el.bus.live = 0; const e = camView(s, 'dg'); s.el.esb.live = 0; const v = camView(s, 'dg'); T('main board dead: emergency lighting; both dead: infrared lamps, grey picture, the battery carries the system', e.light === CC.emergency && !e.sig && v.ir && !v.sig && x.sup === 1, `${quality(e)}; ${quality(v)}`);
  const p = picture(s, 'dg'); let col = 0; for (let i = 0; i < p.R.out.length; i += 4) col = Math.max(col, Math.abs(p.R.out[i] - p.R.out[i + 2])); T('... the infrared picture has no colours but shows the room', col <= 2 && p.sd > 6, `contrast ${f0(p.sd)}`);
}
{
  const sim = load('inport'), s = sim.s, x = s.cam; sim.run(5); s.el.bus.live = 0; s.el.esb.live = 0; let n = 0; while (x.ups > 0 && n < 4e4) { stepCctv(s, 0.25); n++; } const out = camView(s, 'fun').sig;
  T('without the emergency switchboard the battery lasts half an hour, then no picture', near(n * 0.25, CC.ups, 5) && out === 'NO SUPPLY', `${f0((n * 0.25) / 60)} min`); s.el.esb.live = 1; for (let i = 0; i < 4 * 3600; i++) stepCctv(s, 0.25); T('... supply back: pictures at once, half charged after an hour', !camView(s, 'fun').sig && near(x.ups, 0.5, 0.01), `${f0(100 * x.ups)} %`);
}
{
  const sim = load('sea'), s = sim.s; sim.fault('fld_swpipe', 1); const t = until(sim, (q) => camView(q, 'blg').water > 0.2, 3600, 5); T('flooding: the water stands in the picture of the bilge camera, which its alarm has called', t > 0 && (s.cam.sel === 'blg' || s.cam.seen.blg > 0), `${f1(camView(s, 'blg').water)} m after ${f0(t / 60)} min`);
}
console.log('Malfunctions, dirt, older states');
{
  const sim = load('sea'), s = sim.s; s.mt.rate = 60; const job = (id) => { sim.set('mt.req', 'start:' + id, 'job'); until(sim, (q) => q.mt.hist.some((h) => h.id === id && h.res === 'done'), 900, 2); sim.run(40); };
  sim.fault('cam_pur', 1); sim.run(40); T('one camera failed: the others go on, alarm', camView(s, 'pur').sig !== '' && !camView(s, 'dg').sig && s.cam.out === 1 && al(s, 'CAM-OUT')); job('campur'); T('... renewed', s.cam.out === 0 && !al(s, 'CAM-OUT'));
  sim.fault('cam_net', 1); sim.run(40); T('network switch failed: no picture at all', s.cam.out === 9 && al(s, 'CAM-OUT') && CAMS.every((c) => camView(s, c.id).sig)); job('camnet'); T('... renewed', s.cam.out === 0);
  const a = picture(s, 'top').sd; sim.fault('cam_lens', 1); sim.run(80); const b = picture(s, 'top').sd; T('oil mist on a lens: the picture loses its contrast, alarm', b < 0.8 * a && al(s, 'CAM-LENS') && quality(camView(s, 'top')) === 'lens dirty', `${f0(a)} to ${f0(b)}`); job('camclean'); T('... wiped, and all other lenses with it', !al(s, 'CAM-LENS') && camView(s, 'top').dirt < 0.05 && s.cam.dirt.fun < 0.05);
  const o = JSON.parse(sim.snapshot()); delete o.cam; const n = new Sim(); n.restore(JSON.stringify(o)); n.run(5); T('a state saved before this release: cameras in service', !!n.s.cam && n.s.cam.sup === 1 && !camView(n.s, 'fun').sig);
}
{
  const sim = load('sea'), s = sim.s, R = new Raster(640, 360), st = {}; sim.run(1); turn(st, s, 0.1); let worst = 0, name = ''; for (const c of CAMS) { render(R, s, c.id, st, 1, 0.1, {}); const t0 = performance.now(); for (let i = 0; i < 3; i++) render(R, s, c.id, st, 1 + i, 0.1, {}); const q = (performance.now() - t0) / 3; if (q > worst) { worst = q; name = c.id; } } console.log(`     slowest picture of 640 x 360: ${f0(worst)} ms (${name})`);
}
console.log(fails ? `\n${fails} check(s) failed` : '\ncameras: all checks passed'); process.exit(fails ? 1 : 0);
