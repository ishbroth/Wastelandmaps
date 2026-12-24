// Cuts the dial (knob and its tick marks) and the amber light out of the app icon, for the notch on the map screen, so the two are the very same ones.
//   node _tools/notch-art.mjs "<icon 1024 png>"   (writes public/pip-dial.png and public/pip-diode.png)
import sharp from 'sharp';
const icon = process.argv[2];
async function cut(out, cx, cy, half, alphaOf) {
  const { data } = await sharp(icon).extract({ left: cx - half, top: cy - half, width: half * 2, height: half * 2 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = half * 2, px = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x + 0.5 - half, y + 0.5 - half);
    // (the tick marks are taken from the left half and mirrored: the knob casts its shadow over the right-hand ones)
    const sx = r > 52 && x >= half ? n - 1 - x : x, i = y * n + sx, lum = (data[i * 3] + data[i * 3 + 1] + data[i * 3 + 2]) / 3;
    const [a, dark] = alphaOf(r, lum, y + 0.5 - half);
    const o = (y * n + x) * 4;
    px[o] = dark ? 14 : data[i * 3]; px[o + 1] = dark ? 17 : data[i * 3 + 1]; px[o + 2] = dark ? 12 : data[i * 3 + 2]; px[o + 3] = Math.round(a * 255);
  }
  await sharp(px, { raw: { width: n, height: n, channels: 4 } }).png().toFile(out);
  console.log('wrote', out);
}
const clamp = (v) => Math.max(0, Math.min(1, v));
// the knob whole, and of the casing around it only the dark tick marks
await cut('public/pip-dial.png', 170, 75, 70, (r, lum, dy) => (r <= 45 ? [clamp(45 - r), false] : r < 68 && r > 52 && dy < r * 0.56 ? [clamp((68 - lum) / 26), true] : [0, false]));
await cut('public/pip-diode.png', 308, 74, 44, (r) => [clamp((42 - r) / 1.5), false]);
