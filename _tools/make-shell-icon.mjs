// The app icon: the road-map cog (resources/icon-roadcog.svg) seen through the screen of the Pip-Boy casing. The casing, dial and light are kept pixel for pixel from the icon as it was;
// only what is inside the screen is drawn. Writes the iOS icon; then run set-icon-from-picture.mjs on it for the website and Android art.
//   node _tools/make-shell-icon.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const ICON = path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png');
const SHELL = path.join(ROOT, 'resources', 'icon-shell.png'); // the casing alone (saved the first time, so later runs start from the same pixels)
if (!fs.existsSync(SHELL)) fs.copyFileSync(ICON, SHELL);
// the screen's outline, as it sits in the casing: lower on the left under the dial and light
const WINDOW = 'M40 242C40 180 73 147 135 147L370 147L419 103Q425 99 434 99L854 99C940 99 983 142 983 228L983 850C983 940 935 984 846 984L176 984C87 984 40 940 40 850Z';
const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${body}</svg>`);
// the cog a little smaller than in the flat icon, at the size and place it had in the casing; the roads behind it run right to the screen's edges
let art = fs.readFileSync(path.join(ROOT, 'resources', 'icon-roadcog.svg'), 'utf8');
const cut = art.lastIndexOf('<g><g><path');
if (cut < 0) throw new Error('cog not found in icon-roadcog.svg');
art = art.slice(0, cut) + '<g transform="translate(512 526) scale(0.842) translate(-512 -512)">' + art.slice(cut).replace('</svg>', '</g></svg>');
const picture = await sharp(Buffer.from(art)).resize(1024, 1024).png().toBuffer();
// the screen's recess: a soft shadow just inside its edge
const shade = await sharp(svg(`<path d="${WINDOW}" fill="none" stroke="#000" stroke-opacity="0.85" stroke-width="30"/>`)).blur(8).png().toBuffer();
const mask = await sharp(svg(`<path d="${WINDOW}" fill="#fff" stroke="#fff" stroke-width="5"/>`)).png().toBuffer();
const screen = await sharp(await sharp(picture).composite([{ input: shade }]).png().toBuffer()).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
const out = await sharp(SHELL).composite([{ input: screen }]).flatten({ background: '#000000' }).removeAlpha().png().toBuffer();
fs.writeFileSync(ICON, out);
console.log('written', ICON);
