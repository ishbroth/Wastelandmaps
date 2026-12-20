// A person reached a place on foot (the app saw their GPS within reach of it). Records it once with the points it is worth (clamped to 1-100), and
// each new level reached earns a free snapshot credit (at most 2 a day; see the levels migration). The place and the person's position are checked to be close to each other, which stops casual cheating; it cannot
// stop someone determined to fake a GPS, which is why the daily limit exists.
//
// Deploy: supabase functions deploy report-discovery

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { inAntarctica } from '../_shared/antarctica.ts';
import { callPartner } from '../_shared/partner.ts';
import { VAULT_ZERO_FOUND_XP, VAULT_ZERO_ID, rollVaultZeroLoot } from '../_shared/vaultZero.ts';

const REACH_METERS = 500;
/** The fastest a person can really move between two reports of where they are (a fast airliner is about 250 m/s); faster than this is a faked position. */
const MAX_SPEED_MPS = 320;
/** The most places one person can discover in an hour and in a day. */
const MAX_PER_HOUR = 120;
const MAX_PER_DAY = 800;

function meters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/**
 * Is this report believable? The person cannot have moved faster than a plane since the last report they made, and cannot be discovering places at a rate no one
 * walking or driving could. Returns the reason it is not, or null (and remembers where they were and when).
 */
async function believable(user: string, lat: number, lng: number): Promise<string | null> {
  const db = serviceClient();
  const now = Date.now();
  const { data: last } = await db.from('discovery_checks').select('lat,lng,at').eq('user_id', user).maybeSingle();
  if (last) {
    const seconds = Math.max(1, (now - new Date(last.at as string).getTime()) / 1000);
    const away = meters(last.lat as number, last.lng as number, lat, lng);
    if (away > 1000 && away / seconds > MAX_SPEED_MPS) return 'too_fast';
  }
  const since = (ms: number) => new Date(now - ms).toISOString();
  const [hour, day] = await Promise.all([
    db.from('discoveries').select('place_id', { count: 'exact', head: true }).eq('user_id', user).gte('created_at', since(3_600_000)),
    db.from('discoveries').select('place_id', { count: 'exact', head: true }).eq('user_id', user).gte('created_at', since(86_400_000)),
  ]);
  if ((hour.count ?? 0) >= MAX_PER_HOUR || (day.count ?? 0) >= MAX_PER_DAY) return 'too_many';
  await db.from('discovery_checks').upsert({ user_id: user, lat, lng, at: new Date(now).toISOString() }, { onConflict: 'user_id' });
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);

  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);

  const b = (await req.json().catch(() => ({}))) as { placeId?: string; lat?: number; lng?: number; userLat?: number; userLng?: number; points?: number };
  const atlas = typeof b.placeId === 'string' && /^me:[A-Za-z0-9_-]{6,120}$/.test(b.placeId);
  if (!b.placeId || !(atlas || /^(wd:Q\d+|vault:\d+|famous:[a-z0-9-]+|lore:[a-z0-9-]+)$/.test(b.placeId))) return reply(req, { error: 'bad_place' }, 400);
  // an address from the atlas of a city they bought: somebody else's address, worth 1 point, at the position the server has for it
  if (atlas) {
    const db = serviceClient();
    // their own home is theirs to discover, whoever made the shared picture of that address
    const { data: myHome } = await db.from('user_home').select('place_id').eq('user_id', user).maybeSingle();
    const ownHome = !!myHome && myHome.place_id === b.placeId!.slice(3);
    const { data: render } = await db.from('address_renders').select('metro_id,lat,lng,created_by').eq('place_id', b.placeId!.slice(3)).eq('status', 'ready').maybeSingle();
    if (render && render.created_by !== user && !ownHome) {
      // somebody else's address, from a metro atlas they own: 1 point
      const { data: has } = await db.from('metro_unlocks').select('metro_id').eq('user_id', user).eq('metro_id', render.metro_id).maybeSingle();
      if (!has) return reply(req, { error: 'not_atlas' }, 403);
      b.lat = render.lat as number;
      b.lng = render.lng as number;
      b.points = 1;
    } else {
      // an address they typed in and unlocked themselves: worth 10 points, but only when they get there (unlocking its snapshot is not discovering it)
      const { data: own } = await db.from('personal_places').select('lat,lng').eq('user_id', user).eq('place_id', b.placeId!.slice(3)).maybeSingle();
      if (!own) return reply(req, { error: 'not_atlas' }, 400);
      b.lat = own.lat as number;
      b.lng = own.lng as number;
      b.points = 10;
    }
  }
  // Vault 0, Vault Tech Headquarters: found by being anywhere in Antarctica, not by being near a point. Pays 1000 XP and 20 pieces of loot, once (the
  // discovery row is the lock: a second report finds it already there and pays nothing). The server fixes the amounts, never the browser.
  if (b.placeId === VAULT_ZERO_ID) {
    if (typeof b.userLat !== 'number' || typeof b.userLng !== 'number' || !inAntarctica(b.userLat, b.userLng)) return reply(req, { error: 'not_in_antarctica' }, 400);
    const db = serviceClient();
    const bad = await believable(user, b.userLat, b.userLng);
    if (bad) return reply(req, { error: bad }, 429);
    const { data, error } = await db.rpc('record_discovery', { p_user: user, p_place: VAULT_ZERO_ID, p_points: VAULT_ZERO_FOUND_XP });
    if (error) return reply(req, { error: 'server' }, 500);
    let loot: unknown = {};
    if (Number((data as { added?: number }).added ?? 0) > 0) {
      const { data: paid } = await db.rpc('grant_loot', { p_user: user, p_loot: rollVaultZeroLoot() });
      loot = (paid as { granted?: unknown } | null)?.granted ?? {};
    }
    return reply(req, { ...(data as object), loot });
  }
  const nums = [b.lat, b.lng, b.userLat, b.userLng];
  if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n))) return reply(req, { error: 'bad_position' }, 400);
  if (meters(b.lat as number, b.lng as number, b.userLat as number, b.userLng as number) > REACH_METERS) return reply(req, { error: 'too_far' }, 400);

  const bad = await believable(user, b.userLat as number, b.userLng as number);
  if (bad) return reply(req, { error: bad }, 429);
  const points = Math.max(1, Math.min(100, Math.round(Number(b.points) || 10)));
  let { data, error } = await serviceClient().rpc('record_discovery', { p_user: user, p_place: b.placeId, p_points: points });
  // the levels migration has not been run yet: the older two-argument function still counts the place
  if (error) ({ data, error } = await serviceClient().rpc('record_discovery', { p_user: user, p_place: b.placeId }));
  if (error) return reply(req, { error: 'server' }, 500);
  // a linked account: tell the other game at once (it pulls what it missed); never delays or spoils the answer
  if ((data as { added?: unknown } | null)?.added !== false) {
    const db = serviceClient();
    const tell = (async () => { try { const { data: link } = await db.from('partner_links').select('partner_user_id').eq('user_id', user).maybeSingle(); if (link) await callPartner('partner-notify', { userId: user }); } catch { /* the other game catches up when it opens */ } })();
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime; if (rt?.waitUntil) rt.waitUntil(tell);
  }
  return reply(req, data);
});
