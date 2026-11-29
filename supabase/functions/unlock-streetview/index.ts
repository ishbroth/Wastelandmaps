// The address atlas, one address at a time: a street-level snapshot of any address that is not one of the map's landmarks.
//
// The first person to unlock an address makes the render happen: 4 credits, taken FIRST; only then is Street View asked for anything and the image model
// run. The render is kept for good, with the address and where it is, and everyone who unlocks that same address later pays the same 4 credits and is shown
// the same picture (what they find when they loot it differs). A person who has unlocked the whole metro (see address-atlas) sees it for nothing.
// If there is no usable Street View picture, or the render fails, the credits are returned.
//
// The Street View picture is used once to make the render and is not stored: only the finished render is kept.
//
// POST { ..., home: true }  the person's own saved home with their vault door drawn in (see homeFlow); same replies, kept per person
// POST { action: 'check', placeId }                     ->  { exists, owned }          (free)
// POST { action?: 'unlock', placeId, kind?, metroId? }  ->  { status: 'ready', url } | { status: 'working' } | { error }
// Secrets: GEMINI_API_KEY, STREETVIEW_API_KEY (Street View Static API and Places API (New) switched on).  Optional: GEMINI_MODEL, DAILY_RENDER_CAP.
// Deploy: supabase functions deploy unlock-streetview

import { imageModelError, isOutOfCredits } from '../_shared/modelError.ts';
import { callerId, corsHeaders, reply, serviceClient, dailyRenderCap, nextRenderReset } from '../_shared/common.ts';
import { rubblePrompt, streetPrompt } from '../_shared/streetPrompt.ts';
import { findPhotoFor } from '../_shared/photoSources.ts';
import { keepsBuilding } from '../_shared/verifyRender.ts';
import { doorReads, swapOnPixels } from '../_shared/doorSwap.ts';

const COST = 4;
/** A place that cannot be shown as it was (blurred out, or no street picture): only the rubble is rendered, so only this much is kept and the rest is paid back. */
const RUBBLE_COST = 1;
const STALE_AFTER_MS = 150_000;
const KINDS = ['house', 'park', 'office', 'church', 'medical', 'gov'];

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** The compass heading (0-360) from one point to another, so the camera looks at the address from where the street picture was taken. */
function bearing(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const r = Math.PI / 180;
  const y = Math.sin((to.lng - from.lng) * r) * Math.cos(to.lat * r);
  const x = Math.cos(from.lat * r) * Math.sin(to.lat * r) - Math.sin(from.lat * r) * Math.cos(to.lat * r) * Math.cos((to.lng - from.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}

/** A named place (a landmark, a business, a campus: not a plain house number) may have a free photograph that shows it far better than the street in front of it (a ring-shaped headquarters set far back from the road is only trees from Street View): the pre-plotted places' photo sources are asked first. Null for an ordinary address or when nothing usable is found. */
async function freePhotoOf(name: string, address: string, lat: number, lng: number): Promise<{ bytes: Uint8Array; mime: string; credit: { photo: string; author: string; license: string; page: string } } | null> {
  const streetLine = address.split(',')[0].trim().toLowerCase();
  const plain = name.trim().toLowerCase();
  if (!plain || plain === streetLine || /^[0-9]/.test(plain)) return null; // named after its street number: a house or an apartment, not a place with its own pictures
  try {
    const hit = await findPhotoFor({ name, lat, lng }, new Headers({ 'User-Agent': 'WastelandMaps/1.0 (https://wastelandmaps.com; fan project)' }));
    if (!hit) return null;
    const res = await fetch(hit.imageUrl, { headers: { 'User-Agent': 'WastelandMaps/1.0 (https://wastelandmaps.com; fan project)' } });
    const mime = (res.headers.get('content-type') ?? '').split(';')[0];
    if (!res.ok || !(mime === "image/jpeg" || mime === "image/png")) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length > 12_000_000 ? null : { bytes, mime, credit: { photo: hit.title, author: hit.author, license: hit.license, page: hit.pageUrl } };
  } catch { return null; }
}

/** The photograph an address's render was made from, when it was a free one: kept beside the render (the picture, and who made it), so the 'before' of the reveal is the real photograph and not Street View. */
// deno-lint-ignore no-explicit-any
async function keepSource(db: any, googleId: string, photo: { bytes: Uint8Array; mime: string; credit: { photo: string; author: string; license: string; page: string } }): Promise<void> {
  try {
    await db.storage.from('renders').upload(`address/${googleId}-source.img`, photo.bytes, { contentType: photo.mime, upsert: true });
    await db.storage.from('renders').upload(`address/${googleId}-source.json`, new TextEncoder().encode(JSON.stringify(photo.credit)), { contentType: 'application/json', upsert: true });
  } catch { /* the reveal then falls back to Street View */ }
}
// deno-lint-ignore no-explicit-any
async function sourceOf(db: any, googleId: string): Promise<{ before?: string; credit?: { photo: string; author: string; license: string; page: string } }> {
  try {
    const meta = await db.storage.from('renders').download(`address/${googleId}-source.json`);
    if (meta.error || !meta.data) return {};
    const credit = JSON.parse(await meta.data.text());
    const s = await db.storage.from('renders').createSignedUrl(`address/${googleId}-source.img`, 3600);
    return s.error || !s.data ? {} : { before: s.data.signedUrl as string, credit };
  } catch { return {}; }
}

/** What Google says a place is (its name, address and where it is): the record is made from this, never from what the browser claims. */
async function placeDetails(googleId: string): Promise<{ name: string; address: string; lat: number; lng: number } | null> {
  const key = Deno.env.get('STREETVIEW_API_KEY');
  if (!key) throw new Error('street view is not set up');
  const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googleId)}`, { headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location' } });
  if (!res.ok) return null;
  const p = await res.json();
  if (!p.location || typeof p.location.latitude !== 'number') return null;
  const address = String(p.formattedAddress ?? '');
  const line = address.split(',')[0];
  const name = String(p.displayName?.text ?? line ?? 'Address').slice(0, 80) || 'Address';
  return { name, address: address.slice(0, 200), lat: p.location.latitude, lng: p.location.longitude };
}

async function streetPicture(lat: number, lng: number): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const key = Deno.env.get('STREETVIEW_API_KEY');
  if (!key) throw new Error('street view is not set up');
  const meta = await (await fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?${new URLSearchParams({ location: `${lat},${lng}`, radius: '60', source: 'outdoor', key })}`)).json();
  if (meta.status !== 'OK' || !meta.location) return null;
  const heading = Math.round(bearing({ lat: meta.location.lat, lng: meta.location.lng }, { lat, lng }));
  const res = await fetch(`https://maps.googleapis.com/maps/api/streetview?${new URLSearchParams({
    size: '640x640', location: `${meta.location.lat},${meta.location.lng}`, heading: String(heading), pitch: '6', fov: '90', source: 'outdoor', return_error_codes: 'true', key,
  })}`);
  if (!res.ok) return null;
  return { bytes: new Uint8Array(await res.arrayBuffer()), mime: res.headers.get('content-type') ?? 'image/jpeg' };
}

/** A top-down picture of the place, for the landscape when there is no street picture. */
async function satellitePicture(lat: number, lng: number): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const key = Deno.env.get('STREETVIEW_API_KEY');
  if (!key) return null;
  try {
    const res = await fetch(`https://maps.googleapis.com/maps/api/staticmap?${new URLSearchParams({ center: `${lat},${lng}`, zoom: '19', size: '640x640', maptype: 'satellite', key })}`);
    if (!res.ok) return null;
    const mime = res.headers.get('content-type') ?? '';
    if (!mime.startsWith('image/')) return null;
    return { bytes: new Uint8Array(await res.arrayBuffer()), mime };
  } catch { return null; }
}

/** Is the property in the middle of this street picture hidden behind Google's privacy blur? (If the check cannot be made, it is not.) */
async function looksBlurred(picture: { bytes: Uint8Array; mime: string }): Promise<boolean> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return false;
  const model = Deno.env.get('GEMINI_TEXT_MODEL') ?? 'gemini-flash-latest';
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'This is a Google Street View picture looking at one address. Is the main house or building in the middle of the picture hidden behind a privacy blur (a smeared, pixelated or mosaic patch where the property is), as opposed to being merely far away, small, or partly behind trees? Answer with exactly one word: BLURRED or CLEAR.' }, { inline_data: { mime_type: picture.mime, data: toBase64(picture.bytes) } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 200, thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (!res.ok) return false;
    const body = await res.json();
    const text = String(body.candidates?.[0]?.content?.parts?.[0]?.text ?? '').toUpperCase();
    return text.includes('BLURRED');
  } catch { return false; }
}

/** The aftermath alone: a crater or a heap of burnt rubble on the landscape of the picture (a street picture, or an aerial one, or none at all). */
async function generateRubble(picture: { bytes: Uint8Array; mime: string } | null, aerial: boolean, name: string, seed: string, flooded = false, irradiated = false): Promise<Uint8Array> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new Error('image generation is not set up');
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3-pro-image';
  const parts: unknown[] = [{ text: rubblePrompt(name, seed, aerial, flooded, irradiated) }];
  if (picture) parts.push({ inline_data: { mime_type: picture.mime, data: toBase64(picture.bytes) } });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }),
  });
  if (!res.ok) throw await imageModelError(res);
  const body = await res.json();
  const part = (body.candidates?.[0]?.content?.parts ?? []).find((p: any) => p.inlineData?.data || p.inline_data?.data);
  const b64: string | undefined = part?.inlineData?.data ?? part?.inline_data?.data;
  if (!b64) throw new Error('the image model returned no image');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function generate(picture: { bytes: Uint8Array; mime: string }, kind: string, name: string, vaultNumber?: string, flooded = false, irradiated = false, strict = false): Promise<Uint8Array> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new Error('image generation is not set up');
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3-pro-image';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: streetPrompt(kind, name, vaultNumber, flooded, irradiated, strict) }, { inline_data: { mime_type: picture.mime, data: toBase64(picture.bytes) } }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    }),
  });
  if (!res.ok) throw await imageModelError(res);
  const body = await res.json();
  const part = (body.candidates?.[0]?.content?.parts ?? []).find((p: any) => p.inlineData?.data || p.inline_data?.data);
  const b64: string | undefined = part?.inlineData?.data ?? part?.inline_data?.data;
  if (!b64) throw new Error('the image model returned no image');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** A street address without its unit (Apt 4B, #12, Suite 3): the building. The part after the street line (city, state, zip) is kept. */
function buildingKey(address: string): string {
  const parts = address.split(',').map((p) => p.trim());
  const unit = /^(apt\.?|apartment|unit|suite|ste\.?|#|no\.?|bldg\.?|room|rm\.?)\s*[\w-]+$/i;
  const line = (parts[0] ?? '').toLowerCase().replace(/\s+(#|apt\.?|apartment|unit|suite|ste\.?|no\.?|bldg\.?|room|rm\.?)\s*[\w-]+$/i, '').replace(/\s+#[\w-]+$/, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const rest = parts.slice(1).filter((p) => !unit.test(p)).join(' ').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return `${line}|${rest}`;
}

/** The render of the same building already made for another unit of it (an apartment complex is one picture, whatever the apartment number): a finished render within about 40 metres with the same street address once the unit is left off. */
// deno-lint-ignore no-explicit-any
async function findTwin(db: any, details: { address: string; lat: number; lng: number }): Promise<any | null> {
  const dLat = 0.00036, dLng = 0.00036 / Math.max(0.2, Math.cos((details.lat * Math.PI) / 180));
  const { data } = await db.from('address_renders').select('place_id,name,address,lat,lng,kind,metro_id,storage_path,rubble,status')
    .eq('status', 'ready').gte('lat', details.lat - dLat).lte('lat', details.lat + dLat).gte('lng', details.lng - dLng).lte('lng', details.lng + dLng).limit(60);
  const key = buildingKey(details.address);
  // deno-lint-ignore no-explicit-any
  return (data ?? []).find((r: any) => r.storage_path && buildingKey(String(r.address ?? '')) === key) ?? null;
}

/** The picture of a home as everyone else sees it: the building as it would be rendered for anybody (no vault), kept as the address's shared render. Made once; if the address already has a render nothing is changed. */
// deno-lint-ignore no-explicit-any
async function publishBase(db: any, user: string, details: { name: string; address: string; lat: number; lng: number }, googleId: string, png: Uint8Array, metro: string | null): Promise<void> {
  try {
    const { data: there } = await db.from('address_renders').select('place_id,status,storage_path').eq('place_id', googleId).maybeSingle();
    if (there && there.status === 'ready' && there.storage_path) return;
    const path = `address/${googleId}.png`;
    const up = await db.storage.from('renders').upload(path, png, { contentType: 'image/png', upsert: true });
    if (up.error) return;
    await db.storage.from('public-renders').upload(path, png, { contentType: 'image/png', upsert: true }).catch(() => null);
    const now = new Date().toISOString();
    await db.from('address_renders').upsert({ place_id: googleId, name: details.name, address: details.address, lat: details.lat, lng: details.lng, kind: 'house', metro_id: metro, status: 'ready', started_at: now, created_at: now, storage_path: path, created_by: user }, { onConflict: 'place_id' });
  } catch (e) { console.error('home base publish failed', e instanceof Error ? e.message : e); }
}

/** The owner's own picture: the same building render, with their vault door put into it (their number on its face). Everything else in the picture stays exactly as it is. */
async function addVault(base: Uint8Array, number: string): Promise<Uint8Array> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new Error('image generation is not set up');
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3-pro-image';
  const prompt = 'This is a post-apocalyptic render of a ruined building. Edit it into the SAME picture with ONE addition: this building is the entrance to a vault, so put a massive round steel vault door into the scene, where it fits the ruin best: if the building is a house or a low ruin, the door sits flat in the ground among the rubble in a broken concrete hatch; if it is a tall block, the door stands upright in a reinforced concrete frame at the base of the wall. The door is a thick gear-toothed disc with ONE solid, unbroken round face (no seam or split down the middle, no hinges: it is NOT a hinged or barn-style door), thick bolts around the rim, worn yellow and blue paint, with the number ' + number + ' painted in large, crisp, legible white numerals on its face. It never swings open on hinges: it is sealed shut in its frame, or, if open, drawn like a manhole cover partly slid off. Change NOTHING else: the building, the rubble, the road, the sky, the light, the camera angle and every other detail stay exactly as they are. The number ' + number + ' is the only text allowed in the picture.';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/png', data: toBase64(base) } }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }),
  });
  if (!res.ok) throw await imageModelError(res);
  const body = await res.json();
  // deno-lint-ignore no-explicit-any
  const part = (body.candidates?.[0]?.content?.parts ?? []).find((p: any) => p.inlineData?.data || p.inline_data?.data);
  const b64: string | undefined = part?.inlineData?.data ?? part?.inline_data?.data;
  if (!b64) throw new Error('the image model returned no image');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** The finished home picture (with its vault door) of ANOTHER resident of the same building, when there is one: a person at the same address or at another unit of it (same street address once the
 *  unit is left off, within about 40 metres). The picture is only ever used to put a different number on the same door, so everyone in a building gets the same picture. */
// deno-lint-ignore no-explicit-any
async function findDonorPicture(db: any, user: string, googleId: string, details: { address: string; lat: number; lng: number }): Promise<Uint8Array | null> {
  try {
    const dLat = 0.00036, dLng = 0.00036 / Math.max(0.2, Math.cos((details.lat * Math.PI) / 180));
    const { data: homes } = await db.from('user_home').select('user_id,place_id,address,vault_number')
      .gte('lat', details.lat - dLat).lte('lat', details.lat + dLat).gte('lng', details.lng - dLng).lte('lng', details.lng + dLng).neq('user_id', user).limit(80);
    const key = buildingKey(details.address);
    // deno-lint-ignore no-explicit-any
    const same = (homes ?? []).filter((h: any) => h.vault_number !== null && h.vault_number !== undefined && (h.place_id === googleId || buildingKey(String(h.address ?? '')) === key));
    for (const h of same.slice(0, 12)) {
      const { data: pic } = await db.from('home_renders').select('status,storage_path,vault_number').eq('user_id', h.user_id).eq('google_id', h.place_id).maybeSingle();
      if (pic?.status !== 'ready' || !pic.storage_path || pic.vault_number !== h.vault_number) continue;
      const dl = await db.storage.from('renders').download(pic.storage_path as string);
      if (!dl.error && dl.data) return new Uint8Array(await dl.data.arrayBuffer());
    }
  } catch (e) { console.error('donor search failed', e instanceof Error ? e.message : e); }
  return null;
}

// Their own home, blown up with their vault door in it: kept per person (the number on the door is theirs), 4 credits, charged first and refunded on failure.
// Only the home they saved (and its vault number) can be rendered this way: both come from their account, never from the browser.
// deno-lint-ignore no-explicit-any
async function homeFlow(req: Request, db: any, user: string, googleId: string, checkOnly: boolean, flooded: boolean, irradiated: boolean, metro: string | null): Promise<Response> {
  const { data: home } = await db.from('user_home').select('place_id,vault_number,address,lat,lng,preplotted_id').eq('user_id', user).maybeSingle();
  if (!home || home.place_id !== googleId || home.vault_number === null || home.vault_number === undefined) return reply(req, { error: 'bad_place' }, 400);
  const number = home.vault_number as number;
  const unlockKey = `vault:${googleId}:${number}`;
  // one picture for each home address the person has had (so going back to an old one finds it), never shared: the number on the door is theirs
  const { data: existing } = await db.from('home_renders').select('*').eq('user_id', user).eq('google_id', googleId).maybeSingle();
  const mine = existing && existing.google_id === googleId && existing.vault_number === number ? existing : null;
  const ready = mine?.status === 'ready' && !!mine.storage_path;
  if (checkOnly) return reply(req, { exists: ready, owned: ready });
  const signed = async (path: string) => {
    const s = await db.storage.from('renders').createSignedUrl(path, 3600);
    return s.error || !s.data ? null : (s.data.signedUrl as string);
  };
  if (ready) {
    // the picture is theirs already: make sure the unlock is on record too (clearing the home and the app both look for it), without charging anything
    await db.from('unlocks').upsert({ user_id: user, place_id: unlockKey }, { onConflict: 'user_id,place_id', ignoreDuplicates: true });
    const url = await signed(mine.storage_path as string);
    // (with the real photo the picture was made from, when one is kept for this address: the 'before' of the reveal, instead of Street View)
    return url ? reply(req, { status: 'ready', url, charged: false, ...(await sourceOf(db, googleId)) }) : reply(req, { error: 'server' }, 500);
  }
  if (mine?.status === 'generating' && Date.now() - new Date(mine.started_at as string).getTime() < STALE_AFTER_MS) return reply(req, { status: 'working' });

  const { data: spent, error: spendError } = await db.rpc('unlock_personal', { p_user: user, p_place: unlockKey, p_cost: COST });
  if (spendError) return reply(req, { error: 'server' }, 500);
  if (spent === 'no_credits') return reply(req, { error: 'no_credits' }, 402);
  const giveBack = async () => { if (spent === 'spent') await db.rpc('refund_personal', { p_user: user, p_place: unlockKey, p_cost: COST }); };
  try {
    let details;
    try { details = await placeDetails(googleId); } catch { await giveBack(); return reply(req, { error: 'server' }, 500); }
    if (!details) { await giveBack(); return reply(req, { error: 'unknown_place' }, 404); }
    const cap = dailyRenderCap();
    const since = new Date(); since.setUTCHours(0, 0, 0, 0);
    const counts = await Promise.all(['renders', 'address_renders', 'home_renders', 'vacation_vault'].map((t) => db.from(t).select('*', { count: 'exact', head: true }).gte('started_at', since.toISOString())));
    if (counts.reduce((n: number, c: { count: number | null }) => n + (c.count ?? 0), 0) >= cap) { await giveBack(); return reply(req, { error: 'busy', resetsAt: nextRenderReset() }, 503); }
    const row = { user_id: user, google_id: googleId, vault_number: number, status: 'generating', storage_path: null, started_at: new Date().toISOString() };
    const claim = existing
      ? await db.from('home_renders').update(row).eq('user_id', user).eq('google_id', googleId).eq('started_at', existing.started_at).select()
      : await db.from('home_renders').insert(row).select();
    if (claim.error || !claim.data || claim.data.length === 0) { await giveBack(); return reply(req, { status: 'working' }); }
    // 1. the building as anybody sees it, with no vault: the address's shared render if there already is one (then nothing new is drawn of the building), otherwise made now from a free photo of
    // the place or from Street View, and kept as the shared render
    let base: Uint8Array | null = null;
    // a home that is one of the pre-plotted places: the building's own render is the plain picture (the owner's copy is that same render with the vault door added)
    if (home.preplotted_id) {
      const { data: pre } = await db.from('renders').select('status,storage_path').eq('place_id', home.preplotted_id).maybeSingle();
      if (pre?.status === 'ready' && pre.storage_path) {
        const dl = await db.storage.from('renders').download(pre.storage_path as string);
        if (!dl.error && dl.data) base = new Uint8Array(await dl.data.arrayBuffer());
      }
    }
    const { data: shared } = await db.from('address_renders').select('status,storage_path').eq('place_id', googleId).maybeSingle();
    if (!base && shared?.status === 'ready' && shared.storage_path) {
      const dl = await db.storage.from('renders').download(shared.storage_path as string);
      if (!dl.error && dl.data) base = new Uint8Array(await dl.data.arrayBuffer());
    }
    if (!base) {
      const free = await freePhotoOf(details.name, details.address, details.lat, details.lng);
      const picture = free ?? await streetPicture(details.lat, details.lng);
      if (!picture) {
        await db.from('home_renders').delete().eq('user_id', user).eq('google_id', googleId);
        await giveBack();
        return reply(req, { error: 'no_streetview' }, 404);
      }
      base = await generate(picture, 'house', details.name, undefined, flooded, irradiated);
      await publishBase(db, user, details, googleId, base, metro);
    }
    // 2. the owner's own picture: that same render with their vault in it
    const digits = String(number).padStart(4, '0');
    // another resident of this building already has the picture with the door: the same picture, with this person's number put on the door on the pixels (nothing is drawn by an image model,
    // so it costs the server next to nothing; the person still pays the same 4 credits). If there is none, or the number cannot be put on cleanly, the vault is drawn in as before.
    let png: Uint8Array | null = null;
    const donor = await findDonorPicture(db, user, googleId, details);
    if (donor) {
      const swapped = await swapOnPixels(donor, digits);
      if (swapped && (await doorReads(swapped, digits))) png = swapped;
    }
    if (!png) png = await addVault(base, digits);
    const path = `home/${user}/${googleId}.png`;
    const up = await db.storage.from('renders').upload(path, png, { contentType: 'image/png', upsert: true });
    if (up.error) throw new Error('could not store the image');
    await db.from('home_renders').update({ status: 'ready', storage_path: path, created_at: new Date().toISOString() }).eq('user_id', user).eq('google_id', googleId);
    const url = await signed(path);
    if (!url) throw new Error('no link');
    return reply(req, { status: 'ready', url, charged: spent === 'spent', ...(await sourceOf(db, googleId)) });
  } catch (e) {
    await db.from('home_renders').update({ status: 'failed' }).eq('user_id', user).eq('google_id', googleId);
    await giveBack();
    console.error('home render failed', googleId, e instanceof Error ? e.message : e);
    if (isOutOfCredits(e)) return reply(req, { error: 'unavailable' }, 503);
    return reply(req, { error: 'failed' }, 502);
  }
}

/** Who paid for the shared render of an address the first time, and when (their callsign when they are on the leaderboard). Never for a home: that would say where a callsign lives. */
// deno-lint-ignore no-explicit-any
async function discoveredOf(db: any, googleId: string): Promise<{ by: string | null; at: string } | null> {
  const { data: r } = await db.from('address_renders').select('created_by,created_at').eq('place_id', googleId).maybeSingle();
  if (!r?.created_by) return null;
  const { data: h } = await db.from('user_home').select('place_id').eq('user_id', r.created_by).maybeSingle();
  if (h?.place_id === googleId) return null;
  const { data: n } = await db.from('leaderboard_names').select('callsign').eq('user_id', r.created_by).maybeSingle();
  return { by: (n?.callsign as string | undefined) ?? null, at: r.created_at as string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);

  const body = (await req.json().catch(() => ({}))) as { action?: string; placeId?: string; kind?: string; metroId?: string; home?: boolean; flooded?: boolean; irradiated?: boolean };
  if (!body.placeId || !/^me:[A-Za-z0-9_-]{10,200}$/.test(body.placeId)) return reply(req, { error: 'bad_place' }, 400);
  const placeId = body.placeId;
  const googleId = placeId.slice(3);
  const db = serviceClient();
  if (body.home === true) return homeFlow(req, db, user, googleId, body.action === 'check', body.flooded === true, body.irradiated === true, /^[a-z0-9-]{3,80}$/.test(String(body.metroId ?? '')) ? String(body.metroId) : null);

  const { data: existing } = await db.from('address_renders').select('*').eq('place_id', googleId).maybeSingle();
  const { data: unlocked } = await db.from('unlocks').select('place_id').eq('user_id', user).eq('place_id', placeId).maybeSingle();
  let owned = !!unlocked;
  if (!owned && existing?.metro_id) {
    const { data: wholeMetro } = await db.from('metro_unlocks').select('metro_id').eq('user_id', user).eq('metro_id', existing.metro_id as string).maybeSingle();
    owned = !!wholeMetro;
  }
  const ready = existing?.status === 'ready' && !!existing.storage_path;

  if (body.action === 'check') return reply(req, { exists: ready, owned: ready && owned, rubble: ready && existing?.rubble === true });

  const signed = async (path: string) => {
    const s = await db.storage.from('renders').createSignedUrl(path, 3600);
    return s.error || !s.data ? null : s.data.signedUrl;
  };

  // the render exists already (someone made it): they only pay to unlock it
  if (ready) {
    let charged = false;
    if (!owned) {
      const price = existing!.rubble === true ? RUBBLE_COST : COST;
      const { data: spent, error } = await db.rpc('unlock_personal', { p_user: user, p_place: placeId, p_cost: price });
      if (error) return reply(req, { error: 'server' }, 500);
      if (spent === 'no_credits') return reply(req, { error: 'no_credits' }, 402);
      charged = spent === 'spent';
    }
    // opened through a bought atlas: it costs nothing, and from now on it is theirs (it is kept, so it shows in their gallery)
    if (owned && !unlocked) await db.from('unlocks').upsert({ user_id: user, place_id: placeId }, { onConflict: 'user_id,place_id', ignoreDuplicates: true });
    const url = await signed(existing!.storage_path as string);
    if (!url) {
      if (charged) await db.rpc('refund_personal', { p_user: user, p_place: placeId, p_cost: existing!.rubble === true ? RUBBLE_COST : COST });
      return reply(req, { error: 'server' }, 500);
    }
    return reply(req, { status: 'ready', url, charged, discovered: await discoveredOf(db, googleId), ...(existing!.rubble === true ? { rubble: true } : {}), ...(await sourceOf(db, googleId)) });
  }

  if (existing?.status === 'generating' && Date.now() - new Date(existing.started_at as string).getTime() < STALE_AFTER_MS) return reply(req, { status: 'working' });

  // nobody has made it yet: what the place is comes from Google (asked for once the credits are taken), not from the browser
  // one person cannot start more than this many new renders an hour
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count: recent } = await db.from('address_renders').select('place_id', { count: 'exact', head: true }).eq('created_by', user).gte('started_at', hourAgo);
  if ((recent ?? 0) >= 30) return reply(req, { error: 'too_many' }, 429);
  const kind = KINDS.includes(String(body.kind)) ? String(body.kind) : 'house';
  const metro = /^[a-z0-9-]{3,80}$/.test(String(body.metroId ?? '')) ? String(body.metroId) : null;

  // 1. the credits, before anything else is asked of Google
  const { data: spent, error: spendError } = await db.rpc('unlock_personal', { p_user: user, p_place: placeId, p_cost: COST });
  if (spendError) return reply(req, { error: 'server' }, 500);
  if (spent === 'no_credits') return reply(req, { error: 'no_credits' }, 402);
  const giveBack = async () => { await db.rpc('refund_personal', { p_user: user, p_place: placeId, p_cost: COST }); };

  try {
    let details;
    try { details = await placeDetails(googleId); } catch { await giveBack(); return reply(req, { error: 'server' }, 500); }
    if (!details) { await giveBack(); return reply(req, { error: 'unknown_place' }, 404); }
    // an apartment (or any unit) in a building that has been rendered already is that picture: no new render, just the same one kept for this address too
    const twin = await findTwin(db, details);
    if (twin) {
      const t = new Date().toISOString();
      const alias = { place_id: googleId, name: details.name, address: details.address, lat: details.lat, lng: details.lng, kind: twin.kind ?? kind, metro_id: twin.metro_id ?? metro, status: 'ready', started_at: t, created_at: t, storage_path: twin.storage_path, created_by: user, rubble: twin.rubble === true };
      const saved = await db.from('address_renders').upsert(alias, { onConflict: 'place_id' });
      if (!saved.error) {
        const sharedUrl = await signed(twin.storage_path as string);
        if (sharedUrl) {
          if (twin.rubble === true && spent === 'spent') await db.rpc('part_refund_personal', { p_user: user, p_place: placeId, p_refund: COST - RUBBLE_COST });
          return reply(req, { status: 'ready', url: sharedUrl, charged: spent === 'spent', ...(await sourceOf(db, String(twin.place_id))), ...(twin.rubble === true ? { rubble: true, refunded: COST - RUBBLE_COST } : {}) });
        }
      }
    }
    // a daily cap on new renders (shared with the landmark ones), so one bad day cannot run up a bill
    const cap = dailyRenderCap();
    const since = new Date(); since.setUTCHours(0, 0, 0, 0);
    const [a, b] = await Promise.all([
      db.from('renders').select('place_id', { count: 'exact', head: true }).gte('started_at', since.toISOString()),
      db.from('address_renders').select('place_id', { count: 'exact', head: true }).gte('started_at', since.toISOString()),
    ]);
    if ((a.count ?? 0) + (b.count ?? 0) >= cap) { await giveBack(); return reply(req, { error: 'busy', resetsAt: nextRenderReset() }, 503); }

    const now = new Date().toISOString();
    const row = { name: details.name, address: details.address, lat: details.lat, lng: details.lng, kind, metro_id: metro, status: 'generating', started_at: now, created_by: user };
    const claim = existing
      ? await db.from('address_renders').update(row).eq('place_id', googleId).eq('started_at', existing.started_at).select()
      : await db.from('address_renders').insert({ place_id: googleId, ...row }).select();
    if (claim.error || !claim.data || claim.data.length === 0) { await giveBack(); return reply(req, { status: 'working' }); }

    // 2. a free photograph of a named place first (the same sources as the pre-plotted places), and only then Street View
    const free = await freePhotoOf(details.name, details.address, details.lat, details.lng);
    const picture = free ?? await streetPicture(details.lat, details.lng);
    // no street picture at all, or the property is blurred out: no pre-war footage, only the aftermath (a crater or a heap of burnt rubble on the landscape)
    const blurred = !free && !!picture && await looksBlurred(picture);
    const rubble = !picture || blurred;
    const png = rubble
      ? await generateRubble(picture ?? await satellitePicture(details.lat, details.lng), !picture, details.name, googleId.slice(-8), body.flooded === true, body.irradiated === true)
      : await (async () => {
        const pic = picture as { bytes: Uint8Array; mime: string };
        const first = await generate(pic, kind, details.name, undefined, body.flooded === true, body.irradiated === true);
        if (await keepsBuilding(pic, first)) return first;
        try { return await generate(pic, kind, details.name, undefined, body.flooded === true, body.irradiated === true, true); } catch { return first; }
      })();
    const path = `address/${googleId}.png`;
    const up = await db.storage.from('renders').upload(path, png, { contentType: 'image/png', upsert: true });
    if (up.error) throw new Error('could not store the image');
    // a shared address render is part of the public atlas: a copy goes where its page can show it
    await db.storage.from('public-renders').upload(path, png, { contentType: 'image/png', upsert: true }).catch(() => null);
    // the picture is kept first (status and path); the rubble mark goes in on its own, so a table without that column can never leave a finished picture marked as still being made
    const kept = await db.from('address_renders').update({ status: 'ready', storage_path: path, created_at: new Date().toISOString() }).eq('place_id', googleId);
    if (kept.error) throw new Error('could not record the image: ' + kept.error.message);
    if (rubble) await db.from('address_renders').update({ rubble: true }).eq('place_id', googleId);
    const url = await signed(path);
    if (!url) throw new Error('no link');
    // the rubble is a lesser picture: three of the four credits (300 caps) go back, one stays for the making
    if (rubble && spent === 'spent') await db.rpc('part_refund_personal', { p_user: user, p_place: placeId, p_refund: COST - RUBBLE_COST });
    if (free && !rubble) await keepSource(db, googleId, free);
    return reply(req, { status: 'ready', url, charged: spent === 'spent', discovered: await discoveredOf(db, googleId), ...(rubble ? { rubble: true, refunded: COST - RUBBLE_COST } : {}), ...(free && !rubble ? { before: (await sourceOf(db, googleId)).before, credit: free.credit } : {}) });
  } catch (e) {
    await db.from('address_renders').update({ status: 'failed' }).eq('place_id', googleId);
    await giveBack();
    console.error('street snapshot failed', placeId, e instanceof Error ? e.message : e);
    if (isOutOfCredits(e)) return reply(req, { error: 'unavailable' }, 503);
    return reply(req, { error: 'failed' }, 502);
  }
});
