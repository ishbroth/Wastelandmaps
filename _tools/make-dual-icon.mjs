// The weapon-wheel icon of the dual pistols: two S&W Model 500s crossed (one turned round), from the S&W 500's own icon.   node _tools/make-dual-icon.mjs
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const src = path.join(ROOT, 'public', 'raid', 'gunicons', 'sw500.webp');
const base = await sharp(src).ensureAlpha().toBuffer();
const meta = await sharp(base).metadata();
const W = 260, H = 200;
const w = Math.round(W * 0.82), h = Math.round((w * (meta.height ?? 1)) / (meta.width ?? 1));
const one = await sharp(base).resize(w, h).toBuffer();
const rotated = async (buf, deg) => sharp(buf).rotate(deg, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
const a = await rotated(one, -24);
const b = await rotated(await sharp(one).flop().toBuffer(), 24);
const am = await sharp(a).metadata(), bm = await sharp(b).metadata();
const out = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([
    { input: a, left: Math.round((W - (am.width ?? 0)) / 2), top: Math.round((H - (am.height ?? 0)) / 2) },
    { input: b, left: Math.round((W - (bm.width ?? 0)) / 2), top: Math.round((H - (bm.height ?? 0)) / 2) },
  ]).trim().webp({ quality: 90, alphaQuality: 95 }).toBuffer();
await sharp(out).toFile(path.join(ROOT, 'public', 'raid', 'gunicons', 'dual500.webp'));
console.log('dual500 icon made');
