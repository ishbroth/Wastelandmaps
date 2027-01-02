// Makes the Fallout-style art for the shooting gallery with the image model: a 4-pose sprite sheet per enemy and a first-person view per gun, each on flat
// magenta so process-raid-art.mjs can cut them out.
//   node _tools/gen-raid-art.mjs [name ...]       names: enemy ids (ghoul), boss ids (behemoth) or gun ids (m1911); none = everything missing
//   REDO=1 makes new ones.   Output: _data/raid/<name>.png
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '_data', 'raid');
fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
if (!KEY) { console.log('no GEMINI_API_KEY in .env.local'); process.exit(1); }
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';

const STYLE = 'Photorealistic video game render in the visual style of Fallout 4 gameplay: gritty, desaturated post-apocalyptic palette, soft warm light from the upper left, detailed textures, no outline, no cartoon look.';
const SHEET = (what, poses) => `${STYLE} A game sprite sheet of ${what}. Four frames in a 2x2 grid, each frame in its own equal quadrant of a square image, on a perfectly flat solid magenta (#FF00FF) background with no floor, no shadow, no text, no border and no gradient. The same creature, same size and same lighting in every frame, whole body visible with a little empty margin around it in each quadrant. ${poses}`;
const POSES_WALK = 'Top-left: walking straight toward the camera, left foot forward. Top-right: walking straight toward the camera, right foot forward. Bottom-left: attacking, lunging forward at the camera with arms or claws swinging. Bottom-right: dead, collapsed on the ground.';
const POSES_FLY = 'Top-left: hovering and flying toward the camera, wings up. Top-right: hovering and flying toward the camera, wings down. Bottom-left: attacking, diving at the camera with its body arched. Bottom-right: dead, lying on its back with its wings and legs curled.';
const POSES_SHOOT = 'Top-left: advancing toward the camera, left foot forward, weapon held ready. Top-right: advancing toward the camera, right foot forward, weapon held ready. Bottom-left: aiming and firing its weapon at the camera. Bottom-right: dead, collapsed on the ground.';

const ENEMIES = {
  raider: SHEET('a Fallout raider: a wasteland marauder in scrap-metal armor and spiked leather, with a mohawk, face paint and a pipe pistol', POSES_SHOOT),
  ghoul: SHEET('a Fallout feral ghoul: a hairless, rotting, irradiated humanoid with exposed raw flesh, torn rags and glowing-less dead eyes', POSES_WALK),
  radroach: SHEET('a Fallout radroach: a giant mutated cockroach the size of a dog, brown and glossy, with long antennae, seen from the front', POSES_WALK),
  molerat: SHEET('a Fallout mole rat: a large mutated mole with a pale pink snout, tiny eyes, huge front claws and brown fur, the size of a pig', POSES_WALK),
  bloatfly: SHEET('a Fallout bloatfly: a giant mutated fly with a swollen bloated abdomen, translucent wings and a sharp stinger', POSES_FLY),
  radscorpion: SHEET('a Fallout radscorpion: a giant mutated scorpion the size of a car, pale glossy armor, big pincers and a raised stinger tail', POSES_WALK),
  mirelurk: SHEET('a Fallout mirelurk: a hulking mutated crab with a spiked shell, big snapping claws and a gaping mouth, dark green-brown', POSES_WALK),
  supermutant: SHEET('a Fallout super mutant: a huge, muscular, green-grey-skinned brute in scrap armor with a crude bolted-together weapon', POSES_WALK),
  robot: SHEET('a Fallout robot: a rusty pre-war Protectron-style humanoid robot with a boxy head, a glowing visor and clamp hands, dented and scorched', POSES_SHOOT),
  andro: SHEET('(IMPORTANT: the background is one uniform flat pure magenta #FF00FF from corner to corner, with no light glow, no gradient, no vignette, no floor and no shadow on it) a synthetic android soldier (an original design): a slim man-shaped machine with weathered off-white polymer skin panels split by seams, dark mechanical joints and cables showing at neck, elbows and knees, a smooth blank face with two small glowing yellow eyes, a worn dark tactical vest, holding ONE compact white-and-black laser rifle with a blue glowing cell in both hands', POSES_SHOOT),
  mrarmsy: SHEET('(a flat game asset cutout sheet on a pure solid #FF00FF chroma key: flat studio lighting on the robot only, absolutely no background lighting, haze, smoke, bloom or floor) a 1950s atom-age household repair robot gone wrong (an original design): an upright rounded capsule body of pressed steel like a vintage canister vacuum cleaner, chrome trim bands and rivets, faded paint and rust, one wide curved glass visor with an amber glow, a round thruster nozzle underneath with a blue jet and no legs, two long segmented metal hose arms, its right arm ending in a spinning circular saw blade and its left arm ending in a blowtorch with a small blue flame', 'Top-left: hovering toward the camera, arms held out to the sides. Top-right: hovering toward the camera, tilted slightly the other way, arms a little lower. Bottom-left: attacking, thrusting the saw and the blowtorch forward at the camera. Bottom-right: destroyed, fallen on the ground with its arms limp, no smoke.'),
  guardianbot: SHEET('(a flat game asset cutout sheet on a pure solid #FF00FF chroma key: flat studio lighting on the robot only, absolutely no background lighting, haze, bloom, smoke or floor) a heavy military guard robot (an original design): a big broad hunched armoured machine of DARK GUNMETAL GREY plate with scratches, a little rust and yellow hazard stripes, a small low armoured head with a red sensor slit, each arm ending in a rotary multi-barrel machine gun, standing on a TRIPOD with EXACTLY THREE legs and EXACTLY THREE wheels, never four: one leg and wheel far out to the front left, one far out to the front right, and ONE single leg and wheel straight back in the middle, seen farther away through the wide gap between the two front legs; big heavy rubber-tyred wheels instead of feet; count the wheels in every frame, there are three', 'Top-left: rolling straight toward the camera. Top-right: rolling straight toward the camera, body swayed slightly the other way. Bottom-left: aiming and firing both rotary guns at the camera. Bottom-right: destroyed, collapsed on the ground.'),
  deathclaw: SHEET('a Fallout deathclaw: a huge horned, reptilian, hunched predator with leathery brown-grey skin and enormous curved claws', POSES_WALK),
  gangrenousghoul: SHEET('a Fallout gangrenous ghoul: a bloated, grotesque, rotting ghoul with swollen green-black sores and tattered clothes, much larger and more diseased than a normal ghoul', POSES_WALK),
  glowingbloatfly: SHEET('a Fallout glowing bloatfly: a giant mutated fly with a swollen abdomen that glows radioactive green from inside, translucent wings, huge and menacing', POSES_FLY),
  mirelurkqueen: SHEET('a Fallout mirelurk queen: an enormous mutated crab queen with a massive spiked shell, a crest, huge claws and a gaping acid-spitting mouth', POSES_WALK),
  behemoth: SHEET('a Fallout Behemoth, the biggest kind of super mutant: a gigantic, hulking, hunched, bald humanoid brute with a small head and an enormous muscular body, pale blue-grey skin covered in scars and stitches, wearing only a ragged loincloth and a few strips of scrap armor, and gripping a huge bent street-lamp post as a club in one fist; it must look like a much bigger version of a normal Fallout super mutant, a muscular person with a human face, jaw and fists, not a block or a box', POSES_WALK),
};

const GUN = (what) => `${STYLE} A first-person video game view of the player's hands holding ${what}, seen from behind and slightly above, the barrel pointing away from the camera and up, centered, cropped at the forearms, on a perfectly flat solid magenta (#FF00FF) background with no floor, no shadow, no text and no gradient. Gloved hands, worn and scratched metal, realistic and detailed.`;
const GUNS = {
  m1911: GUN('a Colt M1911 .45 pistol'),
  sw29: GUN('a Smith & Wesson Model 29 .44 Magnum revolver with a long barrel'),
  deagle: GUN('an IMI Desert Eagle .50 pistol, big and angular'),
  sw500: GUN('a Smith & Wesson Model 500 revolver with a very long barrel and a compensator'),
  uzi: GUN('an IMI Uzi submachine gun with the stock folded'),
  mp5: GUN('a Heckler & Koch MP5 submachine gun'),
  aa12: GUN('an Atchisson AA-12 automatic combat shotgun: a boxy black and grey body, a drum magazine under it, a short barrel with a muzzle brake, a foregrip, only the hands and forearms and the shotgun visible (no head, no helmet, no body, nothing else in the picture)'),
  ak47: GUN('a Kalashnikov AK-47 assault rifle with a wooden stock and curved magazine'),
  m249: GUN('an FN M249 SAW belt-fed light machine gun with its bipod folded'),
  model70: GUN('a Winchester Model 70 bolt-action hunting rifle with a wooden stock and a scope'),
  rem700: GUN('a Remington 700 sniper rifle with a long barrel and a large scope'),
  svd: GUN('a Dragunov SVD sniper rifle with a skeletal wooden stock and a scope'),
  m82: GUN('a Barrett M82 .50 caliber anti-materiel rifle with a huge muzzle brake, big scope and bipod'),
  flamethrower: GUN('an M2 flamethrower: a long wand with a nozzle and pilot flame, fed by a hose from a backpack'),
  m79: GUN('an M79 grenade launcher with a short wooden stock and a fat single barrel'),
  missile: GUN('an M72 LAW rocket launcher, a long olive-drab tube held on the shoulder'),
  gatlaser: GUN('a Fallout Gatling Laser: a heavy rotary energy weapon with six glowing red lenses on a rotating barrel cluster, a big battery pack and chunky metal housing'),
  pipepistol: GUN('a Fallout pipe revolver: a crude home-made six-shot revolver built from a rusty pipe barrel, a bolted-on cylinder made from scrap, duct-taped wooden grip and exposed hammer, scratched, scrappy and handmade'),
  piperifle: GUN('a Fallout automatic pipe rifle: a crude home-made rifle built from a long rusty pipe barrel on a rough wooden stock with scrap-metal receiver, a pipe-and-sheet-metal magazine, wire and duct tape, scratched and scrappy, handmade'),
  plasma: GUN('a Fallout plasma pistol: a chunky retro-futuristic pre-war energy pistol with a pale grey and rust casing, a glowing green plasma coil visible along the top and a green glowing emitter tip, a fat battery grip'),
  laserrifle: GUN('a Fallout laser sniper rifle: a long sleek pre-war energy rifle with a scope, a red glowing focusing lens at the front of a long emitter barrel, a skeletal stock, pale grey metal with scuffs and rust, a red glowing power cell'),
  fatman: GUN('a Fallout Fat Man mini-nuke launcher, a bulky catapult-like launcher loaded with a small nuclear warhead'),
};

const PROMPTS = { ...ENEMIES, ...GUNS };
const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(PROMPTS);
for (const name of names) {
  const prompt = PROMPTS[name];
  if (!prompt) { console.log('unknown', name); continue; }
  const file = path.join(OUT, `${name}.png`);
  if (fs.existsSync(file) && !process.env.REDO) { console.log(name, 'done already'); continue; }
  const started = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '1:1' } } }),
  });
  if (!res.ok) { console.log(name, 'FAILED', res.status, (await res.text()).slice(0, 160)); continue; }
  const body = await res.json();
  const part = (body.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data || p.inline_data?.data);
  if (!part) { console.log(name, 'no image returned'); continue; }
  fs.writeFileSync(file, Buffer.from(part.inlineData?.data ?? part.inline_data.data, 'base64'));
  console.log(`${name}: made in ${((Date.now() - started) / 1000).toFixed(0)}s`);
}
