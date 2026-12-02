-- Nuclear material: a twelfth kind of loot (the richer places pay it; the biggest weapons, two trades and the biggest builds use it).
alter table public.player_loot drop constraint if exists player_loot_loot_check;
alter table public.player_loot add constraint player_loot_loot_check check (loot in ('steel', 'wood', 'springs', 'adhesive', 'screws', 'concrete', 'glass', 'circuitry', 'oil', 'gears', 'plastic', 'nuclear'));
