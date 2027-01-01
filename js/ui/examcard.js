// The card of an examination: the question the examiner has put, on every window and every station that shows this plant, except
// the window the examiner works in. It moves the page down like the telephone and covers nothing of the plant.
import { link } from './link.js';
import { EXAM_MAX } from '../core/exam-run.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export const examCard = {
  ui: null, el: null, key: '', q: 0, t0: 0, small: false, write: false, sent: '',
  /** This window holds the examination: it does not show the card, and the examiner keeps the help and the key points. */
  holder: false,
  init(ui) {
    this.ui = ui; this.el = document.querySelector('#exm'); if (!this.el) return;
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (b) this.act(b.dataset.e); });
    this.el.addEventListener('input', (e) => { if (e.target.id === 'exAns') { clearTimeout(this.w); this.w = setTimeout(() => this.send(), 900); } });
    window.addEventListener('resize', () => this.size());
  },
  /** An examination runs on this plant and this window is not the examiner's. */
  closed(s) { return !!(s.exam && s.exam.on) && !this.holder && !this.ui.rec.replaying && !(link.panel && link.rx.replay); },
  send() { const e = this.el.querySelector('#exAns'); if (!e || e.value === this.sent) return; this.sent = e.value; this.ui.sim.exam('answer', { text: e.value }); },
  act(t) {
    if (t === 'small') this.small = !this.small; else if (t === 'write') this.write = !this.write; else if (t === 'walk') this.ui.go('walk'); else if (t === 'done') { this.send(); this.ui.sim.exam('done'); }
    this.key = ''; this.update(this.ui.sim.s);
  },
  size() { document.body.style.setProperty('--exm', (this.el.hidden ? 0 : this.el.offsetHeight) + 'px'); },
  update(s) {
    if (!this.el || !s.exam) return; const e = s.exam, show = e.on && !this.holder;
    if (this.el.hidden === !!show) { this.el.hidden = !show; this.key = ''; this.size(); } if (!show) return;
    if (e.q !== this.q) { this.q = e.q; this.t0 = performance.now(); this.write = false; this.sent = ''; this.small = false; }
    const key = [e.on, e.q, e.done, this.small, this.write, e.no].join();
    if (key !== this.key) {
      const old = this.el.querySelector('#exAns'), text = old ? old.value : e.ans; this.key = key;
      const head = `<div class="erow"><span class="gtag">EXAMINATION${e.no ? ' ' + esc(e.no) : ''}</span>${e.on === 2 && e.i ? `<b>Question ${e.i}${e.n ? ' of ' + e.n : ''}</b>` : ''}${this.small || e.on !== 2 ? `<span class="etext one">${e.on === 2 ? esc(e.text) : 'The examiner puts the next question. The plant goes on running: look after it.'}</span>` : '<span style="flex:1"></span>'}
        <span id="exT" class="etime"></span>${e.on === 2 ? `${e.kind === 'th' ? '<button data-e="walk">ENGINE ROOM IN 3D</button>' : ''}<button data-e="write" class="${this.write ? 'on' : ''}" title="Write the answer instead of speaking it">ANSWER IN WRITING</button><button data-e="done" class="${e.done ? '' : 'green on'}" ${e.done ? 'disabled' : ''}>${e.done ? '✓ FINISHED' : 'I HAVE FINISHED'}</button><button data-e="small" title="${this.small ? 'Show the whole question' : 'Make the card small'}">${this.small ? '▼' : '▲'}</button>` : ''}</div>`;
      this.el.innerHTML = head + (e.on === 2 && !this.small ? `<div class="ebody"><p class="etext">${esc(e.text)}</p>${e.more.length ? `<ul>${e.more.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${this.write ? `<textarea id="exAns" maxlength="${EXAM_MAX.ans}" rows="4" placeholder="Your answer. The examiner reads it while you write." ${e.done ? 'disabled' : ''}></textarea>` : ''}</div>` : '');
      const a = this.el.querySelector('#exAns'); if (a) { a.value = text || e.ans; this.sent = e.ans; if (!e.done) a.focus(); } this.size();
    }
    const t = this.el.querySelector('#exT'), x = e.on === 2 ? mmss((performance.now() - this.t0) / 1000) : ''; if (t && t.textContent !== x) t.textContent = x;
  },
};
