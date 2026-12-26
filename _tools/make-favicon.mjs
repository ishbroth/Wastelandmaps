// The browser-tab icon: the app icon (the ruined street in the Pip-Boy casing) with rounded corners: node _tools/make-favicon.mjs
// (public/favicon.svg is NOT written here: it is the little cog beside the name in the app's header.)
import fs from 'node:fs';
import sharp from 'sharp';
const ICON = 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png';
const corners = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" rx="180" fill="#fff"/></svg>');
const round = await sharp(ICON).ensureAlpha().composite([{ input: corners, blend: 'dest-in' }]).png().toBuffer();
const at = (n) => sharp(round).resize(n, n).png().toBuffer();
fs.writeFileSync('public/favicon-32.png', await at(32));
fs.writeFileSync('public/favicon-192.png', await at(192));
// favicon.ico (asked for by browsers and search engines on their own): a .ico holding PNG pictures
const sizes = [16, 32, 48], pics = await Promise.all(sizes.map(at));
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((n, i) => { const e = 6 + 16 * i; head[e] = n; head[e + 1] = n; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(pics[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += pics[i].length; });
fs.writeFileSync('public/favicon.ico', Buffer.concat([head, ...pics]));
console.log('favicon written');
