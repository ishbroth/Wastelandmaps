// The enemies' walking toward the player and attacking: two short clips from each painted still (video model), cut into strips by build-enemy-anim.mjs.
//   node _tools/gen-enemy-anim.mjs [id ...]   -> _data/enemy-anim/<id>-walk.mp4, <id>-attack.mp4 (a clip already there is kept)
import fs from 'node:fs';
import sharp from 'sharp';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN, DIR = '_data/enemy-anim/', S = 720;
fs.mkdirSync(DIR, { recursive: true });
// [the walk, the attack]
const ASK = {
  raider: ['The armoured raider stalks, gun held ready,', 'raises the gun to the shoulder and fires at the viewer with a muzzle flash and recoil'],
  ghoul: ['The feral ghoul shambles and lurches', 'lunges and claws wildly at the viewer with both hands'],
  radroach: ['The giant cockroach scuttles on all its legs, antennae moving,', 'scuttles a quick lunge forward toward the viewer and rears slightly on its back legs, antennae waving'],
  molerat: ['The giant mole rat scampers on all four legs', 'rears up and snaps its teeth and claws at the viewer'],
  bloatfly: ['The giant fly hovers and drifts, wings beating fast,', 'darts forward toward the viewer and curls its tail under to sting, wings beating'],
  radscorpion: ['The giant scorpion scuttles on all its legs', 'whips its stinging tail over its head and stabs toward the viewer'],
  mirelurk: ['The giant shelled mire creature lumbers', 'rears up and slashes both claws at the viewer, mouth gaping'],
  supermutant: ['The hulking green mutant strides', 'heaves the heavy weapon overhead and smashes it down toward the viewer'],
  robot: ['The battered robot walks with heavy mechanical steps', 'raises its gun arm and fires at the viewer with a muzzle flash and recoil'],
  andro: ['The android soldier advances with smooth measured steps, rifle held ready,', 'raises the rifle to its shoulder and holds it steady, aiming at the viewer, with a small recoil'],
  mrarmsy: ['The hovering robot drifts forward on its jet, both arms swaying,', 'swings the spinning saw arm and the blowtorch arm forward at the viewer'],
  guardianbot: ['The heavy three-legged guard robot rolls smoothly on its three wheels, without stepping or lifting any leg, the wheels turning,', 'raises both rotary gun arms toward the viewer, the barrels spinning, with a shudder of recoil'],
  deathclaw: ['The huge clawed horned beast prowls', 'leaps forward and slashes its long claws across toward the viewer'],
  gangrenousghoul: ['The bloated rotting ghoul lurches', 'lunges and claws at the viewer with both arms'],
  glowingbloatfly: ['The giant glowing fly hovers and drifts, wings beating fast,', 'curls its glowing abdomen forward and jabs its stinger, spitting at the viewer'],
  mirelurkqueen: ['The enormous mire creature queen stomps', 'rears up and slashes both claws down toward the viewer'],
  behemoth: ['The giant blue-grey mutant trudges', 'swings the same chained weapon once, low and across, toward the viewer'],
};
// the blow up close, for the kinds that both shoot from a distance and then come in to hit
const MELEE = {
  raider: 'lunges in and delivers one hard front kick with the boot straight at the viewer, the knee coming up high and the sole of the boot coming very close to the camera, the gun held down at its side the whole time',
  bloatfly: 'lunges straight at the viewer, coming very close, and bites with its mouthparts, front legs reaching out',
};
const BLUE = new Set(['glowingbloatfly', 'bloatfly']);   // (pink wings and green glow: keyed out of blue)
const MAGENTA = new Set(['supermutant', 'mirelurk']);   // (green creatures: keyed out of magenta)
const wait = (ms) => new Promise((z) => setTimeout(z, ms));
async function call(url, init) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120_000) });
    const json = await res.json();
    if (res.status !== 429 || i > 40) return json;
    await wait(1000 * (json.retry_after ?? 10) + 1000);
  }
}
// (said to every attack: the first films changed weapons, grew parts and added effects)
const HOLD = 'The creature keeps exactly the same body, head, face and limbs, and the same weapon held the same way, from the first moment to the last: nothing new appears, nothing disappears, nothing changes shape. No magic, smoke, sparks, debris, splashes or projectiles.';
async function clip(id, kind) {
  const out = `${DIR}${id}-${kind}.mp4`; if (fs.existsSync(out)) return;
  const hue = BLUE.has(id) ? 'blue' : MAGENTA.has(id) ? 'magenta' : 'green', bg = { blue: '#0047ff', magenta: '#ff00ff', green: '#00b140' }[hue];
  // (room round the figure for a raised weapon or a lunge)
  const fig = await sharp(`public/raid/enemies/${id}-0.webp`).resize({ width: 520, height: 480, fit: 'inside' }).png().toBuffer(), m = await sharp(fig).metadata();
  const still = await sharp({ create: { width: S, height: S, channels: 4, background: bg } }).composite([{ input: fig, left: Math.round((S - m.width) / 2), top: 640 - m.height }]).flatten().png().toBuffer();
  const walk = ASK[id][0], attack = kind === 'melee' ? MELEE[id] : ASK[id][1];
  const ask = kind === 'walk'
    ? `${walk} steadily straight toward the viewer, in place as if on a treadmill, staying in the centre of the frame and keeping exactly the same size: a natural, realistic, weighty gait.`
    : `Standing where it is, facing the viewer, the creature ${attack}: one fast, powerful, realistic attack, then it returns to its starting stance. ${HOLD}`;
  const input = { image: 'data:image/png;base64,' + still.toString('base64'), resolution: '720p', num_frames: 81, frames_per_second: 16, prompt: `${ask} The camera is completely static, no zoom, no pan, no cuts. The plain flat ${hue} background does not change. Nothing else appears. The same painted realistic style, shapes and colours throughout.` };
  let r = await call('https://api.replicate.com/v1/models/wan-video/wan-2.2-i2v-fast/predictions', { method: 'POST', body: JSON.stringify({ input }) });
  if (!r.urls) { console.log(id, kind, JSON.stringify(r).slice(0, 200)); return; }
  for (let i = 0; i < 300 && !['succeeded', 'failed', 'canceled'].includes(r.status); i++) { await wait(4000); r = await call(r.urls.get); }
  if (r.status !== 'succeeded') { console.log(id, kind, r.status, r.error); return; }
  fs.writeFileSync(out, Buffer.from(await (await fetch([].concat(r.output)[0])).arrayBuffer()));
  console.log(id, kind, 'made');
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ASK);
const jobs = ids.flatMap((id) => [[id, 'walk'], [id, 'attack'], ...(MELEE[id] ? [[id, 'melee']] : [])]);
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) await clip(...j).catch((e) => console.log(j[0], j[1], 'error', e.message)); }));
console.log('CLIPS FINISHED');
