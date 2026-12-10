import { launch } from './rig.mjs';
const r = await launch({ wait: 40000, url: process.env.URL || 'http://localhost:5176/?look=pipboy' });
await r.shot(process.env.TEMP + '/promo-0.png', 'jpeg');
console.log(await r.ev(`JSON.stringify({ body: document.body.innerText.slice(0, 300), buttons: [...document.querySelectorAll('button')].map(b => (b.className.split(' ')[0] || '') + ':' + b.textContent.trim().slice(0, 18)).slice(0, 60), rows: document.querySelectorAll('.rm-row').length, err: window.__err })`));
r.close();
