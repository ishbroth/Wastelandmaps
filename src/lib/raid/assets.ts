// The pictures the shooting gallery draws: sprite sheets for each enemy (four poses: walk, walk, attack, dead) and a first-person view of each gun, all
// made by the image model in the games' style and cut out by _tools/process-raid-art.mjs. A missing one is drawn as a plain silhouette instead.

/** One painted-and-filmed movement: its pictures, and where the middle of the feet is in each (in the still picture's pixels). */
export interface Anim { frames: HTMLImageElement[]; ax: number; ay: number; seconds?: number; hit?: number }
export interface EnemySprites {
  walk?: Anim;
  attack?: Anim;
  /** The blow up close, for those whose attack is a shot. */
  melee?: Anim;
  /** walk, walk, attack, dead */
  frames: HTMLImageElement[];
}
export interface GunSprite {
  image: HTMLImageElement;
  /** Where the muzzle is, as a share of the picture's width along its top edge. */
  tipX: number;
}
export interface RaidAssets {
  enemies: Record<string, EnemySprites>;
  guns: Record<string, GunSprite>;
}

interface Manifest {
  enemies: Record<string, { frames: { file: string; w: number; h: number }[] }>;
  guns: Record<string, { file: string; w: number; h: number; tipX?: number }>;
}

const base = `${import.meta.env.BASE_URL}raid/`;
let manifest: Promise<Manifest | null> | null = null;
const cache = new Map<string, Promise<HTMLImageElement | null>>();

function image(file: string): Promise<HTMLImageElement | null> {
  if (!cache.has(file)) {
    cache.set(file, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = base + file;
    }));
  }
  return cache.get(file) as Promise<HTMLImageElement | null>;
}

interface Strip { n: number; w: number; h: number; ax: number; ay: number; seconds?: number; hit?: number }
let animMeta: Promise<Record<string, { walk: Strip; attack: Strip; melee?: Strip }>> | null = null;
/** A strip cut into its pictures. (Not kept between fights: they are large, and the phone's memory is wanted back afterwards.) */
function anim(file: string, m: Strip): Promise<Anim | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const frames = Array.from({ length: m.n }, (_, i) => {
        const c = document.createElement('canvas'); c.width = m.w; c.height = m.h;
        c.getContext('2d')?.drawImage(img, i * m.w, 0, m.w, m.h, 0, 0, m.w, m.h);
        return Object.assign(c, { naturalWidth: m.w, naturalHeight: m.h }) as unknown as HTMLImageElement;
      });
      resolve({ frames, ax: m.ax, ay: m.ay, seconds: m.seconds, hit: m.hit });
    };
    img.onerror = () => resolve(undefined);
    img.src = base + file;
  });
}

/** Loads the art for these enemies and guns (whatever exists). */
export async function loadRaidAssets(enemyIds: string[], gunIds: string[]): Promise<RaidAssets> {
  manifest ??= fetch(`${base}manifest.json`).then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null)).catch(() => null);
  const m = await manifest;
  const out: RaidAssets = { enemies: {}, guns: {} };
  if (!m) return out;
  animMeta ??= fetch(`${base}anim/meta.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const moves = await animMeta;
  await Promise.all([
    ...enemyIds.map(async (id) => {
      const entry = m.enemies[id];
      if (!entry) return;
      const frames = await Promise.all(entry.frames.map((f) => image(f.file)));
      if (!frames.every(Boolean)) return;
      const mv = moves[id];
      const [walk, attack] = mv ? await Promise.all([anim(`anim/${id}-walk.webp`, mv.walk), anim(`anim/${id}-attack.webp`, mv.attack)]) : [];
      const melee = mv?.melee ? await anim(`anim/${id}-melee.webp`, mv.melee) : undefined;
      out.enemies[id] = { frames: frames as HTMLImageElement[], walk, attack, melee };
    }),
    ...gunIds.map(async (id) => {
      const entry = m.guns[id];
      if (!entry) return;
      const img = await image(entry.file);
      if (img) out.guns[id] = { image: img, tipX: entry.tipX ?? 0.6 };
    }),
  ]);
  return out;
}
