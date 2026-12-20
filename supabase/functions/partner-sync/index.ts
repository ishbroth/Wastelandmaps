// The app asks, when it opens: "bring in anything the other game found while this one was closed".
// POST {}  ->  { linked: boolean, imported }
// Deploy: supabase functions deploy partner-sync
import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { pullFromPartner } from '../_shared/partner.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const db = serviceClient();
  const { data: link } = await db.from('partner_links').select('partner_user_id,last_pull_at').eq('user_id', user).maybeSingle();
  if (!link) return reply(req, { linked: false, imported: 0 });
  const since = link.last_pull_at ? new Date(new Date(link.last_pull_at as string).getTime() - 60_000).toISOString() : null;
  const imported = await pullFromPartner(user, link.partner_user_id as string, since);
  return reply(req, { linked: true, imported: Math.max(0, imported) });
});
