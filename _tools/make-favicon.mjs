// The favicon: the green cogwheel with the arrow inside, on nothing: node _tools/make-favicon.mjs
import fs from 'node:fs';
import sharp from 'sharp';
const cog = 'M429.2 153.4L471 61.9L553 61.9L594.8 153.4A368 368 0 0 1 707 199.9L801.3 164.7L859.3 222.7L824.1 317A368 368 0 0 1 870.6 429.2L962.1 471L962.1 553L870.6 594.8A368 368 0 0 1 824.1 707L859.3 801.3L801.3 859.3L707 824.1A368 368 0 0 1 594.8 870.6L553 962.1L471 962.1L429.2 870.6A368 368 0 0 1 317 824.1L222.7 859.3L164.7 801.3L199.9 707A368 368 0 0 1 153.4 594.8L61.9 553L61.9 471L153.4 429.2A368 368 0 0 1 199.9 317L164.7 222.7L222.7 164.7L317 199.9A368 368 0 0 1 429.2 153.4Z';
// (the arrow is raised a little: its wide foot made it sit low in the circle)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="52 52 920 920"><path d="${cog}" fill="#3dff8a" stroke="#3dff8a" stroke-width="10" stroke-linejoin="round"/><circle cx="512" cy="512" r="268" fill="#02180f"/><g transform="translate(0 -36)" stroke="#3dff8a" stroke-width="22" stroke-linejoin="round" stroke-linecap="round"><path d="M513 331.3L347.7 688.7L511 610.5L676.3 692.7Z" fill="none"/><path d="M513 331.3L511 610.5L676.3 692.7Z" fill="#3dff8a"/></g></svg>`;
fs.writeFileSync('public/favicon.svg', svg + '\n');
await sharp(Buffer.from(svg)).resize(32, 32).png().toFile('public/favicon-32.png');
await sharp(Buffer.from(svg)).resize(256, 256).png().toFile('_data/favicon-check.png');
console.log('made');
