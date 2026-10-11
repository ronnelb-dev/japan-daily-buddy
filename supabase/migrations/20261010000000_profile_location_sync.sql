-- Preserve the full locally entered profile during optional profile/settings backup.
alter table public.profiles add column if not exists prefecture text;
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists ward text;
