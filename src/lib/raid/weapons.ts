// The guns. Four classes on the fighting screen's weapon wheel (pistol left, automatic right, sniper bottom, explosives top), five tiers each, every
// tier a real gun (or near enough). The survivor starts with the tier 1 pistol only. A tier costs about 4, 7, 10, 13 and 17 pieces of loot, and tiers cannot
// be skipped. Every gun has its own mix of loot.

import type { LootBag } from './loot';

export type WeaponClass = 'pistol' | 'automatic' | 'sniper' | 'explosive';

export interface Weapon {
  id: string;
  name: string;
  /** What it is in the real world. */
  real: string;
  tier: 1 | 2 | 3 | 4 | 5;
  /** Damage of one shot (one tick for the flamethrower). */
  damage: number;
  /** Shots per second. */
  rate: number;
  /** Holding the screen keeps firing. */
  auto?: boolean;
  /** Blast radius in screen units (a share of the picture's width); everything inside is hurt. */
  splash?: number;
  /** A bullet that goes through everything in line. */
  pierce?: boolean;
  /** A tiny nuclear blast where the bullet lands (a share of the picture's width) and what it does to the enemies caught in it (explosive rounds). */
  blast?: number;
  blastDamage?: number;
  /** An energy weapon: its shots are beams of light, not bullets or flame. */
  beam?: boolean;
  /** An energy gun that fires one shot at a time: a bolt of green plasma, or a thin red laser beam, drawn from the muzzle to where it lands. */
  energy?: 'plasma' | 'laser';
  /** Two guns, one in each hand: a trigger pull fires two shots a hair apart (the right hand then the left, or the other way round, alternating), each its own hit. `damage` is each shot's. */
  dual?: boolean;
  /** A shotgun: a blast with a big flash that also hurts the enemies near the one it hit, for half the damage (the spread is a share of the picture's width). */
  shotgun?: boolean;
  spread?: number;
  /** Shots per fight, for the weapons that cannot fire forever. */
  ammo?: number;
  /** Rounds before it has to be reloaded (the pistols, the automatics and the sniper rifles; the flamethrower's tank is the default magazine). */
  mag?: number;
  /** What it costs to build or upgrade to (nothing for the starting pistol). */
  recipe: LootBag;
}

/** Rounds in a magazine (or a tank of fuel) when a weapon does not say: the flamethrower's tank. */
export const MAGAZINE = 100;
/** Rounds before a weapon must be reloaded (0 for the ones that never are: the launchers). */
export const magazineOf = (w: Weapon): number => w.mag ?? (w.auto ? MAGAZINE : 0);
/** Does this weapon work from a magazine? */
export const usesMagazine = (w: Weapon): boolean => magazineOf(w) > 0;

/** What each tier costs in pieces of loot (the recipes add up to about this). */
export const TIER_COST: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 4, 2: 7, 3: 10, 4: 13, 5: 17 };

export const WEAPON_CLASSES: Record<WeaponClass, { label: string; /** Where it sits on the weapon wheel. */ slot: 'left' | 'right' | 'bottom' | 'top'; tiers: [Weapon, Weapon, Weapon, Weapon, Weapon] }> = {
  pistol: {
    label: 'Pistols',
    slot: 'left',
    tiers: [
      { id: 'pipepistol', name: 'Pipe Revolver', real: 'A home-made pipe revolver', tier: 1, damage: 14, rate: 3, mag: 6, recipe: {} },
      { id: 'm1911', name: '10mm Pistol', real: '10mm semi-automatic pistol', tier: 2, damage: 26, rate: 2.2, mag: 16, recipe: { steel: 3, springs: 2, screws: 2 } },
      { id: 'plasma', name: 'Plasma Pistol', real: 'A pre-war plasma pistol', energy: 'plasma', tier: 3, damage: 40, rate: 2, mag: 16, recipe: { steel: 4, springs: 3, screws: 2, adhesive: 1 } },
      { id: 'sw500', name: '.44 Magnum', real: '.44 Magnum revolver', tier: 4, damage: 65, rate: 1.5, mag: 6, recipe: { steel: 5, springs: 3, gears: 3, screws: 2, oil: 2 } },
      { id: 'dual500', name: 'Dual .44 Magnums', real: 'Two .44 Magnum revolvers, one in each hand', tier: 5, damage: 42, rate: 1.5, dual: true, mag: 12, recipe: { steel: 6, springs: 4, gears: 3, screws: 2, oil: 2 } },
    ],
  },
  automatic: {
    label: 'Automatics',
    slot: 'right',
    tiers: [
      { id: 'piperifle', name: 'Automatic Pipe Rifle', real: 'A home-made automatic pipe rifle', tier: 1, damage: 7, rate: 10, auto: true, mag: 60, recipe: { steel: 2, springs: 1, plastic: 1 } },
      { id: 'mp5', name: 'Submachine Gun', real: 'A 9mm submachine gun', tier: 2, damage: 10, rate: 11, auto: true, mag: 80, recipe: { steel: 3, springs: 2, gears: 1, plastic: 1 } },
      { id: 'ak47', name: 'Combat Rifle', real: 'A combat rifle', tier: 3, damage: 16, rate: 9, auto: true, mag: 80, recipe: { steel: 4, gears: 2, springs: 2, plastic: 1, oil: 1 } },
      { id: 'm249', name: 'Assault Rifle', real: 'An assault rifle', tier: 4, damage: 20, rate: 12, auto: true, mag: 100, recipe: { steel: 5, gears: 3, springs: 2, plastic: 2, oil: 2, screws: 1 } },
      { id: 'aa12', name: 'Automatic Combat Shotgun', real: 'An automatic 12-gauge combat shotgun', tier: 5, damage: 110, rate: 2.2, auto: true, shotgun: true, spread: 0.06, mag: 20, recipe: { steel: 6, gears: 3, springs: 3, plastic: 2, oil: 2, screws: 1 } },
    ],
  },
  sniper: {
    label: 'Sniper Rifles',
    slot: 'bottom',
    tiers: [
      { id: 'model70', name: 'Hunting Rifle', real: 'A bolt-action hunting rifle', tier: 1, damage: 70, rate: 0.9, mag: 12, recipe: { wood: 2, steel: 1, glass: 1 } },
      { id: 'rem700', name: '.308 Sniper Rifle', real: 'A .308 bolt-action sniper rifle', tier: 2, damage: 110, rate: 0.8, mag: 12, recipe: { wood: 2, steel: 2, glass: 2, screws: 1 } },
      { id: 'laserrifle', name: 'Laser Sniper Rifle', real: 'A pre-war laser sniper rifle', energy: 'laser', tier: 3, damage: 150, rate: 1.4, mag: 12, recipe: { steel: 3, glass: 3, concrete: 1, screws: 2, wood: 1 } },
      { id: 'm82', name: '.50 Sniper Rifle', real: 'A .50 BMG anti-materiel rifle', tier: 4, damage: 300, rate: 0.7, pierce: true, mag: 12, recipe: { steel: 4, glass: 3, concrete: 3, circuitry: 2, screws: 2, nuclear: 1 } },
      { id: 'm82x', name: '.50 Sniper Rifle [Explosive]', real: 'A .50 BMG anti-materiel rifle firing explosive rounds', tier: 5, damage: 300, rate: 0.7, pierce: true, mag: 12, blast: 0.06, blastDamage: 150, recipe: { steel: 5, glass: 3, concrete: 3, circuitry: 3, screws: 2, nuclear: 3, gears: 1 } },
    ],
  },
  explosive: {
    label: 'Heavy Weapons',
    slot: 'top',
    tiers: [
      { id: 'flamethrower', name: 'M2 Flamethrower', real: 'M2 flamethrower, napalm backpack flamethrower', tier: 1, damage: 7, rate: 12, auto: true, splash: 0.07, ammo: 600, recipe: { oil: 2, steel: 1, adhesive: 1 } },
      { id: 'm79', name: 'M79 Grenade Launcher', real: 'M79 "Blooper", 40mm single-shot grenade launcher', tier: 2, damage: 120, rate: 0.7, splash: 0.09, ammo: 20, recipe: { steel: 3, springs: 1, oil: 1, adhesive: 1, screws: 1 } },
      { id: 'gatlaser', name: 'Gatling Laser', real: 'Gatling laser, a rotary energy weapon', tier: 3, damage: 8, rate: 14, auto: true, beam: true, splash: 0.04, ammo: 420, recipe: { circuitry: 3, steel: 2, glass: 1, gears: 2, plastic: 1, oil: 1 } },
      { id: 'missile', name: 'M72 Missile Launcher', real: 'M72 LAW, 66mm shoulder-fired rocket launcher', tier: 4, damage: 260, rate: 0.5, splash: 0.13, ammo: 14, recipe: { steel: 3, circuitry: 2, concrete: 2, oil: 2, gears: 2, adhesive: 1, plastic: 1 } },
      { id: 'fatman', name: 'Fat Man', real: 'Davy Crockett recoilless launcher firing the Fat Man mini-nuke', tier: 5, damage: 360, rate: 0.25, splash: 0.26, ammo: 6, recipe: { steel: 4, circuitry: 3, concrete: 2, gears: 2, nuclear: 2, plastic: 1, glass: 1 } },
    ],
  },
};

/** The picture a gun is drawn from: the dual pistols are two of the S&W Model 500's. */
export const artOf = (w: Weapon): string => (w.dual ? 'sw500' : w.id);

export const WEAPON_CLASS_IDS: WeaponClass[] = ['pistol', 'automatic', 'sniper', 'explosive'];

/** The weapons a survivor owns: the highest tier reached in each class (0 = none). A new survivor has the tier 1 pistol. */
export type Arsenal = Record<WeaponClass, 0 | 1 | 2 | 3 | 4 | 5>;
export const STARTING_ARSENAL: Arsenal = { pistol: 1, automatic: 0, sniper: 0, explosive: 0 };

export const weaponAt = (cls: WeaponClass, tier: 1 | 2 | 3 | 4 | 5): Weapon => WEAPON_CLASSES[cls].tiers[tier - 1];

/** The next weapon the survivor can build in a class (the first one, or an upgrade), or null when it is fully upgraded. */
export function nextWeapon(arsenal: Arsenal, cls: WeaponClass): Weapon | null {
  const next = arsenal[cls] + 1;
  return next <= 5 ? weaponAt(cls, next as 1 | 2 | 3 | 4 | 5) : null;
}
