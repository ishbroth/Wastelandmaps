-- The name a dweller gives their home vault (only they see it).
alter table public.user_home add column if not exists vault_name text;
alter table public.user_home drop constraint if exists user_home_vault_name_len;
alter table public.user_home add constraint user_home_vault_name_len check (vault_name is null or char_length(vault_name) <= 40);
