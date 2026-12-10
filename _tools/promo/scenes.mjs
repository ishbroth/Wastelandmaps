// The scenes of the WastelandMaps promo: each records one clip (frames in a folder) with node _tools/promo/scenes.mjs <scene> ; then make.mjs joins them.
//   scenes: cities  fight  vault  nav
import fs from 'node:fs';
import { launch, recordVirtual, sleep } from './rig.mjs';
import { OVERLAY_JS } from './overlay.mjs';

const OUT = process.env.PROMO_DIR || process.env.TEMP + '/promo';
fs.mkdirSync(OUT, { recursive: true });
const which = process.argv[2];
const banner = (r, h, s, ms, top, rot) => r.ev(`window.__banner(${JSON.stringify(h)}, ${JSON.stringify(s)}, ${ms}, ${top}, ${rot ?? -2.5})`);

if (which === 'cities') {
  const r = await launch({ lat: 34.0522, lng: -118.2437, wait: 25000 });
  await r.ev(OVERLAY_JS);
  // the camera: a slow drift over each city, and a hop to the next one by its TRY button
  const drift = (lat0, lng0, lat1, lng1, z0, z1, t0, t1) => async (i, t) => {
    if (t < t0 || t > t1) return;
    const k = (t - t0) / (t1 - t0), e = k * k * (3 - 2 * k);
    await r.ev(`(() => { const m = window.__wlmap; if (m) m.moveCamera({ center: { lat: ${lat0} + (${lat1} - ${lat0}) * ${e}, lng: ${lng0} + (${lng1} - ${lng0}) * ${e} }, zoom: ${z0} + (${z1} - ${z0}) * ${e} }); })()`);
  };
  const plan = [
    { until: 6.5, run: drift(34.0522, -118.2437, 34.044, -118.222, 14.2, 15.0, 0.4, 6.5) },
  ];
  const hop = (name) => r.ev(`document.querySelectorAll('.rm-try-city').forEach((b) => { if (/${name}/.test(b.textContent)) b.click(); })`);
  const total = 27;
  await hop('Los Angeles'); await sleep(14000);
  await recordVirtual(r, OUT + '/cities', total, 30, async (i, t) => {
    if (i === 0) await r.ev(`window.__wlmap && window.__wlmap.moveCamera({ center: { lat: 34.0522, lng: -118.2437 }, zoom: 14.2 })`);
    if (i === 12) await banner(r, 'Discover the landmarks you knew!', 'Every street, every ruin, marked on your map', 3300, 0.1);
    for (const p of plan) if (t <= p.until) await p.run(i, t);
    if (i === Math.round(7 * 30)) await hop('San Francisco');
    if (t > 11 && t < 17.5) await drift(37.7955, -122.4090, 37.8085, -122.4005, 14.6, 15.2, 11.2, 17.5)(i, t);
    if (i === Math.round(12.2 * 30)) await banner(r, 'Seeing authentic footage of the war!', 'Real places, rebuilt as ruins', 3200, 0.1, 2.2);
    if (i === Math.round(18 * 30)) await hop('New York');
    if (t > 22 && t < 27) await drift(40.7484, -73.9857, 40.7580, -73.9780, 14.8, 15.4, 22, 27)(i, t);
    if (i === Math.round(22.6 * 30)) await banner(r, 'Landmarks everyone knows', 'Now with 100% more rubble', 3000, 0.1, -2);
  });
  r.close();
}

if (which === 'fight') {
  const r = await launch({ url: 'http://localhost:5176/?look=pipboy&raidtest=1&worth=3500', wait: 25000 });
  await r.ev(OVERLAY_JS);
  const tap = (u, v) => r.ev(`(() => { const c = document.querySelector('canvas.rm-raid-canvas, .rm-raid canvas, canvas'); if (!c) return; const b = c.getBoundingClientRect(); const x = b.left + b.width * ${u}, y = b.top + b.height * ${v}; const o = { bubbles: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true }; c.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => c.dispatchEvent(new PointerEvent('pointerup', o)), 60); })()`);
  let seed = 3; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  await recordVirtual(r, OUT + '/fight', 16, 30, async (i, t) => {
    if (i === 20) await banner(r, 'Clear hordes of enemies!', 'Raiders, ghouls, mutants and worse', 3400, 0.1);
    if (i === Math.round(6 * 30)) await banner(r, 'Gain loot!', 'Guns, ammo, chems and caps', 3000, 0.1, 2.4);
    if (i === Math.round(11 * 30)) await banner(r, 'Earn XP!', 'Level up. Become a legend of the wasteland', 3300, 0.1, -2);
    // fire at what is on the screen: every third of a second at the nearest foe, else about the middle
    if (i % 6 === 0) await r.ev(`(() => { const g = window.__game; if (g) g.health = g.maxHealth; })()`);   // (the survivor is kept alive for the picture)
    if (i > 40 && i % 10 === 0) {
      const at = await r.ev(`(() => { const g = window.__game; const e = g && g.enemies && g.enemies.filter((q) => q.state !== 'dying' && q.state !== 'leaving').sort((a, b) => b.v - a.v)[0]; return e ? JSON.stringify([e.u, Math.max(0.3, e.v - 0.1)]) : null; })()`);
      const [u, v] = at ? JSON.parse(at) : [0.3 + rnd() * 0.4, 0.5 + rnd() * 0.1];
      await tap(u, v);
    }
  });
  r.close();
}

if (which === 'vault') {
  const r = await launch({ url: 'http://localhost:5176/?look=pipboy&vaulttest=1', wait: 25000 });
  await r.ev(OVERLAY_JS);
  await recordVirtual(r, OUT + '/vault', 9, 30, async (i) => {
    if (i === 10) await banner(r, 'Build your vault!', 'Your very own vault, number and all', 3600, 0.08);
  });
  r.close();
}

if (which === 'nav') {
  const hook = "window.__routes = []; var _of = window.fetch; window.fetch = async function () { var a = arguments; var u = String((a[0] && a[0].url) || a[0]); var r = await _of.apply(window, a); try { if (u.indexOf('computeRoutes') >= 0) { var t = await r.clone().text(); window.__routes.push(t); } } catch (e) {} return r; };";
  void hook;
  const r = await launch({ lat: 34.0545, lng: -118.2440, wait: 25000 });
  const got = await r.netCapture(/ComputeRoutes/);
  await r.ev(OVERLAY_JS);
  await r.ev(`[...document.querySelectorAll('.rm-try-city')].forEach((b) => { if (/^Los Angeles/.test(b.textContent.trim())) b.click(); })`);
  await sleep(14000);
  await r.at(34.0545, -118.2440, 6); await sleep(1500);
  // pick a place about a mile away, turn on AUTO-DISCOVER and start the travel
  await r.ev(`(() => { const p = [...document.querySelectorAll('.rm-pin')].find((q) => /Capitol Records/i.test(q.getAttribute('aria-label') || q.textContent)) || document.querySelectorAll('.rm-pin')[3]; p && p.click(); })()`);
  await sleep(1500);
  await r.ev(`(() => { const t = document.querySelector('.rm-track'); if (t && /OFF/.test(t.textContent)) t.click(); })()`);
  await sleep(800);
  await r.ev(`[...document.querySelectorAll('.rm-card .rm-btn')].find((b) => /FAST TRAVEL/.test(b.textContent))?.click()`);
  for (let i = 0; i < 40; i++) { if (got.length > 0) break; await sleep(500); }
  await sleep(3000);
  // the route's line is the longest string of the answer that is made only of polyline characters
  let enc = ''; const walk = (v) => { if (typeof v === 'string') { if (v.length > enc.length && /^[?-~]+$/.test(v)) enc = v; } else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  try { walk(JSON.parse(got[got.length - 1]?.body || '[]')); } catch { /* not json */ }
  if (!enc) { console.log('no route captured'); r.close(); process.exit(1); }
  const pts = []; { let i = 0, la = 0, ln = 0; while (i < enc.length) { for (const k of [0, 1]) { let sh = 0, res = 0, b; do { b = enc.charCodeAt(i++) - 63; res |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = res & 1 ? ~(res >> 1) : res >> 1; if (k === 0) la += d; else ln += d; } pts.push([la / 1e5, ln / 1e5]); } }
  // the way along it, a point every half second at about 14 m/s
  const hav = (a, b) => { const R = 6371000, p = Math.PI / 180, dLa = (b[0] - a[0]) * p, dLn = (b[1] - a[1]) * p, x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * p) * Math.cos(b[0] * p) * Math.sin(dLn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const along = (m) => { let acc = 0; for (let i = 1; i < pts.length; i++) { const d = hav(pts[i - 1], pts[i]); if (acc + d >= m) { const k = (m - acc) / d; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; } acc += d; } return pts[pts.length - 1]; };
  console.log('route points', pts.length);
  await recordVirtual(r, OUT + '/nav', 15, 30, async (i, t) => {
    if (i % 15 === 0) { const [la, ln] = along(14 * t); await r.at(la, ln, 6); }
    if (i === 20) await banner(r, 'Turn-by-turn navigation!', 'Real roads, real voices, real ruins', 3400, 0.52, 2);
    if (i === Math.round(9 * 30)) await banner(r, 'Never get lost in the wasteland!', 'Rerouting, lanes and exits', 3200, 0.52, -2);
  });
  r.close();
}
