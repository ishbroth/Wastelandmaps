// For the other game's server only: the places one of this game's accounts has found (to be carried across the link). Proved by the shared secret.
// POST { userId, since? }  ->  { rows: [{ place_id, name, old_name, metro_id, lat, lng }] }
// Deploy: supabase functions deploy partner-export --no-verify-jwt
import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { isPartner } from '../_shared/partner.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST' || !isPartner(req)) return reply(req, { error: 'no' }, 403);
  const { userId, since } = (await req.json().catch(() => ({}))) as { userId?: string; since?: string | null };
  if (typeof userId !== 'string' || !/^[0-9a-f-]{36}$/.test(userId)) return reply(req, { error: 'bad_request' }, 400);
  const db = serviceClient();
  // only places this account really found: never the ones that came here through the link (they would bounce back and forth)
  const { data: linked } = await db.from('discoveries').select('place_id').eq('user_id', userId).eq('linked', true).limit(20000);
  const skip = new Set((linked ?? []).map((r) => r.place_id as string));
  let q = db.from('found_places').select('place_id,name,old_name,metro_id,lat,lng,found_at').eq('user_id', userId).order('found_at', { ascending: true }).limit(20000);
  if (typeof since === 'string' && since) q = q.gt('found_at', since);
  const { data } = await q;
  return reply(req, { rows: (data ?? []).filter((r) => !skip.has(r.place_id as string)) });
});
