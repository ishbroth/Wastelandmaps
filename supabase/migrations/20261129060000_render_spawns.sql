-- The spawn tags of a render: where the enemies come from in its picture, looked for once (see _shared/spawnVision.ts).
alter table public.renders add column if not exists spawns jsonb;
