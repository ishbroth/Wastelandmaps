// A small rig for recording WastelandMaps in headless Chrome (real Google, a phone-sized screen, the test account signed in) and for the retro banners laid over the footage.
//   import { launch } from './rig.mjs';   const r = await launch({ lat, lng, url });  r.ev(js), r.shot(file), r.record(file, seconds) ...
// The session is read from WM_SESSION (a file with the stored Supabase session) so no password is kept here.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const W = 443, H = 960, SCALE = 2;   // (886 x 1920: the App Store's preview size for the 6.9-inch screens)
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ lat = 34.0522, lng = -118.2437, url = 'http://localhost:5176/?look=pipboy', session = process.env.WM_SESSION, port = 9300 + Math.floor(Math.random() * 500), wait = 12000, width = W, height = H, scale = SCALE, extraScript = '' } = {}) {
  const profile = path.join(process.env.TEMP, 'wm-promo-' + port); fs.rmSync(profile, { recursive: true, force: true });
  const chrome = spawn(CH, ['--headless=new', ...(process.env.SWIFT ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu-rasterization']), '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let tabs; for (let i = 0; i < 80; i++) { await sleep(400); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map(); const listeners = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } else for (const l of listeners) l(d); };
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r?.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200) : r?.result?.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const origin = new URL(url).origin;
  await send('Browser.grantPermissions', { permissions: ['geolocation'], origin }).catch(() => {});
  const at = (la, ln, accuracy = 8) => send('Emulation.setGeolocationOverride', { latitude: la, longitude: ln, accuracy });
  await at(lat, lng);
  if (session) { const sess = fs.readFileSync(session, 'utf8'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'try { localStorage.setItem("sb-tdwikatzogfwfssyzmlw-auth-token", ' + JSON.stringify(sess) + '); } catch (e) {}' }); }
  if (extraScript) await send('Page.addScriptToEvaluateOnNewDocument', { source: extraScript });
  await send('Page.navigate', { url });
  await sleep(wait);
  const shot = async (file, format = 'png') => { const s = await send('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality: 88 } : {}) }); fs.writeFileSync(file, Buffer.from(s.data, 'base64')); };
  /** Real-time recording: the page's own frames as they are drawn, written as numbered jpegs with their times; ffmpeg later makes a steady video of them. */
  const record = async (dir, seconds) => {
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const frames = []; let t0 = null;
    const onFrame = (d) => {
      if (d.method !== 'Page.screencastFrame') return;
      const ts = d.params.metadata.timestamp; if (t0 === null) t0 = ts;
      const n = frames.length; fs.writeFileSync(path.join(dir, `f${String(n).padStart(5, '0')}.jpg`), Buffer.from(d.params.data, 'base64')); frames.push(ts - t0);
      send('Page.screencastFrameAck', { sessionId: d.params.sessionId });
    };
    listeners.push(onFrame);
    await send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: width * scale, maxHeight: height * scale, everyNthFrame: 1 });
    const stop = async () => { await send('Page.stopScreencast'); listeners.splice(listeners.indexOf(onFrame), 1); fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify(frames)); return frames.length; };
    if (seconds) { await sleep(seconds * 1000); return stop(); }
    return stop;
  };
  const shotTo = async (file) => { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); fs.writeFileSync(file, Buffer.from(s.data, 'base64')); };
  const listen = (fn) => listeners.push(fn);
  /** Collects the bodies of the network answers whose address matches (what the app's own route requests got back). */
  const netCapture = async (re) => {
    await send('Network.enable'); const got = []; const ids = new Map();
    listeners.push((d) => {
      if (d.method === 'Network.responseReceived' && re.test(d.params.response.url)) ids.set(d.params.requestId, d.params.response.url);
      if (d.method === 'Network.loadingFinished' && ids.has(d.params.requestId)) send('Network.getResponseBody', { requestId: d.params.requestId }).then((b) => { if (b && b.body) got.push({ url: ids.get(d.params.requestId), body: b.base64Encoded ? Buffer.from(b.body, 'base64').toString('utf8') : b.body }); });
    });
    return got;
  };
  const close = () => { try { ws.close(); } catch { /* */ } chrome.kill(); };
  return { send, ev, at, shot, shotTo, listen, record, netCapture, close, sleep };
}

/** Writes numbered jpegs with times into a steady 30 fps mp4 (each picture is held until the next arrives). */
export async function framesToVideo(dir, out, fps = 30) {
  const { execFileSync } = await import('node:child_process');
  const times = JSON.parse(fs.readFileSync(path.join(dir, 'times.json'), 'utf8'));
  const lines = []; for (let i = 0; i < times.length; i++) { lines.push(`file 'f${String(i).padStart(5, '0')}.jpg'`); lines.push(`duration ${Math.max(0.001, (times[i + 1] ?? times[i] + 0.1) - times[i]).toFixed(4)}`); }
  lines.push(`file 'f${String(times.length - 1).padStart(5, '0')}.jpg'`);
  fs.writeFileSync(path.join(dir, 'list.txt'), lines.join('\n'));
  execFileSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', `fps=${fps},scale=886:1920:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', out], { stdio: 'ignore' });
}

/** Deterministic recording: the page's clock (timers, animations, frames) is advanced one video frame at a time and a picture taken after each, so the video is steady however slow the drawing is.
 *  `tick(i, seconds)` is called before each frame (to steer the camera, the position, the banners...). */
export async function recordVirtual(r, dir, seconds, fps = 30, tick = async () => {}) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const step = 1000 / fps, total = Math.round(seconds * fps);
  let waiter = null; const on = (d) => { if (d.method === 'Emulation.virtualTimeBudgetExpired' && waiter) { const w = waiter; waiter = null; w(); } };
  r.listen(on);
  const advance = () => new Promise((res) => { waiter = res; r.send('Emulation.setVirtualTimePolicy', { policy: 'pauseIfNetworkFetchesPending', budget: step }); setTimeout(() => { if (waiter === res) { waiter = null; res(); } }, 4000); });
  for (let i = 0; i < total; i++) {
    await tick(i, i / fps);
    await advance();
    // (a picture that does not come, because the page waits for a frame the paused clock will not give, gets a nudge of the clock and another try)
    for (let tries = 0; tries < 5; tries++) {
      const ok = await Promise.race([r.shotTo(path.join(dir, `f${String(i).padStart(5, '0')}.jpg`)).then(() => true), new Promise((res) => setTimeout(() => res(false), 7000))]);
      if (ok) break;
      await r.send('Emulation.setVirtualTimePolicy', { policy: 'advance' }); await new Promise((res) => setTimeout(res, 400)); await r.send('Emulation.setVirtualTimePolicy', { policy: 'pause' });
    }
  }
  r.send('Emulation.setVirtualTimePolicy', { policy: 'advance' });
  return total;
}
