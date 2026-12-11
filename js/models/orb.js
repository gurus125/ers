// Oil Record Book, Part I (machinery space operations, MARPOL Annex I regulation 17).
//
// The plant keeps its own record of the operations that have to be entered: every transfer,
// discharge, incineration, delivery ashore, bunkering, failure of the 15 ppm equipment and spill is
// found from the flow counters of the models, with start and stop time, quantity, the quantity
// retained in the tank afterwards and the ship's position. The entries of the engineer are compared
// with that record: an operation without an entry is missing, an entry whose times or quantities do
// not agree is wrong, an entry without an operation is false. Entries cannot be changed or removed:
// a wrong entry is struck through and written again, as in the book on board.
import { owsFailed } from './owsep.js';
import { clamp } from '../core/util.js';

export const ORB = {
  capSludge: 10, capHold: 25,                       // tank capacities [m3] as in the IOPP supplement
  rhoHfo: 0.985, rhoMdo: 0.855,                     // delivery note densities [t/m3]
  tolT: 600,                                        // times agree within ten minutes
  match: 3600,                                      // an entry belongs to the operation of its kind that started within the hour
  gap: 120,                                         // an operation ends when nothing has flowed for two minutes
  course: 75, lat0: 35.9, lon0: 14.8,               // track of the passage
  port: 'Valletta roads',
};

/**
 * Kinds of entry: code letter and item numbers of the book, the fields the engineer fills in and
 * the smallest quantity worth an entry [m3 or t].
 *   q = quantity, ret = retained in the tank after the operation, t0/t1 = start/stop, txt = remarks
 */
export const KINDS = {
  inv: { code: 'C', items: '11.1 – 11.3', name: 'Weekly inventory of the sludge tank', f: ['ret'], unit: 'm³' },
  wo: { code: 'C', items: '12.2', name: 'Sludge transferred to the waste oil tank of the incinerator', f: ['q', 't0', 't1', 'ret'], unit: 'm³', min: 0.05, abs: 0.05, tank: 'sludge' },
  drain: { code: 'C', items: '12.2', name: 'Water drained from the waste oil tank to the bilge holding tank', f: ['q', 't0', 't1', 'ret'], unit: 'm³', min: 0.01, abs: 0.02, tank: 'wo' },
  inc: { code: 'C', items: '12.3', name: 'Sludge incinerated', f: ['q', 't0', 't1', 'ret'], unit: 'm³', min: 0.004, abs: 0.004, tank: 'wo' },
  shore: { code: 'C', items: '12.1', name: 'Sludge delivered to a reception facility', f: ['q', 't0', 't1', 'ret', 'txt'], unit: 'm³', min: 0.05, abs: 0.1, tank: 'sludge' },
  well: { code: 'D', items: '13, 14, 15.3', name: 'Bilge wells pumped to the bilge holding tank', f: ['q', 't0', 't1', 'ret'], unit: 'm³', min: 0.1, abs: 0.15, tank: 'hold' },
  ows: { code: 'D', items: '13, 14, 15.1', name: 'Bilge water discharged overboard through the 15 ppm equipment', f: ['q', 't0', 't1', 'ret'], unit: 'm³', min: 0.05, abs: 0.1, tank: 'hold', pos: true },
  fail: { code: 'F', items: '19 – 21', name: 'Failure of the oil filtering equipment', f: ['t0', 'txt'] },
  acc: { code: 'G', items: '22 – 25', name: 'Accidental or other exceptional discharge of oil', f: ['q', 't0', 'txt'], unit: 'm³', min: 0.001, abs: 0.05 },
  bunk: { code: 'H', items: '26.1 – 26.3', name: 'Bunkering of fuel oil', f: ['q', 't0', 't1', 'grade', 'txt'], unit: 't', min: 1, abs: 2 },
};
export const KIND_IDS = Object.keys(KINDS);
const OWS_FAULTS = ['ows_fail', 'ows_probe', 'ows_3way', 'ows_oilv', 'ocm_fail', 'ocm_dirty'];

export function initOrb(s) {
  s.orb = {
    ops: [], ent: [], req: '',
    last: {}, act: {}, acc: 0,
    lat: ORB.lat0, lon: ORB.lon0, trk: [{ t: s.t || 0, lat: ORB.lat0, lon: ORB.lon0 }],
    failT: 0,
  };
}

const tank = (s, k) => (k === 'sludge' ? s.fo.sludge : k === 'hold' ? s.blg.hold : k === 'wo' ? s.wst.inc.wo.vol : 0);
/** Flow counters of the plant that mark an operation [m3, bunkers in tonnes]. */
function counters(s) {
  const b = s.blg, bk = s.bk;
  return { ows: b.ovb, well: b.toHold || 0, inc: s.wst.inc.burned, wo: s.wst.inc.trIn || 0, drain: s.wst.inc.drained || 0, shore: b.shore || 0, bunk: (bk.recvHfo || 0) * ORB.rhoHfo + (bk.recvDo || 0) * ORB.rhoMdo, acc: bk.spill };
}

/** Position at simulator time t from the track [degrees]. */
export function posAt(s, t) {
  const k = s.orb.trk; let a = k[0];
  for (const p of k) { if (p.t > t) { const f = clamp((t - a.t) / Math.max(p.t - a.t, 1), 0, 1); return { lat: a.lat + f * (p.lat - a.lat), lon: a.lon + f * (p.lon - a.lon) }; } a = p; }
  const f = clamp((t - a.t) / Math.max(s.t - a.t, 1), 0, 1);
  return { lat: a.lat + f * (s.orb.lat - a.lat), lon: a.lon + f * (s.orb.lon - a.lon) };
}
const dm = (x, pos, neg, w) => { const a = Math.abs(x), d = Math.floor(a + 1e-9), m = (a - d) * 60; return `${String(d).padStart(w, '0')}° ${m.toFixed(1).padStart(4, '0')}′ ${x >= 0 ? pos : neg}`; };
export const posText = (p) => `${dm(p.lat, 'N', 'S', 2)}  ${dm(p.lon, 'E', 'W', 3)}`;
/** Clock time [s of the day] -> simulator time of the latest moment with that clock time. */
export const clockToT = (s, c) => s.t - ((((s.clock - c) % 86400) + 86400) % 86400);
const hm = (c) => { c = ((Math.round(c) % 86400) + 86400) % 86400; return `${String(Math.floor(c / 3600)).padStart(2, '0')}:${String(Math.floor((c % 3600) / 60)).padStart(2, '0')}`; };
const num = (x, d = 2) => (+x).toFixed(d);

/** Text of an entry as written in the book. */
export function entryText(s, e) {
  const K = KINDS[e.k];
  const where = (t) => (e.port ? ORB.port : posText(posAt(s, t)));
  switch (e.k) {
    case 'inv': return `11.1 Sludge tank · 11.2 capacity ${ORB.capSludge} m³ · 11.3 retained ${num(e.ret)} m³`;
    case 'wo': return `12.2 ${num(e.q)} m³ of sludge from the sludge tank to the waste oil tank of the incinerator, ${hm(e.c0)} to ${hm(e.c1)}; retained in the sludge tank ${num(e.ret)} m³`;
    case 'drain': return `12.2 ${num(e.q, 3)} m³ of water drained from the waste oil tank to the bilge holding tank, ${hm(e.c0)} to ${hm(e.c1)}; retained in the waste oil tank ${num(e.ret)} m³`;
    case 'inc': return `12.3 ${num(e.q, 3)} m³ of sludge from the waste oil tank burned in the incinerator, ${hm(e.c0)} to ${hm(e.c1)} (${Math.max(0, Math.round((e.t1 - e.t0) / 60))} min); retained ${num(e.ret)} m³`;
    case 'shore': return `12.1 ${num(e.q)} m³ of sludge from the sludge tank to the reception facility at ${ORB.port}, ${hm(e.c0)} to ${hm(e.c1)}; retained ${num(e.ret)} m³${e.txt ? '; receipt: ' + e.txt : ''}`;
    case 'well': return `13 ${num(e.q)} m³ from the engine room bilge wells · 14 ${hm(e.c0)} to ${hm(e.c1)} · 15.3 to the bilge holding tank, retained ${num(e.ret)} m³`;
    case 'ows': return `13 ${num(e.q)} m³ from the bilge holding tank, retained ${num(e.ret)} m³ · 14 ${hm(e.c0)} to ${hm(e.c1)} · 15.1 through the 15 ppm equipment; start ${where(e.t0)}, stop ${where(e.t1)}`;
    case 'fail': return `19 ${hm(e.c0)} · 20 ${e.c1 === undefined ? 'unknown' : hm(e.c1)} · 21 ${e.txt || '-'}`;
    case 'acc': return `22 ${hm(e.c0)} · 23 ${where(e.t0)} · 24 about ${num(e.q)} m³ of fuel oil · 25 ${e.txt || '-'}`;
    case 'bunk': return `26.1 ${ORB.port} · 26.2 ${hm(e.c0)} to ${hm(e.c1)} · 26.3 ${num(e.q, 1)} t of ${e.grade === 'mdo' ? 'marine diesel oil' : 'heavy fuel oil'}${e.txt ? ' to ' + e.txt : ''}`;
    default: return K ? K.name : '';
  }
}

function request(s, log) {
  const o = s.orb; let r = o.req;
  if (typeof r === 'string') { try { r = JSON.parse(r); } catch { r = null; } }
  o.req = '';
  if (!r || typeof r !== 'object') return;
  if (r.op === 'strike') {
    const e = o.ent[r.i | 0];
    if (e && !e.x) { e.x = s.t; log(`ORB    Entry of ${hm(e.c)} struck through: ${KINDS[e.k].code} ${KINDS[e.k].items}`, 'event'); }
    return;
  }
  const K = KINDS[r.k];
  if (r.op !== 'add' || !K || o.ent.length >= 200) return;
  const fin = (x, lo, hi) => (Number.isFinite(+x) ? clamp(+x, lo, hi) : null);
  const e = { k: r.k, t: s.t, c: s.clock, port: s.env.inPort ? 1 : 0 };
  for (const f of K.f) {
    if (f === 'q' || f === 'ret') { e[f] = fin(r[f], 0, 5000); if (e[f] === null) return; }
    else if (f === 't0' || f === 't1') { const c = fin(r['c' + f[1]], 0, 86399); if (c === null) return; e['c' + f[1]] = c; e[f] = clockToT(s, c); }
    else if (f === 'grade') e.grade = r.grade === 'mdo' ? 'mdo' : 'hfo';
    else if (f === 'txt') e.txt = String(r.txt || '').replace(/[<>&"]/g, ' ').slice(0, 120);
  }
  if (e.t1 !== undefined && e.t1 < e.t0) e.t0 -= 86400;                    // started before midnight
  if (r.k === 'inv') e.tr = s.fo.sludge;                                   // the sounding it is compared with
  if (r.k === 'fail' && Number.isFinite(+r.c1)) e.c1 = clamp(+r.c1, 0, 86399);
  o.ent.push(e);
  log(`ORB    Entry ${K.code} ${K.items}: ${entryText(s, e)}`, 'event');
}

export function stepOrb(s, dt, log) {
  const o = s.orb;
  if (o.req) request(s, log);
  o.acc += dt; if (o.acc < 1) return;
  const h = o.acc; o.acc = 0;
  // position: dead reckoning along the track of the passage
  if (!s.env.inPort) {
    const nm = (Math.max(0, s.ship.kn) * h) / 3600, c = (ORB.course * Math.PI) / 180;
    o.lat += (nm * Math.cos(c)) / 60; o.lon += (nm * Math.sin(c)) / (60 * Math.cos((o.lat * Math.PI) / 180));
  }
  const lastP = o.trk[o.trk.length - 1];
  if (s.t - lastP.t >= 300) { o.trk.push({ t: s.t, lat: o.lat, lon: o.lon }); if (o.trk.length > 600) o.trk.splice(0, 100); }

  // operations from the flow counters
  const now = counters(s);
  for (const k of Object.keys(now)) {
    const K = KINDS[k], d = now[k] - (o.last[k] ?? now[k]); o.last[k] = now[k];
    let a = o.act[k];
    if (d > 1e-9) {
      if (!a) a = o.act[k] = { t0: s.t - h, c0: (s.clock - h + 86400) % 86400, q: 0, idle: 0, grade: k === 'bunk' ? s.bk.grade : undefined };
      a.q += d; a.idle = 0; a.t1 = s.t; a.c1 = s.clock;
    } else if (a) {
      a.idle += h;
      if (a.idle >= ORB.gap || k === 'acc') {
        delete o.act[k];
        if (a.q >= K.min) { o.ops.push({ k, t0: a.t0, t1: a.t1, c0: a.c0, c1: a.c1, q: a.q, ret: K.tank ? tank(s, K.tank) : undefined, port: s.env.inPort ? 1 : 0, grade: a.grade }); if (o.ops.length > 200) o.ops.splice(0, 50); }
      }
    }
  }
  // failure of the 15 ppm equipment: in service with one of its faults and the oil content above 15 ppm for a minute,
  // a failed meter, or a three-way valve that stays to overboard on alarm
  const bad = owsFailed(s), need = s.f.ows_3way || s.f.ocm_fail ? 10 : 60;
  if (bad) { o.failT += h; if (o.failT >= need && !o.act.fail) { o.act.fail = { t0: s.t - o.failT, c0: (s.clock - o.failT + 86400) % 86400 }; o.ops.push({ k: 'fail', t0: o.act.fail.t0, t1: o.act.fail.t0, c0: o.act.fail.c0, c1: o.act.fail.c0, q: 0, port: s.env.inPort ? 1 : 0 }); } }
  else { o.failT = 0; if (o.act.fail && !OWS_FAULTS.some((k) => s.f[k])) delete o.act.fail; }
}

const dClock = (a, b) => { const d = Math.abs(a - b) % 86400; return Math.min(d, 86400 - d); };
const qOk = (K, got, want) => Math.abs(got - want) <= Math.max(0.1 * want, K.abs || 0.05);

/**
 * Compare the entries with the operations of the plant since simulator time `since`.
 * Returns the operations with their entry and what is wrong with it, the false entries, and counts.
 */
export function orbAudit(s, since = 0) {
  const o = s.orb, used = new Set(), rows = [];
  const ent = o.ent.map((e, i) => ({ e, i })).filter((x) => !x.e.x && x.e.t >= since);
  for (const op of o.ops) {
    if (op.t1 < since) continue;
    const K = KINDS[op.k];
    const m = ent.filter((x) => x.e.k === op.k && !used.has(x.i) && dClock(x.e.c0, op.c0) <= ORB.match).sort((a, b) => dClock(a.e.c0, op.c0) - dClock(b.e.c0, op.c0))[0];
    if (!m) { rows.push({ op, why: ['no entry'] }); continue; }
    used.add(m.i);
    const e = m.e, why = [];
    if (dClock(e.c0, op.c0) > ORB.tolT) why.push(`start time (${hm(op.c0)})`);
    if (K.f.includes('t1') && dClock(e.c1, op.c1) > ORB.tolT) why.push(`stop time (${hm(op.c1)})`);
    if (K.f.includes('q') && !qOk(K, e.q, op.q)) why.push(`quantity (${num(op.q, op.k === 'inc' || op.k === 'drain' ? 3 : 2)} ${K.unit})`);
    if (K.f.includes('ret') && Math.abs(e.ret - op.ret) > Math.max(0.1 * op.ret, K.tank === 'wo' ? 0.05 : 0.3)) why.push(`quantity retained (${num(op.ret)} m³)`);
    if (op.k === 'bunk' && e.grade !== op.grade) why.push('grade of fuel');
    if ((op.k === 'fail' || op.k === 'acc') && !(e.txt && e.txt.trim().length >= 4)) why.push('reason or circumstances not stated');
    rows.push({ op, i: m.i, why });
  }
  const invs = ent.filter((x) => x.e.k === 'inv');
  const inv = invs.map((x) => ({ i: x.i, ok: Math.abs(x.e.ret - x.e.tr) <= Math.max(0.1 * x.e.tr, 0.2) }));
  const extra = ent.filter((x) => x.e.k !== 'inv' && !used.has(x.i)).map((x) => x.i);
  const good = rows.filter((r) => r.i !== undefined && !r.why.length).length;
  const pending = Object.keys(o.act).filter((k) => k !== 'fail').length;
  return { rows, inv, extra, need: rows.length, good, missing: rows.filter((r) => r.i === undefined).length, wrong: rows.filter((r) => r.i !== undefined && r.why.length).length + inv.filter((x) => !x.ok).length, pending, clean: rows.length === good && !extra.length && inv.every((x) => x.ok) };
}

/** Name of an operation of the plant record. */
export const opText = (s, op) => `${KINDS[op.k].code} ${KINDS[op.k].items} ${KINDS[op.k].name}, ${hm(op.c0)}${op.k === 'fail' || op.k === 'acc' ? '' : ' to ' + hm(op.c1)}`;
export { hm as orbClock };
