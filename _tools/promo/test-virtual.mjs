import { launch, recordVirtual } from './rig.mjs';
import { OVERLAY_JS } from './overlay.mjs';
const r = await launch({ wait: 25000 });
await r.ev(OVERLAY_JS);
await r.ev(`document.querySelectorAll('.rm-try-city').forEach((b) => { if (/San Francisco/.test(b.textContent)) b.click(); })`);
const t0 = Date.now();
const n = await recordVirtual(r, process.env.TEMP + '/promo-virt', 3, 30, async (i) => {
  if (i === 5) await r.ev(`window.__banner('Discover the landmarks you knew!', 'Every street, every ruin, marked', 2000, 0.1)`);
  if (i === 0) await r.ev(`window.__t = performance.now()`);
});
console.log('frames', n, 'in', ((Date.now() - t0) / 1000).toFixed(1), 's');
r.close();
