-- PostgREST ON CONFLICT (user_id, local_id) needs a non-partial unique index.
-- PostgreSQL still permits multiple NULL local_id values in these indexes.
drop index if exists public.expenses_user_local_id_key;
create unique index expenses_user_local_id_key on public.expenses (user_id, local_id);

drop index if exists public.saved_phrases_user_local_id_key;
create unique index saved_phrases_user_local_id_key on public.saved_phrases (user_id, local_id);

drop index if exists public.garbage_settings_user_local_id_key;
create unique index garbage_settings_user_local_id_key on public.garbage_settings (user_id, local_id);

drop index if exists public.saved_document_summaries_user_local_id_key;
create unique index saved_document_summaries_user_local_id_key on public.saved_document_summaries (user_id, local_id);

drop index if exists public.saved_grocery_scans_user_local_id_key;
create unique index saved_grocery_scans_user_local_id_key on public.saved_grocery_scans (user_id, local_id);

drop index if exists public.ai_history_previews_user_local_id_key;
create unique index ai_history_previews_user_local_id_key on public.ai_history_previews (user_id, local_id);
