// Installs an app icon picture everywhere (iOS, Android, the website's home-screen icons; the favicon is its own: make-favicon.mjs): node _tools/install-icon.mjs <picture.png>
import fs from 'node:fs';
import sharp from 'sharp';
const src = process.argv[2];
if (!src) { console.log('usage: install-icon.mjs <picture.png>'); process.exit(1); }
const SHELL = '#2b322b', full = await sharp(src).resize(1024, 1024).removeAlpha().png().toBuffer(), at = (n) => sharp(full).resize(n, n);
await at(1024).toFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
await at(512).toFile('public/icon-512.png'); await at(192).toFile('public/icon-192.png'); await at(180).toFile('public/apple-touch-icon.png');
await at(1024).toFile('resources/icon-only.png');
await sharp({ create: { width: 1024, height: 1024, channels: 3, background: SHELL } }).png().toFile('resources/icon-background.png');
// Android's adaptive pair: the picture inside the part every launcher shape shows, on the casing's own colour
const inner = await at(690).png().toBuffer();
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: inner, gravity: 'center' }]).png().toFile('resources/icon-foreground.png');
const R = 'android/app/src/main/res';
for (const d of fs.readdirSync(R).filter((x) => x.startsWith('mipmap-') && !x.includes('anydpi'))) for (const [name, from] of [['ic_launcher', 'icon-only'], ['ic_launcher_round', 'icon-only'], ['ic_launcher_foreground', 'icon-foreground'], ['ic_launcher_background', 'icon-background']]) {
  const f = `${R}/${d}/${name}.png`; if (!fs.existsSync(f)) continue;
  const old = fs.readFileSync(f), { width, height, hasAlpha } = await sharp(old).metadata();
  let img = await sharp(`resources/${from}.png`).resize(width, height).png().toBuffer();
  if (hasAlpha && (name === 'ic_launcher' || name === 'ic_launcher_round')) img = await sharp(img).ensureAlpha().composite([{ input: old, blend: 'dest-in' }]).png().toBuffer();   // (keeps the shape it was cut to)
  fs.writeFileSync(f, img);
}
console.log('installed');
