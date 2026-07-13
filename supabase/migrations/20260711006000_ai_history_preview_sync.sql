-- Cloud Sync for AI History Previews
-- Narrow MVP scope: short previews only. No raw prompts, pasted text, images, or secrets.

create extension if not exists pgcrypto;

create table if not exists public.ai_history_previews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_id text,
  source_module text not null,
  result_source text not null,
  title text,
  input_preview text,
  result_preview text,
  saved_result_id text,
  warnings jsonb not null,
  disclaimer text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create unique index if not exists ai_history_previews_user_local_id_key
  on public.ai_history_previews (user_id, local_id)
  where local_id is not null;

create index if not exists ai_history_previews_user_updated_at_idx
  on public.ai_history_previews (user_id, updated_at desc);

alter table public.ai_history_previews enable row level security;

drop policy if exists "ai_history_previews_select_own" on public.ai_history_previews;
drop policy if exists "ai_history_previews_insert_own" on public.ai_history_previews;
drop policy if exists "ai_history_previews_update_own" on public.ai_history_previews;
drop policy if exists "ai_history_previews_delete_own" on public.ai_history_previews;

create policy "ai_history_previews_select_own"
  on public.ai_history_previews
  for select
  using (auth.uid() = user_id);

create policy "ai_history_previews_insert_own"
  on public.ai_history_previews
  for insert
  with check (auth.uid() = user_id);

create policy "ai_history_previews_update_own"
  on public.ai_history_previews
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "ai_history_previews_delete_own"
  on public.ai_history_previews
  for delete
  using (auth.uid() = user_id);
