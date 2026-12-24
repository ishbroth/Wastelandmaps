// The "tiny bump" that goes with a notification: a very short, low, quiet thud. A notification only vibrates a locked iPhone when it has a sound, so this is that sound.
//   node _tools/make-bump.mjs   (writes public/bump.wav for iOS and android/app/src/main/res/raw/bump.wav for Android)
import fs from 'node:fs';
const rate = 44100, len = Math.round(rate * 0.14), b = Buffer.alloc(44 + len * 2);
b.write('RIFF', 0); b.writeUInt32LE(36 + len * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(len * 2, 40);
let phase = 0;
for (let i = 0; i < len; i++) {
  const t = i / rate; phase += (2 * Math.PI * (70 + 80 * Math.exp(-t * 60))) / rate;
  b.writeInt16LE(Math.round(Math.sin(phase) * Math.exp(-t * 34) * Math.min(1, t / 0.003) * 0.45 * 32767), 44 + i * 2);
}
for (const f of ['public/bump.wav', 'android/app/src/main/res/raw/bump.wav']) { fs.mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true }); fs.writeFileSync(f, b); console.log('wrote', f); }
