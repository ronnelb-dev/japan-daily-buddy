-- Cloud Sync for Saved Phrases
-- Narrow MVP scope: saved Japanese phrases only.

create extension if not exists pgcrypto;

create table if not exists public.saved_phrases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_id text,
  source_module text not null,
  situation text,
  category text,
  japanese text not null,
  romaji text,
  english_meaning text,
  taglish_meaning text,
  notes text,
  result_source text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create unique index if not exists saved_phrases_user_local_id_key
  on public.saved_phrases (user_id, local_id)
  where local_id is not null;

create index if not exists saved_phrases_user_updated_at_idx
  on public.saved_phrases (user_id, updated_at desc);

alter table public.saved_phrases enable row level security;

drop policy if exists "saved_phrases_select_own" on public.saved_phrases;
drop policy if exists "saved_phrases_insert_own" on public.saved_phrases;
drop policy if exists "saved_phrases_update_own" on public.saved_phrases;
drop policy if exists "saved_phrases_delete_own" on public.saved_phrases;

create policy "saved_phrases_select_own"
  on public.saved_phrases
  for select
  using (auth.uid() = user_id);

create policy "saved_phrases_insert_own"
  on public.saved_phrases
  for insert
  with check (auth.uid() = user_id);

create policy "saved_phrases_update_own"
  on public.saved_phrases
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "saved_phrases_delete_own"
  on public.saved_phrases
  for delete
  using (auth.uid() = user_id);
