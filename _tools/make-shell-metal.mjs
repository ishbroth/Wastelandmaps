// The casing of the Pip-Boy shell: a photographic worn gunmetal, painted to match the shell on the app icon, made to repeat without a seam.
//   GEMINI_KEY_FILE=<.env file> node _tools/make-shell-metal.mjs "<icon png>"   (writes public/shell-metal.webp)
import fs from 'node:fs';
import sharp from 'sharp';
const key = fs.readFileSync(process.env.GEMINI_KEY_FILE, 'utf8').match(/^GEMINI_API_KEY=(.*)$/m)[1].trim().replace(/["']/g, '');
const icon = (await sharp(process.argv[2]).resize(1024).png().toBuffer()).toString('base64');
const prompt = 'The picture shows an app icon with a worn military device casing round its edge. Make a square, flat, straight-on photographic close-up TEXTURE of ONLY that casing material, filling the whole image: the same olive grey-green painted gunmetal, with fine grain and pitting, many thin light scratches, small scuffs, a few tiny chips to bare steel and faint grime. Perfectly even, flat lighting with no gradient, no vignette, no large marks, no blood, no screws, no edges, no frame, no objects, no text. Uniform all over so that it can be tiled.';
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: icon } }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '2K' } } }) });
const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 300)); process.exit(1); }
const N = 1024, raw = Buffer.from(img.inlineData.data, 'base64');
fs.writeFileSync('zz-metal-raw.png', raw);
// (the slow unevenness of the light is taken out first: what is left is the grain, the scratches and the chips)
const flat = await sharp(raw).resize(N, N).removeAlpha().raw().toBuffer(), slow = await sharp(raw).resize(N, N).removeAlpha().blur(24).raw().toBuffer();
const a = new Float32Array(flat.length);
for (let i = 0; i < flat.length; i++) a[i] = flat[i] - slow[i];
// the tone brought to the casing's own colour, and the seam taken out: near the edges the picture crosses over into itself shifted by half
const mean = [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < a.length; i += 3) s += a[i]; return s / (N * N); });
const want = [57, 65, 56], out = Buffer.alloc(a.length);
const w = (v) => { const t = Math.min(1, Math.min(v, N - 1 - v) / (N * 0.22)); return t * t * (3 - 2 * t); };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const m = Math.min(w(x), w(y)), i = (y * N + x) * 3, k = (((y + N / 2) % N) * N + ((x + N / 2) % N)) * 3;
  const norm = Math.hypot(m, 1 - m);   // (keeps the grain as strong in the crossing as outside it)
  for (let c = 0; c < 3; c++) out[i + c] = Math.max(0, Math.min(255, Math.round(want[c] + (((a[i + c] - mean[c]) * m + (a[k + c] - mean[c]) * (1 - m)) / norm) * 0.9)));
}
await sharp(out, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 86 }).toFile('public/shell-metal.webp');
console.log('wrote public/shell-metal.webp');
