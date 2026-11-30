// Names for a vault, made up in the manner of the Wasteland (Sunnydale Shelter, the Rusty Nest, Vault of Second Chances), drawn from the land the vault stands in.
// Only the dweller sees it, so nothing here is checked for rude words.

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

const A = ['Sunny', 'Rusty', 'Dusty', 'Lucky', 'Quiet', 'Last', 'Glow', 'Rad', 'Cozy', 'Atomic', 'Nuka', 'Old', 'Hidden', 'Tin', 'Copper', 'Ember', 'Pale', 'Neon', 'Lone', 'Steel'];
const B = ['dale', 'haven', 'burrow', 'nest', 'hollow', 'rest', 'hold', 'stead', 'bunker', 'cellar'];
const HOME = ['Shelter', 'Burrow', 'Bunker', 'Hideout', 'Hearth', 'Refuge', 'Den', 'Hole', 'Homestead'];
const OF = ['Second Chances', 'Good Neighbors', 'the Last Light', 'Tomorrow', 'the Long Winter', 'Quiet Mornings', 'Cold Beans', 'Lucky Seven', 'the Old World', 'Many Bottlecaps'];
const REGION: Record<string, string[]> = {
  east: ['Capital', 'Tidewater', 'Potomac'], south: ['Bayou', 'Delta', 'Gulf'], west: ['Mojave', 'Sierra', 'Vegas'], north: ['Commonwealth', 'Great Lakes', 'Frostbite'], mid: ['Prairie', 'Plains', 'Heartland'],
};

/** A name for a vault. `where` may be a rough direction of the land (east, south, west, north or mid). */
export function concoctVaultName(where?: string): string {
  const reg = pick(REGION[where ?? ''] ?? Object.values(REGION).flat());
  const kind = Math.floor(Math.random() * 6);
  if (kind === 0) return pick(A) + pick(B);
  if (kind === 1) return `The ${pick(A)} ${pick(HOME)}`;
  if (kind === 2) return `Vault of ${pick(OF)}`;
  if (kind === 3) return `${reg} ${pick(HOME)}`;
  if (kind === 4) return `${pick(A)} ${pick(HOME)}`;
  return `${reg} ${pick(A)}${pick(B)}`;
}
