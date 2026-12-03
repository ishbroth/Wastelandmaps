-- The rendering crystal's rest: how often one traveller may ask again for the street photograph behind an address they already rendered (a photograph kept on their own device is free and unlimited).
-- Twenty fresh looks a day; going over on three different days brings a long cooling down. Rendering new addresses is never limited by this.
create table if not exists public.street_photo_gate (
  user_id uuid primary key references auth.users (id) on delete cascade,
  day date not null default current_date,
  fetches int not null default 0,
  strikes int not null default 0,
  strike_day date,
  blocked_until timestamptz
);
alter table public.street_photo_gate enable row level security;

create or replace function public.street_photo_gate() returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  r public.street_photo_gate%rowtype;
begin
  if uid is null then return 'guest'; end if;
  insert into public.street_photo_gate (user_id) values (uid) on conflict (user_id) do nothing;
  select * into r from public.street_photo_gate where user_id = uid for update;
  if r.blocked_until is not null and r.blocked_until > now() then return 'cooling'; end if;
  if r.day <> current_date then r.day := current_date; r.fetches := 0; end if;
  if r.fetches >= 20 then
    if r.strike_day is distinct from current_date then r.strikes := r.strikes + 1; r.strike_day := current_date; end if;
    if r.strikes >= 3 then
      update public.street_photo_gate set day = r.day, fetches = r.fetches, strikes = 0, strike_day = r.strike_day, blocked_until = now() + interval '14 days' where user_id = uid;
      return 'cooling';
    end if;
    update public.street_photo_gate set day = r.day, fetches = r.fetches, strikes = r.strikes, strike_day = r.strike_day where user_id = uid;
    return 'limit';
  end if;
  update public.street_photo_gate set day = r.day, fetches = r.fetches + 1 where user_id = uid;
  return 'ok';
end $$;
revoke all on function public.street_photo_gate() from public;
grant execute on function public.street_photo_gate() to authenticated;
