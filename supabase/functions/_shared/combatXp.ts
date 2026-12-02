// Experience from the things a survivor does, besides reaching places (a place pays 10 to 75 points). The numbers here are the whole of it; the server is the only one that awards it.
//
//   fighting   only when the place is fully cleared (a win): what was killed, in tenths of a point (so a roach is nothing and a Behemoth is a lot), plus 1.5 x the place's worth in tenths;
//              at most 60 points. A lost or abandoned fight pays nothing at all. A place pays once, ever (it can be cleared only once), so a fight cannot be farmed.
//   building   a gun: 2, 3, 4, 6 and 8 points for tiers 1 to 5 of a class (each gun once);
//              a room: half the pieces it cost (at least 2), every time one is built;
//              a piece of furniture: a quarter of the pieces (at least 1), every time one is made. (Building uses loot up: a demolished room gives half of it back.)

/** Tenths of a point for each kind of enemy killed. */
export const KILL_TENTHS: Record<string, number> = {
  bloatfly: 3, radroach: 3, molerat: 4, raider: 4, ghoul: 5, robot: 7, radscorpion: 7, mirelurk: 9, supermutant: 14, deathclaw: 28,
  gangrenousghoul: 70, glowingbloatfly: 70, mirelurkqueen: 90, behemoth: 100,
};

/** What a WON fight is worth, in tenths of a point: the kills reported (capped: the phone reports them) and a bonus for clearing the place. A lost fight is worth nothing: do not call this for one. */
export function fightTenths(kills: Record<string, unknown>, worth: number): number {
  let total = 0, count = 0;
  for (const [id, n] of Object.entries(kills)) {
    const each = KILL_TENTHS[id];
    if (!each) continue;
    const k = Math.max(0, Math.min(40, Math.floor(Number(n) || 0)));
    count += k;
    if (count > 60) break;
    total += each * k;
  }
  total += Math.round(worth * 1.5);
  return Math.min(total, 600);
}

/** Points for building a gun of this tier (1 to 5). */
export const gunXp = (tier: number): number => [2, 3, 4, 6, 8][Math.max(1, Math.min(5, tier)) - 1];
/** Points for a room that took this many pieces of loot. */
export const roomXp = (pieces: number): number => Math.max(2, Math.ceil(pieces * 0.5));
/** Points for a piece of furniture that took this many pieces of loot. */
export const furnitureXp = (pieces: number): number => Math.max(1, Math.round(pieces * 0.25));
/** The sum of a bag of loot. */
export const piecesOf = (bag: Record<string, number | undefined>): number => Object.values(bag).reduce<number>((n, v) => n + (v ?? 0), 0);
