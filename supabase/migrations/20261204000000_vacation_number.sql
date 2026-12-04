-- A vacation vault has a four-digit vault number of its own (0000 to 9999, like the home vault's), chosen when it is made and changeable later. Unique among the person's own vaults.
alter table public.vacation_vault add column if not exists vault_number integer check (vault_number is null or (vault_number between 0 and 9999));
