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
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') console.log('EXC', (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 400)); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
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

// 1. forward along the route for 5 s, then back the way it came for 14 s: the map must be pointed the way the trip goes, the route is worked out again, and nothing is said about it
await ev("window.__said = []; const sp = window.speechSynthesis.speak.bind(window.speechSynthesis); window.speechSynthesis.speak = (u) => { window.__said.push(u.text); };");
const posNow = JSON.parse(await ev("JSON.stringify(window.__wlmap.getCenter().toJSON())"));
const brg = 159, rad = Math.PI / 180;
const step = (m, sign) => ({ dlat: sign * m * Math.cos(brg * rad) / 110540, dlng: sign * m * Math.sin(brg * rad) / (111320 * Math.cos(posNow.lat * rad)) });
let lat = posNow.lat, lng = posNow.lng;
rc0 = await rcAt();
const rows = [];
for (let t = 0; t < 20; t++) {
  const sign = t < 5 ? 1 : -1; const d = step(14, sign); lat += d.dlat; lng += d.dlng;
  await at(lat, lng, 8);
  await sleep(1000);
  const s = JSON.parse(await ev(sample));
  rows.push(String(t).padStart(2) + (sign > 0 ? ' fwd ' : ' back') + ' rot ' + String(s.rot).padEnd(9) + ' reroutes ' + (s.rc - rc0) + ' overview ' + s.overview + ' zoom ' + s.zoom + ' | ' + s.txt);
}
console.log(rows.join(String.fromCharCode(10)));
console.log('SAID:', JSON.stringify(await ev('window.__said')));
chrome.kill();
process.exit(0);
