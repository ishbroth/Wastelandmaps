-- How many address lookups each caller (by address) and everybody together have made today, so the places function can stop a runaway caller. Only the server reads or writes it.
create table if not exists public.places_usage (
  day date not null default (now() at time zone 'utc')::date,
  who text not null,
  n integer not null default 0,
  primary key (day, who)
);
alter table public.places_usage enable row level security;
create or replace function public.places_hit(p_who text) returns integer
language plpgsql security definer set search_path = public as $$
declare c integer;
begin
  insert into places_usage (day, who, n) values ((now() at time zone 'utc')::date, p_who, 1)
  on conflict (day, who) do update set n = places_usage.n + 1
  returning n into c;
  delete from places_usage where day < (now() at time zone 'utc')::date - 3;
  return c;
end $$;
revoke all on function public.places_hit(text) from public, anon, authenticated;
