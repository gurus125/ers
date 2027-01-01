// Guided procedures: standard operating sequences as check-lists verified against the live plant.
import { GUIDES, GUIDE_BY_ID, guideProgress } from '../../core/guided.js';
import { SHIPS, icShip, shipOf } from '../../core/ships.js';
import { ICS } from './info.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
const icName = (f) => (ICS.find((x) => x[0] === f) || [f, f])[1];
const MARK = {
  done: ['✓', '#34d17a', ''], lost: ['!', '#ffb347', 'no longer met'], next: ['▶', '#4db8ff', 'next'], todo: ['○', 'var(--dim)', ''],
  keep: ['✓', '#34d17a', 'hold'], viol: ['✗', '#ff5d5d', 'not met'],
};

export function guide(host, ui) {
  const G = ui.guide;
  const here = (x) => icShip(x.ic) === shipOf(ui.sim.s);
  if (!GUIDE_BY_ID[G.sel]) G.sel = G.follow || GUIDES.find(here).id;       // the selection outlives a rebuild of the page
  let sel = G.sel;
  const d = document.createElement('div'); d.className = 'hpage';
  d.innerHTML = `<h2>Guided Procedures</h2>
    <p class="lead">The standard sequences of the plant and the first actions in an emergency, step by step. Every step is checked against the plant itself: it is ticked when the plant shows that it has been done. Follow a procedure and the step that comes next stays in view at the top of every page, with the page it is carried out on. Nothing is done for you. A procedure followed is noted in the event log; exercises are scored whether or not a procedure is followed.</p>
    <div class="row" style="gap:14px;align-items:stretch;flex-wrap:wrap">
      <div class="card" style="flex:1 1 300px;min-width:280px"><h3 style="margin:0 0 8px">Procedures</h3><div id="glist" style="display:flex;flex-direction:column;gap:6px"></div></div>
      <div class="card" style="flex:3 1 620px;min-width:360px"><div id="ghead"></div><div class="row" id="gbtn" style="gap:8px;margin:10px 0;flex-wrap:wrap"></div><table class="tbl" id="gsteps"></table></div>
    </div>`;
  host.appendChild(d);
  const q = (x) => d.querySelector(x);
  d.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-g],[data-go],[data-act]'); if (!t) return;
    if (t.dataset.g) { sel = G.sel = t.dataset.g; return; }
    if (t.dataset.go) return ui.go(t.dataset.go);
    const g = GUIDE_BY_ID[sel];
    if (t.dataset.act === 'follow') ui.guideStart(sel);
    else if (t.dataset.act === 'stop') ui.guideStop();
    else if (t.dataset.act === 'again') ui.guideStart(sel);
    else if (t.dataset.act === 'ic') ui.confirm(`Load "${icName(g.ic)}"${g.prepare ? ' and set the situation of this procedure' : ''}? The present plant state is replaced.`, () => ui.guidePrepare(sel));
  });
  return {
    update(s) {
      const g = GUIDE_BY_ID[sel], following = G.follow === sel;
      const other = (x) => ({ n: 0, total: x.steps.filter((k) => !k.keep).length, st: x.steps.map(() => 'todo'), complete: false }), prog = (x) => (G.follow === x.id ? G.prog : here(x) ? guideProgress(x, s, []) : other(x)), list = [...GUIDES.filter(here), ...GUIDES.filter((x) => !here(x))];      // those of the other ship after the own ones
      const head = (x, i) => (i && here(x) === here(list[i - 1]) ? '' : `<h4 class="shiph"${i ? '' : ' style="margin-top:0"'}>${SHIPS[icShip(x.ic)].name} <span>${here(x) ? 'the ship of this plant' : 'load the initial condition of the procedure to change the ship'}</span></h4>`);
      setHtml(q('#glist'), list.map((x, i) => { const p = prog(x); return head(x, i) + `<button data-g="${x.id}" class="${x.id === sel ? 'on' : ''}" style="text-align:left;white-space:normal;line-height:1.35"><b>${esc(x.title)}</b><br><small style="color:var(--dim)">from: ${esc(icName(x.ic))}${x.prepare ? ' + situation' : ''} · ${G.follow === x.id ? `following: ${p.n} of ${p.total}` : here(x) ? `${p.n} of ${p.total} met now` : SHIPS[icShip(x.ic)].short}</small></button>`; }).join(''));
      const p = prog(g);
      setHtml(q('#ghead'), `<h3 style="margin:0 0 6px">${esc(g.title)}</h3><div style="color:var(--dim);line-height:1.5">${esc(g.intro)}</div>${g.situation ? `<div style="margin-top:6px;line-height:1.5"><b style="color:#ffb347">Situation set with the initial condition:</b> ${esc(g.situation)}</div>` : ''}`);
      setHtml(q('#gbtn'), (following ? `<button data-act="stop" class="amber">STOP FOLLOWING</button><button data-act="again">START AGAIN</button>` : here(g) ? `<button data-act="follow" class="on">FOLLOW THIS PROCEDURE</button>` : '') +
        `<button data-act="ic"${here(g) ? '' : ' class="on"'}>LOAD "${esc(icName(g.ic)).toUpperCase()}"${g.prepare ? ' AND SET THE SITUATION' : ''}</button><span class="spacer"></span><b style="color:${p.complete ? '#34d17a' : 'var(--text)'}">${p.complete ? 'COMPLETE' : `${p.n} of ${p.total} steps`}</b>`);
      setHtml(q('#gsteps'), `<thead><tr><th style="width:34px"></th><th>Step</th><th style="width:110px"></th><th style="width:210px">Carried out on page</th></tr></thead><tbody>` + g.steps.map((x, i) => {
        const [m, col, note] = MARK[p.st[i]];
        return `<tr style="${p.st[i] === 'next' ? 'background:rgba(77,184,255,.10)' : ''}"><td style="text-align:center;font-weight:700;color:${col}">${m}</td><td style="color:${p.st[i] === 'todo' ? 'var(--dim)' : 'var(--text)'}">${i + 1}. ${esc(x.text)}</td><td style="color:${col};font-weight:600">${note}</td><td><button data-go="${x.page}">${esc(ui.pageName(x.page))}</button></td></tr>`;
      }).join('') + '</tbody>');
    },
  };
}
