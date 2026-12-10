import { launch, sleep } from './rig.mjs';
const r = await launch({ wait: 25000 });
const t0 = Date.now(); let n = 0;
while (Date.now() - t0 < 8000) { await r.shotTo(process.env.TEMP + '/promo-speed.jpg'); n++; }
console.log('screenshots in 8 s:', n);
console.log(await r.ev(`(() => { const c = document.createElement('canvas').getContext('webgl'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'no webgl'; })()`));
r.close();
