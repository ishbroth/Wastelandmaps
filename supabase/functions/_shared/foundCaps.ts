// Caps (septims) usually found with the loot of a cleared place: three clears in four give some, one in four gives none. A surprise (never shown in the lists of loot waiting or held), the amount
// at random within a small range that grows with the place's worth. Worked out so that an ordinary traveller who mostly visits and clears the marked places, and now and then an address of
// their own, has about 100 by the time they have the experience for level 5 (about 20 clears: roughly 8 small, 8 middling, 3 good, 2 great and 1 famous place, worth 132 caps on average
// if every one paid, 99 with the one in four that pay nothing).
//   worth up to 10: 1-5 · up to 20: 2-7 · up to 30: 4-11 · up to 50: 8-19 · more: 12-33
const TIERS: [number, number, number][] = [[10, 1, 5], [20, 2, 7], [30, 4, 11], [50, 8, 19], [Infinity, 12, 33]];
/** The chance that a clear gives nothing. */
export const NOTHING_CHANCE = 0.25;

/** The caps found with the loot of one clear of a place worth this much: 0 about one time in four. */
export function foundCaps(worth: number): number {
  const r = new Uint32Array(2);
  crypto.getRandomValues(r);
  if (r[0] / 4294967296 < NOTHING_CHANCE) return 0;
  const [, lo, hi] = TIERS.find((t) => worth <= t[0]) ?? TIERS[TIERS.length - 1];
  return lo + (r[1] % (hi - lo + 1));
}
