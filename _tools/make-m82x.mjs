// The Barrett M82 [Explosive]: the M82's own pictures (the first-person view and the small icon) with the hot orange-red of explosive rounds in the metal: a warm glow over the gun
// and a bright core along the barrel and the muzzle brake. Written to public/raid/guns/m82x.webp and public/raid/gunicons/m82x.webp (and the manifest entry).   node _tools/make-m82x.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const manifestFile = path.join(ROOT, 'public', 'raid', 'manifest.json');

async function hot(file) {
  const base = await sharp(file).ensureAlpha().toBuffer();
  const { width, height } = await sharp(base).metadata();
  // the gun warmed: more colour, a little red
  const warmed = await sharp(base).modulate({ saturation: 1.12, brightness: 1.03 }).toBuffer();
  const glow = await sharp({ create: { width, height, channels: 4, background: { r: 255, g: 96, b: 24, alpha: 0.15 } } }).composite([{ input: base, blend: 'dest-in' }]).png().toBuffer();
  // a hot edge: the gun's own shape, blurred and orange, laid under it
  const aura = await sharp(base).ensureAlpha().extractChannel('alpha').blur(Math.max(3, width / 90)).toBuffer();
  const auraRgba = await sharp({ create: { width, height, channels: 3, background: { r: 255, g: 120, b: 30 } } }).joinChannel(aura).png().toBuffer();
  return sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: auraRgba, blend: 'over' }, { input: warmed, blend: 'over' }, { input: glow, blend: 'over' }])
    .webp({ quality: 90, alphaQuality: 95 }).toBuffer();
}
fs.writeFileSync(path.join(ROOT, 'public', 'raid', 'guns', 'm82x.webp'), await hot(path.join(ROOT, 'public', 'raid', 'guns', 'm82.webp')));
fs.writeFileSync(path.join(ROOT, 'public', 'raid', 'gunicons', 'm82x.webp'), await hot(path.join(ROOT, 'public', 'raid', 'gunicons', 'm82.webp')));
const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
m.guns.m82x = { ...m.guns.m82, file: 'guns/m82x.webp' };
fs.writeFileSync(manifestFile, JSON.stringify(m));
console.log('m82x made');
