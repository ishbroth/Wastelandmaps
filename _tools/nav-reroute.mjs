// Starts a navigation in a real browser (real Google, fake GPS at Boston) and checks what happens when the route is worked out again on the way:   node _tools/nav-reroute.mjs
//   1. driving, the position jumps well off the route: it must be rerouted WITHOUT the overview of the whole route (no zoom out and back) and the map stays turned to the way ahead
//   2. walking turned on: no overview either, close zoom
//   3. walking, standing still with a jittering reading (about 18 m either way) for 50 s: no rerouting
//   4. walking, then really walking away from the route (about 150 m): it is rerouted
import { spawn } from 'node:child_process';
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9500 + Math.floor(Math.random() * 40);
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, '--user-data-dir=' + process.env.TEMP + '/rm-rr-' + port, 'about:blank'], { stdio: 'ignore' });
let tabs;
for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 400)); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 160) : r.result?.value; };
const at = (lat, lng, accuracy = 10) => send('Emulation.setGeolocationOverride', { latitude: lat, longitude: lng, accuracy });
await send('Page.enable'); await send('Runtime.enable');
await send('Browser.grantPermissions', { permissions: ['geolocation'], origin: 'http://localhost:5176' }).catch(() => {});
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__rc = 0; const f = window.fetch; window.fetch = function (u, o) { try { if (/computeRoutes|routes\.googleapis|project-osrm|routing\.openstreetmap/.test(String(u && u.url ? u.url : u))) window.__rc++; } catch (e) {} return f.apply(this, arguments); };" });
await at(42.355, -71.065);
await send('Page.navigate', { url: 'http://localhost:5176/?q=Boston&look=pipboy' });
for (let i = 0; i < 80; i++) { if (await ev("document.querySelectorAll('.rm-row').length > 0")) break; await sleep(400); }
await sleep(800);
await ev("(()=>{const r=[...document.querySelectorAll('.rm-row')].find(r=>/Faneuil|Common|Freedom|Hancock/i.test(r.textContent))||document.querySelector('.rm-row');r.click()})()"); await sleep(900);
await ev("[...document.querySelectorAll('.rm-card .rm-btn')].find(b=>/FAST TRAVEL/.test(b.textContent)).click()");
const sample = `(()=>{const m=document.querySelector('.rm-map');const nav=document.querySelector('.rm-nav');return JSON.stringify({nav:!!nav,txt:(nav?.innerText||'').replace(/\\n/g,' | ').slice(0,60),overview:!!m?.classList.contains('rm-nav-overview'),rot:m?.style.getPropertyValue('--nav-rot')||'',zoom:window.__wlmap?.getZoom?.(),rc:window.__rr||0})})()`;
// wait for the close-up (the overview, then the turn to the way ahead)
for (let i = 0; i < 60; i++) { const s = JSON.parse(await ev(sample)); if (s.nav && !s.overview && s.rot) break; await sleep(400); }
await sleep(1500);
console.log('START (settled)  ', await ev(sample));
await ev("window.__rr = 0; (()=>{ let was = false; setInterval(() => { const t = document.querySelector('.rm-nav')?.innerText || ''; const now = /ROUTING/i.test(t); if (now && !was) window.__rr++; was = now; }, 40); })()");
const rcAt = async () => JSON.parse(await ev(sample)).rc;
let rc0 = await rcAt();

// 1. driving: well off the route (about 400 m to the north-east)
let overviewSeen = false, rerouted = false, minZoom = 99, rotChanges = new Set();
for (let t = 0; t < 30; t++) {
  await at(42.3585 + t * 0.00001, -71.0605, 10);   // (a new reading every second: a position that does not change gives no new reading)
  const s = JSON.parse(await ev(sample));
  if (s.rc > rc0) rerouted = true;
  if (s.overview) overviewSeen = true;
  minZoom = Math.min(minZoom, s.zoom ?? 99); rotChanges.add(s.rot);
  if (process.env.SHOW) console.log('   ', t, s.txt, 'rc', s.rc);
  await sleep(1000);
}
console.log('1 DRIVING off the road: rerouted', rerouted, '| overview shown again', overviewSeen, '| lowest zoom', minZoom, '| turns seen', [...rotChanges].join(' '));

if (process.env.STOP1) { chrome.kill(); process.exit(0); }
// 2. walking on
await ev("document.querySelector('.rm-nav-walk').click()");
rc0 = await rcAt(); overviewSeen = false; minZoom = 99;
for (let t = 0; t < 10; t++) { const s = JSON.parse(await ev(sample)); if (s.overview) overviewSeen = true; minZoom = Math.min(minZoom, s.zoom ?? 99); await sleep(700); }
console.log('2 WALKING turned on: overview shown', overviewSeen, '| lowest zoom', minZoom, '|', await ev(sample));

// 3. walking, standing still with a jittering reading
const base = [await ev("JSON.stringify(window.__wlmap.getCenter().toJSON())")].map((s) => JSON.parse(s))[0];
rc0 = await rcAt();
let reroutes3 = 0;
for (let t = 0; t < 34; t++) {
  const j = (t % 2 ? 1 : -1) * 0.00016; // about 18 m
  await at(base.lat + j, base.lng - j, 12);
  const s = JSON.parse(await ev(sample));
  reroutes3 = s.rc - rc0;
  await sleep(1500);
}
console.log('3 WALKING standing still 50 s with a jittering reading: reroutes', reroutes3);

// 4. walking away for real (about 150 m)
rc0 = await rcAt();
let reroutes4 = 0, overview4 = false;
for (let t = 0; t < 30; t++) {
  await at(base.lat + 0.00135, base.lng + 0.0012 + t * 0.00003, 8);
  const s = JSON.parse(await ev(sample));
  reroutes4 = s.rc - rc0; if (s.overview) overview4 = true;
  await sleep(1500);
}
console.log('4 WALKING away for real: reroutes', reroutes4, '| overview shown', overview4);
chrome.kill();
process.exit(0);
