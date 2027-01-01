// The stations of the class in the table of the instructor: in which order, which of them, and who needs help now.
// One instructor cannot watch forty screens: every station reports how long its oldest alarm has been waiting and how
// long nobody has done anything, and the table brings forward those that stand out.
export const CARE = { ack: 180, idle: 600 };              // simulated seconds (own values): an alarm not acknowledged, no action during an exercise
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }), dim = (t) => `<small style="color:var(--dim)">${t}</small>`;
/** A length of time in words, as short as possible. */
export const span = (t) => (t < 60 ? `${Math.round(t)} s` : t < 5400 ? `${Math.round(t / 60)} min` : `${(t / 3600).toFixed(1)} h`);
const hm = (t) => `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** For the report of a station: how long the oldest alarm has been waiting to be acknowledged, how long ago the last action was [simulated seconds]. */
export function waits(s) {
  let una = 0; for (const t in s.al.st) { const a = s.al.st[t]; if (!a.k) una = Math.max(una, s.t - a.t); }
  const t0 = s.scn ? s.scn.t0 : s.log.length ? s.log[0].t : s.t; let i = s.log.length - 1; while (i >= 0 && s.log[i].t >= t0 && s.log[i].k !== 'action') i--;
  return { una: Math.round(una), idle: Math.max(0, Math.round(s.t - (i >= 0 && s.log[i].t >= t0 ? s.log[i].t : t0))) };
}

const works = (s) => { const m = s.summary || {}; return !!(s.online && m.scn && !m.ended && !m.rp); };
/** What calls for the instructor at a station, the most serious first: [weight, short, in full]. The stations of a team show the plant of another one: it is counted there. */
export function cares(s) {
  const m = s.summary || {}, l = []; if (!s.online) return [[5, 'no contact', `No report from this station for ${span((s.age || 0) / 1000)}`]]; if (s.member || !works(s)) return l;
  if (m.bus < 0 && m.bo > 0) l.push([4, 'black-out', 'The ship has lost its electric power during the exercise']);
  if (m.sd) l.push([3, 'engine shut down', 'The safety system has stopped the main engine']);
  if (m.una > CARE.ack) l.push([2, `alarm for ${span(m.una)}`, `An alarm has not been acknowledged for ${span(m.una)}`]);
  if (m.idle > CARE.idle && !m.frozen) l.push([1, `no action for ${span(m.idle)}`, `Nobody has operated anything for ${span(m.idle)}`]);
  return l;
}
/** The groups of the table: key -> [words, which stations]. */
export const GROUPS = {
  all: ['ALL', () => true], care: ['NEED YOU', (s) => cares(s).length > 0], run: ['WORKING', works],
  done: ['FINISHED', (s) => !!(s.online && (s.summary || {}).ended)], idle: ['NO EXERCISE', (s) => !!(s.online && !(s.summary || {}).scn)],
};
const V = { name: (s) => s.name, exercise: (s) => (s.summary || {}).scn || (s.summary || {}).ic || '', score: (s) => (s.summary || {}).score, time: (s) => (s.summary || {}).elapsed, alarms: (s) => ((s.summary || {}).unack ? 1e6 + (s.summary.una || 0) : (s.summary || {}).alarms), action: (s) => (s.summary || {}).idle, engine: (s) => (s.summary || {}).rpm, bus: (s) => (s.summary || {}).bus, faults: (s) => (s.summary || {}).faults, sim: (s) => (s.summary || {}).speed, page: (s) => (s.summary || {}).page || '', care: (s) => cares(s).reduce((a, c) => a + 10 ** c[0], 0) };
export const SORTS = Object.keys(V);
export const DOWN = new Set(['alarms', 'action', 'care', 'faults', 'time']);       // the largest first, when the column is chosen
/** The stations to show: a group, those with these words in the name of the station, of the people or of the exercise, sorted by a column. This PC stays on top. */
export function arrange(list, { key = 'name', dir = 1, only = 'all', find = '' } = {}, me = '') {
  const f = V[key] || V.name, w = String(find).trim().toLowerCase(), g = (GROUPS[only] || GROUPS.all)[1];
  const none = (v) => v === undefined || v === null || v === '', by = (a, b) => { const x = f(a), y = f(b); if (none(x) || none(y)) return none(x) - none(y); return dir * (typeof x === 'string' || typeof y === 'string' ? order.compare(String(x), String(y)) : x - y); };
  return list.filter((s) => s.id === me ? only === 'all' && !w : g(s) && (!w || [s.name, ...(s.who || []), (s.summary || {}).scn || '', s.member ? s.member.name : ''].some((t) => String(t).toLowerCase().includes(w)))).sort((a, b) => (b.id === me) - (a.id === me) || by(a, b) || order.compare(a.name, b.name) || (a.id < b.id ? -1 : 1));
}
export const COLUMNS = [['name', 'Station'], ['exercise', 'Exercise'], ['score', 'Score'], ['time', 'Time'], ['alarms', 'Alarms'], ['action', 'Idle for'], ['engine', 'Main engine'], ['bus', 'Power'], ['faults', 'Faults'], ['sim', 'Sim'], ['page', 'Page']];

/** One row of the table. */
export function stationRow(s, { me = 0, picked = 0 } = {}) {
  const m = s.summary || {}, c = me ? [] : cares(s), tag = (k, t, x = '') => `<span class="tag ${k}"${x ? ` title="${esc(x)}"` : ''}>${esc(t)}</span>`, why = (x) => (x ? ' ' + tag(x[0] > 2 ? 'trip' : 'stby', x[1], x[2]) : ''), id = esc(s.id), n = (v) => (v === null || v === undefined ? '–' : v), own = me || s.member;
  const people = (s.who || []).join(', '), team = s.member ? tag('stby', `${s.member.role} of ${s.member.name}`, `This station works on the plant of ${s.member.name}`) : s.team ? tag('run', `team · ${(s.members || []).length}`, 'Plant open for a watch team') : '';
  return `<tr class="${s.online ? '' : 'al-norm'}"><td>${me ? '' : `<input type="checkbox" data-sel="${id}" aria-label="Select ${esc(s.name)}" ${picked ? 'checked' : ''}>`}</td>`
    + `<td class="st"${c.length > 1 ? ` title="${esc(c.map((x) => x[2]).join('. '))}"` : ''}><b>${esc(s.name)}</b>${me ? ' ' + tag('', 'this PC') : ''}${why(c[0])}${people || team || c[1] ? `<br>${people ? dim(esc(people)) + ' ' : ''}${team}${why(c[1])}` : ''}</td>`
    + `<td class="ex">${esc(m.scn || m.ic || '')}${m.exam ? ' ' + tag('stby', `examination${m.exam.no ? ' ' + m.exam.no : ''}`, 'An examination is running at this station') : ''}</td><td>${m.score === null || m.score === undefined ? '' : tag(m.score >= 70 ? 'run' : '', `${m.score} %${m.ended ? ' final' : ''}`)}</td><td>${hm(m.elapsed || 0)}</td>`
    + `<td>${m.alarms ? tag(m.unack ? 'trip' : 'stby', `${m.alarms}${m.unack ? ` · ${m.unack} new${m.una ? ', ' + span(m.una) : ''}` : ''}`, m.unack ? 'Alarms standing, of them not acknowledged, and how long the oldest has been waiting' : 'Alarms standing, all acknowledged') : '0'}</td><td>${own || m.idle === undefined || !m.scn ? '' : span(m.idle)}</td>`
    + `<td title="Ship's speed ${n(m.kn)} kn">${esc(m.order || '')} · ${n(m.rpm)} rpm${m.sd ? ' ' + tag('trip', 'SHD', 'Shut-down') : m.sld ? ' ' + tag('stby', 'SLD', 'Slow-down') : ''}</td><td>${m.bus < 0 ? tag('trip', 'BLACK-OUT') : `${n(m.gens)} gen · ${n(m.bus)} kW`}</td><td>${n(m.faults)}</td>`
    + `<td>${m.rp ? tag('stby', 'replay', 'This station shows a replay') : m.frozen ? tag('stby', 'frozen') : (+m.speed || 1) + '×'}</td><td>${esc(m.page || '')}${m.at ? `<br>${dim(esc(m.at))}` : ''}</td>`
    + `<td>${own || !s.online ? '' : `${s.live ? `<button data-live="${id}" class="sm green" title="Work on this station's plant live from this PC: watch it, operate it, insert malfunctions">LIVE</button>` : ''}<button data-view="${id}" class="sm" title="Copy this station's plant to this PC to look at it">VIEW</button><button data-back="${id}" class="sm" title="Everything that has happened at this station so far, as a replay on this PC. The station is not disturbed.">LOOK BACK</button>`}</td></tr>`;
}
