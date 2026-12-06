// Address suggestions and the place behind a suggestion, asked of Google from the server. In the phone app the web view's own requests reach Google with no website attached (the phone's networking sends them),
// and Google answers "Permission denied on the service" to a key that is allowed only for the site; from here the website is named, which the key allows.
//
// POST { action: 'suggest', input, token? }  ->  { suggestions: [{ id, text, main, secondary, types }] }
// POST { action: 'details', id }             ->  { id, name, address, lat, lng, types }
// Needs the secret GOOGLE_PLACES_KEY (the maps key). Deploy: supabase functions deploy places
import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';

const SITE = 'https://wastelandmaps.com/';
const KEY = Deno.env.get('GOOGLE_PLACES_KEY') ?? '';
/** Lookups a day: one caller, and everybody. */
const PER_CALLER_DAY = 800, ALL_DAY = 30000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  if (!KEY) return reply(req, { error: 'not_set_up' }, 503);
  // a daily cap: each caller (by address) a few hundred lookups, and everybody together a few thousand; beyond that the app asks Google's own library as before
  {
    const who = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim().slice(0, 64) || 'unknown';
    const db = serviceClient();
    const [mine, all] = await Promise.all([db.rpc('places_hit', { p_who: 'ip:' + who }), db.rpc('places_hit', { p_who: 'all' })]);
    if (Number(mine.data ?? 0) > PER_CALLER_DAY || Number(all.data ?? 0) > ALL_DAY) return reply(req, { error: 'cap' }, 429);
  }
  const b = (await req.json().catch(() => ({}))) as { action?: string; input?: unknown; token?: unknown; id?: unknown };
  if (b.action === 'suggest') {
    const input = typeof b.input === 'string' ? b.input.trim().slice(0, 120) : '';
    if (input.length < 2) return reply(req, { suggestions: [] });
    const token = typeof b.token === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(b.token) ? b.token : undefined;
    const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, Referer: SITE }, body: JSON.stringify({ input, ...(token ? { sessionToken: token } : {}) }) });
    const j = await r.json().catch(() => ({})) as { suggestions?: { placePrediction?: { placeId: string; text?: { text: string }; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } }; types?: string[] } }[]; error?: { message?: string } };
    if (!r.ok) return reply(req, { error: 'google', message: String(j.error?.message ?? r.status).slice(0, 120) }, 502);
    const suggestions = (j.suggestions ?? []).map((s) => s.placePrediction).filter((p): p is NonNullable<typeof p> => !!p).slice(0, 6)
      .map((p) => ({ id: p.placeId, text: p.text?.text ?? '', main: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '', secondary: p.structuredFormat?.secondaryText?.text ?? '', types: p.types ?? [] }));
    return reply(req, { suggestions });
  }
  if (b.action === 'details') {
    const id = typeof b.id === 'string' && /^[A-Za-z0-9_-]{5,200}$/.test(b.id) ? b.id : '';
    if (!id) return reply(req, { error: 'bad_id' }, 400);
    const r = await fetch(`https://places.googleapis.com/v1/places/${id}`, { headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,types', Referer: SITE } });
    const j = await r.json().catch(() => ({})) as { id?: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude: number; longitude: number }; types?: string[]; error?: { message?: string } };
    if (!r.ok || !j.location) return reply(req, { error: 'google', message: String(j.error?.message ?? r.status).slice(0, 120) }, 502);
    return reply(req, { id: j.id ?? id, name: j.displayName?.text ?? '', address: j.formattedAddress ?? '', lat: j.location.latitude, lng: j.location.longitude, types: j.types ?? [] });
  }
  return reply(req, { error: 'bad_action' }, 400);
});
