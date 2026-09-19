import { STORAGE_KEYS } from '@/constants/storageKeys';
import { COPY } from '@/constants/copy';
import { supabase } from '@/services/supabase/supabaseClient';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { normalizeAiSettings } from '@/types/ai';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';
import { normalizeReminderSettings } from '@/types/reminders';
import type { UserProfile } from '@/types/user';
import { createDefaultReminderSettings } from '@/types/reminders';

type CloudProfileRow = {
  id: string;
  user_id: string;
  email: string | null;
  display_name: string | null;
  language_preference: string | null;
  beginner_mode: boolean | null;
  created_at: string;
  updated_at: string;
};

type CloudUserSettingsRow = {
  id: string;
  user_id: string;
  language_preference: string | null;
  beginner_mode: boolean | null;
  ai_settings: unknown;
  reminder_settings: unknown;
  garbage_settings: unknown;
  created_at: string;
  updated_at: string;
};

type SyncStatus = {
  isConfigured: boolean;
  isSignedIn: boolean;
  userEmail: string | null;
  enabled: boolean;
  canSync: boolean;
  notice: string;
};

const CLOUD_SYNC_NOTICE =
  'Cloud backup is optional. Only selected profile and settings data are backed up.';

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

async function readCloudSyncSettings() {
  return normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
}

async function updateLastSyncedAt() {
  const current = await readCloudSyncSettings();
  const nextSettings: CloudSyncSettings = {
    ...current,
    updatedAt: new Date().toISOString(),
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

function normalizeCloudProfile(row: CloudProfileRow): UserProfile | null {
  if (!row.display_name) return null;

  return {
    displayName: row.display_name.trim(),
    languagePreference:
      row.language_preference === 'taglish' || row.language_preference === 'jp'
        ? row.language_preference
        : 'en',
    prefecture: undefined,
    city: undefined,
    ward: undefined,
    beginnerMode: row.beginner_mode === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCloudSyncStatus(): Promise<SyncStatus> {
  const settings = await readCloudSyncSettings();
  const user = await getCurrentUser();

  return {
    isConfigured: Boolean(supabase),
    isSignedIn: Boolean(user),
    userEmail: user?.email ?? null,
    enabled: settings.enabled,
    canSync: Boolean(user && supabase && settings.enabled),
    notice: CLOUD_SYNC_NOTICE,
  };
}

export async function enableCloudSync() {
  const current = await readCloudSyncSettings();
  const nextSettings: CloudSyncSettings = {
    ...createDefaultCloudSyncSettings(),
    ...current,
    enabled: true,
    syncSensitiveData: false,
    updatedAt: new Date().toISOString(),
  };

  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function disableCloudSync() {
  const current = await readCloudSyncSettings();
  const nextSettings: CloudSyncSettings = {
    ...current,
    enabled: false,
    syncExpenses: false,
    syncSavedPhrases: false,
    syncGarbageSettings: false,
    syncSensitiveData: false,
    syncDocumentSummaries: false,
    syncGroceryScans: false,
    syncAiHistoryPreviews: false,
    updatedAt: new Date().toISOString(),
  };

  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function syncProfileToCloud() {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const syncSettings = await readCloudSyncSettings();
  if (!syncSettings.enabled) return { ok: false, error: 'Cloud backup is off.' };

  const storedProfile = await readStoredValue<UserProfile | null>(STORAGE_KEYS.USER_PROFILE);
  if (!storedProfile) return { ok: true };

  const { error } = await supabase.from('profiles').upsert({
    user_id: user.id,
    email: user.email ?? null,
    display_name: storedProfile.displayName,
    language_preference: storedProfile.languagePreference,
    beginner_mode: storedProfile.beginnerMode,
    created_at: storedProfile.createdAt,
    updated_at: storedProfile.updatedAt,
  });

  if (error) return { ok: false, error: error.message };

  const nextSettings = await updateLastSyncedAt();
  return { ok: true, syncedAt: nextSettings.updatedAt };
}

export async function syncSettingsToCloud() {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const syncSettings = await readCloudSyncSettings();
  if (!syncSettings.enabled) return { ok: false, error: 'Cloud backup is off.' };

  const profile = normalizeCloudProfile({
    id: user.id,
    user_id: user.id,
    email: user.email ?? null,
    display_name: user.user_metadata?.display_name ?? null,
    language_preference: user.user_metadata?.language_preference ?? null,
    beginner_mode: user.user_metadata?.beginner_mode ?? null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  const reminderSettings = normalizeReminderSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.REMINDER_SETTINGS),
  );
  const aiSettings = normalizeAiSettings(await readStoredValue<unknown>(STORAGE_KEYS.AI_SETTINGS));

  const { error } = await supabase.from('user_settings').upsert({
    user_id: user.id,
    language_preference: profile?.languagePreference ?? 'en',
    beginner_mode: profile?.beginnerMode ?? false,
    ai_settings: aiSettings,
    reminder_settings: reminderSettings,
    garbage_settings: {
      prefecture: profile?.prefecture ?? '',
      city: profile?.city ?? '',
      ward: profile?.ward ?? '',
    },
    created_at: reminderSettings.createdAt,
    updated_at: reminderSettings.updatedAt,
  });

  if (error) return { ok: false, error: error.message };

  const nextSettings = await updateLastSyncedAt();
  return { ok: true, syncedAt: nextSettings.updatedAt };
}

export async function pullSettingsFromCloud() {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in to restore settings.' };

  const syncSettings = await readCloudSyncSettings();
  if (!syncSettings.enabled) return { ok: false, error: 'Cloud backup is off.' };

  const { data: profileRow, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (profileError) return { ok: false, error: profileError.message };

  const { data: settingsRow, error: settingsError } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (settingsError) return { ok: false, error: settingsError.message };

  if (profileRow) {
    const normalizedProfile = normalizeCloudProfile(profileRow as CloudProfileRow);
    if (normalizedProfile) {
      await writeStoredValue(STORAGE_KEYS.USER_PROFILE, normalizedProfile);
    }
  }

  if (settingsRow) {
    const row = settingsRow as CloudUserSettingsRow;
    await writeStoredValue(
      STORAGE_KEYS.REMINDER_SETTINGS,
      normalizeReminderSettings(row.reminder_settings),
    );
    await writeStoredValue(STORAGE_KEYS.AI_SETTINGS, normalizeAiSettings(row.ai_settings));
  }

  const nextSettings = await updateLastSyncedAt();
  return { ok: true, syncedAt: nextSettings.updatedAt };
}
