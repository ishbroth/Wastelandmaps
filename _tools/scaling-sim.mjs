// A back-of-the-envelope check of how hard a fight is for a survivor of a level with a set of guns: the health of the enemies in a place (after the level's scaling of waves and
// strength) against what the guns can do, and what the enemies do back while they are being shot.   node _tools/scaling-sim.mjs
// It is a model, not the game: it says whether a setting is about right, not what a given fight will feel like. Prints the share of the survivor's health a fight costs.
const HP_SCALE = 0.9;
// the model over-counts what the enemies do (they step back, strike in turns, and the survivor dodges, drinks and swaps guns): scaled so that the starter pistol on a worth-10 place at level 5 costs about 40% of health, the early game as it plays now
const CALIBRATION = 0.115;
const E = { // hp, bite, every (seconds between blows), small? (counts 0.6 in the survivor's face)
  raider: [30, 6, 1.6, false], bloatfly: [35, 4, 1.2, true], radroach: [28, 5, 1, true], molerat: [45, 6, 1.1, true], ghoul: [60, 8, 1.2, false],
  robot: [100, 10, 1.4, false], radscorpion: [120, 14, 1.3, false], mirelurk: [160, 16, 1.5, false], supermutant: [220, 20, 1.5, false], deathclaw: [400, 34, 1.4, false],
};
const BOSS = { hp: 900, bite: 40, every: 1.8 };
const poolFor = (w) => ['raider', 'bloatfly', 'radroach', 'molerat', 'ghoul', ...(w >= 15 ? ['robot', 'radscorpion'] : []), ...(w >= 20 ? ['mirelurk'] : []), ...(w >= 30 ? ['supermutant'] : []), ...(w >= 50 ? ['deathclaw'] : [])];
const wavesFor = (total) => { const waves = []; let left = total, next = 1; while (left > 0) { const size = Math.min(left, next); waves.push(size); left -= size; next = next < 3 ? next + 1 : Math.ceil(next * 1.6); } if (waves.length > 1) { const prev = waves[waves.length - 2]; waves[waves.length - 1] = Math.max(waves[waves.length - 1], 4, prev >= 4 ? prev + 1 : prev); } return waves; };

// the guns: damage per shot, shots a second, splash share of a few enemies hit at once, and an accuracy (a share of shots that land)
const GUNS = {
  'pistol1 SW29': [14, 3, 1, 0.55], 'pistol2 M1911': [26, 2.2, 1, 0.55], 'pistol3 Deagle': [40, 2, 1, 0.55], 'pistol4 SW500': [65, 1.5, 1, 0.55], 'pistol5 Dual500': [84, 1.5, 1, 0.55],
  'auto1 Uzi': [7, 10, 1, 0.45], 'auto2 MP5': [10, 11, 1, 0.45], 'auto3 AK': [16, 9, 1, 0.45], 'auto4 M249': [20, 12, 1, 0.45], 'auto5 AA12': [110, 2.2, 1.35, 0.5],
  'sniper3 SVD': [150, 1.4, 1.3, 0.5], 'sniper4 M82': [300, 0.7, 1.8, 0.5], 'sniper5 M82x': [300 + 100, 0.7, 2.6, 0.5],
  'heavy2 M79': [120, 0.7, 2.2, 0.7], 'heavy3 GatLaser': [8, 14, 1.4, 0.8], 'heavy4 Missile': [260, 0.5, 2.8, 0.75], 'heavy5 FatMan': [360, 0.25, 4.5, 0.8],
};

/** [wave scale per level, cap, extra wave every N levels, strength per level, health per level] */
const SCALES = {
  old: { wave: 0.10, cap: 99, every: 20, str: 0.005, hp: 0.01 },
  new: { wave: 0.06, cap: 3.5, every: 25, str: 0.008, hp: 0.01 },
};

function fight(worth, level, gun, sc) {
  const pool = poolFor(worth);
  // the average place of this worth: the average enemy of the pool (the weakest kinds in a couple more), the plan's hit-point budget
  const avg = pool.reduce((a, id) => a + E[id][0] * HP_SCALE, 0) / pool.length;
  const budget = (120 + worth * 24) * HP_SCALE;
  const boss = worth >= 50;
  const total = Math.max(5, Math.min(40, Math.round((boss ? budget * 0.6 : budget) / avg)));
  let waves = wavesFor(total);
  const mult = Math.min(sc.cap, 1 + sc.wave * level);
  waves = waves.map((s) => Math.max(s, Math.floor(s * mult + 1e-9)));
  for (let i = 0; i < Math.floor(level / sc.every); i++) waves.push(waves[waves.length - 1]);
  const count = waves.reduce((a, b) => a + b, 0);
  const strength = 1 + sc.str * level;
  const hpEach = avg * strength;
  const bossHp = boss ? BOSS.hp * HP_SCALE * strength : 0;
  const totalHp = count * hpEach + bossHp;
  const [dmg, rate, splash, acc] = GUNS[gun];
  const dps = dmg * rate * acc * splash;
  const time = totalHp / dps;
  // what comes back: about as many in the survivor's face as the rules allow (three big or five small) while there are enough, each biting every few seconds
  const avgBite = pool.reduce((a, id) => a + (E[id][1] / E[id][2]), 0) / pool.length * strength;
  const inFace = Math.min(3, Math.max(1, count / 3));
  const hurt = time * inFace * avgBite * CALIBRATION + (boss ? (BOSS.bite / BOSS.every) * strength * (bossHp / dps) * CALIBRATION * 1.1 : 0);
  const health = 91 * (1 + sc.hp * level);
  return { count, time: Math.round(time), cost: Math.round((hurt / health) * 100) };
}

const CASES = [
  ['L5  worth10 starter pistol', 10, 5, 'pistol1 SW29'], ['L10 worth20 pistol3 Deagle', 20, 10, 'pistol3 Deagle'], ['L20 worth30 auto3 AK', 30, 20, 'auto3 AK'],
  ['L20 worth30 pistol3 Deagle', 30, 20, 'pistol3 Deagle'], ['L20 worth30 heavy3 GatLaser', 30, 20, 'heavy3 GatLaser'], ['L30 worth50 auto4 M249', 50, 30, 'auto4 M249'],
  ['L40 worth75 auto5 AA12', 75, 40, 'auto5 AA12'], ['L40 worth75 auto4 M249', 75, 40, 'auto4 M249'], ['L40 worth75 heavy5 FatMan', 75, 40, 'heavy5 FatMan'], ['L40 worth75 sniper5 M82x', 75, 40, 'sniper5 M82x'],
  ['L40 worth75 pistol5 Dual500', 75, 40, 'pistol5 Dual500'], ['L40 worth75 pistol4 SW500', 75, 40, 'pistol4 SW500'], ['L60 worth75 heavy5 FatMan', 75, 60, 'heavy5 FatMan'], ['L60 worth75 auto5 AA12', 75, 60, 'auto5 AA12'],
];
console.log('case'.padEnd(34), 'old: foes/secs/%health'.padEnd(26), 'new: foes/secs/%health');
for (const [name, w, l, g] of CASES) {
  const a = fight(w, l, g, SCALES.old), b = fight(w, l, g, SCALES.new);
  console.log(name.padEnd(34), `${a.count}/${a.time}s/${a.cost}%`.padEnd(26), `${b.count}/${b.time}s/${b.cost}%`);
}
