-- Cloud Sync for Garbage Settings and Trash Reminders
-- Narrow MVP scope: selected location and reminder preferences only.

create extension if not exists pgcrypto;

create table if not exists public.garbage_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prefecture text,
  city text,
  ward text,
  selected_categories jsonb,
  reminder_enabled boolean,
  evening_reminder_time text,
  morning_reminder_time text,
  local_id text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create unique index if not exists garbage_settings_user_local_id_key
  on public.garbage_settings (user_id, local_id)
  where local_id is not null;

create index if not exists garbage_settings_user_updated_at_idx
  on public.garbage_settings (user_id, updated_at desc);

alter table public.garbage_settings enable row level security;

drop policy if exists "garbage_settings_select_own" on public.garbage_settings;
drop policy if exists "garbage_settings_insert_own" on public.garbage_settings;
drop policy if exists "garbage_settings_update_own" on public.garbage_settings;
drop policy if exists "garbage_settings_delete_own" on public.garbage_settings;

create policy "garbage_settings_select_own"
  on public.garbage_settings
  for select
  using (auth.uid() = user_id);

create policy "garbage_settings_insert_own"
  on public.garbage_settings
  for insert
  with check (auth.uid() = user_id);

create policy "garbage_settings_update_own"
  on public.garbage_settings
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "garbage_settings_delete_own"
  on public.garbage_settings
  for delete
  using (auth.uid() = user_id);
