// The things that live in the ruins now. All of them are from the games. Raiders are the weakest and death claws the toughest; health is what decides
// how many of them a place has (see raid.ts): a place of the same worth has many raiders or few death claws.

/**
 * Every health figure below is scaled by this. The weakest enemy (the raider, 30 before scaling) must fall to two shots of the starting pistol (14 damage each):
 * 27 health does. The places keep the same number of enemies, because raid.ts scales its budget by the same figure.
 */
export const HP_SCALE = 0.9;

export type EnemyId = 'raider' | 'ghoul' | 'radroach' | 'molerat' | 'bloatfly' | 'radscorpion' | 'mirelurk' | 'supermutant' | 'robot' | 'deathclaw' | 'andro' | 'mrarmsy' | 'guardianbot';
export type BossId = 'gangrenousghoul' | 'glowingbloatfly' | 'mirelurkqueen' | 'behemoth';

export interface EnemyType {
  id: EnemyId | BossId;
  name: string;
  plural: string;
  hp: number;
  /** Screen widths a second it crosses (of the picture's width). */
  speed: number;
  /** Health taken from the survivor each time it reaches them. */
  bite: number;
  /** Seconds between its attacks once it is close. */
  every: number;
  /** How big it is on screen next to a person at the same distance (1 = a man). */
  size: number;
  flying?: boolean;
  /** Rolls: no footfalls, so no sway or bob as it comes. */
  wheeled?: boolean;
  /** Fires from a distance rather than closing in. */
  ranged?: boolean;
  /** Stops this far along its way (a share of it) and shoots from there instead of walking up; `every` is then the seconds between its volleys. */
  standoff?: number;
  /** What it shoots from there. */
  shot?: 'laser' | 'bullets' | 'pistol' | 'spit';
  /** Fires from a distance once or twice, then comes in to hit up close, falls back and does it again. */
  charges?: boolean;
  /** What the journal says about them living in the place. */
  now: string;
}

export const ENEMIES: Record<EnemyId, EnemyType> = {
  raider: { id: 'raider', name: 'Raider', plural: 'raiders', hp: Math.round(30 * HP_SCALE), speed: 0.05, bite: 6, every: 1.6, size: 1, ranged: true, standoff: 0.6, shot: 'pistol', charges: true, now: 'A raider gang has made a fort of it, with scrap armor, pipe guns and bad tempers.' },
  bloatfly: { id: 'bloatfly', name: 'Bloat Fly', plural: 'bloat flies', hp: Math.round(35 * HP_SCALE), speed: 0.11, bite: 4, every: 1.2, size: 0.45, flying: true, standoff: 0.65, shot: 'spit', charges: true, now: 'Bloat Flies drift in clouds through the broken glass, spitting at anything that moves.' },
  radroach: { id: 'radroach', name: 'Rad Roach', plural: 'rad roaches', hp: Math.round(28 * HP_SCALE), speed: 0.09, bite: 5, every: 1, size: 0.6, now: 'Rad Roaches pour out of the cracks the moment anyone steps inside.' },
  molerat: { id: 'molerat', name: 'Mole Rat', plural: 'mole rats', hp: Math.round(45 * HP_SCALE), speed: 0.08, bite: 6, every: 1.1, size: 0.7, now: 'Mole rats have undermined the foundations and come up through the floor.' },
  ghoul: { id: 'ghoul', name: 'Feral Ghoul', plural: 'feral ghouls', hp: Math.round(60 * HP_SCALE), speed: 0.07, bite: 8, every: 1.2, size: 1, now: 'Feral ghouls shamble through the ruins, as many as the radiation ever made.' },
  robot: { id: 'robot', name: 'Security Bot', plural: 'security bots', hp: Math.round(100 * HP_SCALE), speed: 0.05, bite: 10, every: 1.4, size: 1.2, ranged: true, now: 'Old security bots still patrol it, running orders nobody remembers giving.' },
  andro: { id: 'andro', name: 'Andro', plural: 'Andros', hp: Math.round(50 * HP_SCALE), speed: 0.065, bite: 7, every: 3.6, size: 1, ranged: true, standoff: 0.6, shot: 'laser', now: 'Andros, synthetic people with yellow eyes and laser rifles, hold it and do not say why.' },
  mrarmsy: { id: 'mrarmsy', name: 'Mr. Armsy', plural: 'Mr. Armsys', hp: Math.round(130 * HP_SCALE), speed: 0.065, bite: 15, every: 1.3, size: 1.3, flying: true, now: 'A Mr. Armsy hovers about the place, still doing repairs with a saw and a blowtorch, mostly on visitors.' },
  guardianbot: { id: 'guardianbot', name: 'Guardian Bot', plural: 'guardian bots', hp: Math.round(260 * HP_SCALE), speed: 0.045, bite: 22, every: 4.2, size: 1.9, ranged: true, wheeled: true, standoff: 0.6, shot: 'bullets', now: 'A guardian bot stands watch over it with a rotary gun on each arm, and nobody has told it the war is over.' },
  radscorpion: { id: 'radscorpion', name: 'Radscorpion', plural: 'radscorpions', hp: Math.round(120 * HP_SCALE), speed: 0.07, bite: 14, every: 1.3, size: 1.3, now: 'Radscorpions have dug nests in the rubble, and they are not sharing.' },
  mirelurk: { id: 'mirelurk', name: 'Mire Lurk', plural: 'mire lurks', hp: Math.round(160 * HP_SCALE), speed: 0.055, bite: 16, every: 1.5, size: 1.4, now: 'Mire Lurks crawl up out of the water and nest among the fallen stones.' },
  supermutant: { id: 'supermutant', name: 'Mutant', plural: 'mutants', hp: Math.round(220 * HP_SCALE), speed: 0.055, bite: 20, every: 1.5, size: 1.7, now: 'Mutants have claimed the place as a stronghold and ask nothing of visitors but their lives.' },
  deathclaw: { id: 'deathclaw', name: 'Death Claw', plural: 'death claws', hp: Math.round(400 * HP_SCALE), speed: 0.09, bite: 34, every: 1.3, size: 2.1, now: 'A death claw has nested here. Everything else left a long time ago.' },
};

export const BOSSES: Record<BossId, EnemyType> = {
  gangrenousghoul: { id: 'gangrenousghoul', name: 'Gangrenous Ghoul', plural: 'gangrenous ghouls', hp: Math.round(600 * HP_SCALE), speed: 0.05, bite: 24, every: 1.4, size: 2, now: 'Something worse than a feral ghoul rules it: a gangrenous ghoul, bloated and rotting and still on its feet.' },
  glowingbloatfly: { id: 'glowingbloatfly', name: 'Glowing Bloat Fly', plural: 'glowing bloat flies', hp: Math.round(500 * HP_SCALE), speed: 0.08, bite: 14, every: 1.1, size: 1.4, flying: true, now: 'A glowing bloat fly the size of a car hangs over it, lit from inside and shedding radiation like rain.' },
  mirelurkqueen: { id: 'mirelurkqueen', name: 'Mire Lurk Queen', plural: 'mire lurk queens', hp: Math.round(900 * HP_SCALE), speed: 0.04, bite: 38, every: 1.8, size: 3, now: 'A mire lurk queen has taken it over and spits acid at anything that comes near her brood.' },
  behemoth: { id: 'behemoth', name: 'Behemoth', plural: 'behemoths', hp: Math.round(1400 * HP_SCALE), speed: 0.04, bite: 50, every: 2, size: 3.4, now: 'A behemoth stands in the middle of it, a mutant three stories tall, tearing up lampposts to throw.' },
};

export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
export const BOSS_IDS = Object.keys(BOSSES) as BossId[];
export const enemyById = (id: EnemyId | BossId): EnemyType => (ENEMIES as Record<string, EnemyType>)[id] ?? (BOSSES as Record<string, EnemyType>)[id];

/** How dangerous an enemy is to the survivor: the weak (raiders, flies, roaches, mole rats, ghouls, Andros), the middling (security bots, Mr. Armsys, radscorpions, mire lurks), the strong (mutants, guardian bots, death claws and every boss). */
export type Threat = 'weak' | 'medium' | 'strong';
export const threatOf = (t: EnemyType): Threat =>
  t.id in BOSSES || t.id === 'supermutant' || t.id === 'deathclaw' || t.id === 'guardianbot' ? 'strong' : t.id === 'robot' || t.id === 'mrarmsy' || t.id === 'radscorpion' || t.id === 'mirelurk' ? 'medium' : 'weak';
/** The health the survivor loses to one blow, out of a bar of 100: a bit more or less than a third, so three blows are close to the end at the start and not enough later (the bar grows with the level). */
export const STRIKE_DAMAGE: Record<Threat, [number, number]> = { weak: [25, 33], medium: [30, 38], strong: [33, 40] };
