// Mimic-diagram toolkit: builds SVG process graphics bound to the live simulator state.
import { MOTORS } from '../core/plant.js';
import { fmt, clamp } from '../core/util.js';

const NS = 'http://www.w3.org/2000/svg';

export class Mimic {
  /** host: container element; ui: application services {sim, motorPopup, ctlPopup, numPopup} */
  constructor(host, ui, w = 1600, h = 900) {
    this.ui = ui; this.sim = ui.sim; this.upd = [];
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.svg.setAttribute('class', 'mimic');
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    if (h !== 900) this.svg.style.setProperty('--mh', `${h}px`);     // taller pages keep their proportions in the zoom view
    host.appendChild(this.svg);
    this.layer = this.svg;
  }
  el(tag, at = {}, parent = this.layer) {
    const e = document.createElementNS(NS, tag);
    for (const k in at) e.setAttribute(k, at[k]);
    parent.appendChild(e);
    return e;
  }
  on(fn) { this.upd.push(fn); }
  update(s) { for (const f of this.upd) f(s); }

  // ---------- static graphics ----------
  text(x, y, str, o = {}) {
    const t = this.el('text', { x, y, class: 't ' + (o.cls || ''), 'text-anchor': o.anchor || 'start' });
    if (o.size) t.setAttribute('font-size', o.size);
    t.textContent = str;
    return t;
  }
  title(str, sub) { this.text(24, 40, str, { cls: 'title' }); if (sub) this.text(24, 62, sub, { cls: 'sub' }); }
  box(x, y, w, h, label, o = {}) {
    const r = this.el('rect', { x, y, width: w, height: h, rx: o.rx ?? 6, class: 'eq ' + (o.cls || '') });
    if (label) this.text(x + w / 2, o.labelY ?? y + 18, label, { cls: 'eqlabel', anchor: 'middle' });
    return r;
  }
  /** Pipe along points [[x,y],...]. kind selects the medium colour; flow(s) -> truthy animates. */
  pipe(pts, kind, flow, o = {}) {
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
    const p = this.el('path', { d, class: `pipe p-${kind}` + (o.thin ? ' thin' : '') });
    if (flow) {
      const a = this.el('path', { d, class: `pflow` + (o.thin ? ' thin' : '') });
      let last = null;
      this.on((s) => { const f = flow(s) ? 1 : 0; if (f !== last) { a.style.display = f ? '' : 'none'; p.classList.toggle('dead', !f); last = f; } });
    }
    return p;
  }
  arrow(x, y, rot, kind) { return this.el('path', { d: 'M-7 -6 L7 0 L-7 6 Z', transform: `translate(${x} ${y}) rotate(${rot})`, class: `arrow a-${kind}` }); }

  // ---------- live values ----------
  /** Digital read-out. fn(s) -> number|string. alarm: tag or array of tags colouring the box. */
  val(x, y, o) {
    const w = o.w || 86, g = this.el('g', { transform: `translate(${x} ${y})`, class: 'val' });
    if (o.label) { const l = this.el('text', { x: 0, y: -5, class: 't vlabel' }, g); l.textContent = o.label; }
    const r = this.el('rect', { x: 0, y: 0, width: w, height: 22, rx: 3, class: 'vbox' }, g);
    const t = this.el('text', { x: w - (o.unit ? 34 : 6), y: 16, class: 't vnum', 'text-anchor': 'end' }, g);
    if (o.unit) { const u = this.el('text', { x: w - 30, y: 16, class: 't vunit' }, g); u.textContent = o.unit; }
    const tags = o.alarm ? [].concat(o.alarm) : null;
    let lastTxt = null, lastCls = null;
    this.on((s) => {
      const v = o.fn(s);
      const txt = typeof v === 'number' ? fmt(v, o.dec ?? 1) : String(v);
      if (txt !== lastTxt) { t.textContent = txt; lastTxt = txt; }
      if (tags) {
        let c = '';
        for (const tg of tags) { const st = s.al.st[tg]; if (st && st.a) { c = st.k ? 'al-ack' : 'al-new'; break; } }
        if (c !== lastCls) { r.setAttribute('class', 'vbox ' + c); lastCls = c; }
      }
    });
    if (o.set) { g.classList.add('click'); g.addEventListener('click', () => o.set()); }
    return g;
  }
  /** Free dynamic text. */
  dyn(x, y, fn, o = {}) {
    const t = this.text(x, y, '', o); let last = null;
    this.on((s) => { const v = fn(s); if (v !== last) { t.textContent = v; last = v; } });
    return t;
  }
  lamp(x, y, o) {
    const g = this.el('g', { transform: `translate(${x} ${y})` });
    const c = this.el('circle', { r: o.r || 8, class: 'lamp' }, g);
    if (o.label) { const l = this.el('text', { x: (o.r || 8) + 7, y: 4.5, class: 't lamplabel' }, g); l.textContent = o.label; }
    let last = null;
    this.on((s) => { const v = o.fn(s) ? (o.color || 'green') : 'off'; if (v !== last) { c.setAttribute('class', 'lamp l-' + v); last = v; } });
    return g;
  }
  /** Tank with level. level(s) -> 0..1 ; text(s) -> string under the name. */
  tank(x, y, w, h, o) {
    const g = this.el('g', { transform: `translate(${x} ${y})` });
    this.el('rect', { x: 0, y: 0, width: w, height: h, rx: 5, class: 'tank' }, g);
    const fill = this.el('rect', { x: 2, y: h - 2, width: w - 4, height: 0, class: 'tfill f-' + (o.kind || 'fw') }, g);
    this.el('rect', { x: 0, y: 0, width: w, height: h, rx: 5, class: 'tankframe' }, g);
    const l = this.el('text', { x: w / 2, y: 17, class: 't tlabel', 'text-anchor': 'middle' }, g); l.textContent = o.label || '';
    const t = this.el('text', { x: w / 2, y: h - 8, class: 't tval', 'text-anchor': 'middle' }, g);
    const t2 = o.text2 ? this.el('text', { x: w / 2, y: h - 24, class: 't tval', 'text-anchor': 'middle' }, g) : null;
    let lastH = -1;
    this.on((s) => {
      const lv = clamp(o.level(s), 0, 1), hh = Math.round((h - 4) * lv);
      if (hh !== lastH) { fill.setAttribute('y', h - 2 - hh); fill.setAttribute('height', hh); lastH = hh; }
      t.textContent = o.text ? o.text(s) : Math.round(lv * 100) + ' %';
      if (t2) t2.textContent = o.text2(s);
    });
    return g;
  }
  /** Vertical or horizontal bar indicator. */
  bar(x, y, w, h, o) {
    const g = this.el('g', { transform: `translate(${x} ${y})` });
    this.el('rect', { x: 0, y: 0, width: w, height: h, class: 'barbg' }, g);
    const f = this.el('rect', { x: 0, y: 0, width: w, height: h, class: 'barfill ' + (o.cls || '') }, g);
    if (o.mark !== undefined) { const my = h - (h * (o.mark - o.min)) / (o.max - o.min); this.el('line', { x1: -3, x2: w + 3, y1: my, y2: my, class: 'barmark' }, g); }
    this.on((s) => {
      const k = clamp((o.fn(s) - o.min) / (o.max - o.min), 0, 1);
      if (o.horiz) f.setAttribute('width', w * k); else { f.setAttribute('y', h - h * k); f.setAttribute('height', h * k); }
      if (o.warn) f.classList.toggle('warn', !!o.warn(s));
    });
    return g;
  }

  // ---------- operable equipment ----------
  /** Shut-off valve; click toggles. rot 0 = horizontal line. */
  valve(x, y, id, o = {}) {
    const g = this.el('g', { transform: `translate(${x} ${y}) rotate(${o.rot || 0})`, class: 'valve click' });
    this.el('rect', { x: -16, y: -14, width: 32, height: 28, class: 'hit' }, g);
    const body = this.el('path', { d: 'M-13 -9 L13 9 L13 -9 L-13 9 Z', class: 'vbody' }, g);
    this.el('line', { x1: 0, y1: 0, x2: 0, y2: -13, class: 'vstem' }, g);
    this.el('line', { x1: -6, y1: -13, x2: 6, y2: -13, class: 'vstem' }, g);
    if (o.label) this.text(x + (o.lx ?? 0), y + (o.ly ?? 26), o.label, { cls: 'devlabel', anchor: 'middle' });
    let last = null;
    this.on((s) => { const op = s.v[id] > 0.5 ? 1 : 0; if (op !== last) { body.setAttribute('class', 'vbody ' + (op ? 'open' : 'closed')); last = op; } });
    g.addEventListener('click', () => { this.sim.valve(id, this.sim.s.v[id] > 0.5 ? 0 : 1, o.name || o.label || id); });
    const tt = this.el('title', {}, g); tt.textContent = (o.name || o.label || id) + ' - click to open/close';
    return g;
  }
  /** Control valve driven by a controller; click opens the faceplate. */
  cvalve(x, y, ctl, o = {}) {
    const g = this.el('g', { transform: `translate(${x} ${y}) rotate(${o.rot || 0})`, class: 'valve click' });
    this.el('rect', { x: -18, y: -30, width: 36, height: 44, class: 'hit' }, g);
    const body = this.el('path', { d: 'M-13 -9 L13 9 L13 -9 L-13 9 Z', class: 'vbody ctl' }, g);
    this.el('line', { x1: 0, y1: 0, x2: 0, y2: -14, class: 'vstem' }, g);
    this.el('path', { d: 'M-10 -14 A10 9 0 0 1 10 -14 Z', class: 'vact' }, g);
    const t = this.text(x + (o.tx ?? 0), y + (o.ty ?? 26), '', { cls: 'devlabel', anchor: 'middle' });
    this.on((s) => {
      const c = s.ctl[ctl]; t.textContent = `${o.label ? o.label + ' ' : ''}${Math.round(c.out * 100)}%${c.auto ? '' : ' M'}`;
      body.setAttribute('class', 'vbody ctl ' + (c.out > 0.02 ? 'open' : 'closed'));
    });
    g.addEventListener('click', () => this.ui.ctlPopup(ctl, o));
    return g;
  }
  /** Motor-driven pump / fan / compressor; click opens the starter popup. */
  pump(x, y, id, o = {}) {
    const r = o.r || 17, g = this.el('g', { transform: `translate(${x} ${y})`, class: 'pump click' });
    const c = this.el('circle', { r, class: 'pbody' }, g);
    const rot = o.rot || 0;
    if (o.sym === 'fan') this.el('path', { d: `M0 0 L${r * 0.8} ${-r * 0.35} L${r * 0.8} ${r * 0.35} Z M0 0 L${-r * 0.8} ${-r * 0.35} L${-r * 0.8} ${r * 0.35} Z`, class: 'psym' }, g);
    else if (o.sym === 'M') { const t = this.el('text', { x: 0, y: 5, class: 't psymt', 'text-anchor': 'middle' }, g); t.textContent = o.symText || 'M'; }
    else this.el('path', { d: `M${-r * 0.5} ${-r * 0.75} L${r * 0.95} 0 L${-r * 0.5} ${r * 0.75} Z`, transform: `rotate(${rot})`, class: 'psym' }, g);
    const badge = this.el('text', { x: r + 3, y: -r + 4, class: 't pbadge' }, g);
    if (o.label) this.text(x + (o.lx ?? 0), y + (o.ly ?? r + 15), o.label, { cls: 'devlabel', anchor: 'middle' });
    let last = '';
    this.on((s) => {
      const m = s.m[id];
      const st = m.trip ? 'trip' : m.on ? 'run' : m.cmd ? 'wait' : m.stby ? 'stby' : 'stop';
      if (st !== last) { c.setAttribute('class', 'pbody ' + st); badge.textContent = m.trip ? 'T' : m.stby ? 'S' : m.cmd && !m.on ? '…' : ''; last = st; }
    });
    g.addEventListener('click', () => this.ui.motorPopup(id));
    const tt = this.el('title', {}, g); tt.textContent = MOTORS[id].name;
    return g;
  }
  /** Push button drawn in SVG. active(s) highlights. */
  button(x, y, w, h, label, onClick, o = {}) {
    const g = this.el('g', { transform: `translate(${x} ${y})`, class: 'btn click ' + (o.cls || '') });
    const r = this.el('rect', { x: 0, y: 0, width: w, height: h, rx: 4, class: 'btnbody' }, g);
    const lines = String(label).split('\n');
    lines.forEach((ln, i) => { const t = this.el('text', { x: w / 2, y: h / 2 + 4.5 + (i - (lines.length - 1) / 2) * 14, class: 't btnlabel', 'text-anchor': 'middle' }, g); t.textContent = ln; });
    if (o.active) { let last = null; this.on((s) => { const a = o.active(s) ? 1 : 0; if (a !== last) { r.setAttribute('class', 'btnbody ' + (a ? 'active ' + (o.color || '') : '')); last = a; } }); }
    g.addEventListener('click', onClick);
    return g;
  }
  /** Heat exchanger symbol. */
  hx(x, y, w, h, label) {
    const g = this.el('g', { transform: `translate(${x} ${y})` });
    this.el('rect', { x: 0, y: 0, width: w, height: h, rx: 4, class: 'eq hx' }, g);
    this.el('path', { d: `M4 ${h / 2} L${w * 0.25} ${h * 0.2} L${w * 0.5} ${h * 0.8} L${w * 0.75} ${h * 0.2} L${w - 4} ${h / 2}`, class: 'hxz' }, g);
    if (label) this.text(x + w / 2, y + h + 14, label, { cls: 'devlabel', anchor: 'middle' });
    return g;
  }
  /** Analogue gauge: 270 degree scale. */
  gauge(x, y, r, o) {
    const g = this.el('g', { transform: `translate(${x} ${y})`, class: 'gauge' });
    this.el('circle', { r: r + 6, class: 'gbezel' }, g);
    this.el('circle', { r, class: 'gface' }, g);
    const a0 = -225, span = 270, toA = (v) => a0 + span * clamp((v - o.min) / (o.max - o.min), 0, 1);
    const pt = (a, rr) => [rr * Math.cos((a * Math.PI) / 180), rr * Math.sin((a * Math.PI) / 180)];
    for (const z of o.zones || []) {
      const [x1, y1] = pt(toA(z[0]), r - 4), [x2, y2] = pt(toA(z[1]), r - 4);
      const large = toA(z[1]) - toA(z[0]) > 180 ? 1 : 0;
      this.el('path', { d: `M${x1} ${y1} A${r - 4} ${r - 4} 0 ${large} 1 ${x2} ${y2}`, class: 'gzone z-' + z[2] }, g);
    }
    const n = o.ticks || 10;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (span * i) / n, [x1, y1] = pt(a, r - 9), [x2, y2] = pt(a, r - 1);
      this.el('line', { x1, y1, x2, y2, class: 'gtick' }, g);
      if (i % (o.labelEvery || 2) === 0) {
        const [tx, ty] = pt(a, r - 20); const t = this.el('text', { x: tx, y: ty + 4, class: 't gnum', 'text-anchor': 'middle' }, g);
        const v = o.min + ((o.max - o.min) * i) / n; t.textContent = Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : +v.toFixed(1);
      }
    }
    // small dials: the name sits just below the hub, clear of the numbers at both ends of the scale
    const lb = this.el('text', { x: 0, y: r * (r >= 70 ? 0.42 : 0.3), class: 't glabel', 'text-anchor': 'middle' }, g); lb.textContent = o.label || '';
    const dv = this.el('text', { x: 0, y: r * 0.72, class: 't gval', 'text-anchor': 'middle' }, g);
    const needle = this.el('path', { d: `M-3 0 L0 ${-(r - 12)} L3 0 Z`, class: 'gneedle' }, g);
    this.el('circle', { r: 5, class: 'ghub' }, g);
    this.on((s) => { const v = o.fn(s); needle.setAttribute('transform', `rotate(${toA(v) + 90})`); dv.textContent = fmt(v, o.dec ?? 0) + (o.unit ? ' ' + o.unit : ''); });
    return g;
  }
}
