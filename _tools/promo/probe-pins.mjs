import { launch, sleep } from './rig.mjs';
const r = await launch({ lat: 34.0545, lng: -118.2440, wait: 25000 });
await r.ev(`[...document.querySelectorAll('.rm-try-city')].forEach((b) => { if (/^Los Angeles/.test(b.textContent.trim())) b.click(); })`); await sleep(14000);
console.log(await r.ev(`JSON.stringify([...document.querySelectorAll('.rm-pin')].map((q) => (q.textContent || q.getAttribute('aria-label') || '').slice(0, 28)).slice(0, 40))`));
console.log(await r.ev(`document.querySelector('.rm-head')?.innerText + ' | ' + (document.querySelector('.rm-track')?.textContent)`));
r.close();
