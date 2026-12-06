// A phone-sized picture of the app for the App Store (headless Chrome, real Google tiles):  node _tools/store-shot.mjs <out.png> <url> [wait ms] [lat,lng] [width,height] [js ...]
// Several steps of js can follow, each run after the page settles; "shot:<file>" takes another picture. Pictures are taken at 3x (402x874 gives 1206x2622, 393x852 gives 1179x2556).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [out, url, wait = '12000', geo = '34.0522,-118.2437', size = '402,874', ...steps] = process.argv.slice(2);
const [W, H] = size.split(',').map(Number);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9200 + Math.floor(Math.random() * 600);
const profile = path.join(process.env.TEMP, 'wm-store-' + port);
const chrome = spawn(CH, ['--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let tabs; for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 400)); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
const netIds = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (process.env.NET && d.method === 'Network.responseReceived' && d.params.response.url.includes('/functions/v1/')) { netIds.set(d.params.requestId, d.params.response.url.split('/').pop() + ' ' + d.params.response.status); } if (process.env.NET && d.method === 'Network.loadingFinished' && netIds.has(d.params.requestId)) { const tag = netIds.get(d.params.requestId); send('Network.getResponseBody', { requestId: d.params.requestId }).then((b) => console.log('NET', tag, String(b?.body).slice(0, 140))); } if (d.method === 'Runtime.exceptionThrown') console.log('EXC', (d.params.exceptionDetails.exception?.description || '').slice(0, 200)); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable'); if (process.env.NET) await send('Network.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: process.env.DESKTOP ? 1 : 3, mobile: !process.env.DESKTOP });
await send('Emulation.setTouchEmulationEnabled', { enabled: !process.env.DESKTOP });
const [lat, lng] = geo.split(',').map(Number);
const origin = new URL(url).origin;
await send('Browser.grantPermissions', { permissions: ['geolocation'], origin }).catch(() => {});
await send('Emulation.setGeolocationOverride', { latitude: lat, longitude: lng, accuracy: 20 });
if (process.env.WM_SESSION) { const sess = fs.readFileSync(process.env.WM_SESSION, 'utf8'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'try { localStorage.setItem("sb-tdwikatzogfwfssyzmlw-auth-token", ' + JSON.stringify(sess) + '); localStorage.setItem("wastelandmaps:promo-eldermaps", "1"); } catch (e) {}' }); }
if (process.env.HOOK) {
  // logs what the app's own server calls say (the function name, what was sent, the status and the start of the answer) into window.__log
  const hook = `window.__log = []; const of = window.fetch; window.fetch = async (...a) => { const u = String((a[0] && a[0].url) || a[0]); const r = await of(...a); try { if (/functions\\/v1\\//.test(u)) { const c = r.clone(); window.__log.push([u.split('/').pop(), a[1] && String(a[1].body).slice(0, 200), r.status, (await c.text()).slice(0, 160)]); } } catch (e) {} return r; };`;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: hook });
}
await send('Page.navigate', { url });
await sleep(+wait);
const shot = async (file) => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(s.data, 'base64')); console.log('saved', file); };
for (const st of steps) {
  if (st.startsWith('shot:')) { await shot(st.slice(5)); continue; }
  if (st.startsWith('tap:')) { const rc = await ev(`(()=>{const e=[...document.querySelectorAll('button')].find(b=>new RegExp(${JSON.stringify(st.slice(4))}).test(b.textContent.trim())); if(!e) return null; const r=e.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]})()`); if (rc) { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: rc[0], y: rc[1], button: 'left', clickCount: 1 }); console.log('tapped', st.slice(4)); } else console.log('no such button', st.slice(4)); await sleep(1500); continue; }
  if (st.startsWith('wait:')) { await sleep(+st.slice(5)); continue; }
  const r = await ev(st); if (r !== undefined) console.log(String(r).slice(0, 200)); await sleep(1500);
}
await shot(out);
ws.close(); chrome.kill(); process.exit(0);
