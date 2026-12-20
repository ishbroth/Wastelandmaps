-- Linking WastelandMaps with ElderMaps (see docs/app-link.md).
--   discoveries.linked        a place counted as discovered because the other game had it: it lets loot be paid, but carries NO XP (points = 0) until the place is glimpsed and cleared here
--   partner_links             which account in the other game this account is linked to (one row per account)
--   link_found(...)           records places carried over from the other game (found and discovered, no XP); each place counts once
--   claim_linked_xp(...)      pays the held-back discovery XP for a linked place, the first time it is cleared

alter table public.discoveries add column if not exists linked boolean not null default false;

create table if not exists public.partner_links (
  user_id uuid primary key references auth.users (id) on delete cascade,
  partner text not null default 'eldermaps',
  partner_user_id uuid not null,
  linked_at timestamptz not null default now(),
  last_pull_at timestamptz
);
alter table public.partner_links enable row level security;
drop policy if exists "partner links: read own" on public.partner_links;
create policy "partner links: read own" on public.partner_links for select using (auth.uid() = user_id);

-- p_rows: [{ place_id, name, old_name, lat, lng }, ...]
create or replace function public.link_found(p_user uuid, p_rows jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare r jsonb; n integer := 0; ins integer;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into found_places (user_id, place_id, name, old_name, metro_id, lat, lng)
      values (p_user, r ->> 'place_id', coalesce(r ->> 'name', r ->> 'place_id'), r ->> 'old_name', r ->> 'metro_id', (r ->> 'lat')::double precision, (r ->> 'lng')::double precision)
      on conflict (user_id, place_id) do nothing;
    insert into discoveries (user_id, place_id, points, linked) values (p_user, r ->> 'place_id', 0, true) on conflict do nothing;
    get diagnostics ins = row_count; n := n + ins;
  end loop;
  return n;
end $$;
revoke all on function public.link_found(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.link_found(uuid, jsonb) to service_role;

-- the first clear of a linked place pays its discovery XP (the points the place is worth) and ends its linked state
create or replace function public.claim_linked_xp(p_user uuid, p_place text, p_points integer) returns integer
language plpgsql security definer set search_path = public as $$
declare done integer;
begin
  update discoveries set points = greatest(p_points, 0), linked = false where user_id = p_user and place_id = p_place and linked and points = 0;
  get diagnostics done = row_count;
  return case when done > 0 then greatest(p_points, 0) else 0 end;
end $$;
revoke all on function public.claim_linked_xp(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_linked_xp(uuid, text, integer) to service_role;
