// Walk through the machinery spaces and the watch-keeper's round: the view of js/ui/walkview.js, beside it the instruments, valves
// and push buttons of the machine at hand and the round sheet, below it the plan of the deck. js/models/round.js decides what is
// noticed, what may be entered and what the round was worth. Without WebGL the plan alone does it: the way then takes its time.
import { DECK, DECKS, DOORS, ENGINE, ROOMS, STAIRS, TAGS, THING, THINGS, WALLS, boxOf, frontOf, placeName, roomAt } from '../../models/arrange.js';
import { MOTORS, TELEGRAPH } from '../../core/plant.js';
import { AREAS, areasOf, dryThing, spaceHere, tooDeep } from '../../models/round.js';
import { GAUGES, SENSES, gaugesAt, glassAt, running } from '../../models/senses.js';
import { noiseAt } from '../../models/noise.js';
import { WATCH } from '../../core/alarms.js';
import { whileHeld } from '../held.js';
import { link } from '../link.js';
import { net } from '../net.js';
import { examCard } from '../examcard.js';
import { face, needle } from '../plates.js';
import { sound } from '../sound.js';
import { tel } from '../tel.js';
import { VIEW, WalkView } from '../walkview.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), big = (t) => t.charAt(0).toUpperCase() + t.slice(1), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const hm = (c) => { const t = ((Math.round(c) % 86400) + 86400) % 86400; return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`; }, ms = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const REG = { fwgJw: 1 };                                                       // valves that are set in quarters
/** Where the last visit ended: the place is taken up again when the person still stands at the same machine. */
const last = { p: null, yaw: 0, pitch: 0, at: '', no: -1 };
const byPlace = [['Round: ' + AREAS[0].name, AREAS[0].th], ...AREAS.slice(1).map((a) => ['Round: ' + a.name, a.th])], onRound = new Set(AREAS.flatMap((a) => a.th));
const others = DECKS.map((k) => [k.name, THINGS.filter((t) => t.d === k.id && !onRound.has(t.id)).map((t) => t.id)]).filter((x) => x[1].length);

export function walk(host, ui) {
  const sim = ui.sim, d = document.createElement('div'); d.className = 'hpage walk';
  d.innerHTML = `<div class="wk-bar"><b id="wkAt"></b><span class="note" id="wkDb"></span><span style="flex:1"></span><button id="wkEar" data-a="ear">EAR MUFFS</button><button data-a="torch" id="wkTorch">TORCH</button><button data-a="run" id="wkRun">HURRY</button><button data-a="dm" id="wkDm"></button><button data-a="round" id="wkRound"></button></div>
    <div class="wk"><div><div class="wk-view"><canvas tabindex="0" role="application" aria-label="View of the engine room. Keys W A S D or the arrow keys walk and turn, Enter goes to the machine in the middle of the picture"></canvas>
      <div class="wk-load" id="wkLoad"></div><div class="wk-cross"></div><div class="wk-name" id="wkName"></div><div class="wk-way" id="wkWay" hidden></div><div class="wk-stick" id="wkStick"><i></i></div></div>
      <div class="wk-go"><label>Walk to <select id="wkTo">${[...byPlace, ...others].map(([n, l]) => `<optgroup label="${esc(n)}">${l.map((id) => `<option value="${id}">${esc(THING[id].n)}</option>`).join('')}</optgroup>`).join('')}</select></label><button data-a="go">GO</button><button data-a="home">BACK TO THE CONTROL ROOM</button></div>
      <p class="note" id="wkKeys">Click into the picture first. <b>W A S D</b> walk, <b>\u2190 \u2192</b> turn, or drag with the mouse; <b>Shift</b> hurry, <b>F</b> torch, <b>Z</b> or the wheel: look closely; <b>1</b> to <b>4</b> look, listen, feel, smell, <b>5</b> read. Click on a machine or on the floor to walk there, on a wheel or push button at hand to use it; <b>Enter</b> does the same for what is in the middle.</p>
      <div class="wk-tabs">${DECKS.map((k) => `<button data-deck="${k.id}">${esc(k.name.toUpperCase())}</button>`).join('')}</div><svg id="wkPlan" class="wk-plan" role="img" aria-label="Plan of the deck"></svg></div>
    <div class="wk-side"><div class="card" id="wkHand"></div><div class="card" id="wkSheet"></div></div></div>`;
  host.appendChild(d);
  const q = (x) => d.querySelector(x), cv = q('canvas'), R = () => sim.s.rnd, set = (e, h) => { if (e && e._h !== h) { e.innerHTML = h; e._h = h; } }, txt = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const inst = () => !net.locked() && link.role !== 'screen', toldYet = () => !(ui.scn.active && sim.s.scn && !sim.s.scn.ended) || (show && inst() && !ui.assessing());
  let view = null, th = '', pl = '', deck = '', deckPick = '', sent = '', sentT = -1e9, cand = '', candT = 0, turn = null, key = '', fled = 0, show = 0, called = '', planKey = '', gone = 0, telWas = null, hover = null, read = null, heardT = -1e9, wetT = -1e9, heard = null, rodT = -1e9, blind = false;
  /** A command of the round; the reason why nothing happened is shown. */
  const act = (op, a = {}, quiet = 0) => { if (ui.rec.replaying) { if (!quiet) ui.toast('This is the replay: you can walk about, but not act', 'bad'); return 'replay'; } const r = sim.round(op, { who: net.id, ...a }); if (r && !quiet) ui.toast(big(String(r)), 'bad'); return r; };
  const say = (r) => { if (typeof r === 'string' && r) ui.toast(r, 'bad'); }, free = () => { if (!ui.rec.replaying) return true; ui.toast('This is the replay: you can walk about, but not act', 'bad'); return false; };

  // ---------------------------------------------------------------- acting at the machine at hand
  /** A valve is turned by hand: that takes some seconds, and whoever walks away has not done it. */
  const turnTo = (id, to) => { if (!free() || turn) return; const from = sim.s.v[id] || 0; if (Math.abs(from - to) < 1e-3) return; turn = { id, to, th, t: performance.now(), from }; if (view) view.turning = { id, from, to, t0: view.t }; };
  const DEEP = 'The water stands too deep there', walkTo = (id) => { if (!THING[id]) return; turn = null; if (tooDeep(sim.s, (frontOf(THING[id]) || { p: [0, 0, 99] }).p)) return ui.toast(DEEP, 'bad'); if (view && view.ready) { if (!view.goTo(id)) ui.toast('There is no way there from here', 'bad'); } else act('go', { th: id }); };
  const ACT = {
    ear: () => act('ear', { on: R().ear ? 0 : 1 }), torch: () => { if (view) view.torch = view.torch ? 0 : 1; }, run: () => { if (view) view.run = view.run ? 0 : 1; }, go: () => walkTo(q('#wkTo').value), home: () => walkTo('con'),
    dm: () => { if (free()) { if (sim.s.watch.dm) sim.set('watch.dmT', 0, 'Dead man alarm reset'); else sim.set('watch.dm', 1, 'Dead man alarm ON'); } }, round: () => act(R().on ? 'end' : 'start'), show: () => { show = show ? 0 : 1; key = ''; }, again: () => act('reset'),
    look: (b) => act('look', { k: b.dataset.k }), read: () => act('read'), note: (b) => act('note', { c: b.dataset.c, k: b.dataset.k }), strike: (b) => act('strike', { i: +b.dataset.i }), page: (b) => ui.go(b.dataset.p), to: (b) => walkTo(b.dataset.th),
    motor: (b) => { if (free()) say(sim.motor(b.dataset.m, b.dataset.op)); }, valve: (b) => turnTo(b.dataset.v, +b.dataset.to), gen: (b) => { if (free()) { const i = +b.dataset.i; if (b.dataset.op === 'loc') sim.set(`el.gen.${i}.loc`, sim.s.el.gen[i].loc ? 0 : 1, `DG${i + 1} control position ${sim.s.el.gen[i].loc ? 'REMOTE (switchboard, PMS)' : 'LOCAL (at the engine)'}`); else say(sim.gen(i, b.dataset.op)); } },
    edg: (b) => { if (free()) say(sim.edg(b.dataset.op)); }, set: (b) => { if (free()) sim.set(b.dataset.path, isNaN(+b.dataset.to) ? b.dataset.to : +b.dataset.to, b.dataset.l); }, lever: (b) => { if (free()) sim.set('mec.localIdx', clamp(sim.s.mec.localIdx + +b.dataset.by, 0, 100), 'Local fuel lever'); },
    tel: () => { const id = THING[th] && THING[th].stn; if (!id) return; if (telWas === null) telWas = tel.place; tel.setPlace(id); called = th; tel.press(); },
  };
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { ACT[b.dataset.a](b); return; } const k = e.target.closest('[data-deck]'); if (k) { deckPick = k.dataset.deck; planKey = ''; return; } const m = e.target.closest('#wkPlan [data-th]'); if (m) walkTo(m.dataset.th); });
  // a button drawn anew between press and release would lose the click: the panels wait for the release (not for those that act while held)
  let press = 0; d.addEventListener('pointerdown', (e) => { press = e.target.closest('#wkHand button, #wkSheet button') && !e.target.closest('[data-hold]') ? performance.now() : 0; }); for (const n of ['pointerup', 'pointercancel']) d.addEventListener(n, () => setTimeout(() => { press = 0; }, 60));
  const pressed = () => press && performance.now() - press < 1500;
  d.addEventListener('change', (e) => { if (e.target.id === 'wkTg') { if (free()) say(sim.telegraph(+e.target.value)); e.target.blur(); } });
  /** A click into the picture, or Enter: use what is at hand, walk to what is not. */
  const use = (p) => {
    if (!p) return; if (p.valve && p.d < VIEW.hand && p.th === th) return turnTo(p.valve, REG[p.valve] ? (sim.s.v[p.valve] >= 1 ? 0 : Math.min(1, sim.s.v[p.valve] + 0.25)) : (sim.s.v[p.valve] || 0) > 0.5 ? 0 : 1);
    if (p.btn && p.d < VIEW.hand && THING[p.th].m.length) { if (free()) say(sim.motor(THING[p.th].m[0], p.btn)); return; }
    if (p.th && p.d < VIEW.hand) { view.stay = p.th; const a = view.aimOf(p.th); view.aim = { yaw: a[0], pitch: a[1] }; view.free = 0; return; } if (p.th) return walkTo(p.th); if (p.floor && tooDeep(sim.s, p.floor)) return ui.toast(DEEP, 'bad'); if (p.floor && !view.goPlace(p.floor)) ui.toast('There is no way there from here', 'bad');
  };

  // ---------------------------------------------------------------- keys, mouse, touch
  const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', KeyQ: 'tl', ArrowRight: 'tr', KeyE: 'tr', PageUp: 'up', PageDown: 'dn', ShiftLeft: 'run', ShiftRight: 'run' }, point = (e) => { const b = cv.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2]; };
  cv.addEventListener('keydown', (e) => {
    if (!view || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code]; if (k) view.keys[k] = 1; else if (e.repeat) return; else if (e.code === 'KeyF') ACT.torch(); else if (e.code === 'KeyZ') view.close = view.close ? 0 : 1; else if (e.code === 'Enter' || e.code === 'Space') use(view.pick(0, 0)); else if (/^(Digit|Numpad)[1-4]$/.test(e.code)) act('look', { k: SENSES[+e.code.slice(-1) - 1][0] }); else if (/^(Digit|Numpad)5$/.test(e.code)) act('read'); else if (e.code === 'Escape') cv.blur(); else return; e.preventDefault(); e.stopPropagation();
  });
  cv.addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (view && k) { view.keys[k] = 0; e.stopPropagation(); } }); cv.addEventListener('blur', () => { if (view) view.keys = {}; });
  let drag = null; cv.addEventListener('pointerdown', (e) => { if (!view) return; drag = { x: e.clientX, y: e.clientY, m: 0, id: e.pointerId, t: performance.now() }; cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true }); });
  cv.addEventListener('pointermove', (e) => { if (!view) return; if (e.pointerType === 'mouse') hover = point(e); if (!drag || drag.id !== e.pointerId) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; drag.m += Math.abs(x) + Math.abs(y); drag.x = e.clientX; drag.y = e.clientY; if (drag.m > 5) { const f = view.fov / Math.max(200, cv.clientHeight); view.look(-x * f, -y * f); } });
  cv.addEventListener('pointerup', (e) => { if (view && drag && drag.m <= 5 && performance.now() - drag.t < 500) use(view.pick(...point(e))); drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; }); cv.addEventListener('pointerleave', () => { hover = null; });
  cv.addEventListener('wheel', (e) => { if (!view) return; e.preventDefault(); view.close = e.deltaY < 0 ? 1 : 0; }, { passive: false });
  const st = q('#wkStick'), stick = (e) => { const b = st.getBoundingClientRect(), x = clamp((e.clientX - b.left - b.width / 2) / (b.width / 2), -1, 1), y = clamp(-(e.clientY - b.top - b.height / 2) / (b.height / 2), -1, 1); view.stick = [x, y]; st.firstChild.style.transform = `translate(${x * 34}px, ${-y * 34}px)`; }, letGo = () => { if (view) view.stick = [0, 0]; st.firstChild.style.transform = ''; };
  st.addEventListener('pointerdown', (e) => { if (!view) return; st.setPointerCapture(e.pointerId); stick(e); }); st.addEventListener('pointermove', (e) => { if (view && e.buttons) stick(e); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, letGo);

  // ---------------------------------------------------------------- the panel of the machine at hand
  const G = (s, id) => gaugesAt(s, id);
  let loose = () => {};                                                          // lets go of a push button that acts while it is held
  const hand = (s) => {
    if (pressed()) return; const r = R(), T = THING[th], box = q('#wkHand'); if (!T) { key = ''; set(box, `<h3 style="margin-top:0">Nothing at hand</h3><p class="note">${r.to ? `On the way: ${esc(THING[r.to].n)}, ${Math.max(0, Math.ceil(r.tArr - s.t))} s` : 'Walk up to a machine: its instruments, valves and push buttons then stand here.'}</p>`); return; }
    const mine = !r.on || !r.who || r.who === net.id, prev = r.prev[th], rd = r.read[th] || (read && read.th === th ? read.v : null), k = [th, r.on, mine, JSON.stringify(rd), r.last && r.last.th === th ? r.last.t : '', T.m.map((m) => `${s.m[m].on}${s.m[m].trip}${s.m[m].iso || 0}`).join(), T.gen !== undefined ? s.el.gen[T.gen].loc : '', th === 'los' ? [s.mec.loc, s.mec.localDir, s.mec.emStop].join() : '', th === 'sgl' ? s.sg.local : '', r.notes.length, ui.rec.replaying ? 1 : 0].join('|');
    if (k !== key) {
      key = k; const g = G(s, th), gl = glassAt(s, th), note = (c, kk) => (r.on && mine ? (r.notes.some((n) => n.th === th && n.c === c) ? '<span class="wk-in">in the sheet</span>' : `<button class="sm" data-a="note" data-c="${c}" data-k="${kk || ''}" title="Enter in the round sheet as a finding">NOT IN ORDER</button>`) : '');
      let h = `<div class="wk-t"><b>${esc(T.n)}</b>${T.p ? `<button class="sm" data-a="page" data-p="${T.p}" title="${esc(ui.pageName(T.p))}">WHOLE SYSTEM \u25b8</button>` : ''}</div>`;
      if (g.length || gl) h += `<div class="wk-dials">${g.map((x, i) => `<figure><div class="wk-dial"><canvas width="208" height="208" data-g="${i}"></canvas><i data-n="${i}"></i></div>${note(x.c)}</figure>`).join('')}${gl ? `<figure><div class="wk-glass"><span style="bottom:${100 * gl.lo}%;height:${100 * (gl.hi - gl.lo)}%"></span><i class="${gl.col}"></i></div><figcaption>${esc(gl.n)}</figcaption>${note('glass')}</figure>` : ''}</div>
        <div class="wk-row"><button data-a="read" id="wkRead">READ AND ENTER</button><span class="wk-prog" data-p="read"><i></i></span></div>`;
      if (rd && (g.length || gl)) { const f = [...g.map((x) => [x.n, x.u, x.dec]), ...(gl ? [[gl.n, '%', 0]] : [])]; h += `<table class="tbl wk-read"><thead><tr><th>Instrument</th><th>${hm(r.tPrev)}, the round before</th><th>${hm(rd[0])}, now</th></tr></thead><tbody>${f.map(([n, u, dc], i) => `<tr><td>${esc(n)}</td><td>${prev && prev[i] !== undefined ? `${prev[i].toFixed(dc)} ${u}` : '\u2013'}</td><td><b>${rd[i + 1] === undefined ? '\u2013' : rd[i + 1].toFixed(dc)}</b> ${u}</td></tr>`).join('')}</tbody></table>`; }
      h += `<div class="wk-row wk-sen">${SENSES.map(([id, b, , t]) => `<button data-a="look" data-k="${id}" title="${t} s">${b}<span class="wk-prog" data-p="${id}"><i></i></span></button>`).join('')}</div>`;
      const L = r.last && r.last.th === th && r.last.k !== 'read' ? r.last.L : []; if (L.length) h += `<ul class="wk-obs">${L.map((x) => `<li><span>${esc(x.x)}</span> ${note(x.c, x.k)}</li>`).join('')}</ul>`;
      for (const m of T.m) { const M = s.m[m], state = M.trip ? 'TRIPPED' : M.on ? 'RUNNING' : M.iso ? 'ISOLATED' : 'STOPPED'; h += `<div class="wk-row"><i class="wk-lamp ${M.trip ? 'r' : M.on ? 'g' : ''}"></i><span class="wk-n">${esc(MOTORS[m].name)}: ${state}</span><button class="sm green" data-a="motor" data-m="${m}" data-op="start">START</button><button class="sm" data-a="motor" data-m="${m}" data-op="stop">STOP</button><button class="sm" data-a="motor" data-m="${m}" data-op="reset">RESET</button></div>`; }
      if (T.gen !== undefined) { const i = T.gen, on = s.el.gen[i].loc; h += `<div class="wk-row"><span class="wk-n">Control at the engine</span><button class="sm amber ${on ? 'on' : ''}" data-a="gen" data-i="${i}" data-op="loc">${on ? 'LOCAL' : 'REMOTE'}</button><button class="sm green" data-a="gen" data-i="${i}" data-op="lstart">START</button><button class="sm" data-a="gen" data-i="${i}" data-op="lstop">STOP</button><button class="sm red" data-a="gen" data-i="${i}" data-op="estop">EMERGENCY STOP</button></div>`; }
      if (th === 'edg') h += `<div class="wk-row"><span class="wk-n">Emergency generator</span>${[['start', 'START', 'green'], ['stop', 'STOP', ''], ['auto', 'AUTOMATIC', ''], ['reset', 'RESET', '']].map(([o, n, c]) => `<button class="sm ${c}" data-a="edg" data-op="${o}">${n}</button>`).join('')}</div>`;
      const B = (path, to, l, n, on, c = '') => `<button class="sm ${c} ${on ? 'on' : ''}" data-a="set" data-path="${path}" data-to="${to}" data-l="${esc(l)}">${n}</button>`;
      if (th === 'los') { const c = s.mec, loc = c.loc === 'local'; h += `<div class="wk-row"><span class="wk-n">Bridge order: <b id="wkOrd"></b></span>${B('mec.loc', loc ? 'ecr' : 'local', 'ME control location', loc ? 'GIVE BACK TO THE CONTROL ROOM' : 'TAKE LOCAL CONTROL', loc, 'amber')}</div><div class="wk-row">${B('mec.localDir', 1, 'Local reversing lever AHEAD', 'AHEAD', c.localDir === 1, 'green')}${B('mec.localDir', -1, 'Local reversing lever ASTERN', 'ASTERN', c.localDir === -1, 'green')}${B('mec.localStart', 4, 'Local start air', 'START AIR', 0, 'amber')}${B('mec.localIdx', 0, 'Local fuel lever', 'FUEL STOP', 0, 'red')}${B('mec.emStop', c.emStop ? 0 : 1, 'ME emergency stop', 'EMERGENCY STOP', c.emStop, 'red')}</div><div class="wk-row"><label class="wk-n">Telegraph, our answer: <select id="wkTg">${TELEGRAPH.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('')}</select></label></div><div class="wk-row"><span class="wk-n">Fuel lever <b id="wkLev"></b></span>${[-10, -2, 2, 10].map((x) => `<button class="sm" data-a="lever" data-by="${x}">${x > 0 ? '+' : '\u2212'}${Math.abs(x)}</button>`).join('')}</div>`; }
      if (th === 'sgl') h += `<div class="wk-row"><span class="wk-n">Rudder <b id="wkRud"></b>, ordered <b id="wkCmd"></b></span>${B('sg.local', s.sg.local ? 0 : 1, s.sg.local ? 'Steering control REMOTE' : 'Steering control LOCAL', s.sg.local ? 'GIVE BACK TO THE BRIDGE' : 'TAKE LOCAL CONTROL', s.sg.local, 'amber')}<button class="sm" data-hold="-1">\u25c0 PORT</button><button class="sm" data-hold="1">STARBOARD \u25b6</button></div>`;
      for (const v of T.v) h += `<div class="wk-row"><span class="wk-n">${esc(TAGS[v])}: <b data-v="${v}"></b></span><span class="wk-prog" data-t="${v}"><i></i></span>${REG[v] ? `<button class="sm" data-a="valve" data-v="${v}" data-q="-0.25">\u2212\u00bc</button><button class="sm" data-a="valve" data-v="${v}" data-q="0.25">+\u00bc</button>` : `<button class="sm" data-a="valve" data-v="${v}" data-q="o">OPEN</button><button class="sm" data-a="valve" data-v="${v}" data-q="s">SHUT</button>`}</div>`;
      if (T.stn) h += '<div class="wk-row"><span class="wk-n">Telephone and talk-back</span><button class="sm" data-a="tel">TELEPHONE</button></div>';
      loose(); box._h = ''; box.innerHTML = h; const rel = [...box.querySelectorAll('[data-hold]')].map((b) => whileHeld(b, () => { if (free() && sim.s.sg.local) { sim.set('sg.localCmd', +b.dataset.hold, null); sim.log(`ACTION Local steering: ${b.dataset.hold > 0 ? 'STARBOARD' : 'PORT'}`, 'action'); } }, () => { if (sim.s.sg.localCmd) sim.set('sg.localCmd', 0, null); })); loose = () => rel.forEach((f) => f());
      box.querySelectorAll('canvas[data-g]').forEach((c) => face(c.getContext('2d'), 0, 0, 208, GAUGES[th][+c.dataset.g])); fresh(s, 1); return;
    }
    fresh(s);
  };
  /** The moving values of the panel. */
  const fresh = (s) => {
    const box = q('#wkHand'), g = G(s, th); box.querySelectorAll('[data-n]').forEach((e) => { const i = +e.dataset.n; if (g[i]) e.style.transform = `rotate(${needle(GAUGES[th][i], g[i].v).toFixed(1)}deg)`; }); const gl = glassAt(s, th), e = box.querySelector('.wk-glass i'); if (gl && e) e.style.height = `${(100 * clamp(gl.v, 0, 1)).toFixed(1)}%`;
    box.querySelectorAll('[data-v]:not(button)').forEach((x) => { const v = s.v[x.dataset.v] || 0; txt(x, turn && turn.id === x.dataset.v ? '\u2026' : v >= 1 ? 'open' : v <= 0 ? 'shut' : `${Math.round(100 * v)} %`); }); box.querySelectorAll('button[data-v]').forEach((b) => { const v = s.v[b.dataset.v] || 0, qv = b.dataset.q, to = qv === 'o' ? 1 : qv === 's' ? 0 : clamp(v + +qv, 0, 1); b.dataset.to = to; b.disabled = !!turn || Math.abs(to - v) < 1e-3; });
    const lk = R().lk; box.querySelectorAll('.wk-prog[data-p]').forEach((p) => { p.firstChild.style.width = lk && lk.th === th && lk.k === p.dataset.p ? `${clamp((100 * (s.t - lk.t0)) / Math.max(0.1, lk.t1 - lk.t0), 4, 100)}%` : '0'; }); box.querySelectorAll('.wk-prog[data-t]').forEach((p) => { p.firstChild.style.width = turn && turn.id === p.dataset.t ? `${clamp(((performance.now() - turn.t) / VIEW.turn) / 10, 4, 100)}%` : '0'; });
    if (th === 'los') { txt(q('#wkOrd'), TELEGRAPH[s.mec.bridgeOrder].name + (s.mec.tgMismatch ? ' (not answered)' : '')); txt(q('#wkLev'), `${Math.round(s.mec.localIdx)} %${s.mec.loc === 'local' ? '' : `, not in command (engine now ${Math.round(s.me.idx)} %)`}`); const g = q('#wkTg'); if (g && document.activeElement !== g && g.value !== String(s.mec.ecrTg)) g.value = String(s.mec.ecrTg); } if (th === 'sgl') { const w = (a) => (Math.abs(a) < 0.5 ? 'midships' : `${Math.round(Math.abs(a))}\u00b0 ${a > 0 ? 'starboard' : 'port'}`); txt(q('#wkRud'), w(s.sg.rudder)); txt(q('#wkCmd'), w(s.sg.cmd)); }
  };

  // ---------------------------------------------------------------- the round sheet
  const sheetOf = (s) => {
    const r = R(), told = toldYet(), run = ui.scn.active && s.scn && !s.scn.ended; let h = '';
    if (r.cas) h = `<h3 style="margin-top:0;color:var(--red)">The watch-keeper has been hurt</h3><p>The CO\u2082 was released while the watch-keeper was still in the engine room. Nobody may be there when the extinguishing gas is let in: the muster has to be complete.</p><button data-a="again">CONTINUE WITH ANOTHER WATCH-KEEPER</button>`;
    else if (r.on) {
      const A = areasOf(r.seen), left = A.filter((a) => !a.ok && !a.opt).length; h = `<div class="wk-t"><b>Round sheet No. ${r.no}</b><button data-a="round">CLOSE THE SHEET</button></div><p class="note">Started ${hm(s.clock - (s.t - r.t0))}, ${ms(s.t - r.t0)} min. ${left ? `${left} of ${A.length - 1} areas still to be visited.` : 'All areas visited.'}${r.who && r.who !== net.id ? ' The round is made at another station.' : ''}</p>
        <div class="wk-areas">${A.map((a) => `<span class="${a.ok ? 'ok' : ''}" title="${esc(AREAS.find((x) => x.id === a.id).th.map((t) => THING[t].n + (r.seen[t] ? ' \u2713' : '')).join('\n'))}">${a.ok ? '\u2713' : `${a.k}/${a.n}`} ${esc(a.name)}${a.opt ? ' (when asked for)' : ''}</span>`).join('')}</div>
        ${r.notes.length ? `<table class="tbl wk-notes"><tbody>${r.notes.map((n, i) => `<tr><td>${hm(n.clock)}</td><td><a data-a="to" data-th="${n.th}">${esc(THING[n.th].n)}</a>: ${esc(n.x)}</td><td>${r.who && r.who !== net.id ? '' : `<button class="sm" data-a="strike" data-i="${i}" title="Strike this entry out">STRIKE OUT</button>`}</td></tr>`).join('')}</tbody></table>` : '<p class="note">No finding entered yet.</p>'}`;
    } else {
      h = `<div class="wk-t"><b>Round sheets</b>${r.sheets.length && run && inst() && !ui.assessing() ? `<button class="sm ${show ? 'on' : ''}" data-a="show" title="For the instructor: right and missed findings while the exercise is running">RESULTS</button>` : ''}</div>${r.sheets.length ? '' : '<p class="note">No round has been made yet. START ROUND opens a sheet: visit every area, look, listen and feel at the machines, read the instruments and enter what is not in order.</p>'}
        ${r.sheets.map((w) => { const miss = AREAS.filter((a) => !a.opt && !w.areas.includes(a.id)); return `<details ${w === r.sheets[0] ? 'open' : ''}><summary>No. ${w.no}, ${hm(w.clock)}: ${Math.round((w.t1 - w.t0) / 60)} min, ${w.m} machines, ${w.notes.length} finding${w.notes.length === 1 ? '' : 's'}</summary>
          <p class="note">${w.full ? 'All areas visited.' : `Not visited: ${esc(miss.map((a) => a.name.toLowerCase()).join('; '))}.`} Noise: ${w.dose} % of the day\u2019s dose${w.bare > 30 ? `, ${Math.round(w.bare / 60) || 1} min above 85 dB(A) without ear muffs` : ''}.${w.alone > 30 ? ` ${Math.round(w.alone / 60) || 1} min below without the dead-man alarm.` : ''}</p>
          <ul class="wk-obs">${w.notes.map((n) => `<li>${told && n.ok < 2 ? (n.ok ? '<b class="wk-ok">\u2713</b> ' : '<b class="wk-bad">\u2717</b> ') : ''}${esc(THING[n.th].n)}: ${esc(n.x)}${told && n.ok !== 1 ? ` <span class="note">${n.ok ? `Outside the green range, but in order: ${esc(n.why)}.` : 'That was in order.'}</span>` : ''}</li>`).join('')}${told ? w.miss.map(([t, x, seen]) => `<li><b class="wk-bad">Missed</b> ${esc(THING[t].n)}: ${esc(x)} <span class="note">${seen ? 'You were there.' : 'Not looked at.'}</span></li>`).join('') : ''}</ul>${told ? (w.miss.length ? '' : '<p class="note">Nothing was missed.</p>') : '<p class="note">What was right and what was missed is shown when the exercise has ended.</p>'}</details>`; }).join('')}`;
    }
    if (!pressed()) set(q('#wkSheet'), h);
  };

  // ---------------------------------------------------------------- the plan of the deck
  const plan = (s) => {
    const r = R(), svg = q('#wkPlan'), here = view ? view.p : null, z = here ? here[2] : THING[r.at || r.to || 'con'] ? DECK[THING[r.at || r.to || 'con'].d].z : 7; let own = DECKS[0].id, bd = 99; for (const k of DECKS) if (Math.abs(k.z - z) < bd) { bd = Math.abs(k.z - z); own = k.id; } if (own !== deck) { deck = own; deckPick = ''; } const D = DECK[deckPick || deck], k = D.id;
    d.querySelectorAll('[data-deck]').forEach((b) => b.classList.toggle('on', b.dataset.deck === k)); const xs = D.area.flatMap((a) => [a[0], a[2]]), ys = D.area.flatMap((a) => [a[1], a[3]]), x0 = Math.min(...xs) - 0.4, x1 = Math.max(...xs) + 0.4, y0 = Math.min(...ys) - 0.4, y1 = Math.max(...ys) + 0.4, X = (x) => ((x - x0) * 40).toFixed(1), Y = (y) => ((y1 - y) * 40).toFixed(1), u = Math.min(1, Math.max(0.3, (x1 - x0) / 28));      // u: a small deck is drawn larger, its lettering and lines are not
    const pk = [k, r.on, Object.keys(r.seen).join(), th, r.at, blind].join('|');
    if (pk !== planKey) {
      planKey = pk; const rect = (b, c, more = '') => `<rect x="${X(b[0])}" y="${Y(b[4])}" width="${((b[3] - b[0]) * 40).toFixed(1)}" height="${((b[4] - b[1]) * 40).toFixed(1)}" class="${c}" ${more}/>`, flat = (a) => [a[0], a[1], 0, a[2], a[3], 0];
      svg.setAttribute('viewBox', `0 0 ${((x1 - x0) * 40).toFixed(0)} ${((y1 - y0) * 40).toFixed(0)}`); svg.style.setProperty('--u', u.toFixed(3)); svg.innerHTML = D.area.map((a) => rect(flat(a), 'pl-deck')).join('') + D.hole.map((a) => rect(flat(a), 'pl-hole')).join('') + ENGINE.filter((b) => b[2] < D.z + 1.5 && b[5] > D.z + 0.2).slice(0, 1).map((b) => rect(b, 'pl-eng')).join('') + WALLS.filter((b) => b[2] <= D.z + 0.1 && b[5] > D.z + 0.5).map((b) => rect(b, 'pl-wall')).join('')
        + STAIRS.filter((t) => t.da === k || t.db === k).map((t) => `${rect([Math.min(t.a[0], t.b[0]), t.a[1] - t.w / 2, 0, Math.max(t.a[0], t.b[0]), t.a[1] + t.w / 2, 0], 'pl-stair')}<text x="${X((t.a[0] + t.b[0]) / 2)}" y="${(+Y(t.a[1]) + 6 * u).toFixed(1)}" class="pl-t">${t.da === k ? 'up' : 'down'}</text>`).join('')  + DOORS.filter((q1) => q1.d === k && q1.to).map((q1) => `<circle cx="${X(q1.at[0])}" cy="${Y(q1.at[1])}" r="${(12 * u).toFixed(1)}" class="pl-door"><title>${esc(q1.name)}</title></circle>`).join('')
        + THINGS.filter((t) => t.d === k).map((t) => rect(boxOf(t), `pl-th ${t.id === th ? 'at' : ''} ${r.on && r.seen[t.id] ? 'seen' : ''} ${onRound.has(t.id) ? 'rd' : ''}`, `data-th="${t.id}"`).replace('/>', `>${blind ? '' : `<title>${esc(t.n)}${r.on && r.seen[t.id] ? ', looked at' : ''}</title>`}</rect>`)).join('') + ROOMS.filter((m) => m.d === k).map((m) => { const [a, b, c, e] = m.box, w = (m.name.length * 0.16 + 0.2) * u, x = (a + c) / 2, y = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.12, 0.88].map((f) => b + f * (e - b)).find((v) => !THINGS.some((t) => { const q1 = boxOf(t); return t.d === k && q1[0] < x + w && q1[3] > x - w && q1[1] < v + 0.35 * u && q1[4] > v - 0.35 * u; })) ?? (b + e) / 2; return `<text x="${X(x)}" y="${(+Y(y) + 8 * u).toFixed(1)}" class="pl-r">${esc(m.name)}</text>`; }).join('') + '<polyline id="plWay" class="pl-way" points=""/><g id="plMe" class="pl-me"><circle r="11"/><path d="M0 -8 L22 0 L0 8 Z"/></g>';
    }
    const me = q('#plMe'), p = here || (THING[r.at] && frontOf(THING[r.at]) ? frontOf(THING[r.at]).p : null), on = p && Math.abs(p[2] - D.z) < 1.4; if (me) { me.style.display = on ? '' : 'none'; if (on) me.setAttribute('transform', `translate(${X(p[0])} ${Y(p[1])}) rotate(${view ? -view.yaw.toFixed(0) : 0}) scale(${u.toFixed(3)})`); }
    const w = q('#plWay'); if (w) { const L = view && view.way ? view.way.L.slice(view.way.i).filter((l) => l.kind !== 'acc' && Math.abs(l.a[2] - D.z) < 0.4) : []; w.setAttribute('points', L.length ? [...(on ? [p] : [L[0].a]), ...L.map((l) => l.b)].map((a) => `${X(a[0])},${Y(a[1])}`).join(' ') : ''); }
  };

  // ---------------------------------------------------------------- the view
  const open = () => {
    try { view = ui.walkView = new WalkView(cv, sim, { say: (t) => { const e = q('#wkLoad'); if (e) { e.textContent = t; e.hidden = !t; } }, still: matchMedia('(prefers-reduced-motion: reduce)').matches }); } catch (e) { view = null; q('.wk-view').classList.add('none'); q('#wkLoad').textContent = `${e.message} The plan of the deck below does the same: click on a machine to walk to it.`; q('#wkKeys').hidden = true; return; }
    const r = R(), at = r.at || r.to || 'con', back = last.p && last.at === at; view.start().then(() => { if (gone) return; }).catch((e) => { q('#wkLoad').hidden = false; q('#wkLoad').textContent = `The picture could not be made: ${e.message}`; }); if (back) view.put(last.p, last.yaw, last.pitch); else { const f = frontOf(THING[at]); if (f) view.put(f.p, f.yaw, -8); view.stay = at; } fled = r.fled || 0;
  };
  const thumb = matchMedia('(pointer: coarse)').matches; st.hidden = !thumb; if (thumb) q('#wkKeys').innerHTML = 'The stick walks, a finger drawn over the picture turns the head. Tap a machine or the floor to walk there, a wheel or push button at hand to use it.'; open();
  return {
    leave() { gone = 1; loose(); ui.walkView = null; if (view) { Object.assign(last, { p: view.p, yaw: view.yaw, pitch: view.pitch, at: R().at }); view.stop(); } if (telWas !== null) tel.setPlace(telWas); sound.place = null; },
    update(s) {
      const r = R(), now = performance.now(); if (!r) return; const rep = ui.rec.replaying;
      if (blind !== examCard.closed(s)) { blind = !blind; q('.wk-go').classList.toggle('blind', blind); }                       // in an examination nobody is led to a machine: the way is part of the answer
      if (ui.walkGoal && (!view || view.ready)) { const g = ui.walkGoal; ui.walkGoal = ''; if (THING[g]) { q('#wkTo').value = g; walkTo(g); } }
      // ---- where the person is
      if (view) {
        if ((r.fled || 0) !== fled) { fled = r.fled || 0; view.putAt('con'); ui.toast('The evacuation alarm: you have left the engine room and report at the muster station', 'bad'); }
        if (view.wet || (!view.outside() && tooDeep(s, view.p))) { view.wet = 0; if (tooDeep(s, view.p)) view.putAt(dryThing(s, r.at || r.to || 'con')); if (now - wetT > 4000) { wetT = now; ui.toast(DEEP, 'bad'); } }
        const h = view.outside() ? '' : view.hand(), [x, y, z] = view.p, room = view.outside() ? 'acc' : roomAt(x, y, z); if (h !== cand) { cand = h; candT = now; } if (cand !== th && (now - candT > 250 || view.stay === cand)) th = cand; pl = room;
        if (!rep && (`${th}|${pl}` !== sent || Math.abs(s.t - sentT) > 40)) { sent = `${th}|${pl}`; sentT = s.t; if (!(r.on && r.who && r.who !== net.id)) act('at', { th, pl }, 1); }
        view.others = r.at && r.at !== th && (rep || (r.on && r.who && r.who !== net.id)) ? r.at : ''; view.feed(s); const out = view.outside(), W = q('#wkWay'); W.hidden = !out && !view.way; if (!W.hidden) txt(W, out ? `Up the stairs of the accommodation and along the boat deck: ${Math.ceil(out)} s` : view.way.th ? `Walking to: ${THING[view.way.th].n}` : 'Walking'); q('.wk-view').style.setProperty('--dark', view.dark.toFixed(2));
        const pk = view.ready ? view.pick(...(hover && !drag ? hover : [0, 0])) : null, v = pk && pk.valve; set(q('#wkName'), !pk || !pk.th || pk.d > 9 ? '' : v ? `<b>${esc(TAGS[v])}</b> ${(s.v[v] || 0) >= 1 ? 'open' : (s.v[v] || 0) <= 0 ? 'shut' : `${Math.round(100 * s.v[v])} %`}${pk.d < VIEW.hand && pk.th === th ? ' \u00b7 click to turn the wheel' : ''}` : pk.btn && pk.d < VIEW.hand ? `<b>${pk.btn === 'start' ? 'START' : 'STOP'}</b> ${esc(THING[pk.th].m.length ? MOTORS[THING[pk.th].m[0]].name : THING[pk.th].n)}` : `<b>${esc(THING[pk.th].n)}</b>${pk.th === th || pk.d < VIEW.hand ? '' : ' \u00b7 click to walk there'}`);
      } else { th = r.at; pl = r.pl; const W = q('#wkWay'); W.hidden = !r.to; if (r.to) txt(W, `Walking to: ${THING[r.to].n}, ${Math.max(0, Math.ceil(r.tArr - s.t))} s`); }
      if (called && called !== th) { called = ''; if (telWas !== null) { tel.setPlace(telWas); telWas = null; } }
      if (r.last && r.last.th === th && r.last.k === 'read' && (!read || read.t !== r.last.t)) read = { th, t: r.last.t, v: [Math.round(s.clock), ...r.last.v] };
      if (turn) { if (turn.th !== th) { ui.toast(`${TAGS[turn.id]}: you walked away before the valve had been turned`, 'bad'); turn = null; if (view) view.turning = null; } else if (now - turn.t > VIEW.turn * 1000) { const { id, to } = turn; turn = null; if (view) view.turning = null; sim.valve(id, to, `${THING[th].n}: ${TAGS[id]}`); } }
      // ---- the bar
      const p = view ? view.p : THING[r.at] ? [THING[r.at].x, THING[r.at].y, DECK[THING[r.at].d].z] : null; txt(q('#wkAt'), view && view.outside() ? 'Accommodation' : p ? placeName(...p) : 'On the way'); txt(q('#wkDb'), `noise about ${Math.round(r.dba)} dB(A)${r.dba > 85 ? (r.ear ? ', ear muffs on' : ': EAR MUFFS!') : ''} \u00b7 ${hm(s.clock)}`); q('#wkDb').classList.toggle('bad', r.dba > 85 && !r.ear);
      q('#wkEar').classList.toggle('on', !!r.ear); q('#wkTorch').classList.toggle('on', !!(view && view.torch)); q('#wkRun').classList.toggle('on', !!(view && view.run)); const W = s.watch; txt(q('#wkDm'), W.dm ? `DEAD-MAN ALARM: RESET (${ms(Math.max(0, WATCH.period - W.dmT))})` : 'DEAD-MAN ALARM: OFF'); q('#wkDm').classList.toggle('on', !!W.dm); q('#wkDm').classList.toggle('blink', !!W.dm && W.dmT > WATCH.warn); txt(q('#wkRound'), r.on ? 'CLOSE THE SHEET' : 'START ROUND'); q('#wkRound').classList.toggle('on', !!r.on);
      // ---- what is heard here
      if (sound.on) {
        if (now - heardT > 700) { heardT = now; const c = p || [THING.con.x, THING.con.y, 7], N = noiseAt(s, view && view.outside() ? 'cab' : spaceHere(...c)); heard = { a: N.a, parts: N.parts }; }
        const T = THING[th], x = th ? (r.fx || []).find((f) => f[0] === th && f[1] === 'hear') : null, rod = r.lk && r.lk.k === 'hear' && r.lk.th === th; if (rod) rodT = now; sound.place = { ...heard, ear: r.ear, kind: T ? T.k : '', run: T ? running(s, th) : -1, df: x ? [x[2], x[3]] : null, rod: T && now - rodT < 1500 ? 1 : 0 };
      } else sound.place = null;
      hand(s); sheetOf(s); plan(s);
    },
  };
}
