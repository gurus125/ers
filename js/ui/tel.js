// The telephone at this station: a bar under the top bar (it moves the page down and covers nothing). It shows who calls, what
// was said last and what can be said, for all three lines. js/models/comms.js decides what is understood and what is answered.
import { LINES, PLACES, STN, STN_BY_ID, linkOf, phrasesFor, signalAt, toTell } from '../models/comms.js';
import { GRADES } from '../models/noise.js';
import { handset } from './handset.js';
import { link, voiceId } from './link.js';
import { net } from './net.js';
import { signals } from './signals.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const ROLE_AT = { Bridge: 'brd', 'Engine room': 'loc', 'Control room': 'ecr', Switchboard: 'ecr' };
export const other = (c, at) => (c.from === at ? c.to : c.from);
/** Options of a phrase menu, in groups; a sentence with a choice of places gives one option for every place. */
export function phraseOptions(s, c, at) {
  const g = {}; for (const p of phrasesFor(s, c, at)) { const l = g[p.g] = g[p.g] || []; if (p.a) for (const k in p.a) l.push([`${p.k}:${k}`, `Fire ${PLACES[k]}.`]); else l.push([p.k, p.x]); }
  return Object.entries(g).map(([n, l]) => `<optgroup label="${esc(n)}">${l.map(([v, x]) => `<option value="${v}">${esc(x)}</option>`).join('')}</optgroup>`).join('');
}

export const tel = {
  ui: null, place: 'ecr', open: false, el: null, btn: null, key: '', seen: {}, ringT: 0, speak: null, man: '', manT: 0, sti: 1, stiT: 0,
  init(ui, speak) {
    this.ui = ui; this.speak = speak; this.el = document.querySelector('#tel'); this.btn = document.querySelector('#btnTel'); if (!this.el) return;
    try { const p = sessionStorage.getItem('ers.place'); if (STN_BY_ID[p]) this.place = p; } catch (e) { /* storage unavailable */ }
    this.btn.addEventListener('click', () => this.press());
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) this.act(b.dataset.t, b.dataset.id); });
    link.onVoice = (j) => handset.receive(j);
    // push to talk: the button is held, or the key V
    const ptt = (on) => { if (on === handset.pressed) return; handset.press(on).then((why) => { if (why) ui.toast(why.charAt(0).toUpperCase() + why.slice(1), 'bad'); }); };
    this.el.addEventListener('pointerdown', (e) => { if (e.target.closest('#telPtt')) { e.preventDefault(); ptt(true); } }); for (const n of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(n, () => ptt(false));
    const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName); document.addEventListener('keydown', (e) => { if (!typing(e) && !e.repeat && /^v$/i.test(e.key) && !e.ctrlKey && !e.metaKey && handset.call && !handset.ear) ptt(true); }); document.addEventListener('keyup', (e) => { if (/^v$/i.test(e.key)) ptt(false); });
    document.addEventListener('keydown', (e) => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && (e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) this.press(); });
  },
  /** Where the person at this screen stands: the place of the role in a watch team, otherwise the one chosen. */
  at(role = '') { return ROLE_AT[role] && this.place === 'ecr' ? ROLE_AT[role] : this.place; },
  setPlace(p) { if (!STN_BY_ID[p]) return; this.place = p; this.key = ''; try { sessionStorage.setItem('ers.place', p); } catch (e) { /* storage unavailable */ } },
  here() { return this.at(this.role ? this.role() : ''); },
  com(op, a = {}) { if (this.ui.rec.replaying) return this.ui.toast('This is the replay: the telephone is not connected', 'bad'); const r = this.ui.sim.com(op, { at: this.here(), who: net.id, ...a }); if (r) this.ui.toast(r.charAt(0).toUpperCase() + r.slice(1), 'bad'); this.key = ''; return r; },
  ringing(s) { const at = this.here(); return s.com ? s.com.calls.filter((c) => c.st === 'ring' && c.to === at) : []; },
  mine(s) { const at = this.here(), h = s.com ? this.hear(s) : []; return s.com ? s.com.calls.find((c) => (c.from === at || c.to === at) && !(c.st === 'ring' && c.to === at) && !h.includes(c)) : null; },             // an instructor beside the trainee in the control room does not hold the trainee's handset
  /** Calls between two other people of the team, for the instructor to listen to; both are told. */
  hear(s) { const inst = link.role === 'member' ? link.inst : link.role !== 'screen' && !net.locked() && link.team.n > 0; return inst && !this.ui.rec.replaying ? s.com.calls.filter((c) => c.hum && c.st === 'talk' && c.wa !== c.wb && c.wa !== net.id && c.wb !== net.id) : []; },
  /** The simulator is told where a person of the class is: it does not answer there. */
  presence(s, at) {
    const now = performance.now(), p = at === 'ecr' || link.role === 'screen' || (link.role === 'member' && link.myRole === 'Observer') || this.ui.rec.replaying ? '' : at; if (p === this.man && (!p || now - this.manT < 4000)) return;
    if (this.man && this.man !== p) this.ui.sim.com('man', { at: this.man }); this.man = p; this.manT = now; if (p) this.ui.sim.com('man', { at: p, on: 1, hold: 12 * (this.ui.sim.speed || 1) });
  },
  /** The voice of a call between two people: this person's end of it, and how well the other place is understood here. */
  line(s, c, at) {
    const mine = c && c.hum && c.st === 'talk' && c.wa !== c.wb && (c.wa === net.id || c.wb === net.id) && link.role !== 'screen'; if (!mine) { const e = this.hear(s).find((y) => y.ear === net.id); return handset.use(e ? voiceId(e) : '', 1, !!e); }
    if (s.t - this.stiT > 2 || s.t < this.stiT) { this.stiT = s.t; this.sti = linkOf(s, c.line, other(c, at), at); } return handset.use(voiceId(c), this.sti);
  },
  /** The button of the top bar: answers a call that rings, otherwise opens or closes the bar. */
  press() { const s = this.ui.sim.s, r = this.ringing(s); if (r.length && !this.mine(s)) this.com('take', { id: r[0].id }); else { this.open = !this.open; this.key = ''; } this.update(s); },
  act(t, id) {
    const s = this.ui.sim.s, c = this.mine(s), v = (q) => { const e = this.el.querySelector(q); return e ? e.value : ''; };
    if (t === 'take') this.com('take', { id: +id }); else if (t === 'end' && c) this.com('end', { id: c.id }); else if (t === 'dial') this.com('dial', { to: v('#telTo'), line: v('#telLine') });
    else if (t === 'say' && c) { const [k, arg] = v('#telSay').split(':'); if (k) this.com('say', { id: c.id, k, arg }); } else if (t === 'again' && c) this.com('say', { id: c.id, k: 'sa' }); else if (t === 'ack') this.com('ack'); else if (t === 'page') this.ui.go('comms');
    else if (t === 'ear') { const y = this.hear(s).find((q) => q.id === +id); if (y) this.com('ear', { id: y.id, on: y.ear === net.id ? 0 : 1 }); } else if (t === 'got') this.com('got', { k: id }); else if (t === 'given') this.com('given', { id }); else if (t === 'line') handset.keepOpen(!handset.open).then((why) => { if (why) this.ui.toast(why.charAt(0).toUpperCase() + why.slice(1), 'bad'); });
    else if (t === 'close') this.open = false; else if (t === 'text' && c) { this.com('text', { id: c.id, text: v('#telText') }); const e = this.el.querySelector('#telText'); if (e) e.value = ''; }
    this.key = ''; this.update(s);
  },
  /** The page under the bar becomes lower by the height of the bar. */
  size() { document.body.style.setProperty('--tel', (this.el.hidden ? 0 : this.el.offsetHeight) + 'px'); },
  /** Called with every refresh of the frame. */
  update(s, quiet = false) {
    if (!this.el || !s.com) return; const at = this.here(), ring = this.ringing(s), c = this.mine(s); this.presence(s, at); this.line(s, c, at); const tell = c && c.hum ? toTell(s, at) : [], say = s.com.say.filter((y) => y.at === at), hear = this.hear(s), msg = !s.com.last.ack && s.t - s.com.last.t < 600 && at === 'ecr';
    // ---- bell of this place, voice of the other side ----
    const now = performance.now(); if (ring.length && !quiet && now - this.ringT > 2600) { const g = signalAt(s, at); this.ringT = now; if (g.heard) for (let i = 0; i < 14; i++) signals.strike(i % 2 ? 1320 : 1100, STN_BY_ID[at].er ? 1.2 : 0.8, i * 0.075); }
    if (c && c.st === 'talk') { const l = c.tr.filter((x) => x.w !== at).at(-1); if (l && this.seen.id === c.id && l.t > this.seen.t && this.speak && !quiet) this.speak(`${STN_BY_ID[l.w].name}: ${l.x.replace(/…/g, ', ')}`); this.seen = { id: c.id, t: l ? l.t : -1 }; } else this.seen = { id: c ? c.id : 0, t: -1 };
    const cls = ring.length ? 'ring' : c ? 'on' : msg || say.length ? 'msg' : ''; if (this.btn.className !== cls) this.btn.className = cls;
    const show = ring.length || c || say.length || hear.length || this.open; if (this.el.hidden === !!show) { this.el.hidden = !show; this.size(); } if (!show) { this.key = ''; return; }
    // ---- the bar ----
    const key = [ring.map((x) => x.id).join('-'), c ? `${c.id}${c.st}${c.o ? c.o.done : ''}${c.hum}${handset.call ? 1 : 0}${tell.map((o) => o.k)}` : '', msg ? s.com.last.t : '', say.map((y) => y.id).join('-'), hear.map((y) => y.id + y.ear).join('-'), c && c.ear ? 1 : 0, at, this.open ? 1 : 0].join('|');
    if (key !== this.key) {
      this.key = key; const place = at === 'ecr' ? '' : `<span class="tdim">at: ${esc(STN_BY_ID[at].name)}</span>`; let h = '';
      for (const r of ring) h += `<div class="trow"><span class="ttag">☎</span><b>${esc(STN_BY_ID[r.from].name)}</b><span class="tdim">calls on the ${LINES[r.line].name}</span><button class="on" data-t="take" data-id="${r.id}">ANSWER</button></div>`;
      if (c) {
        h += `<div class="trow"><span class="ttag">☎</span><b>${esc(STN_BY_ID[other(c, at)].name)}</b><span class="tdim" id="telSt"></span><span class="tsaid" id="telLast"></span>${c.ear ? '<span class="tag stby">THE INSTRUCTOR LISTENS</span>' : ''}<button class="stop" data-t="end">HANG UP</button></div>`;
        if (c.st === 'talk') h += c.hum ? `<div class="trow">${place}${handset.call ? '<button id="telPtt" title="Hold the button, or the key V">HOLD TO SPEAK</button><button data-t="line" id="telOpen" title="The microphone stays on until you hang up">LINE OPEN</button><span class="tlev" title="Your voice, and the voice of the other side"><b><i id="telMe"></i></b><b><i id="telYou"></i></b></span>' : ''}<input id="telText" maxlength="200" placeholder="or write it here" style="flex:1;min-width:120px"><button data-t="text">SEND</button>${tell.map((o) => `<button data-t="got" data-id="${o.k}" title="You have been told by voice: confirm it">TOLD: ${esc(o.name)}</button>`).join('')}</div>`
          : `<div class="trow">${place}<select id="telSay" style="flex:1;min-width:120px">${phraseOptions(s, c, at)}</select><button class="on" data-t="say">SAY</button><button data-t="again">SAY AGAIN?</button><button data-t="page">PAGE</button></div>`;
      } else if ((this.open || say.length) && !ring.length) h += `<div class="trow"><span class="ttag">☎</span>${place}<select id="telTo">${STN.filter((q) => q.id !== at).map((q) => `<option value="${q.id}">${q.no} ${esc(q.name)}</option>`).join('')}</select><select id="telLine">${Object.entries(LINES).filter(([k]) => STN_BY_ID[at][k]).map(([k, v]) => `<option value="${k}">${v.long}</option>`).join('')}</select><button class="on" data-t="dial">CALL</button><button data-t="page">PAGE</button><span style="flex:1"></span><button data-t="close">✕</button></div>`;
      for (const y of hear) h += `<div class="trow"><span class="ttag">☎</span><b>${esc(STN_BY_ID[y.from].name)} ⇄ ${esc(STN_BY_ID[y.to].name)}</b><span class="tdim">speak on the ${LINES[y.line].name}</span><span style="flex:1"></span><button data-t="ear" data-id="${y.id}" class="${y.ear === net.id ? 'on' : ''}" title="Both are told that the instructor listens">${y.ear === net.id ? 'LISTENING' : 'LISTEN'}</button></div>`;
      for (const y of say) h += `<div class="trow"><span class="ttag">☞</span><b>Call the control room and say</b><span class="tsaid">${esc(y.x)}</span><button data-t="given" data-id="${esc(y.id)}" title="The control room has repeated the message without a mistake">REPEATED CORRECTLY</button></div>`;
      if (msg && (this.open || c || ring.length)) h += `<div class="trow"><span class="ttag">◉</span><b>${esc(s.com.last.from)}</b><span class="tdim">talk-back</span><span class="tsaid">${esc(s.com.last.x)}</span><button data-t="ack">UNDERSTOOD</button></div>`;
      this.el.innerHTML = h; this.size(); const y = this.el.querySelector('#telText'); if (y) y.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.act('text'); });
    }
    if (c) {
      const st = this.el.querySelector('#telSt'), la = this.el.querySelector('#telLast'), set = (e, x) => { if (e && e.textContent !== x) e.textContent = x; };
      set(st, c.st === 'ring' ? `${LINES[c.line].name}, ringing ${mmss(s.t - c.t0)}` : `${LINES[c.line].name}, ${mmss(s.t - c.tA)}${c.g ? ', read ' + GRADES[c.g] : ''}`);
      const l = c.tr.at(-1); set(la, l ? `${l.w === at ? 'You' : STN_BY_ID[l.w].name}: ${l.x}` : '');
      const b = this.el.querySelector('[data-t="say"]'); if (b) b.disabled = !!c.next;
      const p = this.el.querySelector('#telPtt'); if (p) { p.classList.toggle('on', handset.pressed); this.el.querySelector('#telOpen').classList.toggle('on', handset.open); for (const [q, v] of [['#telMe', handset.level], ['#telYou', handset.heard]]) this.el.querySelector(q).style.width = `${Math.min(100, Math.round(260 * Math.sqrt(v)))}%`; }
    }
  },
};
