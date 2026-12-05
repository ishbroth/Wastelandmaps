-- 1. No bonus is paid for reaching a level any more: caps come from the loot instead (a few found now and then, see raid function and _shared/foundCaps.ts).
-- 2. The balance is in whole credits (100 caps each); caps found below a hundred are kept beside it (credits.loose) and roll over into a credit at a hundred.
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
  give := 0; -- (no bonus for a level)
  if give > 0 then
    insert into credit_ledger (user_id, delta, reason) values (p_user, give, 'bonus');
    insert into credits (user_id, balance) values (p_user, give)
      on conflict (user_id) do update set balance = credits.balance + give, updated_at = now();
  end if;
  return jsonb_build_object('total', n, 'points', pts, 'level', lvl, 'added', worth, 'bonus', give > 0, 'given', give);
end $$;
revoke all on function public.record_discovery(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.record_discovery(uuid, text, integer) to service_role;

alter table public.credits add column if not exists loose integer not null default 0 check (loose >= 0 and loose < 100);

create or replace function public.grant_found_caps(p_user uuid, p_caps integer) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if p_caps is null or p_caps <= 0 then return 0; end if;
  insert into credits (user_id, balance, loose) values (p_user, p_caps / 100, p_caps % 100)
    on conflict (user_id) do update set
      balance = credits.balance + (credits.loose + p_caps) / 100,
      loose = (credits.loose + p_caps) % 100,
      updated_at = now();
  return p_caps;
end $$;
revoke all on function public.grant_found_caps(uuid, integer) from public, anon, authenticated;
grant execute on function public.grant_found_caps(uuid, integer) to service_role;
