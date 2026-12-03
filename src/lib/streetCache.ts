// The street photograph behind an address someone has rendered, kept on THEIR OWN device (never on a server) for as long as the device allows so the blast or the opening can be replayed without asking Google for it again.
// Asking again for one already rendered is limited: a photograph still on the device is free and unlimited; a fresh look is allowed twenty times a day on a device (and per traveller, on the server);
// going over on three different days puts the rendering crystal to rest for a long time. Rendering a NEW address is never limited by this.

import { db } from './account';

const DAILY = 20;
const COOL_DAYS = 14;

export type StreetResult = { kind: 'photo'; url: string } | { kind: 'none' } | { kind: 'limit' } | { kind: 'cooling' };

/** What to say when a replay is not given. */
export const CRYSTAL_RESTING = 'THE RENDERING CRYSTAL IS EXHAUSTED OF ITS POWERS. IT NEEDS A LONG REST: YOUR SAVED PICTURES STAY, BUT THEIR REPLAYS COME BACK LATER.';
export const CRYSTAL_TODAY = 'THE RENDERING CRYSTAL NEEDS A REST TODAY. YOUR SAVED PICTURE IS HERE, AND THE REPLAY COMES BACK TOMORROW.';

// ---- the device's own keeping (IndexedDB)
const open = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const r = indexedDB.open('street-photos', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('photos', { keyPath: 'id' }); };
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
async function read(id: string): Promise<Blob | null> {
  try {
    const d = await open();
    return await new Promise<Blob | null>((resolve) => {
      const q = d.transaction('photos').objectStore('photos').get(id);
      q.onsuccess = () => { const v = q.result as { blob: Blob; at: number } | undefined; resolve(v ? v.blob : null); };   // (kept until the device itself clears it)
      q.onerror = () => resolve(null);
    });
  } catch { return null; }
}
async function write(id: string, blob: Blob): Promise<void> {
  // ask the device not to clear it to make room (browsers that allow it say yes quietly)
  try { void navigator.storage?.persist?.(); } catch { /* fine */ }
  try {
    const d = await open();
    await new Promise<void>((resolve) => {
      const tx = d.transaction('photos', 'readwrite');
      tx.objectStore('photos').put({ id, blob, at: Date.now() });
      tx.oncomplete = () => resolve(); tx.onerror = () => resolve();
    });
  } catch { /* not kept: it will be asked for again */ }
}

// ---- the device's count of fresh looks
interface Count { day: string; n: number; strikes: number; strikeDay: string; until: number }
const KEY = 'street-photo-gate';
const today = () => new Date().toISOString().slice(0, 10);
function count(): Count { try { return { day: '', n: 0, strikes: 0, strikeDay: '', until: 0, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Count>) }; } catch { return { day: '', n: 0, strikes: 0, strikeDay: '', until: 0 }; } }
function save(c: Count) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* fine */ } }
/** Whether this device may make one more fresh look (and it is counted when it may). */
function deviceGate(): 'ok' | 'limit' | 'cooling' {
  const c = count();
  if (c.until > Date.now()) return 'cooling';
  if (c.day !== today()) { c.day = today(); c.n = 0; }
  if (c.n >= DAILY) {
    if (c.strikeDay !== today()) { c.strikes += 1; c.strikeDay = today(); }
    if (c.strikes >= 3) { c.until = Date.now() + COOL_DAYS * 86_400_000; c.strikes = 0; save(c); return 'cooling'; }
    save(c); return 'limit';
  }
  c.n += 1; save(c); return 'ok';
}
async function serverGate(): Promise<'ok' | 'limit' | 'cooling' | 'guest'> {
  try {
    const { data, error } = await db().rpc('street_photo_gate');
    if (error) return 'limit';
    return data === 'ok' || data === 'limit' || data === 'cooling' || data === 'guest' ? data : 'limit';
  } catch { return 'limit'; }
}

const made = new Map<string, string>();
/**
 * The street photograph for an address as a link usable for the replay. A photograph on the device is used as it is. Otherwise, when `owned` (the address is already rendered, so this is only for the replay)
 * the gates are asked first; a new address (`owned` false) is fetched at once, and kept.
 */
export async function streetPhoto(id: string, owned: boolean, makeUrl: () => Promise<string | null>): Promise<StreetResult> {
  const have = made.get(id);
  if (have) return { kind: 'photo', url: have };
  const kept = await read(id);
  if (kept) { const url = URL.createObjectURL(kept); made.set(id, url); return { kind: 'photo', url }; }
  if (owned) {
    const dg = deviceGate();
    if (dg !== 'ok') return { kind: dg };
    const sg = await serverGate();
    if (sg === 'limit' || sg === 'cooling') return { kind: sg };
  }
  const link = await makeUrl();
  if (!link) return { kind: 'none' };
  try {
    const res = await fetch(link);
    if (!res.ok) return { kind: 'none' };
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) return { kind: 'none' };
    await write(id, blob);
    const url = URL.createObjectURL(blob); made.set(id, url);
    return { kind: 'photo', url };
  } catch { return { kind: 'none' }; }
}

/** Is the street photograph of this address already on this device (so nothing need be asked of Google to show it)? */
export async function isKept(id: string): Promise<boolean> {
  if (made.has(id)) return true;
  return (await read(id)) !== null;
}
