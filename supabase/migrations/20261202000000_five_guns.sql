-- Five guns in every class. The pistols got dual S&W Model 500s on top (tier 5) and the automatics the AA-12 on top (tier 5), and the sniper rifles the Barrett M82 firing explosive
-- rounds on top (tier 5): none of those move anyone's guns. The heavy weapons got the Gatling Laser put in the MIDDLE (tier 3), so a survivor's stored heavy-weapon tier keeps
-- meaning the same gun: any tier from 3 up becomes one more (the missile launcher 3 -> 4, the Fat Man 4 -> 5).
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
    update public.player_weapons set tier = tier + 1 where weapon_class = 'explosive' and tier >= 3;
  end if;
end $$;
