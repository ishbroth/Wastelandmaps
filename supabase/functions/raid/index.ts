// A raid on a place whose snapshot the survivor has unlocked (or that has a permanent snapshot). The server starts every raid, decides now what it will pay,
// and pays only if the raid is finished as a win after a believable amount of time. Loot is never named by the browser.
//
// POST { action: 'start', placeId, worth, enemies, lootTypes }  ->  { runId }
// POST { action: 'finish', runId, won }                          ->  { ok, loot? } or { ok, won, pending: true } (a permanent landmark fought from afar: the loot waits for its discovery)
// POST { action: 'claim', placeId }                              ->  { ok, loot?, lost? }  (pays the loot of a landmark fought from afar, once it has been discovered)
//
// Vault 0 (Vault Tech Headquarters, Antarctica) is the exception to the rules below: the server fixes its raid itself (36 bosses, 20 pieces of loot, whatever the
// browser sends), anyone can fight it from anywhere, a win pays at once (loot and 100 XP, once) and does NOT discover it. Discovering it is report-discovery's job.
//
// Any place whose snapshot the person holds can be cleared from anywhere, but a place they have not discovered in real life pays nothing yet: the loot waits (paid = false)
// and is released by 'claim' the moment the place is discovered. A person's own home is discovered from the start and pays at once.
// Deploy: supabase functions deploy raid

import { foundCaps } from '../_shared/foundCaps.ts';
import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { FREE_LANDMARKS as FREE } from '../_shared/freeLandmarks.ts';
import { fightTenths } from '../_shared/combatXp.ts';
import { VAULT_ZERO_BOSSES, VAULT_ZERO_ID, VAULT_ZERO_LOOT, VAULT_ZERO_RAID_XP, VAULT_ZERO_RAID_XP_ID, rollVaultZeroLoot } from '../_shared/vaultZero.ts';

const LOOT = ['steel', 'wood', 'springs', 'adhesive', 'screws', 'concrete', 'glass', 'circuitry', 'oil', 'gears', 'plastic', 'nuclear'];
/** The kinds the first-clear bonus is dealt from (nuclear material is only found in the richer places). */
const BONUS_LOOT = LOOT.filter((k) => k !== 'nuclear');
const WORTHS = [10, 15, 20, 30, 50, 75];
const MAX_RAIDS_PER_HOUR = 30;

/** The least and most pieces a win pays, by the place's worth (the same table as lootRangeFor in src/lib/raid/raid.ts). */
function pieceRange(worth: number): [number, number] {
  if (worth >= 75) return [7, 10];
  if (worth >= 50) return [5, 8];
  if (worth >= 30) return [4, 5];
  if (worth >= 15) return [3, 4];
  return [2, 3];
}

/** The loot a win pays: a number of pieces within the range for the place's worth, at least one of every kind the place has. */
function roll(worth: number, types: string[]): Record<string, number> {
  const [min, max] = pieceRange(worth);
  const pieces = Math.max(types.length, min + Math.floor(Math.random() * (max - min + 1)));
  const out: Record<string, number> = {};
  types.forEach((t) => { out[t] = 1; });
  for (let i = types.length; i < pieces; i++) {
    const t = types[Math.floor(Math.random() * types.length)];
    out[t] += 1;
  }
  return out;
}

/** Has this person discovered the place (on foot, or by arriving there)? An address they typed in counts only once they have really been there (a found place): unlocking its snapshot is not discovering it. */
// deno-lint-ignore no-explicit-any
async function discovered(db: any, user: string, placeId: string): Promise<boolean> {
  // only the server's own record counts (report-discovery checks the place and the position); the found list is written by the app, so it proves nothing
  const { data } = await db.from('discoveries').select('place_id').eq('user_id', user).eq('place_id', placeId).maybeSingle();
  return !!data;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);

  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const db = serviceClient();
  const b = (await req.json().catch(() => ({}))) as { action?: string; placeId?: string; worth?: number; enemies?: number; lootTypes?: string[]; runId?: string; won?: boolean; metroId?: string; kills?: Record<string, unknown> };

  if (b.action === 'start') {
    const placeId = String(b.placeId ?? '');
    const personal = /^me:[A-Za-z0-9_-]{10,200}$/.test(placeId);
    if (!personal && !/^(wd:Q\d+|famous:[a-z0-9-]+)$/.test(placeId)) return reply(req, { error: 'bad_place' }, 400);
    const vault = placeId === VAULT_ZERO_ID;
    let worth = Number(b.worth);
    let enemies = Math.round(Number(b.enemies));
    let types = Array.isArray(b.lootTypes) ? [...new Set(b.lootTypes.map(String))] : [];
    if (vault) { worth = 75; enemies = VAULT_ZERO_BOSSES; types = [...VAULT_ZERO_LOOT]; } // never the browser's numbers
    if (!WORTHS.includes(worth) || !(enemies >= 1 && enemies <= 2000) || types.length < 1 || types.length > 3 || types.some((t) => !LOOT.includes(t))) return reply(req, { error: 'bad_raid' }, 400);

    // their own home: looted as soon as its snapshot is unlocked, and already discovered
    let isHome = false;
    if (personal) {
      const { data: home } = await db.from('user_home').select('place_id,vault_number').eq('user_id', user).maybeSingle();
      isHome = !!home && home.place_id === placeId.slice(3);
    }
    const permanent = !personal && (vault || FREE.has(placeId.startsWith('famous:') ? placeId : placeId.slice(3)));
    if (isHome) {
      if (worth > 10) return reply(req, { error: 'bad_raid' }, 400);
      const { data: mine } = await db.from('unlocks').select('place_id').eq('user_id', user).like('place_id', `vault:${placeId.slice(3)}:%`).limit(1);
      if (!mine || mine.length === 0) return reply(req, { error: 'locked' }, 403);
    }
    // the snapshot has to be theirs: a permanent one, unlocked with a credit, or (an address in the atlas) in a metro they have unlocked
    if (personal && !isHome && worth > 30) return reply(req, { error: 'bad_raid' }, 400);
    if (!isHome && !permanent) {
      const { data: owned } = await db.from('unlocks').select('place_id').eq('user_id', user).eq('place_id', placeId).maybeSingle();
      let allowed = !!owned;
      if (!allowed && personal) {
        const { data: row } = await db.from('address_renders').select('metro_id,status').eq('place_id', placeId.slice(3)).maybeSingle();
        if (row?.status === 'ready' && row.metro_id) {
          const { data: whole } = await db.from('metro_unlocks').select('metro_id').eq('user_id', user).eq('metro_id', row.metro_id as string).maybeSingle();
          allowed = !!whole;
        }
      }
      if (!allowed) return reply(req, { error: 'locked' }, 403);
    }
    // each place can be looted once: a won raid clears it for good (the snapshot can still be viewed)
    const { data: won } = await db.from('raid_runs').select('id').eq('user_id', user).eq('place_id', placeId).eq('won', true).limit(1);
    if (won && won.length) return reply(req, { error: 'cleared' }, 409);
    const since = new Date(Date.now() - 3600 * 1000).toISOString();
    const { count } = await db.from('raid_runs').select('id', { count: 'exact', head: true }).eq('user_id', user).gte('started_at', since);
    if ((count ?? 0) >= MAX_RAIDS_PER_HOUR) return reply(req, { error: 'too_many' }, 429);

    const { data, error } = await db.from('raid_runs').insert({ user_id: user, place_id: placeId, worth, enemies, loot: vault ? rollVaultZeroLoot() : roll(worth, types), metro_id: /^[a-z0-9-]{3,80}$/.test(String(b.metroId ?? '')) ? String(b.metroId) : null }).select('id').single();
    if (error || !data) return reply(req, { error: 'server' }, 500);
    return reply(req, { runId: data.id });
  }

  if (b.action === 'finish') {
    const { data: run } = await db.from('raid_runs').select('*').eq('id', String(b.runId ?? '')).eq('user_id', user).maybeSingle();
    if (!run || run.finished_at) return reply(req, { ok: false, reason: 'unknown' }, 404);
    const seconds = (Date.now() - new Date(run.started_at as string).getTime()) / 1000;
    // a raid cannot be won faster than a person could shoot that many enemies
    const believable = seconds >= Math.max(10, (run.enemies as number) * 1.4) && seconds <= 3600;
    const won = b.won === true && believable;
    await db.from('raid_runs').update({ finished_at: new Date().toISOString(), won }).eq('id', run.id);
    // experience for the fight itself (see _shared/combatXp.ts): only a win pays (the place fully cleared), by the kills the phone reports (capped) and the clear bonus; a lost or abandoned fight pays nothing
    const isZero = String(run.place_id) === VAULT_ZERO_ID;
    let fightXp = 0;
    if (won && !isZero && b.kills && typeof b.kills === 'object') {
      const tenths = fightTenths(b.kills);
      const pts = Math.round(tenths / 10);
      if (pts >= 1) {
        const { data: got } = await db.rpc('record_discovery', { p_user: user, p_place: `bonus:fight:${run.place_id}`, p_points: pts });
        fightXp = Number((got as { added?: number } | null)?.added ?? 0);
      }
    }
    if (!won) return reply(req, { ok: true, won: false });
    // a permanent landmark fought from afar pays only once the person has discovered it
    const place = String(run.place_id);
    const vault = place === VAULT_ZERO_ID;
    // their own home is theirs from the start; everything else (an address they typed in too) pays once they have been there
    let ownHome = false;
    if (place.startsWith('me:')) {
      const { data: home } = await db.from('user_home').select('place_id').eq('user_id', user).maybeSingle();
      ownHome = !!home && home.place_id === place.slice(3);
    }
    // their own home pays like any other place: once they have been there (the loot waits until then, and is paid by 'claim' at the discovery)
    const owner = vault || (await discovered(db, user, place));
    if (!owner) {
      await db.from('raid_runs').update({ paid: false }).eq('id', run.id);
      return reply(req, { ok: true, won: true, pending: true, waiting: run.loot, ...(fightXp ? { xp: fightXp } : {}) });
    }
    // the pack holds 99 of each kind: what does not fit is lost
    // the first time an account clears its home vault it also gets 5 extra pieces of loot (once per account: a new address later gets no second bonus)
    const loot: Record<string, number> = { ...(run.loot as Record<string, number>) };
    let firstClear = false;
    if (ownHome) {
      const { data: first } = await db.rpc('claim_home_clear_bonus', { p_user: user });
      if (first === true) {
        firstClear = true;
        const pick = new Uint32Array(5); crypto.getRandomValues(pick);
        for (const n of pick) { const kind = BONUS_LOOT[n % BONUS_LOOT.length]; loot[kind] = (loot[kind] ?? 0) + 1; }
      }
    }
    const { data: paid, error } = await db.rpc('grant_loot', { p_user: user, p_loot: loot });
    if (error) return reply(req, { error: 'server' }, 500);
    // a place counted as discovered through the linked game carries no discovery XP until its first clear: it is paid now (a failure here never spoils the win)
    try { await db.rpc('claim_linked_xp', { p_user: user, p_place: place, p_points: Number(run.worth) || 10 }); } catch { /* the loot stands */ }
    // now and then a few caps are found with the loot (a surprise; Vault 0 has its own rules and pays none)
    const found = vault ? 0 : foundCaps(Number(run.worth) || 10);
    if (found > 0) await db.rpc('grant_found_caps', { p_user: user, p_caps: found });
    // beating Vault 0 is worth XP too (once: a won raid clears the place for good). The XP is a bonus row, not a discovery: the vault stays undiscovered.
    let xp = fightXp;
    if (vault) {
      const { data: bonus } = await db.rpc('record_discovery', { p_user: user, p_place: VAULT_ZERO_RAID_XP_ID, p_points: VAULT_ZERO_RAID_XP });
      xp += Number((bonus as { added?: number } | null)?.added ?? 0);
    }
    return reply(req, { ok: true, won: true, loot: (paid as { granted: unknown }).granted, lost: (paid as { lost: unknown }).lost, ...(xp ? { xp } : {}), ...(firstClear ? { firstClear: true } : {}), ...(found > 0 ? { caps: found } : {}) });
  }

  if (b.action === 'claim') {
    const placeId = String(b.placeId ?? '');
    if (!(await discovered(db, user, placeId))) return reply(req, { ok: true, loot: {}, claimed: 0 });
    const { data: waiting } = await db.from('raid_runs').select('id,loot,worth').eq('user_id', user).eq('place_id', placeId).eq('won', true).eq('paid', false);
    if (!waiting || waiting.length === 0) return reply(req, { ok: true, loot: {}, claimed: 0 });
    const total: Record<string, number> = {};
    for (const r of waiting) for (const [k, n] of Object.entries(r.loot as Record<string, number>)) total[k] = (total[k] ?? 0) + n;
    // clearing their home for the first time also pays 5 extra pieces (once per account), paid here when the home was cleared before it was discovered
    if (placeId.startsWith('me:')) {
      const { data: home } = await db.from('user_home').select('place_id').eq('user_id', user).maybeSingle();
      if (home && home.place_id === placeId.slice(3)) {
        const { data: first } = await db.rpc('claim_home_clear_bonus', { p_user: user });
        if (first === true) { const pick = new Uint32Array(5); crypto.getRandomValues(pick); for (const n of pick) { const kind = BONUS_LOOT[n % BONUS_LOOT.length]; total[kind] = (total[kind] ?? 0) + 1; } }
      }
    }
    const { data: paid, error } = await db.rpc('grant_loot', { p_user: user, p_loot: total });
    if (error) return reply(req, { error: 'server' }, 500);
    await db.from('raid_runs').update({ paid: true }).in('id', waiting.map((r: { id: string }) => r.id));
    // the caps that may be found are rolled now, as the loot is delivered (Vault 0 pays none)
    let found = 0;
    if (placeId !== VAULT_ZERO_ID) for (const r of waiting as { worth: number | null }[]) found += foundCaps(Number(r.worth) || 10);
    if (found > 0) await db.rpc('grant_found_caps', { p_user: user, p_caps: found });
    return reply(req, { ok: true, claimed: waiting.length, loot: (paid as { granted: unknown }).granted, lost: (paid as { lost: unknown }).lost, ...(found > 0 ? { caps: found } : {}) });
  }

  return reply(req, { error: 'bad_action' }, 400);
});
