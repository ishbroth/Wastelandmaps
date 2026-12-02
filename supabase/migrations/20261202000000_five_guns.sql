-- Five guns in every class. New guns were put in the middle (tier 3) of the pistols, the automatics and the heavy weapons, and a fifth sniper rifle on top
-- (the Barrett M82 firing explosive rounds), so a survivor's stored tier keeps meaning the same gun: in those three classes any tier from 3 up becomes one more.
-- Runs once: it only does the move while the table still allows 4 tiers at most.

do $$
declare
  cname text;
  def text;
begin
  select c.conname, pg_get_constraintdef(c.oid) into cname, def
    from pg_constraint c
   where c.conrelid = 'public.player_weapons'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) ilike '%tier%'
   limit 1;
  if cname is not null and def not ilike '%5%' then
    execute format('alter table public.player_weapons drop constraint %I', cname);
    alter table public.player_weapons add constraint player_weapons_tier_check check (tier between 1 and 5);
    update public.player_weapons set tier = tier + 1 where weapon_class in ('pistol', 'automatic', 'explosive') and tier >= 3;
  end if;
end $$;
