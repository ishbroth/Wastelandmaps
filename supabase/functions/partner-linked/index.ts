// For the other game's server only: an account there was just linked to one here (the link was made from the other side). Records the link here. Proved by the shared secret.
// POST { userId (this game's account), partnerUserId }  ->  { ok }
// Deploy: supabase functions deploy partner-linked --no-verify-jwt
import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { isPartner } from '../_shared/partner.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST' || !isPartner(req)) return reply(req, { error: 'no' }, 403);
  const { userId, partnerUserId } = (await req.json().catch(() => ({}))) as { userId?: string; partnerUserId?: string };
  if (typeof userId !== 'string' || typeof partnerUserId !== 'string') return reply(req, { error: 'bad_request' }, 400);
  const { error } = await serviceClient().from('partner_links').upsert({ user_id: userId, partner: 'eldermaps', partner_user_id: partnerUserId }, { onConflict: 'user_id' });
  return reply(req, error ? { error: 'server' } : { ok: true }, error ? 500 : 200);
});
