// Cuts the clips of gen-enemy-anim.mjs into strips the fight draws: public/<art>/anim/<id>-walk.webp, <id>-attack.webp and meta.json.
//   node _tools/build-enemy-anim.mjs [id ...]        --sheets : only lay out the attack frames with their numbers, to choose the cuts
// _tools/enemy-anim-cuts.json = { id: [first frame of the attack, the frame the blow lands, last frame] }
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { ART, BLUE, MAGENTA } from './enemy-anim-set.mjs';
sharp.cache(false);
const DIR = '_data/enemy-anim/', TMP = DIR + 'raw/', OUT = `public/${ART}/anim/`, S = 720, WALK = 18, ATTACK = 16;
const all = fs.readdirSync(DIR).filter((f) => f.endsWith('-walk.mp4')).map((f) => f.slice(0, -9));
const args = process.argv.slice(2), sheets = args.includes('--sheets'), ids = args.filter((a) => a !== '--sheets');
function frames(file) {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
  if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, TMP + '%03d.png'], { stdio: 'inherit' }).status) throw new Error('ffmpeg ' + file);
  return fs.readdirSync(TMP).sort().map((f) => TMP + f);
}
async function key(file, hue) {
  const { data } = await sharp(file).resize(S, S).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const m = hue === 'blue' ? b - Math.max(r, g) : hue === 'magenta' ? Math.min(r, b) - g : g - Math.max(r, b);
    const a = m > 60 ? 0 : m > 20 ? Math.round((255 * (60 - m)) / 40) : 255;
    if (m > 0) { if (hue === 'blue') data[i + 2] = Math.max(r, g); else if (hue === 'magenta') { data[i] = r - m; data[i + 2] = b - m; } else data[i + 1] = Math.max(r, b); }
    data[i + 3] = a;
  }
  despeck(data);
  return data;
}
// loose bits (flecks of debris, keying crumbs) are not part of the creature: wipe every small island
function despeck(d) {
  const seen = new Uint8Array(S * S), stack = [], isles = [];
  for (let p = 0; p < S * S; p++) {
    if (seen[p] || d[p * 4 + 3] <= 20) continue;
    const isle = []; seen[p] = 1; stack.push(p);
    while (stack.length) {
      const q = stack.pop(), x = q % S; isle.push(q);
      for (const n of [x ? q - 1 : -1, x < S - 1 ? q + 1 : -1, q - S, q + S]) if (n >= 0 && n < S * S && !seen[n] && d[n * 4 + 3] > 20) { seen[n] = 1; stack.push(n); }
    }
    isles.push(isle);
  }
  // (small beside the creature itself: a fiftieth of its biggest piece)
  const least = Math.max(180, isles.reduce((m, i) => Math.max(m, i.length), 0) * 0.02);
  for (const isle of isles) if (isle.length < least) for (const q of isle) d[q * 4 + 3] = 0;
}
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 16) s += Math.abs(a[i + 3] - b[i + 3]) + (a[i + 3] && b[i + 3] ? Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) : 0); return s / (a.length / 16); };
async function strip(use, out, k) {
  let l = S, t = S, r = 0, b = 0;
  for (const f of use) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (f[(y * S + x) * 4 + 3] > 60) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  const bx = { left: l, top: t, width: r - l + 1, height: b - t + 1 }, w = Math.round(bx.width / k), h = Math.round(bx.height / k), cells = [];
  for (let i = 0; i < use.length; i++) cells.push({ input: await sharp(use[i], { raw: { width: S, height: S, channels: 4 } }).extract(bx).resize(w, h, { fit: 'fill' }).png().toBuffer(), left: i * w, top: 0 });
  await sharp({ create: { width: w * use.length, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(cells).webp({ quality: 82, alphaQuality: 90 }).toFile(out);
  // (ax, ay: where the middle of the feet is inside a cell, in the pixels of the still picture)
  return { n: use.length, w, h, ax: +((S / 2 - l) / k).toFixed(1), ay: +((640 - t) / k).toFixed(1) };
}
if (sheets) {
  fs.mkdirSync(DIR + 'sheets', { recursive: true });
  for (const id of ids.length ? ids : all) {
    const kind = process.env.KIND || 'attack';
    const fr = frames(`${DIR}${id}-${kind}.mp4`), comps = [];
    for (let i = 0; i < fr.length; i += 4) { const n = i / 4; comps.push({ input: await sharp(fr[i]).resize(190, 190).composite([{ input: Buffer.from(`<svg width="190" height="190"><text x="4" y="18" font-size="18" font-family="Arial" fill="#fff" stroke="#000" stroke-width="0.8">${i}</text></svg>`) }]).png().toBuffer(), left: (n % 11) * 190, top: Math.floor(n / 11) * 190 }); }
    await sharp({ create: { width: 2090, height: 380, channels: 3, background: '#000' } }).composite(comps).png().toFile(`${DIR}sheets/${id}${kind === 'attack' ? '' : '-' + kind}.png`);
  }
  process.exit(0);
}
fs.mkdirSync(OUT, { recursive: true });
const cuts = JSON.parse(fs.readFileSync('_tools/enemy-anim-cuts.json', 'utf8')), mf = OUT + 'meta.json';
const meta = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {};
for (const id of ids.length ? ids : all) {
  const hue = BLUE.has(id) ? 'blue' : MAGENTA.has(id) ? 'magenta' : 'green';
  const m = await sharp(`public/${ART}/enemies/${id}-0.webp`).metadata(), k = Math.min(520 / m.width, 480 / m.height);
  const load = async (kind) => { const fr = frames(`${DIR}${id}-${kind}.mp4`), out = []; for (const f of fr) out.push(await key(f, hue)); return out; };
  const walk = await load('walk');
  let best = { d: 1e9 };
  for (let P = 14; P <= 48; P++) for (let s = 8; s + P + 1 < walk.length; s++) { const d = (diff(walk[s], walk[s + P]) + diff(walk[s + 1], walk[s + P + 1])) * (1 + Math.max(0, 24 - P) * 0.04); if (d < best.d) best = { d, s, P }; }
  const n = Math.min(WALK, best.P);
  const wm = await strip(Array.from({ length: n }, (_, i) => walk[best.s + Math.floor((i * best.P) / n)]), `${OUT}${id}-walk.webp`, k);
  wm.seconds = +(best.P / 16).toFixed(2);
  const atk = await load('attack'), [a, hit, z] = cuts[id];
  // (z no later than the blow: there is no clean recovery filmed, so the swing is played backwards to the start.
  //  a later than the blow: the whole stretch is used backwards.)
  const back = z <= hit, end = back ? a : z;
  const up = Math.min(Math.abs(hit - a) + 1, 10), down = Math.min(Math.abs(end - hit), ATTACK - up);
  const pick = [...Array.from({ length: up }, (_, i) => atk[Math.round(a + (i * (hit - a)) / (up - 1))]), ...Array.from({ length: down }, (_, i) => atk[Math.round(hit + ((i + 1) * (end - hit)) / down)])];
  const am = await strip(pick, `${OUT}${id}-attack.webp`, k);
  am.hit = up - 1;
  meta[id] = { walk: wm, attack: am };
  // (a second attack, up close, for those that have one)
  if (fs.existsSync(`${DIR}${id}-melee.mp4`) && cuts[`${id}-melee`]) {
    const fr = await load('melee'), [ma, mhit, mz] = cuts[`${id}-melee`];
    const mup = Math.min(Math.abs(mhit - ma) + 1, 10), mend = mz <= mhit ? ma : mz, mdown = Math.min(Math.abs(mend - mhit), ATTACK - mup);
    const mm = await strip([...Array.from({ length: mup }, (_, i) => fr[Math.round(ma + (i * (mhit - ma)) / (mup - 1))]), ...Array.from({ length: mdown }, (_, i) => fr[Math.round(mhit + ((i + 1) * (mend - mhit)) / mdown)])], `${OUT}${id}-melee.webp`, k);
    mm.hit = mup - 1;
    meta[id].melee = mm;
  }
  console.log(id, 'walk loop', best.P, 'seam', best.d.toFixed(1), 'attack', am.n, 'frames');
}
fs.writeFileSync(mf, JSON.stringify(meta));
