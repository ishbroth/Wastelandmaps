// The tagline of the emails as a picture (mail programs do not load web fonts), in the same green-screen letters as the site: VT323, glowing green on the emails' dark green, saved as public/email/tagline.png (2x size).
//   node _tools/make-email-tagline.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const css = await (await fetch('https://fonts.googleapis.com/css2?family=VT323', { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' } })).text();
const fontUrl = /https:[^) ]+woff2/.exec((css.split('/* ').find((p) => p.startsWith('latin */')) ?? css))?.[0];
const font = Buffer.from(await (await fetch(fontUrl)).arrayBuffer()).toString('base64');
const W = 980, H = 64;
const page = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:'VT323';src:url(data:font/woff2;base64,${font}) format('woff2')}
html,body{margin:0;background:#101a13}.f{width:${W}px;height:${H}px;display:flex;align-items:center;justify-content:flex-start;background:#101a13}
p{margin:0;font-family:'VT323',monospace;font-size:44px;line-height:1;letter-spacing:5px;color:#7fffb0;text-shadow:0 0 12px rgba(61,255,138,0.55);white-space:nowrap}</style><div class="f"><p>NAVIGATING LIFE IN THE POST-APOCALYPSE</p></div>`;
const port = 9680 + Math.floor(Math.random() * 30);
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, '--user-data-dir=' + process.env.TEMP + '/rm-tg-' + port, 'about:blank'], { stdio: 'ignore' });
let tabs;
for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 400)); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const tmp = path.join(process.env.TEMP, 'wm-tagline.html'); fs.writeFileSync(tmp, page);
await send('Page.navigate', { url: 'file:///' + tmp.split(String.fromCharCode(92)).join('/') });
await new Promise((r) => setTimeout(r, 1500));
await send('Runtime.evaluate', { expression: "document.fonts.load('44px VT323').then(() => document.fonts.ready)", awaitPromise: true });
await new Promise((r) => setTimeout(r, 400));
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
fs.mkdirSync(path.join(ROOT, 'public', 'email'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'email', 'tagline.png'), Buffer.from(shot.data, 'base64'));
console.log('saved public/email/tagline.png');
chrome.kill(); process.exit(0);
