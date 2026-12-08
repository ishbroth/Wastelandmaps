// Starts a navigation in a real browser (fake Google, fake GPS) and records how the map is turned in the seconds after it starts: node _tools/nav-orient.mjs <outPrefix>
// For each 150 ms: whether the overview of the route is showing, the turn the map is given (--nav-rot), the turn the icons are given back (--nav-unrot), and the turn the map layer and the YOU arrow really have on the screen.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [,, outPrefix = '_orient'] = process.argv;
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const mock = fs.readFileSync(new URL('./mock-google.js', import.meta.url), 'utf8');
const port = 9500 + Math.floor(Math.random() * 40);
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, '--user-data-dir=' + process.env.TEMP + '/rm-orient-' + port, 'about:blank'], { stdio: 'ignore' });
let tabs;
for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 400)); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 160) : r.result?.value; };
const shot = async (name) => fs.writeFileSync(`${outPrefix}-${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
const at = (lat, lng) => send('Emulation.setGeolocationOverride', { latitude: lat, longitude: lng, accuracy: 10 });
await send('Page.enable'); await send('Runtime.enable');
await send('Browser.grantPermissions', { permissions: ['geolocation'], origin: 'http://localhost:5176' }).catch(() => {});
if (process.env.MOCK) await send('Page.addScriptToEvaluateOnNewDocument', { source: mock });
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await at(42.355, -71.065);
await send('Page.navigate', { url: 'http://localhost:5176/?q=Boston&look=pipboy' });
for (let i = 0; i < 80; i++) { if (await ev("document.querySelectorAll('.rm-row').length > 0")) break; await sleep(400); }
await sleep(800);
const openCard = () => ev("(()=>{const r=[...document.querySelectorAll('.rm-row')].find(r=>/Faneuil|Common|Freedom|Hancock/i.test(r.textContent))||document.querySelector('.rm-row');r.click();return r.textContent.slice(0,40)})()");
await openCard(); await sleep(900);
// (auto-discover is already on in a fresh browser: nothing to switch)
await openCard(); await sleep(900);
const sample = `(()=>{const m=document.querySelector('.rm-map');const p=document.querySelector('.rm-player');const cs=getComputedStyle(m);
const ang=(t)=>{const mm=/matrix\\(([^)]+)\\)/.exec(t||'');if(!mm)return 0;const v=mm[1].split(',').map(Number);return Math.round(Math.atan2(v[1],v[0])*1800/Math.PI)/10};
return JSON.stringify({overview:m.classList.contains('rm-nav-overview'),rot:m.style.getPropertyValue('--nav-rot'),unrot:m.style.getPropertyValue('--nav-unrot'),mapDeg:ang(cs.transform),arrow:p?getComputedStyle(p).rotate:null,zoom:window.__wlmap?.getZoom?.()})})()`;
await ev("[...document.querySelectorAll('.rm-card .rm-btn')].find(b=>/FAST TRAVEL/.test(b.textContent)).click()");
const t0 = Date.now();
let k = 0;
const marks = new Set();
while (Date.now() - t0 < 7500) {
  const t = Date.now() - t0;
  console.log(String((t / 1000).toFixed(2)).padStart(5), await ev(sample));
  for (const at2 of [2800, 3500, 4200, 5200]) if (t >= at2 && !marks.has(at2)) { marks.add(at2); await shot(`t${at2}`); }
  await sleep(150);
}
chrome.kill();
process.exit(0);
