// Watch team relay: one plant operated from several stations.
// Starts the relay on a free port and plays a plant station, a team member and an instructor
// against it with plain HTTP: registration, joining with team code / PIN, the stream of plant
// frames, commands back to the plant station, removal of members and closing of the team.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = 8300 + Math.floor(Math.random() * 300), PIN = '2468', URL_ = `http://127.0.0.1:${PORT}/`;
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(52)} ${info}`); };
const post = (path, obj, rawBody) => fetch(URL_ + path, { method: 'POST', headers: { 'Content-Type': rawBody === undefined ? 'application/json' : 'text/plain' }, body: rawBody === undefined ? JSON.stringify(obj) : rawBody });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Minimal reader of a server-sent event stream. */
function stream(path) {
  const st = { events: [], status: 0, closed: false, ctl: new AbortController() };
  st.done = fetch(URL_ + path, { signal: st.ctl.signal }).then(async (r) => {
    st.status = r.status;
    if (!r.ok || !r.body) { st.closed = true; return; }
    const dec = new TextDecoder(); let buf = '';
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        let event = 'message', data = '';
        for (const ln of block.split('\n')) { if (ln.startsWith('event: ')) event = ln.slice(7); else if (ln.startsWith('data: ')) data += ln.slice(6); }
        if (data) st.events.push({ event, data });
      }
    }
    st.closed = true;
  }).catch(() => { st.closed = true; });
  st.next = async (event, ms = 3000) => { const t0 = Date.now(); for (;;) { const k = st.events.findIndex((e) => e.event === event); if (k >= 0) return st.events.splice(k, 1)[0]; if (Date.now() - t0 > ms || st.closed) return null; await wait(20); } };
  st.close = () => st.ctl.abort();
  return st;
}

const srv = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(PORT), '--pin', PIN], { stdio: 'ignore' });
try {
  let up = false; for (let i = 0; i < 40 && !up; i++) { await wait(100); up = await fetch(URL_ + 'api/hello').then((r) => r.ok, () => false); }
  T('relay started', up);
  const KEY = 'k' + Math.random().toString(36).slice(2) + 'abcdefgh';
  const beat = (id, name, extra = {}) => post('api/station', { id, name, summary: {}, ...extra }).then((r) => r.json());

  // ---- registration
  let b = await beat('st-host', 'Plant station', { pkey: KEY, tcode: '' });
  T('station registers its plant', b.team === 0);
  await beat('st-mem', 'Member station'); await beat('st-ins', 'Instructor station');
  let r = await post('api/team/check', { host: 'st-host', code: '1234' });
  T('plant not open for a team: joining refused', r.status === 403, (await r.json()).error);
  b = await beat('st-host', 'Plant station', { pkey: KEY, tcode: '4711' });
  let list = (await (await fetch(URL_ + 'api/stations')).json()).stations;
  T('station list shows the open team, not its code', list.find((s) => s.id === 'st-host').team === true && !JSON.stringify(list).includes('4711'));
  r = await post('api/team/check', { host: 'st-host', code: '0000' });
  T('wrong team code refused', r.status === 403, (await r.json()).error);
  r = await post('api/team/check', { host: 'st-nobody', code: '4711' });
  T('unknown station refused', r.status === 404);
  r = await post('api/team/check', { host: 'st-host', code: '4711' });
  const chk = await r.json();
  T('right team code accepted, not as instructor', r.ok && chk.ok && chk.inst === false && chk.name === 'Plant station');

  // ---- plant station: command stream, publishing protected by the key of the plant
  const bad = stream('api/team/host?id=st-host&key=wrong'); await bad.done;
  T('command stream needs the key of the plant', bad.status === 404);
  const host = stream(`api/team/host?id=st-host&key=${KEY}`);
  let ev = await host.next('members');
  T('plant station connected: no members yet', !!ev && JSON.parse(ev.data).length === 0);
  r = await post('api/team/state?id=st-host&key=wrong', null, '{"k":"state"}');
  T('publishing needs the key of the plant', r.status === 404);

  // ---- member joins
  const ticket = async (a) => (await (await post('api/team/check', { host: 'st-host', ...a })).json()).ticket;
  const noJoin = stream('api/team/join?host=st-host&id=st-mem&name=Member&role=Engine%20room&code=4711'); await noJoin.done;
  T('stream refused without a ticket, even with the code in the address', noJoin.status === 403);
  const mem = stream('api/team/join?host=st-host&id=st-mem&name=Member%20station&role=Engine%20room&ticket=' + await ticket({ code: '4711' }));
  const hello = JSON.parse((await mem.next('hello')).data);
  T('member stream opened', !!hello.token && hello.inst === false && hello.name === 'Plant station');
  ev = await host.next('members');
  const ml = JSON.parse(ev.data);
  T('plant station is told about the member', ml.length === 1 && ml[0].id === 'st-mem' && ml[0].role === 'Engine room' && ml[0].inst === false);
  b = await beat('st-host', 'Plant station', { pkey: KEY, tcode: '4711' });
  T('report of the plant station counts the members', b.team === 1);

  // ---- frames to the member
  const frame = JSON.stringify({ k: 'state', n: 1, full: 1, s: { t: 12.5, name: 'Full away at sea' }, log: [] });
  r = await post(`api/team/state?id=st-host&key=${KEY}`, null, frame);
  T('frame accepted', r.ok && (await r.json()).n === 1);
  ev = await mem.next('message');
  T('member receives the frame unchanged', !!ev && ev.data === frame);
  r = await post(`api/team/state?id=st-host&key=${KEY}`, null, '{"k":"state",\n"n":2}');
  T('frame of more than one line refused', r.status === 400);

  // ---- commands of the member
  r = await post('api/team/cmd', { host: 'st-host', id: 'st-mem', token: 'guess', cs: [{ k: 'cmd', m: 'motor', a: ['swp2', 'start'] }] });
  T('command with a wrong token refused', r.status === 403);
  r = await post('api/team/cmd', { host: 'st-host', id: 'st-ins', token: hello.token, cs: [{ k: 'cmd', m: 'motor', a: ['swp2', 'start'] }] });
  T('command from a station that has not joined refused', r.status === 403);
  r = await post('api/team/cmd', { host: 'st-host', id: 'st-mem', token: hello.token, cs: [{ k: 'cmd', m: 'motor', a: ['swp2', 'start'] }, { k: 'cmd', m: 'valve', a: ['swLow', 1] }] });
  const c1 = await host.next('cmd'), c2 = await host.next('cmd');
  const j1 = c1 && JSON.parse(c1.data), j2 = c2 && JSON.parse(c2.data);
  T('commands reach the plant station in order', r.ok && j1 && j2 && j1.c.m === 'motor' && j2.c.m === 'valve' && j1.from === 'st-mem' && j1.role === 'Engine room' && j1.inst === false, j1 ? `${j1.name} / ${j1.role}` : '');

  // ---- instructor joins with the PIN, without the team code
  r = await post('api/team/check', { host: 'st-host', pin: '0000' });
  T('wrong instructor PIN and no code refused', r.status === 403);
  r = await post('api/team/check', { host: 'st-host', pin: PIN }); const tk = (await r.json()).ticket;
  T('the right PIN gives a ticket for the stream', r.ok && /^[\w-]{20,}$/.test(tk) && !tk.includes(PIN));
  r = await fetch(URL_ + 'api/team/join?host=st-host&id=st-x&ticket=' + 'x'.repeat(24)); T('an invented ticket is refused', r.status === 403);
  const ins = stream(`api/team/join?host=st-host&id=st-ins&name=Instructor&role=Instructor&ticket=${tk}`);
  const ih = JSON.parse((await ins.next('hello')).data);
  ev = await host.next('members');
  T('instructor joins with the PIN', ih.inst === true && JSON.parse(ev.data).length === 2);
  await post('api/team/cmd', { host: 'st-host', id: 'st-ins', token: ih.token, cs: [{ k: 'cmd', m: 'fault', a: ['lo_leak', 0.5] }] });
  const c3 = JSON.parse((await host.next('cmd')).data);
  T('instructor commands are marked as such', c3.inst === true && c3.c.m === 'fault');
  list = (await (await fetch(URL_ + 'api/stations')).json()).stations;
  T('station list names the members', list.find((s) => s.id === 'st-host').members.length === 2);

  // ---- a member reports itself as member; removal; closing
  await beat('st-mem', 'Member station', { pkey: 'k-member-key-123456', tcode: '', member: { host: 'st-host', name: 'Plant station', role: 'Engine room' } });
  list = (await (await fetch(URL_ + 'api/stations')).json()).stations;
  const lm = list.find((s) => s.id === 'st-mem');
  T('member shown as part of the team', !!lm.member && lm.member.host === 'st-host' && lm.live === false);
  r = await post('api/team/kick', { id: 'st-host', key: 'wrong', member: 'st-mem' });
  T('removing a member needs the key of the plant', r.status === 404);
  await post('api/team/kick', { id: 'st-host', key: KEY, member: 'st-mem' });
  ev = await mem.next('bye'); await mem.done;
  T('member removed by the plant station', !!ev && /kick/.test(ev.data) && mem.closed);
  r = await post('api/team/cmd', { host: 'st-host', id: 'st-mem', token: hello.token, cs: [{ k: 'sync' }] });
  T('removed member cannot send commands any more', r.status === 403);
  const t2 = await ticket({ code: '4711' }), mem2 = stream('api/team/join?host=st-host&id=st-mem&name=Member%20station&role=Bridge&ticket=' + t2);
  await mem2.next('hello');
  await beat('st-host', 'Plant station', { pkey: KEY, tcode: '' });          // team closed
  ev = await mem2.next('bye'); await mem2.done;
  T('closing the team ends the member streams', !!ev && mem2.closed);
  T('the instructor stays connected', !ins.closed);
  r = await post('api/team/check', { host: 'st-host', code: '4711' });
  T('closed team cannot be joined with the old code', r.status === 403);
  r = await fetch(URL_ + 'api/team/join?host=st-host&id=st-mem&ticket=' + t2); T('nor with the old ticket', r.status === 403);
  await beat('st-host', 'Plant station', { pkey: 'another-key-0123456789', tcode: '5555' });
  r = await post('api/team/check', { host: 'st-host', code: '5555' });
  T('a foreign key cannot open the plant of a station', r.status === 403);
  await beat('st-host', 'Plant station', { pkey: KEY, tcode: '4711' });
  const codes = await Promise.all(Array.from({ length: 14 }, (_, i) => post('api/team/check', { host: 'st-host', code: String(8000 + i) }).then((q) => q.status))); r = await post('api/team/check', { host: 'st-host', code: '4711' });
  T('guessing team codes: closed for this address after ten wrong ones', codes.includes(403) && r.status === 429, `${codes.filter((c) => c === 403).length} tried, then ${r.status}`);
  host.close(); ins.close();
} catch (e) { T('relay test completed', false, e.message); }
srv.kill();
console.log(fails ? `\n${fails} check(s) failed` : '\nwatch team relay: all checks passed');
process.exit(fails ? 1 : 0);
