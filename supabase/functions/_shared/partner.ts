// Linking WastelandMaps with ElderMaps (docs/app-link.md): the pieces the partner-* functions share.
// The two servers talk to each other with a shared secret (PARTNER_SECRET, the same value in both projects) and never trust anything the phone says about the other game.
// Secrets this needs (Edge Function secrets): PARTNER_SECRET, PARTNER_URL (the other project's address), PARTNER_ANON_KEY (the other project's public key), PARTNER_SIGNIN_FN (its sign-in function), PARTNER_SITE (its website, for place lists), RESEND_API_KEY and RESEND_FROM (the welcome email; optional).

import { serviceClient } from './common.ts';

export const SELF = 'wastelandmaps' as const;
const env = (k: string): string => Deno.env.get(k) ?? '';

/** A call to the other project's partner-* function, proved by the shared secret. */
export async function callPartner<T>(fn: string, body: unknown): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const r = await fetch(`${env('PARTNER_URL')}/functions/v1/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: env('PARTNER_ANON_KEY'), Authorization: `Bearer ${env('PARTNER_ANON_KEY')}`, 'x-partner-secret': env('PARTNER_SECRET') }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    return { ok: r.ok, status: r.status, data: (await r.json().catch(() => null)) as T | null };
  } catch { return { ok: false, status: 0, data: null }; }
}

/** The request is from the other server (constant-time comparison of the shared secret). */
export function isPartner(req: Request): boolean {
  const given = req.headers.get('x-partner-secret') ?? '', want = env('PARTNER_SECRET');
  if (!want || given.length !== want.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= given.charCodeAt(i) ^ want.charCodeAt(i);
  return d === 0;
}

export interface FoundRow { place_id: string; name: string; old_name?: string | null; metro_id?: string | null; lat: number; lng: number }

const km = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2));
};
const norm = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const cache = new Map<string, unknown>();
async function site<T>(base: string, path: string): Promise<T | null> {
  const key = base + path; if (cache.has(key)) return cache.get(key) as T;
  try { const r = await fetch(base + path); if (!r.ok) return null; const j = (await r.json()) as T; cache.set(key, j); return j; } catch { return null; }
}

/** What ElderMaps found, as the places WastelandMaps knows: the same Wikidata place or the same landmark of the same city (name and position agree). A city shield or town mark of ElderMaps has no counterpart here. */
export async function toWasteland(rows: FoundRow[]): Promise<FoundRow[]> {
  const SITE = 'https://wastelandmaps.com';
  const index = await site<{ id: string; lat: number; lng: number; radiusKm: number }[]>(SITE, '/data/index.json');
  const metroOf = (lat: number, lng: number): string | null => { let best: string | null = null, bd = 1e9; for (const m of index ?? []) { const d = km(m.lat, m.lng, lat, lng); if (d <= m.radiusKm + 2 && d < bd) { bd = d; best = m.id; } } return best; };
  const files = new Map<string, [string, string, number, number, string][] | null>();
  const places = async (metro: string) => { if (!files.has(metro)) { const j = await site<{ places: [string, string, number, number, string][] }>(SITE, `/data/metros/${metro}.json`); files.set(metro, j?.places ?? null); } return files.get(metro) ?? null; };
  const out = new Map<string, FoundRow>();
  for (const r of rows) {
    let metro: string | null = null, hit: [string, string, number, number, string] | null = null;
    const q = /^w:(Q\d+)$/.exec(r.place_id)?.[1];
    const k = /^k:([a-z0-9-]+):/.exec(r.place_id);
    if (q) { metro = metroOf(r.lat, r.lng); const list = metro ? await places(metro) : null; hit = list?.find((p) => p[0] === q) ?? null; }
    else if (k) { metro = k[1]; const list = await places(metro); const real = norm(r.old_name || r.name); hit = list?.find((p) => (norm(p[1]) === real) && km(p[2], p[3], r.lat, r.lng) < 0.4) ?? null; }
    if (hit && metro) { const id = `wd:${hit[0]}`; if (!out.has(id)) out.set(id, { place_id: id, name: hit[1], old_name: hit[1], metro_id: metro, lat: hit[2], lng: hit[3] }); }
  }
  return [...out.values()];
}

/** Brings the places the other game found into this account (found, discovered, no XP until their first clear). Returns how many were new. */
export async function pullFromPartner(userId: string, partnerUserId: string, since: string | null): Promise<number> {
  const got = await callPartner<{ rows: FoundRow[] }>('partner-export', { userId: partnerUserId, since });
  if (!got.ok || !got.data?.rows) return -1;
  const mine = await toWasteland(got.data.rows);
  const db = serviceClient();
  let added = 0;
  for (let i = 0; i < mine.length; i += 200) {
    const { data } = await db.rpc('link_found', { p_user: userId, p_rows: mine.slice(i, i + 200).map((m) => ({ place_id: m.place_id, name: m.name, old_name: m.old_name ?? null, metro_id: m.metro_id ?? null, lat: m.lat, lng: m.lng })) });
    added += Number(data ?? 0);
  }
  await db.from('partner_links').update({ last_pull_at: new Date().toISOString() }).eq('user_id', userId);
  return added;
}

/** The welcome email (needs RESEND_API_KEY and RESEND_FROM; without them nothing is sent). */
export async function sendWelcome(to: string): Promise<boolean> {
  const key = env('RESEND_API_KEY'), from = env('RESEND_FROM');
  if (!key || !from) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({
      from, to, subject: 'Welcome to WastelandMaps: your account is linked',
      text: 'Welcome to WastelandMaps.\n\nYour account was made from your ElderMaps account, with the same email and the same four-digit number. The places you have already found there are marked as discovered here; their experience points are yours the first time you take a snapshot of them and clear them.\n\nYou can change your number in either game at any time.\n\nIf you did not do this, write to support@wastelandmaps.com.\n' }), signal: AbortSignal.timeout(10000) });
    return r.ok;
  } catch { return false; }
}
