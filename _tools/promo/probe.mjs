import { launch } from './rig.mjs';
const hook = "window.__log = []; var _of = window.fetch; window.fetch = async function () { var a = arguments; var u = String((a[0] && a[0].url) || a[0]); var r = await _of.apply(window, a); try { if (u.indexOf('supabase') >= 0) { var c = r.clone(); var t = (await c.text()).slice(0, 200); window.__log.push([u.split('/').pop(), a[1] && String(a[1].body).slice(0, 120), r.status, t]); } } catch (e) {} return r; };";
const r = await launch({ wait: 30000, url: process.env.URL, extraScript: hook });
console.log(await r.ev('JSON.stringify(window.__log || "none")'));
r.close();
