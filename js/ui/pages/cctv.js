// The camera monitors: one large picture, nine small ones, pan, tilt and zoom, what each picture is worth, the alarms that
// call a camera, the care of the lenses. The pictures are drawn from the state of the simulation (scenes.js, raster.js).
import { CC, camOf, camView, camsOf, quality } from '../../models/cctv.js';
import { Raster } from '../raster.js';
import { render, sceneOf, turn } from '../scenes.js';
import { clamp, fmt, hms } from '../../core/util.js';

const MW = 640, MH = 360, TW = 192, TH = 108;
export function cctv(host, ui) {
  const sim = ui.sim, CAMS = camsOf(sim.s), d = document.createElement('div'); d.className = 'hpage';
  d.innerHTML = `<h2>Camera Monitors</h2><p class="lead">Nine cameras: the funnel, the engine room, the steering gear and the deck. Smoke takes the picture away as it takes the sight of a person: things are seen up to 3 / K, lamps and flames up to 8 / K. Drag in the large picture to turn the camera.</p>
    <div class="cctv"><div><div class="cam-main"><canvas id="cm" role="img"></canvas></div>
      <div class="row" style="margin-top:8px"><button data-p="-8,0">&#9664; PAN</button><button data-p="8,0">PAN &#9654;</button><button data-p="0,5">&#9650; TILT</button><button data-p="0,-5">TILT &#9660;</button><button data-z="1.3">ZOOM IN</button><button data-z="0.77">ZOOM OUT</button><button data-home="1">HOME</button><span class="spacer"></span><button id="cauto">ALARM CALLS THE CAMERA</button></div>
      <div class="card" style="margin-top:10px" id="cinf"></div></div>
    <div><div class="cam-tiles">${CAMS.map((c, i) => `<div class="cam-tile" data-id="${c.id}"><canvas width="${TW}" height="${TH}"></canvas><span>${i + 1} ${c.name}</span></div>`).join('')}</div>
      <table class="tbl" style="margin-top:10px"><thead><tr><th>Camera</th><th>Picture</th><th>Lens dirt</th></tr></thead><tbody id="ctb"></tbody></table>
      <div class="row" style="margin-top:8px"><button data-job="camclean">WIPE THE LENSES</button><button data-job="camnet">RENEW THE NETWORK SWITCH</button><button data-job="campur">RENEW THE PURIFIER ROOM CAMERA</button></div></div></div>`;
  host.appendChild(d);
  const q = (x) => d.querySelector(x), cm = q('#cm'), tiles = [...d.querySelectorAll('.cam-tile')], small = new Raster(TW, TH), big = new Raster(MW, MH), st = {}, gains = {}, ptz = Object.fromEntries(CAMS.map((c) => [c.id, { yaw: 0, pitch: 0, zoom: 1 }]));
  const off = document.createElement('canvas'); off.width = MW; off.height = MH; const offc = off.getContext('2d'), img = new ImageData(big.out, MW, MH), imgT = new ImageData(small.out, TW, TH);
  let tm = 0, last = 0, lastTile = 0, tile = 0, turnT = 0, round = 0, cost = 15, shown = '', lastV = null;
  const set = (id, h) => { const e = q(id); if (e._h !== h) { e.innerHTML = h; e._h = h; } }, S = () => sim.s.cam;
  const turnBy = (y, p) => { const a = ptz[S().sel]; a.yaw = clamp(a.yaw + y, -40, 40); a.pitch = clamp(a.pitch + p, -25, 25); last = 0; }, zoomBy = (f) => { const a = ptz[S().sel]; a.zoom = clamp(a.zoom * f, 1, 5); last = 0; };
  d.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { const [y, p] = b.dataset.p.split(',').map(Number); turnBy(-y / ptz[S().sel].zoom, p / ptz[S().sel].zoom); }; });
  d.querySelectorAll('[data-z]').forEach((b) => { b.onclick = () => zoomBy(+b.dataset.z); });
  q('[data-home]').onclick = () => { ptz[S().sel] = { yaw: 0, pitch: 0, zoom: 1 }; last = 0; };
  q('#cauto').onclick = () => sim.set('cam.auto', S().auto ? 0 : 1, 'Cameras: an alarm calls its camera');
  d.querySelectorAll('[data-job]').forEach((b) => { b.onclick = () => sim.set('mt.req', 'start:' + b.dataset.job, 'Permit to work signed: ' + b.textContent.toLowerCase()); });
  tiles.forEach((t) => { t.onclick = () => { sim.set('cam.sel', t.dataset.id, `Camera on the large screen: ${camOf(sim.s, t.dataset.id).name}`); last = 0; }; });
  let drag = null; cm.onpointerdown = (e) => { drag = [e.clientX, e.clientY]; cm.setPointerCapture(e.pointerId); }; cm.onpointerup = () => { drag = null; };
  cm.onpointermove = (e) => { if (!drag) return; const f = sceneOf(sim.s, S().sel).cam.fov / ptz[S().sel].zoom / Math.max(cm.clientWidth, 1); turnBy((e.clientX - drag[0]) * f, (e.clientY - drag[1]) * f); drag = [e.clientX, e.clientY]; };
  cm.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 0.87); }, { passive: false });

  /** What the monitor shows when there is no picture. */
  const blank = (g, W, H, text) => { g.fillStyle = '#0b0f13'; g.fillRect(0, 0, W, H); g.fillStyle = '#7f8d9b'; g.textAlign = 'center'; g.font = `600 ${Math.max(9, W / 32)}px sans-serif`; g.fillText('NO PICTURE', W / 2, H / 2 - W / 60); g.font = `${Math.max(8, W / 42)}px sans-serif`; g.fillText(text, W / 2, H / 2 + W / 36); };
  const drawMain = (s, dt) => {
    const id = S().sel, dpr = window.devicePixelRatio || 1, W = Math.min(1280, Math.round((cm.clientWidth || MW) * dpr)), H = Math.round((W * 9) / 16), g = cm.getContext('2d'); if (cm.width !== W) { cm.width = W; cm.height = H; }
    if (shown !== id) { shown = id; dt = undefined; big.gain = gains[id] || 1; } const t0 = performance.now(), v = render(big, s, id, st, tm, dt, ptz[id]); lastV = v;
    if (v.sig) blank(g, W, H, v.sig); else {
      offc.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, W, H); const k = W / MW; g.textAlign = 'center';
      if (v.K < 1) for (const [text, p] of sceneOf(s, id).labels(s)) { const a = big.project(p); if (!a || a[0] < 0 || a[1] < 0 || a[0] >= MW || a[1] >= MH || big.depth(a[0], a[1]) < a[2] - 0.35) continue; g.font = `700 ${clamp((0.24 * big.k * k) / a[2], 8, 40)}px sans-serif`; g.fillStyle = `rgba(245,245,235,${0.85 * Math.exp(-v.K * a[2])})`; g.fillText(text, a[0] * k, a[1] * k); }
    }
    g.textAlign = 'left'; g.font = `600 ${Math.round(W / 58)}px monospace`; const line = (t, x, y, al = 'left') => { g.textAlign = al; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(t, x + 1.5, y + 1.5); g.fillStyle = '#eef3f7'; g.fillText(t, x, y); }, i = CAMS.findIndex((c) => c.id === id), z = ptz[id];
    line(`CAM ${i + 1}  ${camOf(s, id).name.toUpperCase()}`, W * 0.015, W * 0.03); line(hms(s.clock), W * 0.985, W * 0.03, 'right'); if (z.zoom > 1.01 || z.yaw || z.pitch) line(`PAN ${fmt(z.yaw, 0)}  TILT ${fmt(z.pitch, 0)}  x${fmt(z.zoom, 1)}`, W * 0.015, H - W * 0.014); if (v.ir) line('INFRARED', W * 0.985, H - W * 0.014, 'right');
    cost = 0.8 * cost + 0.2 * (performance.now() - t0); cm.setAttribute('aria-label', `Camera ${i + 1}, ${camOf(s, id).name}: ${quality(v)}`); gains[id] = big.gain;
  };
  const drawTile = (s, el) => { const id = el.dataset.id, g = el.firstChild.getContext('2d'); small.gain = gains['t' + id] || 1; const v = render(small, s, id, st, tm, gains['t' + id] ? 2 : undefined, {}); gains['t' + id] = small.gain; if (v.sig) blank(g, TW, TH, v.sig.toLowerCase()); else g.putImageData(imgT, 0, 0); };
  return {
    update(s) {
      const now = performance.now(), dt = Math.min((now - (last || now - 100)) / 1000, 0.5), run = sim.frozen ? 0 : clamp(sim.speed, 0, 4); if (!s.cam) return;
      const dueM = now - last >= Math.max(90, 4 * cost), dueT = now - lastTile > (round < tiles.length ? 60 : 220);           // the large picture and a small one take turns
      if (dueT && (!dueM || turnT)) { drawTile(s, tiles[tile]); tile = (tile + 1) % tiles.length; lastTile = now; turnT = 0; round++; } else if (dueM) { tm += dt * run; turn(st, s, dt * run); drawMain(s, dt); last = now; turnT = 1; } else return;
      tiles.forEach((t) => t.classList.toggle('on', t.dataset.id === s.cam.sel)); q('#cauto').classList.toggle('on', !!s.cam.auto);
      set('#ctb', CAMS.map((c, i) => { const v = camView(s, c.id), w = quality(v); return `<tr><td>${i + 1} ${c.name}</td><td>${w === 'good' ? 'good' : `<b class="${v.sig || v.vis < 4 ? 'bad' : 'warn'}">${w}</b>`}</td><td>${fmt(100 * v.dirt, 0)} %</td></tr>`; }).join(''));
      const v = lastV || {}, id = s.cam.sel; set('#cinf', `<div class="row"><b>${camOf(s, id).name}</b><span>${camOf(s, id).at}</span><span class="spacer"></span><span>${v.sig ? v.sig.toLowerCase() : v.K > 0.02 ? `smoke: surfaces seen to ${fmt(v.vis, 1)} m, lamps to ${fmt(v.visLamp, 1)} m` : 'no smoke in the picture'}</span></div><div class="row" style="margin-top:6px"><span>light: ${v.ir ? 'none, infrared lamps of the camera' : camOf(s, id).open ? (v.day > 0.25 ? 'daylight' : s.el.bus.live ? 'night, floodlights on' : 'night, floodlights out') : v.light < 0.99 ? 'emergency lighting' : 'normal lighting'}</span><span class="spacer"></span><span>supply: ${s.el.esb.live ? 'emergency switchboard' : s.cam.sup ? 'battery' : 'none'}, battery ${fmt(100 * s.cam.ups, 0)} % (${fmt((s.cam.ups * CC.ups) / 60, 0)} min)</span></div>`);
    },
  };
}
