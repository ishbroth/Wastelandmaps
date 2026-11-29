// The spawn tags of a place's render: where the enemies come from in its picture and how big a person looks there. Made once (a vision model looks at the picture) and kept on
// the render's row; asked for by the fighting game when a raid begins. Answers { spawns: null } when there is no render or no look could be made: the game then looks at the pixels itself.
import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { tagSpawns } from '../_shared/spawnVision.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  if (!(await callerId(req))) return reply(req, { error: 'sign_in' }, 401);
  const { placeId } = (await req.json().catch(() => ({}))) as { placeId?: string };
  if (typeof placeId !== 'string' || placeId.length < 3 || placeId.length > 200 || /[\r\n]/.test(placeId)) return reply(req, { error: 'bad_place' }, 400);
  const db = serviceClient();
  const { data: row } = await db.from('renders').select('status,storage_path,spawns').eq('place_id', placeId).maybeSingle();
  if (!row || row.status !== 'ready' || !row.storage_path) return reply(req, { spawns: null });
  if (row.spawns) return reply(req, { spawns: row.spawns });
  try {
    const dl = await db.storage.from('renders').download(row.storage_path as string);
    if (dl.error || !dl.data) return reply(req, { spawns: null });
    const spawns = await tagSpawns(new Uint8Array(await dl.data.arrayBuffer()), 'a post-apocalyptic wasteland scene from a Fallout-style game');
    if (spawns) await db.from('renders').update({ spawns }).eq('place_id', placeId);
    return reply(req, { spawns });
  } catch { return reply(req, { spawns: null }); }
});
