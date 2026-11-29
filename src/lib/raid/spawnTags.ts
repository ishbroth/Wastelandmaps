// The spots enemies come from in a place's picture, and how big a person looks there: looked for once on the server when the picture is made (or the first time it is fought over).

import { db } from '../account';
import type { Spawns } from './engine';

/** The tags for a place's render, or null when there are none (the fight then looks at the pixels itself). Never throws. */
export async function fetchSpawnTags(placeId: string): Promise<Spawns | null> {
  try {
    const { data, error } = await db().functions.invoke('render-spawns', { body: { placeId } });
    if (error) return null;
    const s = (data as { spawns?: Spawns & { points: { u: number; v: number }[] } } | null)?.spawns;
    return s && Array.isArray(s.points) && s.points.length >= 4 ? s : null;
  } catch { return null; }
}
