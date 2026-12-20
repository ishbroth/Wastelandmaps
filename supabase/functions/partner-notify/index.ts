// For the other game's server only: "this account found something new" (the account's id there). This server pulls what it missed. Proved by the shared secret.
// POST { userId }  ->  { ok, imported }
// Deploy: supabase functions deploy partner-notify --no-verify-jwt
import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { isPartner, pullFromPartner } from '../_shared/partner.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST' || !isPartner(req)) return reply(req, { error: 'no' }, 403);
  const { userId } = (await req.json().catch(() => ({}))) as { userId?: string };
  if (typeof userId !== 'string') return reply(req, { error: 'bad_request' }, 400);
  const db = serviceClient();
  const { data: link } = await db.from('partner_links').select('user_id,last_pull_at').eq('partner_user_id', userId).maybeSingle();
  if (!link) return reply(req, { ok: true, imported: 0 });
  const imported = await pullFromPartner(link.user_id as string, userId, (link.last_pull_at as string | null) ? new Date(new Date(link.last_pull_at as string).getTime() - 60_000).toISOString() : null);
  return reply(req, { ok: true, imported: Math.max(0, imported) });
});
