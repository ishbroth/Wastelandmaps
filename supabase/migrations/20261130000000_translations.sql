-- The app's words in other languages: each text is translated once, for everyone (see functions/translate), and kept by a hash of the language and the text.
create table if not exists public.translations (
  hash text primary key,
  lang text not null,
  source text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists translations_created on public.translations (created_at);
alter table public.translations enable row level security; -- (no policy: only the function, with the service key, reads and writes it)
