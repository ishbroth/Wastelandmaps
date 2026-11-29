// Tags a finished render with where the enemies come from: a small, cheap vision model looks at the picture once, when it is made, and says where the open walkable ground
// is, where the horizon lies, where the doorways and gaps are, and how tall a grown person looks on that ground. The fight reads these tags when it begins (and falls back to
// looking at the pixels itself when a render has none). If the look cannot be made (no key, the service is down, an answer that makes no sense) nothing is stored and nothing is blocked.

const toBase64 = (bytes: Uint8Array): string => { let t = ''; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(t); };

export interface SpawnTags {
  /** Where the ground meets the far sky or the end of the view, 0 (top) to 1 (bottom). */
  horizon: number;
  /** Spots of open, walkable ground an enemy may step out of (doorways, alleys, paths, gaps behind rubble), best first. */
  points: { u: number; v: number }[];
  /** Spots at the left or right edge where the ground runs out of sight. */
  edges: { u: number; v: number }[];
  /** Spots high on a building or ruin where something could climb down. */
  high: { u: number; v: number }[];
  /** A grown person standing on the ground at height v looks h tall (as a share of the picture's height). */
  person: { v: number; h: number };
}

const clamp = (n: unknown, lo: number, hi: number): number | null => { const x = typeof n === 'number' ? n : Number.NaN; return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : null; };
const spots = (list: unknown, vLo: number, max: number): { u: number; v: number }[] => (Array.isArray(list) ? list : []).map((p) => ({ u: clamp((p as { u?: unknown })?.u, 0.02, 0.98), v: clamp((p as { v?: unknown })?.v, vLo, 0.98) })).filter((p): p is { u: number; v: number } => p.u !== null && p.v !== null).slice(0, max);

/** The tags for a render, or null when it could not be looked at. `setting` says what sort of picture it is ("a fantasy city", "a ruined wasteland"). */
export async function tagSpawns(render: Uint8Array, setting: string): Promise<SpawnTags | null> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return null;
  const model = Deno.env.get('GEMINI_TEXT_MODEL') ?? 'gemini-flash-latest';
  const ask = `This picture is ${setting}. A fighting game is played on it: enemies step out of the picture and walk toward the viewer along the ground. Look at it as a level designer and answer with JSON only: {"horizon": number, "points": [{"u": number, "v": number}], "edges": [{"u": number, "v": number}], "high": [{"u": number, "v": number}], "person": {"v": number, "h": number}}. All numbers are shares of the picture: u from 0 (left) to 1 (right), v from 0 (top) to 1 (bottom). "horizon": the height where the walkable ground ends in the distance. "points": 8 spots of OPEN GROUND (street, path, clearing, floor, shore: never water, sky, walls or the tops of things) from which an enemy could plausibly appear: doorways and gateways where they meet the ground, alley mouths, gaps between buildings, behind rubble, the far end of a street; mix distances (some far near the horizon, some midway, one or two near the bottom) and spread them across the picture; best first. "edges": 0 to 3 spots at the far left or far right (u under 0.08 or over 0.92) where ground runs out of sight. "high": 0 to 2 spots on a roof, ledge or ruin high above the ground where something could climb down. "person": how tall a grown person standing on the ground at height "v" (pick the lower third of the picture, around 0.85) would look in this picture's perspective, "h" as a share of the picture's height (a person right at the bottom of a close street view may be 0.3; in a wide view of a city from far off, 0.03).`;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: ask }, { inline_data: { mime_type: 'image/png', data: toBase64(render) } }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 900, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (!res.ok) return null;
    const body = await res.json();
    const raw = String(body.candidates?.[0]?.content?.parts?.[0]?.text ?? '').replace(/^```json|```$/g, '').trim();
    const d = JSON.parse(raw) as Record<string, unknown>;
    const horizon = clamp(d.horizon, 0.15, 0.95);
    const points = spots(d.points, (horizon ?? 0.3) - 0.02, 10);
    const pv = clamp((d.person as { v?: unknown } | undefined)?.v, 0.3, 0.98), ph = clamp((d.person as { h?: unknown } | undefined)?.h, 0.015, 0.45);
    if (horizon === null || points.length < 4 || pv === null || ph === null) return null;
    return { horizon, points, edges: spots(d.edges, horizon, 3), high: spots(d.high, 0.05, 2), person: { v: pv, h: ph } };
  } catch { return null; }
}
