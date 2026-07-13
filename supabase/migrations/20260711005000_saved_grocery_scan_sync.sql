-- Cloud Sync for Saved Grocery Scans
-- Narrow MVP scope: saved grocery explanation fields and short input previews only.

create extension if not exists pgcrypto;

create table if not exists public.saved_grocery_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_id text,
  input_preview text not null,
  product_type text not null,
  simple_explanation text not null,
  ingredients_summary text not null,
  allergen_warnings jsonb not null,
  dietary_warnings jsonb not null,
  expiration_info text not null,
  storage_info text not null,
  cooking_instructions text not null,
  suggested_action text not null,
  warnings jsonb not null,
  disclaimer text not null,
  language_mode text not null,
  concerns jsonb not null,
  result_source text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create unique index if not exists saved_grocery_scans_user_local_id_key
  on public.saved_grocery_scans (user_id, local_id)
  where local_id is not null;

create index if not exists saved_grocery_scans_user_updated_at_idx
  on public.saved_grocery_scans (user_id, updated_at desc);

alter table public.saved_grocery_scans enable row level security;

drop policy if exists "saved_grocery_scans_select_own" on public.saved_grocery_scans;
drop policy if exists "saved_grocery_scans_insert_own" on public.saved_grocery_scans;
drop policy if exists "saved_grocery_scans_update_own" on public.saved_grocery_scans;
drop policy if exists "saved_grocery_scans_delete_own" on public.saved_grocery_scans;

create policy "saved_grocery_scans_select_own"
  on public.saved_grocery_scans
  for select
  using (auth.uid() = user_id);

create policy "saved_grocery_scans_insert_own"
  on public.saved_grocery_scans
  for insert
  with check (auth.uid() = user_id);

create policy "saved_grocery_scans_update_own"
  on public.saved_grocery_scans
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "saved_grocery_scans_delete_own"
  on public.saved_grocery_scans
  for delete
  using (auth.uid() = user_id);
