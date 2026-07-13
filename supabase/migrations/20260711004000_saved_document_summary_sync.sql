-- Cloud Sync for Saved Document Summaries
-- Narrow MVP scope: saved summary fields and short input previews only.

create extension if not exists pgcrypto;

create table if not exists public.saved_document_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_id text,
  document_type text not null,
  input_preview text not null,
  simple_summary text not null,
  translation text not null,
  important_fields jsonb not null,
  suggested_action text not null,
  warnings jsonb not null,
  disclaimer text not null,
  language_mode text not null,
  result_source text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create unique index if not exists saved_document_summaries_user_local_id_key
  on public.saved_document_summaries (user_id, local_id)
  where local_id is not null;

create index if not exists saved_document_summaries_user_updated_at_idx
  on public.saved_document_summaries (user_id, updated_at desc);

alter table public.saved_document_summaries enable row level security;

drop policy if exists "saved_document_summaries_select_own" on public.saved_document_summaries;
drop policy if exists "saved_document_summaries_insert_own" on public.saved_document_summaries;
drop policy if exists "saved_document_summaries_update_own" on public.saved_document_summaries;
drop policy if exists "saved_document_summaries_delete_own" on public.saved_document_summaries;

create policy "saved_document_summaries_select_own"
  on public.saved_document_summaries
  for select
  using (auth.uid() = user_id);

create policy "saved_document_summaries_insert_own"
  on public.saved_document_summaries
  for insert
  with check (auth.uid() = user_id);

create policy "saved_document_summaries_update_own"
  on public.saved_document_summaries
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "saved_document_summaries_delete_own"
  on public.saved_document_summaries
  for delete
  using (auth.uid() = user_id);
