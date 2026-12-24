// Lifts the blood spatter off the casing on the app icon (the red pixels only), for the foot of the shell.
//   node _tools/shell-blood.mjs "<icon 1024 png>"   (writes public/shell-blood-a.png and -b.png)
import sharp from 'sharp';
for (const [out, left, top, width, height] of [['public/shell-blood-a.png', 0, 52, 56, 170], ['public/shell-blood-b.png', 954, 250, 70, 420]]) {
  const d = await sharp(process.argv[2]).extract({ left, top, width, height }).removeAlpha().raw().toBuffer();
  const px = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const [r, g, b] = [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]];
    px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b; px[i * 4 + 3] = Math.max(0, Math.min(255, (r - Math.max(g, b) - 14) * 9));
  }
  await sharp(px, { raw: { width, height, channels: 4 } }).png().toFile(out);
  console.log('wrote', out);
}
