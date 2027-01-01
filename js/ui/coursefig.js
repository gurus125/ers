// The figure of the course of an exercise: one time axis, above the lanes of what was ordered, set, said and done, below the
// curves of the readings, one scale for each. Returns SVG as text, for the screen and for paper; no DOM is used here.
import { ALARM_BY_TAG } from '../core/alarms.js';
import { LIMITS } from '../core/exam-data.js';
import { MS_LIMITS, READINGS } from '../core/readings.js';
import { COURSE, reactions, rowAt, span, standing, worst } from '../core/course.js';

export const SCREEN = { ink: '#d7e0e8', dim: '#8496a8', grid: '#1e2933', axis: '#3a4a5a', band: '#131a22', line: '#35b6ff', alarm: '#ffb020', stop: '#ff5d5d', fault: '#b79bff', act: '#35b6ff', ok: '#2fd67b', bad: '#ff5d5d', call: '#6fe3c9', own: '#9aa9b8' };
export const PAPER = { ink: '#111111', dim: '#555555', grid: '#e4e4e4', axis: '#9a9a9a', band: '#f6f6f6', line: '#1766a8', alarm: '#c97800', stop: '#c02020', fault: '#6a48b8', act: '#1766a8', ok: '#1d7a43', bad: '#c02020', call: '#2a7f72', own: '#666666' };
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (x) => (Math.round(x * 10) / 10).toString(), two = (n) => String(n).padStart(2, '0');
/** Seconds as 0:42, 12:05 or 1:02:05. */
export const span_ = (t) => { const s = Math.max(0, Math.round(t)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`; };
const clock = (c) => { const s = ((Math.floor(c) % 86400) + 86400) % 86400; return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}`; };
// the width of a text in pixels, estimated by the kind of its letters: capitals take more room than small ones
const em = (ch) => (/[il.,:;'|!]/.test(ch) ? 0.27 : /[ tfrj()\-/]/.test(ch) ? 0.36 : /[MWmw%@]/.test(ch) ? 0.86 : /[A-Z]/.test(ch) ? 0.68 : /[0-9]/.test(ch) ? 0.62 : 0.57);
const wide = (t, px) => [...String(t)].reduce((s, ch) => s + em(ch), 0) * px;
const cut = (t, w, px) => { const s = String(t); if (wide(s, px) <= w) return s; let n = 0, l = 0.9 * px; for (const ch of s) { l += em(ch) * px; if (l > w) break; n += ch.length; } return s.slice(0, Math.max(1, n)).trimEnd() + '\u2026'; };
const STEPS = [5, 10, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400];
/** Two to four round values between lo and hi. */
export function ticks(lo, hi) {
  const d = hi - lo; if (!(d > 0)) return [lo];
  for (let p = 10 ** Math.ceil(Math.log10(d)), k = 0; k < 12; k++) { const st = p * [1, 0.5, 0.25, 0.2][k % 4] * 10 ** -Math.floor(k / 4), r = []; for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9 * st; v += st) r.push(+v.toPrecision(10)); if (r.length >= 2) return r; }
  return [lo, hi];
}
const places = (l) => Math.min(4, Math.max(...l.map((v) => (String(+v.toPrecision(10)).split('.')[1] || '').length)));
const LIM = Object.fromEntries([...LIMITS.map(([n, , , ...l]) => [n, l]), ...MS_LIMITS.map(([n, ...l]) => [n, l])].map(([n, l]) => [n, l.map(([t, x]) => [ALARM_BY_TAG[t] ? ALARM_BY_TAG[t].lim : NaN, x])]));

/**
 * c: course(), tr: readings or null. o: { w width, pal, from, to: seconds after the start, sel: readings by index, rows: alarm rows at most, short: no help line }
 * Returns { svg, w, h, x0, x1, a, b, lanes: [{ id, name, y0, y1 }], charts: [{ i, y0, y1, lo, hi }], more: alarms without a row }.
 */
export function courseFigure(c, tr, o) {
  const P = o.pal || SCREEN, W = Math.max(320, Math.round(o.w || 1000)), G = Math.round(Math.min(216, W * 0.27)), x1 = W - 12, a = Math.max(0, o.from ?? 0), b = Math.max(a + 5, o.to ?? c.L), X = (t) => G + ((t - a) / (b - a)) * (x1 - G), on = (t) => t >= a && t <= b, lanes = [], charts = [], out = [];
  let y = 0; const text = (x, yy, t, q = {}) => `<text x="${f1(x)}" y="${f1(yy)}" font-size="${q.s || 11}" fill="${q.c || P.ink}"${q.e ? ` text-anchor="${q.e}"` : ''}${q.b ? ' font-weight="600"' : ''}>${esc(t)}</text>`, line = (ax, ay, bx, by, col, w = 1, more = '') => `<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(bx)}" y2="${f1(by)}" stroke="${col}" stroke-width="${w}"${more}/>`, rect = (x, yy, w, h, more) => `<rect x="${f1(x)}" y="${f1(yy)}" width="${f1(Math.max(0, w))}" height="${f1(h)}" ${more}/>`;
  const lane = (id, name, h, note = '', col = P.ink) => { const r = { id, name, y0: y, y1: y + h }; lanes.push(r); if (lanes.length % 2) out.push(rect(0, y, W, h, `fill="${P.band}"`)); out.push(text(8, y + 14, name, { s: 11.5, b: 1, c: col })); if (note) out.push(text(8, y + 27, cut(note, G - 14, 10), { s: 10, c: P.dim })); y += h; return r; };
  const tip = (t) => ` data-t="${esc(t)}">`, tag = (t, w) => `${span_(t)}${w ? `  [${w}]` : ''}  `;
  // time axis
  const wantN = Math.max(3, Math.min(10, (x1 - G) / 84)), step = STEPS.find((s) => (b - a) / s <= wantN) || 21600, tt = []; for (let t = Math.ceil(a / step - 1e-9) * step; t <= b + 1e-6; t += step) tt.push(t);
  const axis = (yy, first) => { for (const t of tt) { out.push(text(X(t), yy, step < 60 ? span_(t) : t >= 3600 || step >= 3600 ? span_(t).replace(/:00$/, '') : `${Math.round(t / 60)} min`, { s: 10.5, e: 'middle' })); if (first) out.push(text(X(t), yy + 12, clock(c.clock + t), { s: 10, e: 'middle', c: P.dim })); } };
  out.push(text(8, 13, 'From the start', { s: 10.5 }), text(8, 25, 'Ship\u2019s time', { s: 10, c: P.dim })); axis(13, 1); y = 32; const top = y, holes = out.length; out.push('');
  // orders of the bridge: flags with their words where there is room
  {
    const r = lane('orders', 'Bridge', 32, 'orders and messages'), ends = [G - 1, G - 1]; const l = c.orders.filter((e) => on(e.t));
    l.forEach((e, k) => { const x = X(e.t), lev = ends[0] <= x ? 0 : ends[1] <= x ? 1 : -1, next = l.slice(k + 1).find((z) => z.tg || e.tg), room = Math.min(x1 - x - 6, 190, next && lev === 0 ? 1e9 : 190); let s = ''; if (lev >= 0) { const t = cut(e.x, Math.max(0, room), 10.5); if (t.length > 3) { s = text(x + 4, r.y0 + 12 + lev * 13, t, { s: 10.5, c: e.tg ? P.ink : P.dim }); ends[lev] = x + 10 + wide(t, 10.5); } } out.push(`<g${tip(tag(e.t, e.w) + e.x)}${line(x, r.y0 + (lev === 1 ? 17 : 3), x, r.y0 + (lev === 0 ? 15 : 29), e.tg ? P.ink : P.dim, e.tg ? 1.6 : 1)}${s}</g>`); });
  }
  // malfunctions: from the time they were set until they were put right
  if (c.faults.length) {
    const H = 15, r = lane('faults', 'Malfunctions', 20 + H * c.faults.length);
    c.faults.forEach((f, k) => {
      const yy = r.y0 + 18 + k * H, e = f.fix ?? f.off ?? c.L, xa = X(Math.max(a, f.on)), xb = X(Math.min(b, e)), what = `${f.name}, ${f.sev} %: set ${span_(f.on)}${f.at !== null && f.at !== undefined ? `, first alarm ${span_(f.at)}` : ''}${f.rep !== undefined ? `, reported ${span_(f.rep)}` : ''}${f.fix !== undefined ? `, put right ${span_(f.fix)}` : f.off !== undefined ? `, taken off ${span_(f.off)}` : ''}`;
      out.push(`<g${tip(what)}${text(8, yy + 11, cut(f.name, G - 14, 11), { s: 11, c: P.fault })}${f.on < b && e > a ? rect(xa, yy + 3, Math.max(2, xb - xa), H - 6, `rx="3" fill="${P.fault}" fill-opacity="0.32" stroke="${P.fault}" stroke-width="1"`) : ''}${f.rep !== undefined && on(f.rep) ? `${line(X(f.rep), yy, X(f.rep), yy + H - 1, P.ink, 2)}${xb - X(f.rep) > 56 || x1 - X(f.rep) > 60 ? text(X(f.rep) + 4, yy + 11, 'reported', { s: 10 }) : ''}` : ''}</g>`);
    });
  }
  // how many alarms stand, and how many of them nobody has acknowledged
  {
    const st = standing(c), hi = Math.max(1, ...st.map((x) => x[1])), r = lane('count', 'Alarms standing', 44, '', P.ink), y0 = r.y1 - 4, Y = (n) => y0 - (n / hi) * 32;
    const path = (k) => { let d = '', v = 0; for (const s of st) { if (s[0] <= a) v = s[k]; } d = `M${f1(G)} ${f1(Y(v))}`; for (const s of st) { if (s[0] <= a || s[0] > b) continue; d += `H${f1(X(s[0]))}V${f1(Y(s[k]))}`; } return d + `H${f1(X(Math.min(b, c.L)))}`; };
    out.push(text(8, r.y0 + 27, '\u25a0 not acknowledged', { s: 10, c: P.alarm }), text(8, r.y0 + 39, '\u2500 all', { s: 10, c: P.dim }), line(G, y0, x1, y0, P.axis), text(G - 5, Y(hi) + 4, String(hi), { s: 10, c: P.dim, e: 'end' }), `<path d="${path(2)}V${f1(y0)}H${f1(G)}Z" fill="${P.alarm}" fill-opacity="0.75" stroke="none"/>`, `<path d="${path(1)}" fill="none" stroke="${P.dim}" stroke-width="1.6"/>`);
  }
  // one row for each alarm: filled until it was acknowledged, outlined as long as it stood
  let more = 0;
  {
    const by = new Map(); for (const x of c.alarms) { if (x.test || (x.z ?? c.L) < a || x.a > b) continue; if (!by.has(x.tag)) by.set(x.tag, []); by.get(x.tag).push(x); }
    const own = new Set(c.faults.map((f) => f.al).filter(Boolean)), lasts = (l) => l.reduce((s, x) => s + (x.z ?? c.L) - x.a, 0); let rows = [...by.entries()]; const most = o.rows || 14;
    if (rows.length > most) { const keep = new Set(rows.slice().sort((p, q) => (own.has(q[0]) - own.has(p[0])) || (!!q[1][0].act - !!p[1][0].act) || lasts(q[1]) - lasts(p[1])).slice(0, most).map((x) => x[0])); more = rows.length - most; rows = rows.filter((x) => keep.has(x[0])); }
    const H = 14, r = lane('alarms', 'Alarms', 19 + H * rows.length + (more ? 14 : 0));
    out.push(text(G + 6, r.y0 + 14, cut(rows.length ? `filled: not acknowledged, outline: acknowledged, red: acts on the main engine${own.size ? ', violet name: first alarm of a malfunction' : ''}` : 'none', x1 - G - 8, 10), { s: 10, c: P.dim }));
    rows.forEach(([id, l], k) => {
      const yy = r.y0 + 18 + k * H, col = l[0].act ? P.stop : P.alarm; let s = text(8, yy + 11, cut(l[0].text, G - 14, 11), { s: 11, c: own.has(id) ? P.fault : P.ink });
      for (const x of l) { const z = x.z ?? c.L, ak = Math.min(x.k ?? z, z), xa = X(Math.max(a, x.a)), xz = X(Math.min(b, z)), xk = X(Math.max(a, Math.min(b, ak))); s += `<g${tip(`${x.text}\n${x.was ? 'stood at the start' : `raised ${span_(x.a)}`}${x.k === null ? ', not acknowledged' : x.was && x.k === 0 ? '' : `, acknowledged after ${span_(x.k - x.a)}`}${x.z === null ? ', still standing at the end' : `, normal ${span_(x.z)}`}`)}${rect(xa, yy + 3, Math.max(2.5, xz - xa), H - 6, `fill="${col}" fill-opacity="0.12" stroke="${col}" stroke-width="1"`)}${xk > xa || ak > x.a ? rect(xa, yy + 3, Math.max(2.5, xk - xa), H - 6, `fill="${col}"`) : ''}</g>`; }
      out.push(s);
    });
    if (more) out.push(text(8, r.y1 - 4, `and ${more} more alarm${more > 1 ? 's' : ''}, listed in the table`, { s: 10, c: P.dim }));
  }
  // what the watch did: one row for each station of a team
  {
    const roles = [...new Set(c.acts.map((e) => e.w))].sort(), H = 15, n = Math.max(1, roles.length), r = lane('acts', 'Actions of the watch', n > 1 ? 18 + H * n : 32, n > 1 ? '' : `${c.acts.length} action${c.acts.length === 1 ? '' : 's'}`);
    roles.forEach((w, k) => { const yy = n > 1 ? r.y0 + 18 + k * H : r.y0 + 8, h = n > 1 ? H - 4 : 16; if (n > 1) out.push(text(14, yy + 10, cut(w || 'Plant station', G - 20, 10.5), { s: 10.5, c: P.dim })); for (const e of c.acts) if (e.w === w && on(e.t)) out.push(`<g${tip(tag(e.t, e.w) + e.x)}${rect(X(e.t) - 1, yy, 2, h, `fill="${P.act}"`)}</g>`); });
    for (const e of c.acks) if (on(e.t)) { const x = X(e.t), yy = r.y1 - 6; out.push(`<g${tip(tag(e.t, e.w) + 'Alarms acknowledged')}<path d="M${f1(x - 3.4)} ${f1(yy + 5)}h6.8l-3.4 -6z" fill="${P.alarm}"/></g>`); }
  }
  if (c.calls.length) { const r = lane('calls', 'Telephone', 22); for (const e of c.calls) if (on(e.t)) out.push(`<g${tip(tag(e.t, e.w) + e.x)}<circle cx="${f1(X(e.t))}" cy="${f1(r.y0 + 11)}" r="3.6" fill="none" stroke="${P.call}" stroke-width="1.8"/></g>`); }
  if (c.events.length) { const r = lane('events', 'The plant by itself', 22); for (const e of c.events) if (on(e.t)) out.push(`<g${tip(tag(e.t, '') + e.x)}${rect(X(e.t) - 0.8, r.y0 + 5, 1.6, 12, `fill="${P.own}"`)}</g>`); }
  if (c.goals.length) {
    const ends = [-1e9, -1e9, -1e9], l = c.goals.filter((g) => on(g.t)), lev = l.map((g) => { const x = X(g.t); let k = ends.findIndex((e) => e <= x - 17); if (k < 0) k = 2; ends[k] = x; return k; }), r = lane('goals', 'Objectives', 16 + 15 * (1 + Math.max(0, ...lev)) + 2, '');
    l.forEach((g, k) => { const x = X(g.t), yy = r.y0 + 11 + 15 * lev[k], col = g.ok ? P.ok : P.bad; out.push(`<g${tip(`${span_(g.t)}  ${g.ok ? 'Objective met' : 'Objective not met'}: ${g.x}`)}<circle cx="${f1(x)}" cy="${f1(yy)}" r="7" fill="${g.ok ? 'none' : col}" fill-opacity="${g.ok ? 1 : 0.25}" stroke="${col}" stroke-width="1.5"/>${text(x, yy + 3.6, g.n, { s: 9.5, e: 'middle', b: 1 })}</g>`); });
  }
  if (c.notes.length) { const r = lane('notes', 'Notes', 32, 'of the instructor'), ends = [G - 1, G - 1]; for (const e of c.notes) if (on(e.t)) { const x = X(e.t), lev = ends[0] <= x ? 0 : ends[1] <= x ? 1 : -1, t = lev < 0 ? '' : cut(e.x, Math.max(0, Math.min(x1 - x - 8, 240)), 10.5); if (t.length > 3) ends[lev] = x + 12 + wide(t, 10.5); out.push(`<g${tip(tag(e.t, e.w) + e.x)}<path d="M${f1(x)} ${f1(r.y0 + (lev === 1 ? 29 : 16))}v-12h7l-2.5 3.5 2.5 3.5h-7" fill="${P.ink}" fill-opacity="0.25" stroke="${P.ink}" stroke-width="1.2"/>${t.length > 3 ? text(x + 10, r.y0 + 12 + lev * 13, t, { s: 10.5 }) : ''}</g>`); } }
  // the curves, one scale each
  if (tr && tr.t.length > 1) for (const i of o.sel || []) {
    const rd = READINGS[i], p = rd && span(tr, i, c.t0 + a, c.t0 + b); if (!rd) continue; const H = o.ch || 78, r = lane(`c${i}`, rd[0], H, rd[1]); if (!p) { out.push(text(G + 6, r.y0 + 20, 'no value', { s: 10.5, c: P.dim })); continue; }
    const d = rd[2], least = 10 ** -d * 4, mid = (p.lo + p.hi) / 2, lims = (LIM[rd[0]] || []).filter(([v]) => Number.isFinite(v)); let lo = p.lo, hi = p.hi; if (hi - lo < least) { lo = mid - least / 2; hi = mid + least / 2; }
    const near = lims.filter(([v]) => v > lo - 0.6 * (hi - lo) && v < hi + 0.6 * (hi - lo)); for (const [v] of near) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const pad = (hi - lo) * 0.08; lo = p.lo >= 0 && lo - pad < 0 ? Math.min(0, lo) : lo - pad; hi += pad;
    const ya = r.y0 + 8, yb = r.y1 - 6, Y = (v) => yb - ((v - lo) / (hi - lo)) * (yb - ya); charts.push({ i, y0: ya, y1: yb, lo, hi });
    const tk = ticks(lo, hi), pl = places(tk); for (const v of tk) out.push(line(G, Y(v), x1, Y(v), P.grid), text(G - 5, Y(v) + 3.5, v.toFixed(pl), { s: 10, c: P.dim, e: 'end' }));
    near.forEach(([v, x]) => { const low = v <= mid; out.push(line(G, Y(v), x1, Y(v), P.alarm, 1, ' stroke-dasharray="5 4"'), text(x1 - 3, Y(v) + (low ? 10 : -3), `${v} ${rd[1]}: ${x}`, { s: 9.5, c: P.dim, e: 'end' })); });
    // the lowest and the highest value of every column of two points, so that a short dip is not lost
    let path = '', col = null, mn = 0, mx = 0, fst = 0, lst = 0, pen = 0; const put = () => { if (col === null) return; const x = f1(G + col * 2); path += `${pen ? 'L' : 'M'}${x} ${f1(Y(fst))}`; if (mx > mn) path += `L${x} ${f1(Y(mn))}L${x} ${f1(Y(mx))}L${x} ${f1(Y(lst))}`; pen = 1; };
    for (let k = 0; k < tr.t.length; k++) { const t = tr.t[k] - c.t0; if (t < a || t > b) continue; const v = tr.v[k][i], q = Math.round((X(t) - G) / 2); if (!Number.isFinite(v)) { put(); col = null; pen = 0; continue; } if (q !== col) { put(); col = q; mn = mx = fst = v; } lst = v; if (v < mn) mn = v; if (v > mx) mx = v; } put();
    out.push(`<path d="${path}" fill="none" stroke="${P.line}" stroke-width="1.8" stroke-linejoin="round"/>`);
  }
  const h = y; out[holes] = tt.map((t) => line(X(t), top - 2, X(t), h, P.grid)).join('') + line(G, top - 2, G, h, P.axis) + (c.L < b ? line(X(c.L), top - 2, X(c.L), h, P.axis, 1, ' stroke-dasharray="2 3"') : '');
  // grid lines lie over the bands and under everything that is drawn later: the bands come first
  const bands = out.filter((s) => s.startsWith('<rect x="0"')), rest = out.filter((s) => !s.startsWith('<rect x="0"'));
  const say = `Course of the exercise over ${span_(b - a)}: ${c.orders.length} orders and messages, ${c.faults.length ? `${c.faults.length} malfunctions, ` : ''}${c.alarms.length} alarms, ${c.acts.length} actions${charts.length ? `; curves of ${charts.map((x) => READINGS[x.i][0]).join(', ')}` : ''}`;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${f1(h)}" width="${W}" height="${f1(h)}" role="img" aria-label="${esc(say)}" font-family="Segoe UI, Arial, sans-serif">${bands.join('')}${rest.join('')}</svg>`, w: W, h, x0: G, x1, a, b, top, lanes, charts, more };
}
// ------------------------------------------------------------------ in words and numbers, for the page and for paper
const after = (t, from) => (t === null || t === undefined ? '\u2013' : `${span_(t)} <small>(after ${span_(t - from)})</small>`);
/** The alarms in numbers. */
export function numbersHtml(c) {
  const r = reactions(c), m = Math.max(1, c.L / COURSE.busy); if (!r.n) return '<p>No alarm was raised.</p>';
  return `<table class="tbl"><tr><td>Alarms raised</td><td><b>${r.n}</b>, on average ${(r.n / m).toFixed(1)} in ten minutes</td></tr>
    <tr><td>Acknowledged</td><td><b>${r.ack}</b>${r.ack ? `, half of them within ${span_(r.med)}, the last after ${span_(r.max)}` : ''}</td></tr>
    ${r.gone ? `<tr><td>Gone before anyone acknowledged them</td><td><b>${r.gone}</b></td></tr>` : ''}${r.open ? `<tr><td>Never acknowledged</td><td><b>${r.open}</b></td></tr>` : ''}
    <tr><td>Most in ten minutes</td><td><b>${r.busy}</b>, from ${span_(r.from)}${r.flood ? ' \u2013 an alarm flood' : ''}</td></tr><tr><td>Standing at the end</td><td><b>${r.stand}</b></td></tr></table>
    <p class="cf-note">More than ${COURSE.flood} alarms in ten minutes are called a flood in the guidance for process plants: one person can no longer follow them one by one, and has to look for the cause instead. For ships this is no rule. Channel tests and alarms that stood at the start are not counted.</p>`;
}
/** What followed every malfunction. */
export function answersHtml(c) {
  if (!c.faults.length) return '';
  return `<table class="tbl"><tr><th>Malfunction</th><th>Set</th><th>First alarm</th><th>Acknowledged</th><th>First action</th><th>Reported</th><th>Put right</th></tr>${c.faults.map((f) => `<tr><td>${esc(f.name)}, ${f.sev} %</td><td>${span_(f.on)}</td><td>${f.at === null ? 'none of its own' : `${after(f.at, f.on)}<br><small>${esc(ALARM_BY_TAG[f.al] ? ALARM_BY_TAG[f.al].text : f.al)}</small>`}</td><td>${f.at === null ? '\u2013' : f.ack === null ? 'no' : after(f.ack, f.at)}</td><td>${f.act === null ? '\u2013' : `${after(f.act, f.at)}<br><small>${esc(f.actx)}</small>`}</td><td>${f.rep === undefined ? 'no' : after(f.rep, f.on)}</td><td>${f.fix === undefined ? (f.off === undefined ? 'no' : `taken off ${span_(f.off)}`) : after(f.fix, f.on)}</td></tr>`).join('')}</table>`;
}
/** Every alarm with its times, and how far the value went while it stood. */
export function alarmsHtml(c, tr, max = 200) {
  const l = c.alarms.filter((x) => !x.test); if (!l.length) return '';
  const row = (x, k) => { const w = worst(c, tr, x); return `<tr data-at="${x.a.toFixed(1)}" data-k="${k}"><td>${x.was ? 'before' : span_(x.a)}</td><td>${esc(x.text)}${x.act && !/SLOW.?DOWN|SHUT.?DOWN/i.test(x.text) ? ` <small>(${{ sld: 'slow-down', sldc: 'slow-down', sd: 'shut-down' }[x.act] || esc(x.act)})</small>` : ''}</td><td>${x.k === null ? 'no' : x.was && x.k === 0 ? 'before' : `after ${span_(x.k - x.a)}`}</td><td>${x.z === null ? 'still standing' : span_(x.z)}</td><td>${w ? esc(w.say).replace(/ \((.*)\)$/, ' <small>($1)</small>') : ''}</td></tr>`; };
  return `<table class="tbl"><tr><th>Raised</th><th>Alarm</th><th>Acknowledged</th><th>Normal again</th><th>Worst value</th></tr>${l.slice(0, max).map(row).join('')}</table>${l.length > max ? `<p class="cf-note">${l.length - max} more alarms are in the event log.</p>` : ''}`;
}
/** Everything that happened between two times, one line each: [{ t, lane, x }]. */
export function between(c, a, b) {
  const l = [], add = (lane, t, x) => { if (t >= a && t <= b) l.push({ t, lane, x }); };
  for (const e of c.orders) add('Bridge', e.t, e.x); for (const e of c.acts) add(e.w || 'Watch', e.t, e.x); for (const e of c.acks) add(e.w || 'Watch', e.t, 'Alarms acknowledged'); for (const e of c.calls) add('Telephone', e.t, e.x); for (const e of c.events) add('Plant', e.t, e.x); for (const e of c.notes) add('Note', e.t, e.x);
  for (const x of c.alarms) { if (!x.was) add('Alarm', x.a, x.text + (x.test ? ' (channel test)' : '')); if (x.z !== null) add('Normal again', x.z, x.text); }
  for (const f of c.faults) { add('Malfunction', f.on, `${f.name}, ${f.sev} %`); if (f.rep !== undefined) add('Reported', f.rep, f.name); if (f.fix !== undefined) add('Put right', f.fix, f.name); if (f.off !== undefined) add('Taken off', f.off, f.name); }
  for (const g of c.goals) add(g.ok ? 'Objective met' : 'Objective not met', g.t, g.x);
  return l.sort((p, q) => p.t - q.t);
}
/** The course on paper: figure, numbers, malfunctions, alarms. */
export const paperHtml = (c, tr, sel) => `${c.cut ? '<p>The event log no longer reaches back to the start: the first part of the exercise is missing here.</p>' : ''}<div class="nb">${courseFigure(c, tr, { w: 1000, sel, pal: PAPER, rows: 22 }).svg.replace(/ width="\d+" height="[\d.]+"/, ' width="100%"')}</div>${numbersHtml(c)}${c.faults.length ? `<h3>What followed the malfunctions</h3>${answersHtml(c)}` : ''}${c.notes.length ? `<h3>Notes of the instructor</h3><table class="tbl">${c.notes.map((n) => `<tr><td>${span_(n.t)}</td><td>${esc(n.x)}</td></tr>`).join('')}</table>` : ''}<h3>Alarms</h3>${alarmsHtml(c, tr, 120) || '<p>none</p>'}`;

/** What lies near a time on the axis, for the words under the pointer: at most n lines, in the order of time; and the readings at that time. */
export function nearTime(c, tr, t, within, n = 7) {
  const l = between(c, t - within, t + within).sort((p, q) => Math.abs(p.t - t) - Math.abs(q.t - t)).slice(0, n).sort((p, q) => p.t - q.t);
  return { near: l, row: tr ? rowAt(tr, c.t0 + t) : null };
}
