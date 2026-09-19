import { type User } from '@supabase/supabase-js';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { supabase } from '@/services/supabase/supabaseClient';
import { COPY } from '@/constants/copy';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';
import {
  createSavedPhraseKey,
  normalizeSavedPhrases,
  type SavedPhrase,
  type SavedPhraseResultSource,
} from '@/types/savedPhrase';

type CloudSavedPhraseRow = {
  id: string;
  user_id: string;
  local_id: string | null;
  source_module: SavedPhrase['sourceModule'];
  situation: string | null;
  category: string | null;
  japanese: string;
  romaji: string | null;
  english_meaning: string | null;
  taglish_meaning: string | null;
  notes: string | null;
  result_source: SavedPhraseResultSource | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type SavedPhraseSyncResult = {
  ok: boolean;
  error?: string;
  phrases?: SavedPhrase[];
  syncedAt?: string;
};

const ALLOWED_SOURCE_MODULES: SavedPhrase['sourceModule'][] = ['clinic', 'conversation', 'work'];
const SAVED_PHRASE_SYNC_NOTICE =
  'Saved phrases are stored on this device. They will sync when cloud backup is available.';

function isSavedPhraseSyncEnabled(settings: CloudSyncSettings) {
  return settings.enabled && settings.syncSavedPhrases && settings.syncSensitiveData === false;
}

function isAllowedSourceModule(sourceModule: string): sourceModule is SavedPhrase['sourceModule'] {
  return ALLOWED_SOURCE_MODULES.includes(sourceModule as SavedPhrase['sourceModule']);
}

function toCloudRow(phrase: SavedPhrase, userId: string): CloudSavedPhraseRow {
  return {
    id: phrase.id,
    user_id: userId,
    local_id: phrase.id,
    source_module: phrase.sourceModule,
    situation: phrase.situation,
    category: phrase.category,
    japanese: phrase.japanese,
    romaji: phrase.romaji,
    english_meaning: phrase.englishMeaning,
    taglish_meaning: phrase.taglishMeaning ?? null,
    notes: phrase.notes ?? null,
    result_source: phrase.resultSource ?? null,
    created_at: phrase.createdAt,
    updated_at: phrase.updatedAt,
    deleted_at: null,
  };
}

function fromCloudRow(row: CloudSavedPhraseRow): SavedPhrase | null {
  if (row.deleted_at || !isAllowedSourceModule(row.source_module)) return null;

  const phrase: SavedPhrase = {
    id: row.local_id ?? row.id,
    sourceModule: row.source_module,
    resultSource: row.result_source ?? undefined,
    situation: row.situation?.trim() ?? '',
    category: row.category?.trim() ?? '',
    japanese: row.japanese.trim(),
    romaji: row.romaji?.trim() ?? '',
    englishMeaning: row.english_meaning?.trim() ?? '',
    taglishMeaning: row.taglish_meaning?.trim() || undefined,
    notes: row.notes?.trim() || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (
    !phrase.id ||
    !phrase.situation ||
    !phrase.category ||
    !phrase.japanese ||
    !phrase.romaji ||
    !phrase.englishMeaning
  ) {
    return null;
  }

  return phrase;
}

function mergeSavedPhrases(localPhrases: SavedPhrase[], cloudPhrases: SavedPhrase[]) {
  const byContent = new Map<string, SavedPhrase>();

  const considerPhrase = (phrase: SavedPhrase) => {
    const contentKey = createSavedPhraseKey(phrase);
    const currentByContent = byContent.get(contentKey);
    if (!currentByContent || currentByContent.updatedAt.localeCompare(phrase.updatedAt) < 0) {
      byContent.set(contentKey, phrase);
    }
  };

  for (const phrase of localPhrases) considerPhrase(phrase);
  for (const phrase of cloudPhrases) considerPhrase(phrase);

  return [...byContent.values()].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
}

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

async function updatePhraseSyncTimestamp() {
  const current = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const nextSettings: CloudSyncSettings = {
    ...current,
    lastSavedPhraseSyncedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function getLastSavedPhraseSyncAt() {
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  return settings.lastSavedPhraseSyncedAt ?? null;
}

export async function getSavedPhraseSyncStatus() {
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const user = await getCurrentUser();

  return {
    isConfigured: Boolean(supabase),
    isSignedIn: Boolean(user),
    userEmail: user?.email ?? null,
    enabled: settings.enabled,
    syncSavedPhrases: settings.enabled && settings.syncSavedPhrases,
    lastSavedPhraseSyncedAt: settings.lastSavedPhraseSyncedAt ?? null,
    canSync: Boolean(user && supabase && settings.enabled && settings.syncSavedPhrases),
    notice: SAVED_PHRASE_SYNC_NOTICE,
  };
}

export async function enableSavedPhraseCloudSync() {
  const current = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const nextSettings: CloudSyncSettings = {
    ...current,
    enabled: true,
    syncSavedPhrases: true,
    syncSensitiveData: false,
    updatedAt: new Date().toISOString(),
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function disableSavedPhraseCloudSync() {
  const current = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const nextSettings: CloudSyncSettings = {
    ...current,
    syncSavedPhrases: false,
    syncSensitiveData: false,
    enabled:
      current.syncExpenses ||
      current.syncGarbageSettings ||
      current.syncDocumentSummaries ||
      current.syncGroceryScans ||
      current.syncAiHistoryPreviews ||
      current.syncSensitiveData,
    updatedAt: new Date().toISOString(),
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function softDeleteCloudSavedPhrase(phraseId: string): Promise<SavedPhraseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const { error } = await supabase
    .from('saved_phrases')
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .eq('local_id', phraseId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteCloudSavedPhrases(): Promise<SavedPhraseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in to delete cloud saved phrases.' };

  const { error } = await supabase
    .from('saved_phrases')
    .delete()
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function syncSavedPhrasesToCloud(): Promise<SavedPhraseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  if (!isSavedPhraseSyncEnabled(settings)) {
    return { ok: false, error: 'Saved phrase cloud backup is off.' };
  }

  const localPhrases = normalizeSavedPhrases(
    await readStoredValue<unknown>(STORAGE_KEYS.SAVED_PHRASES),
  ).filter((phrase) => isAllowedSourceModule(phrase.sourceModule));
  const localIds = new Set(localPhrases.map((phrase) => phrase.id));

  const { data: existingRows, error: fetchError } = await supabase
    .from('saved_phrases')
    .select('id, local_id, deleted_at')
    .eq('user_id', user.id);
  if (fetchError) return { ok: false, error: fetchError.message };

  const rows = localPhrases.map((phrase) => toCloudRow(phrase, user.id));
  const { error } = await supabase.from('saved_phrases').upsert(rows, {
    onConflict: 'user_id,local_id',
  });
  if (error) return { ok: false, error: error.message };

  const cloudIdsToDelete = (existingRows ?? [])
    .filter((row) => row.local_id && !localIds.has(row.local_id) && !row.deleted_at)
    .map((row) => row.local_id as string);

  for (const phraseId of cloudIdsToDelete) {
    const deleted = await softDeleteCloudSavedPhrase(phraseId);
    if (!deleted.ok) return deleted;
  }

  const nextSettings = await updatePhraseSyncTimestamp();
  return { ok: true, syncedAt: nextSettings.lastSavedPhraseSyncedAt };
}

export async function pullSavedPhrasesFromCloud(): Promise<SavedPhraseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  if (!isSavedPhraseSyncEnabled(settings)) {
    return { ok: false, error: 'Saved phrase cloud backup is off.' };
  }

  const localPhrases = normalizeSavedPhrases(
    await readStoredValue<unknown>(STORAGE_KEYS.SAVED_PHRASES),
  );

  const { data, error } = await supabase
    .from('saved_phrases')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });
  if (error) return { ok: false, error: error.message };

  const cloudPhrases = (data ?? []).map(fromCloudRow).filter(Boolean) as SavedPhrase[];
  const merged = mergeSavedPhrases(localPhrases, cloudPhrases);

  await writeStoredValue(STORAGE_KEYS.SAVED_PHRASES, merged);
  const nextSettings = await updatePhraseSyncTimestamp();
  return { ok: true, phrases: merged, syncedAt: nextSettings.lastSavedPhraseSyncedAt };
}

export async function mergeLocalAndCloudSavedPhrases(): Promise<SavedPhraseSyncResult> {
  const pulled = await pullSavedPhrasesFromCloud();
  if (!pulled.ok || !pulled.phrases) return pulled;

  return {
    ok: true,
    phrases: pulled.phrases,
    syncedAt: pulled.syncedAt,
  };
}
