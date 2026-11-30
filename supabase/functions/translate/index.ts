// Translates the words of the app into the language of the person's phone, once for everyone: a text is translated by a small, cheap model the first time anyone in that language reads it, and is
// kept (by a hash of the language and the text) so nobody pays for it again. Numbers are lifted out by the app before it asks (a countdown is one text, not a thousand), so only the app's own
// words come here, never a person's address, name or email (the app leaves those out).
//
// POST { lang: 'es', texts: ['...', ...] }  ->  { texts: ['...', ...] }   (the same texts back where a translation could not be made)
// Secrets: GEMINI_API_KEY.  Optional: GEMINI_TRANSLATE_MODEL (default gemini-flash-lite-latest), DAILY_TRANSLATE_CAP (new translations a day, default 30000).
// Deploy: supabase functions deploy translate

import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';

const LANGS: Record<string, string> = { es: 'Spanish', pt: 'Portuguese', fr: 'French', de: 'German', ja: 'Japanese', el: 'Greek', it: 'Italian', nl: 'Dutch', sv: 'Swedish', no: 'Norwegian (Bokmål)', da: 'Danish', pl: 'Polish', ru: 'Russian', ar: 'Arabic' };
const sha = async (s: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const { lang, texts } = (await req.json().catch(() => ({}))) as { lang?: string; texts?: unknown };
  if (!lang || !LANGS[lang] || !Array.isArray(texts) || texts.length === 0 || texts.length > 40) return reply(req, { error: 'bad_request' }, 400);
  const list = texts.map((t) => (typeof t === 'string' ? t.slice(0, 700) : ''));
  const db = serviceClient();
  const keys = await Promise.all(list.map((t) => sha(`${lang}\n${t}`)));
  const { data: have } = await db.from('translations').select('hash,text').in('hash', keys);
  const known = new Map<string, string>(((have ?? []) as { hash: string; text: string }[]).map((r) => [r.hash, r.text]));
  const out = list.map((t, i) => known.get(keys[i]) ?? '');
  const need = list.map((t, i) => (out[i] || !/\p{L}/u.test(t) ? -1 : i)).filter((i) => i >= 0);
  if (need.length > 0) {
    const key = Deno.env.get('GEMINI_API_KEY');
    // the day's cap on new translations, so one bad day cannot run up a bill
    const since = new Date(); since.setUTCHours(0, 0, 0, 0);
    const { count } = await db.from('translations').select('hash', { count: 'exact', head: true }).gte('created_at', since.toISOString());
    if (key && (count ?? 0) < Number(Deno.env.get('DAILY_TRANSLATE_CAP') ?? '30000')) {
      const model = Deno.env.get('GEMINI_TRANSLATE_MODEL') ?? 'gemini-flash-lite-latest';
      const prompt = `Translate each string of the JSON array below into ${LANGS[lang]}. These are words from a post-apocalyptic map game in the spirit of Fallout: keep that dry, retro tone. Keep unchanged: proper names (places, people, brands), invented names, the game's currency "caps", numbers and every token written [#] (each [#] stands for a number that is put back later, keep the same number of them). Keep ALL-CAPS text in capitals when the language has capitals. Keep punctuation and symbols. Return ONLY a JSON array of strings, the same length and the same order, nothing else.\n\n${JSON.stringify(need.map((i) => list[i]))}`;
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } }),
        });
        if (res.ok) {
          const body = await res.json();
          const text = String(body.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '').replace(/^```json\s*|```\s*$/g, '');
          const arr = JSON.parse(text) as unknown;
          if (Array.isArray(arr) && arr.length === need.length) {
            const rows: { hash: string; lang: string; source: string; text: string }[] = [];
            need.forEach((i, k) => {
              const tr = typeof arr[k] === 'string' ? (arr[k] as string) : '';
              // the number tokens must come back as many as they went
              const n = (s: string) => (s.match(/\[#\]/g) ?? []).length;
              if (tr && n(tr) === n(list[i])) { out[i] = tr; rows.push({ hash: keys[i], lang, source: list[i], text: tr }); }
            });
            if (rows.length) await db.from('translations').upsert(rows, { onConflict: 'hash', ignoreDuplicates: true });
          }
        }
      } catch (e) { console.error('translate failed', e instanceof Error ? e.message : e); }
    }
  }
  return reply(req, { texts: list.map((t, i) => out[i] || t) });
});
