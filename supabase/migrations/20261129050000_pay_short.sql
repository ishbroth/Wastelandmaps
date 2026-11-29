-- WastelandMaps: a piece of loot a survivor is short of can be paid for in caps, 400 each (4 credits), when they agree to it. take_loot_pay takes what is asked from the stash (times p_mult) and, only when
-- p_pay_short is true, covers every missing piece with credits; otherwise it does nothing and answers 'loot' if the stash is short.
create or replace function public.take_loot_pay(p_user uuid, p_cost jsonb, p_mult integer default 1, p_pay_short boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare k text; v integer; h integer; short integer := 0;
begin
  for k in select jsonb_object_keys(coalesce(p_cost, '{}'::jsonb)) loop
    v := (p_cost ->> k)::integer * greatest(1, coalesce(p_mult, 1));
    select qty into h from player_loot where user_id = p_user and loot = k for update;
    short := short + greatest(0, v - coalesce(h, 0));
  end loop;
  if short > 0 then
    if not p_pay_short then return 'loot'; end if;
    update credits set balance = balance - 4 * short, updated_at = now() where user_id = p_user and balance >= 4 * short;
    if not found then return 'no_credits'; end if;
  end if;
  for k in select jsonb_object_keys(coalesce(p_cost, '{}'::jsonb)) loop
    v := (p_cost ->> k)::integer * greatest(1, coalesce(p_mult, 1));
    update player_loot set qty = qty - least(qty, v) where user_id = p_user and loot = k;
  end loop;
  return 'ok';
end $$;
revoke all on function public.take_loot_pay(uuid, jsonb, integer, boolean) from public, anon, authenticated;
grant execute on function public.take_loot_pay(uuid, jsonb, integer, boolean) to service_role;

create or replace function public.craft_weapon(p_user uuid, p_class text, p_tier integer, p_cost jsonb, p_pay boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare have integer; took text;
begin
  select coalesce(max(tier), case when p_class = 'pistol' then 1 else 0 end) into have from player_weapons where user_id = p_user and weapon_class = p_class;
  if p_class = 'pistol' and have < 1 then have := 1; end if;
  if p_tier <> have + 1 then return jsonb_build_object('ok', false, 'reason', 'tier'); end if;
  took := public.take_loot_pay(p_user, p_cost, 1, p_pay);
  if took <> 'ok' then return jsonb_build_object('ok', false, 'reason', 'loot'); end if;
  insert into player_weapons (user_id, weapon_class, tier) values (p_user, p_class, p_tier) on conflict (user_id, weapon_class) do update set tier = excluded.tier;
  return jsonb_build_object('ok', true, 'tier', p_tier);
end $$;
revoke all on function public.craft_weapon(uuid, text, integer, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.craft_weapon(uuid, text, integer, jsonb, boolean) to service_role;
drop function if exists public.craft_weapon(uuid, text, integer, jsonb);

create or replace function public.trade_item(p_user uuid, p_item text, p_cost jsonb, p_qty integer, p_pay boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare have integer; q integer := greatest(1, least(coalesce(p_qty, 1), 99)); took text;
begin
  if p_item not in ('stimpak', 'time') then return jsonb_build_object('ok', false, 'reason', 'bad_item'); end if;
  if p_item = 'stimpak' then select qty into have from player_stimpaks where user_id = p_user; else select qty into have from player_time where user_id = p_user; end if;
  if coalesce(have, 0) + q > 99 then return jsonb_build_object('ok', false, 'reason', 'full'); end if;
  took := public.take_loot_pay(p_user, p_cost, q, p_pay);
  if took <> 'ok' then return jsonb_build_object('ok', false, 'reason', 'loot'); end if;
  if p_item = 'stimpak' then
    insert into player_stimpaks (user_id, qty) values (p_user, q) on conflict (user_id) do update set qty = player_stimpaks.qty + q returning qty into have;
  else
    insert into player_time (user_id, qty) values (p_user, q) on conflict (user_id) do update set qty = player_time.qty + q returning qty into have;
  end if;
  return jsonb_build_object('ok', true, 'qty', have);
end $$;
revoke all on function public.trade_item(uuid, text, jsonb, integer, boolean) from public, anon, authenticated;
grant execute on function public.trade_item(uuid, text, jsonb, integer, boolean) to service_role;
drop function if exists public.trade_item(uuid, text, jsonb, integer);

create or replace function public.vault_commit(p_user uuid, p_state jsonb, p_cost jsonb, p_version integer, p_key text default 'home', p_pay boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare have integer; v integer; took text;
begin
  select version into have from home_vault where user_id = p_user and vault_key = p_key for update;
  if have is null then
    if p_version <> 0 then return jsonb_build_object('ok', false, 'reason', 'stale'); end if;
  elsif have <> p_version then
    return jsonb_build_object('ok', false, 'reason', 'stale');
  end if;
  took := public.take_loot_pay(p_user, p_cost, 1, p_pay);
  if took <> 'ok' then return jsonb_build_object('ok', false, 'reason', 'loot'); end if;
  v := coalesce(have, 0) + 1;
  insert into home_vault (user_id, vault_key, state, version) values (p_user, p_key, p_state, v)
    on conflict (user_id, vault_key) do update set state = excluded.state, version = excluded.version, updated_at = now();
  return jsonb_build_object('ok', true, 'version', v);
end $$;
revoke all on function public.vault_commit(uuid, jsonb, jsonb, integer, text, boolean) from public, anon, authenticated;
grant execute on function public.vault_commit(uuid, jsonb, jsonb, integer, text, boolean) to service_role;
drop function if exists public.vault_commit(uuid, jsonb, jsonb, integer, text);
