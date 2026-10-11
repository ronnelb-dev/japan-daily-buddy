import { STORAGE_KEYS } from '@/constants/storageKeys';
import type { StorageKey } from '@/constants/storageKeys';
import { normalizeAiHistory, type AiHistoryItem } from '@/types/aiHistory';
import { hasEnabledCloudSyncCategory, normalizeCloudSyncSettings, type CloudSyncSettings } from '@/types/cloudSync';
import { normalizeReminderSettings, type ReminderSettings } from '@/types/reminders';
import { normalizeSavedDocumentSummaries } from '@/hooks/useSavedDocumentSummaries';
import { normalizeSavedGroceryScans } from '@/hooks/useSavedGroceryScans';
import { normalizeSavedPhrases, type SavedPhrase } from '@/types/savedPhrase';
import { normalizeAiSettings, type AiSettings } from '@/types/ai';
import { normalizeStoredGarbageSettings, type GarbageSettingsRecord } from '@/types/garbageSettings';
import type { SavedDocumentSummary } from '@/modules/document/document.types';
import type { SavedGroceryScan } from '@/modules/grocery/grocery.types';
import type { UserProfile } from '@/types/user';
import { deleteAllAppData, readStoredValue, removeStoredValue, writeStoredValue } from '@/services/storage/storage';
import { deleteCloudAiHistoryPreviews } from '@/services/sync/aiHistorySyncService';
import { deleteCloudDocumentSummaries } from '@/services/sync/documentSummarySyncService';
import { deleteCloudExpenses } from '@/services/sync/expenseSyncService';
import { deleteCloudGarbageSettings } from '@/services/sync/garbageSettingsSyncService';
import { deleteCloudGroceryScans } from '@/services/sync/groceryScanSyncService';
import { deleteCloudSavedPhrases } from '@/services/sync/savedPhraseSyncService';
import { deleteCloudProfileSettings } from '@/services/sync/syncService';
import { cancelAllNotifications } from '@/services/notifications/notificationService';
import { supabase } from '@/services/supabase/supabaseClient';

export const PRIVACY_EXPORT_VERSION = '1';

export type PrivacyLocalDataCategory =
  | 'profile'
  | 'savedAddress'
  | 'savedPhrases'
  | 'savedDocumentSummaries'
  | 'savedGroceryScans'
  | 'garbageSettings'
  | 'expenses'
  | 'reminderSettings'
  | 'aiSettings'
  | 'cloudSyncSettings'
  | 'aiHistory';

export type PrivacyActionResult =
  | { ok: true }
  | { ok: false; error: string };

async function attemptCloudDeletion(
  action: () => Promise<{ ok: boolean; error?: string }>,
): Promise<PrivacyActionResult> {
  try {
    const result = await action();
    return result.ok ? { ok: true } : { ok: false, error: result.error ?? 'Cloud deletion failed.' };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Cloud deletion failed.' };
  }
}

export type PrivacyExportPayload = {
  app: 'Japan Daily Buddy';
  exportedAt: string;
  version: string;
  data: {
    settings: {
      profile: UserProfile | null;
      garbageSettings: GarbageSettingsRecord | null;
      reminderSettings: ReminderSettings | null;
      aiSettings: AiSettings | null;
      cloudSyncSettings: CloudSyncSettings;
    };
    expenses: unknown[];
    savedPhrases: SavedPhrase[];
    savedDocumentSummaries: SavedDocumentSummary[];
    savedGroceryScans: SavedGroceryScan[];
    aiHistoryPreviews: AiHistoryItem[];
  };
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeProfile(value: unknown): UserProfile | null {
  if (!isPlainObject(value)) return null;
  if (
    typeof value.displayName !== 'string' ||
    typeof value.languagePreference !== 'string' ||
    typeof value.beginnerMode !== 'boolean' ||
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string'
  ) {
    return null;
  }

  return {
    displayName: value.displayName.trim(),
    languagePreference:
      value.languagePreference === 'taglish' || value.languagePreference === 'jp'
        ? value.languagePreference
        : 'en',
    prefecture: typeof value.prefecture === 'string' ? value.prefecture.trim() || undefined : undefined,
    city: typeof value.city === 'string' ? value.city.trim() || undefined : undefined,
    ward: typeof value.ward === 'string' ? value.ward.trim() || undefined : undefined,
    beginnerMode: value.beginnerMode,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function normalizeExpenses(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

const LOCAL_DATA_STORAGE_KEYS: Record<PrivacyLocalDataCategory, StorageKey> = {
  profile: STORAGE_KEYS.USER_PROFILE,
  savedAddress: STORAGE_KEYS.SAVED_ADDRESS,
  savedPhrases: STORAGE_KEYS.SAVED_PHRASES,
  savedDocumentSummaries: STORAGE_KEYS.SAVED_DOCUMENT_SUMMARIES,
  savedGroceryScans: STORAGE_KEYS.SAVED_GROCERY_SCANS,
  garbageSettings: STORAGE_KEYS.GARBAGE_SETTINGS,
  expenses: STORAGE_KEYS.EXPENSES,
  reminderSettings: STORAGE_KEYS.REMINDER_SETTINGS,
  aiSettings: STORAGE_KEYS.AI_SETTINGS,
  cloudSyncSettings: STORAGE_KEYS.CLOUD_SYNC_SETTINGS,
  aiHistory: STORAGE_KEYS.AI_HISTORY,
};

export async function buildPrivacyExportPayload(): Promise<PrivacyExportPayload> {
  const [
    profileValue,
    garbageSettingsValue,
    reminderValue,
    aiSettingsValue,
    cloudSyncValue,
    expensesValue,
    phrasesValue,
    documentSummariesValue,
    groceryScansValue,
    aiHistoryValue,
  ] = await Promise.all([
    readStoredValue<unknown>(STORAGE_KEYS.USER_PROFILE),
    readStoredValue<unknown>(STORAGE_KEYS.GARBAGE_SETTINGS),
    readStoredValue<unknown>(STORAGE_KEYS.REMINDER_SETTINGS),
    readStoredValue<unknown>(STORAGE_KEYS.AI_SETTINGS),
    readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
    readStoredValue<unknown>(STORAGE_KEYS.EXPENSES),
    readStoredValue<unknown>(STORAGE_KEYS.SAVED_PHRASES),
    readStoredValue<unknown>(STORAGE_KEYS.SAVED_DOCUMENT_SUMMARIES),
    readStoredValue<unknown>(STORAGE_KEYS.SAVED_GROCERY_SCANS),
    readStoredValue<unknown>(STORAGE_KEYS.AI_HISTORY),
  ]);

  return {
    app: 'Japan Daily Buddy',
    exportedAt: new Date().toISOString(),
    version: PRIVACY_EXPORT_VERSION,
    data: {
      settings: {
        profile: normalizeProfile(profileValue),
        garbageSettings: normalizeStoredGarbageSettings(garbageSettingsValue),
        reminderSettings: normalizeReminderSettings(reminderValue),
        aiSettings: normalizeAiSettings(aiSettingsValue),
        cloudSyncSettings: normalizeCloudSyncSettings(cloudSyncValue),
      },
      expenses: normalizeExpenses(expensesValue),
      savedPhrases: normalizeSavedPhrases(phrasesValue),
      savedDocumentSummaries: normalizeSavedDocumentSummaries(documentSummariesValue),
      savedGroceryScans: normalizeSavedGroceryScans(groceryScansValue),
      aiHistoryPreviews: normalizeAiHistory(aiHistoryValue),
    },
  };
}

export async function deleteLocalDataCategory(category: PrivacyLocalDataCategory) {
  const storageKey = LOCAL_DATA_STORAGE_KEYS[category];
  await removeStoredValue(storageKey);
}

export async function deleteAllLocalPrivacyData() {
  await cancelAllNotifications();
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data.session) {
      const result = await supabase.auth.signOut({ scope: 'local' });
      if (result.error) throw result.error;
    }
  }
  await deleteAllAppData();
}

export async function deleteCloudBackupData(): Promise<PrivacyActionResult> {
  const results = await Promise.all([
    attemptCloudDeletion(deleteCloudExpenses),
    attemptCloudDeletion(deleteCloudSavedPhrases),
    attemptCloudDeletion(deleteCloudGarbageSettings),
    attemptCloudDeletion(deleteCloudProfileSettings),
  ]);

  const current = normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
  const next: CloudSyncSettings = {
    ...current,
    syncExpenses: results[0].ok ? false : current.syncExpenses,
    syncSavedPhrases: results[1].ok ? false : current.syncSavedPhrases,
    syncGarbageSettings: results[2].ok ? false : current.syncGarbageSettings,
    syncProfileSettings: results[3].ok ? false : current.syncProfileSettings,
    lastExpenseSyncedAt: results[0].ok ? undefined : current.lastExpenseSyncedAt,
    lastSavedPhraseSyncedAt: results[1].ok ? undefined : current.lastSavedPhraseSyncedAt,
    lastGarbageSettingsSyncedAt: results[2].ok ? undefined : current.lastGarbageSettingsSyncedAt,
    lastProfileSettingsSyncedAt: results[3].ok ? undefined : current.lastProfileSettingsSyncedAt,
    updatedAt: new Date().toISOString(),
  };
  next.enabled = hasEnabledCloudSyncCategory(next);
  if (results.some((result) => result.ok)) {
    await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, next);
  }

  const error = results.find((result) => !result.ok)?.error;
  return error ? { ok: false, error } : { ok: true };
}

export async function deleteSensitiveCloudBackupData(): Promise<PrivacyActionResult> {
  const results = await Promise.all([
    attemptCloudDeletion(deleteCloudDocumentSummaries),
    attemptCloudDeletion(deleteCloudGroceryScans),
    attemptCloudDeletion(deleteCloudAiHistoryPreviews),
  ]);

  const current = normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
  const next: CloudSyncSettings = {
    ...current,
    syncDocumentSummaries: results[0].ok ? false : current.syncDocumentSummaries,
    syncGroceryScans: results[1].ok ? false : current.syncGroceryScans,
    syncAiHistoryPreviews: results[2].ok ? false : current.syncAiHistoryPreviews,
    lastDocumentSummarySyncedAt: results[0].ok ? undefined : current.lastDocumentSummarySyncedAt,
    lastGroceryScanSyncedAt: results[1].ok ? undefined : current.lastGroceryScanSyncedAt,
    lastAiHistoryPreviewSyncedAt: results[2].ok ? undefined : current.lastAiHistoryPreviewSyncedAt,
    updatedAt: new Date().toISOString(),
  };
  next.enabled = hasEnabledCloudSyncCategory(next);
  if (results.some((result) => result.ok)) {
    await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, next);
  }

  const error = results.find((result) => !result.ok)?.error;
  return error ? { ok: false, error } : { ok: true };
}
