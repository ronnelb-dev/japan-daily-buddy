-- Cloud Sync foundation for Expense Tracker
-- This migration is intentionally narrow: it only covers expense records.

create extension if not exists pgcrypto;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount_yen numeric not null,
  category text not null,
  date date not null,
  note text,
  local_id text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create unique index if not exists expenses_user_local_id_key
  on public.expenses (user_id, local_id)
  where local_id is not null;

create index if not exists expenses_user_updated_at_idx
  on public.expenses (user_id, updated_at desc);

alter table public.expenses enable row level security;

drop policy if exists "expenses_select_own" on public.expenses;
drop policy if exists "expenses_insert_own" on public.expenses;
drop policy if exists "expenses_update_own" on public.expenses;
drop policy if exists "expenses_delete_own" on public.expenses;

create policy "expenses_select_own"
  on public.expenses
  for select
  using (auth.uid() = user_id);

create policy "expenses_insert_own"
  on public.expenses
  for insert
  with check (auth.uid() = user_id);

create policy "expenses_update_own"
  on public.expenses
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "expenses_delete_own"
  on public.expenses
  for delete
  using (auth.uid() = user_id);

