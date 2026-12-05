-- The welcome gift (500 caps) cannot be paid twice by two requests arriving at the same moment: the device and the email are each claimed with an insert whose result is checked
-- (the insert that finds the row already there pays nothing), and if the second claim fails the first is given back, so a refused request leaves nothing claimed by it.
create or replace function public.grant_welcome_bonus(p_user uuid, p_amount integer, p_device text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare mail text; dh text; eh text;
begin
  if p_device is null then return false; end if;
  select email into mail from auth.users where id = p_user;
  if mail is null then return false; end if;
  dh := encode(sha256(convert_to(p_device, 'UTF8')), 'hex');
  eh := public.welcome_email_hash(mail);
  insert into welcome_bonus_devices (device_hash, granted_to) values (dh, p_user) on conflict do nothing;
  if not found then
    insert into welcome_bonus (user_id) values (p_user) on conflict do nothing;
    return false;
  end if;
  insert into welcome_bonus_emails (email_hash) values (eh) on conflict do nothing;
  if not found then
    delete from welcome_bonus_devices where device_hash = dh and granted_to = p_user;
    insert into welcome_bonus (user_id) values (p_user) on conflict do nothing;
    return false;
  end if;
  insert into welcome_bonus (user_id) values (p_user) on conflict do nothing;
  insert into credit_ledger (user_id, delta, reason) values (p_user, p_amount, 'bonus');
  insert into credits (user_id, balance) values (p_user, p_amount)
    on conflict (user_id) do update set balance = credits.balance + p_amount, updated_at = now();
  return true;
end $$;
revoke all on function public.grant_welcome_bonus(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.grant_welcome_bonus(uuid, integer, text) to service_role;
