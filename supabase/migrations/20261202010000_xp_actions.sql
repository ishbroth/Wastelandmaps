-- Experience for what a survivor does (fights won, guns built, rooms and furniture made) is stored as 'bonus:...' rows beside the discoveries, like Vault 0's raid
-- bonus: they count toward points and levels, but they are not places. This makes the counts that say "how many places" leave them out.

create or replace function public.record_discovery(p_user uuid, p_place text, p_points integer default 10) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  n integer;
  pts bigint;
  lvl integer;
  earned integer;
  today integer;
  give integer := 0;
  worth integer := greatest(1, least(coalesce(p_points, 10), 1000));
begin
  insert into discoveries (user_id, place_id, points) values (p_user, p_place, worth) on conflict do nothing;
  if not found then
    select count(*) filter (where place_id not like 'bonus:%'), coalesce(sum(points), 0) into n, pts from discoveries where user_id = p_user;
    return jsonb_build_object('total', n, 'points', pts, 'level', floor(ln(1 + pts / 1600.0) / ln(1.05) + 1e-9), 'added', 0, 'bonus', false, 'given', 0);
  end if;
  select count(*) filter (where place_id not like 'bonus:%'), coalesce(sum(points), 0) into n, pts from discoveries where user_id = p_user;
  -- level L is reached at 1600 * (1.05^L - 1) points: 80, 164, 253, ...
  lvl := floor(ln(1 + pts / 1600.0) / ln(1.05) + 1e-9);
  select coalesce(sum(delta), 0) into earned from credit_ledger where user_id = p_user and reason = 'bonus';
  select coalesce(sum(delta), 0) into today from credit_ledger where user_id = p_user and reason = 'bonus' and created_at > now() - interval '1 day';
  give := greatest(0, least(lvl - earned, 2 - today));
  if give > 0 then
    insert into credit_ledger (user_id, delta, reason) values (p_user, give, 'bonus');
    insert into credits (user_id, balance) values (p_user, give)
      on conflict (user_id) do update set balance = credits.balance + give, updated_at = now();
  end if;
  return jsonb_build_object('total', n, 'points', pts, 'level', lvl, 'added', worth, 'bonus', give > 0, 'given', give);
end $$;
revoke all on function public.record_discovery(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.record_discovery(uuid, text, integer) to service_role;

-- the leaderboard's "places" are discovered places only
create or replace function public.leaderboard_top(p_limit integer default 100)
returns table (rank bigint, callsign text, level integer, places integer, mine boolean)
language sql stable security definer set search_path = public as $$
  with stats as (
    select n.user_id, n.callsign,
           coalesce((select sum(d.points) from discoveries d where d.user_id = n.user_id), 0) as pts,
           (select count(*) from discoveries d where d.user_id = n.user_id and d.place_id not like 'bonus:%') as places
    from leaderboard_names n where n.listed
  ), scored as (
    select user_id, callsign, pts, places, floor(ln(1 + pts / 1600.0) / ln(1.05) + 1e-9)::integer as level from stats
  )
  select (rank() over (order by level desc, places desc, pts desc))::bigint, callsign, level, places::integer, (user_id = auth.uid())
  from scored
  order by 1, callsign
  limit greatest(1, least(coalesce(p_limit, 100), 200));
$$;

drop function if exists public.leaderboard_me();
create function public.leaderboard_me()
returns table (rank bigint, callsign text, level integer, places integer, listed boolean)
language sql stable security definer set search_path = public as $$
  with stats as (
    select n.user_id, n.callsign, n.listed,
           coalesce((select sum(d.points) from discoveries d where d.user_id = n.user_id), 0) as pts,
           (select count(*) from discoveries d where d.user_id = n.user_id and d.place_id not like 'bonus:%') as places
    from leaderboard_names n
  ), scored as (
    select user_id, callsign, listed, pts, places, floor(ln(1 + pts / 1600.0) / ln(1.05) + 1e-9)::integer as level from stats
  ), ranked as (
    select user_id, callsign, listed, level, places::integer as places,
           case when listed then (rank() over (partition by listed order by level desc, places desc, pts desc))::bigint end as rank from scored
  )
  select rank, callsign, level, places, listed from ranked where user_id = auth.uid();
$$;
revoke all on function public.leaderboard_me() from public, anon;
grant execute on function public.leaderboard_me() to authenticated;
