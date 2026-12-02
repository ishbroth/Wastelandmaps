-- How many times a survivor has moved their home vault (changed the home place to another place). The home vault is the easy first fight only while this is 3 or fewer.
-- The count is kept by the database itself: the app cannot set it.

alter table public.user_home add column if not exists changes integer not null default 0;

create or replace function public.user_home_count_changes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.changes := 0;
  else
    new.changes := old.changes;
    if old.place_id is not null and new.place_id is not null and new.place_id is distinct from old.place_id then
      new.changes := old.changes + 1;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists user_home_count_changes on public.user_home;
create trigger user_home_count_changes before insert or update on public.user_home for each row execute function public.user_home_count_changes();
