// Linking with ElderMaps: the person gives the email and four digits they use THERE; this makes their account HERE with the same email and the same digits (no verification email: the other game already verified the address),
// links the two, and carries over the places both games know (found and discovered, with no XP until their first clear). See docs/app-link.md.
//
// POST { email, digits }  ->  { ok: true, created, imported, welcome } | { error: 'wrong' | 'locked' | 'email_in_use' | 'number_taken' | 'server' }
// The app signs in with the same email and digits afterwards (vault-sign-in).
// Deploy: supabase functions deploy partner-link --no-verify-jwt

import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { vaultPassword } from '../_shared/vaultPassword.ts';
import { callPartner, pullFromPartner, sendWelcome } from '../_shared/partner.ts';

const env = (k: string): string => Deno.env.get(k) ?? '';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const { email: rawEmail, digits } = (await req.json().catch(() => ({}))) as { email?: unknown; digits?: unknown };
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (!/^\S+@\S+\.\S+$/.test(email) || typeof digits !== 'string' || !/^\d{4}$/.test(digits)) return reply(req, { error: 'wrong', left: 0 }, 401);

  // 1. the other game checks the email and the number (its own sign-in counts wrong tries and locks the account after five)
  const sign = await (async () => {
    try {
      const r = await fetch(`${env('PARTNER_URL')}/functions/v1/${env('PARTNER_SIGNIN_FN')}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: env('PARTNER_ANON_KEY'), Authorization: `Bearer ${env('PARTNER_ANON_KEY')}` }, body: JSON.stringify({ email, digits }), signal: AbortSignal.timeout(20000) });
      return { status: r.status, body: (await r.json().catch(() => ({}))) as { ok?: boolean; access_token?: string; error?: string; left?: number } };
    } catch { return null; }
  })();
  if (!sign) return reply(req, { error: 'server' }, 502);
  if (!sign.body.ok || !sign.body.access_token) return reply(req, sign.body.error === 'locked' ? { error: 'locked' } : { error: 'wrong', left: sign.body.left ?? 0 }, sign.status === 423 ? 423 : 401);
  const who = await fetch(`${env('PARTNER_URL')}/auth/v1/user`, { headers: { apikey: env('PARTNER_ANON_KEY'), Authorization: `Bearer ${sign.body.access_token}` } }).then((r) => r.json()).catch(() => null) as { id?: string } | null;
  if (!who?.id) return reply(req, { error: 'server' }, 502);

  // 2. the account here: made now, or (if the email already has one here) it must open with these very digits
  const db = serviceClient();
  const { data: uid } = await db.rpc('user_id_by_email', { p_email: email });
  let userId: string, created = false;
  if (typeof uid === 'string') {
    const ok = await fetch(`${env('SUPABASE_URL')}/functions/v1/vault-sign-in`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: env('SUPABASE_ANON_KEY'), Authorization: `Bearer ${env('SUPABASE_ANON_KEY')}` }, body: JSON.stringify({ email, digits }) }).then((r) => r.ok).catch(() => false);
    if (!ok) return reply(req, { error: 'email_in_use' }, 409);
    userId = uid;
  } else {
    const made = await db.auth.admin.createUser({ email, email_confirm: true });
    if (made.error || !made.data.user) { console.error('create failed', made.error?.message); return reply(req, { error: 'server' }, 500); }
    userId = made.data.user.id; created = true;
    try {
      const upd = await db.auth.admin.updateUserById(userId, { password: await vaultPassword(userId, email, digits) });
      if (upd.error) throw new Error(upd.error.message);
    } catch (e) { console.error('password failed', e instanceof Error ? e.message : e); await db.auth.admin.deleteUser(userId); return reply(req, { error: 'server' }, 500); }
    // the number lives with the home vault: no home chosen yet (the app asks for one later)
    // (a vault number is unique across the whole game: if someone else here already holds these four digits, nothing is made, and the person is told to pick another number)
    const home = await db.from('user_home').upsert({ user_id: userId, vault_number: Number(digits), skipped: true }, { onConflict: 'user_id' });
    if (home.error) { await db.auth.admin.deleteUser(userId); return reply(req, home.error.code === '23505' ? { error: 'number_taken' } : { error: 'server' }, home.error.code === '23505' ? 409 : 500); }
  }

  // 3. the link, and the places both games know
  await db.from('partner_links').upsert({ user_id: userId, partner: 'eldermaps', partner_user_id: who.id }, { onConflict: 'user_id' });
  const imported = await pullFromPartner(userId, who.id, null);
  // 4. the other server is told who this account is (so it can send what is found there from now on, and take what is found here)
  await callPartner('partner-linked', { userId: who.id, partnerUserId: userId });
  const welcome = created ? await sendWelcome(email) : false;
  return reply(req, { ok: true, created, imported: Math.max(0, imported), welcome });
});
