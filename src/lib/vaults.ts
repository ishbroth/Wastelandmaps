// Vaults in a metro. Richer countries: one for every 250,000 people up to 3 million (12), elsewhere two for every million up to 5 million (10); past that each
// million brings fewer and fewer, and no metro has more than 60. At least one. The games' own vaults count toward the total and are never removed. Each is a local place, not a famous one,
// that stops having a new wasteland name and becomes the entrance to a numbered vault ("Entrance to Vault 042. Formerly ..."). The games' own vaults
// (see loreVaults.ts) are put in first, where they stand.

import { LORE_VAULTS, RESERVED_VAULT_NUMBERS } from './loreVaults';
import { vaultStory } from './vaultStories';
import { isFamous } from './placeNames';
import { FREE_RENDERS } from './renders';
import { distanceMeters, hashString, seeded, type Location } from './wasteland';

/** Countries measured at 250,000 people a vault: North America, Europe, Australia, China, Japan, South Korea, New Zealand, Argentina, Uruguay, Brazil. */
const RICH = new Set([
  'US', 'CA', 'MX', 'AL', 'AD', 'AT', 'BY', 'BE', 'BA', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'XK', 'LV', 'LI', 'LT', 'LU',
  'MT', 'MD', 'MC', 'ME', 'NL', 'MK', 'NO', 'PL', 'PT', 'RO', 'RU', 'SM', 'RS', 'SK', 'SI', 'ES', 'SE', 'CH', 'UA', 'GB', 'VA', 'AU', 'CN', 'HK', 'MO', 'JP', 'KR', 'NZ', 'AR', 'UY', 'BR',
]);

export const MAX_VAULTS = 60;

/** Up to a medium-sized metro every million people brings the full share; past that each million brings less and less, so the biggest metros level off just under 60. */
export const vaultCount = (country: string, population: number): number => {
  const rich = RICH.has(country);
  const knee = rich ? 3_000_000 : 5_000_000; // where the full share stops: 12 vaults, or 10
  const base = rich ? 12 : 10;
  const n = population <= knee
    ? population / (rich ? 250_000 : 500_000)
    : base + (MAX_VAULTS - base) * (1 - Math.exp(-(population - knee) / (rich ? 20_000_000 : 25_000_000)));
  return Math.min(MAX_VAULTS, Math.max(1, Math.floor(n)));
};

/** Vault numbers the person has asked for in a metro: the first vaults chosen there get these, in this order. */
const FORCED_NUMBERS: Record<string, number[]> = { 'us-ca-los-angeles': [4, 12, 13, 31, 32, 33] };

interface Metro { id: string; lat: number; lng: number; radiusKm: number; pop: number; country: string }

const LORE_NUMBERS = new Set([...LORE_VAULTS.map((v) => v.number), ...RESERVED_VAULT_NUMBERS]);

/** Returns the metro's places with its vaults in: lore vaults where they stand, and local places turned into entrances. */
export function assignVaults(metro: Metro, places: Location[]): Location[] {
  const out = places.map((p) => ({ ...p }));
  const taken = new Set<number>();
  const rand = seeded(hashString(`vaults:${metro.id}`));
  const forced = [...(FORCED_NUMBERS[metro.id] ?? [])];
  const toNumber = () => {
    const f = forced.shift();
    if (f !== undefined) { taken.add(f); return f; }
    for (let tries = 0; tries < 500; tries++) {
      const n = 1 + Math.floor(rand() * 998);
      if (!taken.has(n) && !LORE_NUMBERS.has(n)) { taken.add(n); return n; }
    }
    return 999;
  };
  const makeVault = (p: Location, number: number, lore?: string, story?: string[]) => {
    p.vault = { number, ...(lore ? { lore } : {}), story: story ?? vaultStory(metro.id, number) };
    p.icon = 'vault';
    p.name = p.oldName ? `VAULT ${String(number).padStart(3, '0')} (${p.oldName})` : `VAULT ${String(number).padStart(3, '0')}`;
  };

  // the games' own vaults that stand in this metro
  let lore = 0;
  for (const v of LORE_VAULTS) {
    if (v.metro !== metro.id) continue;
    lore++;
    taken.add(v.number);
    // does a place on the map stand where the vault does? then that place is its entrance
    let near: Location | null = null;
    let best = 700;
    for (const p of out) {
      const d = distanceMeters(p.position, v);
      if (d < best && !p.vault) { best = d; near = p; }
    }
    if (near) makeVault(near, v.number, v.lore, v.story);
    else {
      out.push({
        id: `vault:${v.number}`, oldName: '', name: `VAULT ${String(v.number).padStart(3, '0')}`, category: 'other', position: { lat: v.lat, lng: v.lng },
        loot: 'Not much anyone has come back to tell', threat: 'Quiet', rads: 0, icon: 'vault', vault: { number: v.number, lore: v.lore, story: v.story },
      });
    }
  }

  // the rest: local, not-famous places, spread across the metro
  const want = Math.max(0, vaultCount(metro.country, metro.pop) - lore);
  const candidates = out.filter((p) => !p.vault && p.category !== 'transit' && p.id.startsWith('wd:') && !p.famous && !p.lore && !FREE_RENDERS[p.id.slice(3)] && !isFamous(p.category, p.fame ?? 0) && !/\b(exercise|operation|festival|exhibition|games|tournament|championship|expedition)\b/i.test(p.oldName));
  const chosen: Location[] = [];
  while (chosen.length < want && candidates.length > chosen.length) {
    // the candidate farthest from the vaults already chosen (the first is picked at random)
    let pick: Location | null = null;
    if (chosen.length === 0) pick = candidates[Math.floor(rand() * candidates.length)];
    else {
      let far = -1;
      for (const c of candidates) {
        if (chosen.includes(c)) continue;
        const nearest = Math.min(...chosen.map((o) => distanceMeters(o.position, c.position)));
        if (nearest > far) { far = nearest; pick = c; }
      }
    }
    if (!pick) break;
    chosen.push(pick);
    makeVault(pick, toNumber());
  }
  return out;
}
