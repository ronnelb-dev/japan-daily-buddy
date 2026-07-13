import { STORAGE_KEYS } from '@/constants/storageKeys';
import type { StorageKey } from '@/constants/storageKeys';
import { normalizeAiHistory, type AiHistoryItem } from '@/types/aiHistory';
import { normalizeCloudSyncSettings, type CloudSyncSettings } from '@/types/cloudSync';
import { normalizeReminderSettings, type ReminderSettings } from '@/types/reminders';
import { normalizeSavedDocumentSummaries } from '@/hooks/useSavedDocumentSummaries';
import { normalizeSavedGroceryScans } from '@/hooks/useSavedGroceryScans';
import { normalizeSavedPhrases, type SavedPhrase } from '@/types/savedPhrase';
import { normalizeAiSettings, type AiSettings } from '@/types/ai';
import { normalizeStoredGarbageSettings, type GarbageSettingsRecord } from '@/types/garbageSettings';
import type { SavedDocumentSummary } from '@/modules/document/document.types';
import type { SavedGroceryScan } from '@/modules/grocery/grocery.types';
import type { UserProfile } from '@/types/user';
import { readStoredValue, removeStoredValue } from '@/services/storage/storage';
import { deleteCloudAiHistoryPreviews } from '@/services/sync/aiHistorySyncService';
import { deleteCloudDocumentSummaries } from '@/services/sync/documentSummarySyncService';
import { deleteCloudExpenses } from '@/services/sync/expenseSyncService';
import { deleteCloudGarbageSettings } from '@/services/sync/garbageSettingsSyncService';
import { deleteCloudGroceryScans } from '@/services/sync/groceryScanSyncService';
import { deleteCloudSavedPhrases } from '@/services/sync/savedPhraseSyncService';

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
    reminderValue,
    aiSettingsValue,
    cloudSyncValue,
    garbageSettingsValue,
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
  const localKeys = Object.values(LOCAL_DATA_STORAGE_KEYS);

  await Promise.all(localKeys.map((key) => removeStoredValue(key)));
}

export async function deleteCloudBackupData(): Promise<PrivacyActionResult> {
  const results = await Promise.all([
    deleteCloudExpenses(),
    deleteCloudSavedPhrases(),
    deleteCloudGarbageSettings(),
  ]);

  const error = results.find((result) => !result.ok)?.error ?? null;
  if (error) {
    return { ok: false, error };
  }

  return { ok: true };
}

export async function deleteSensitiveCloudBackupData(): Promise<PrivacyActionResult> {
  const results = await Promise.all([
    deleteCloudDocumentSummaries(),
    deleteCloudGroceryScans(),
    deleteCloudAiHistoryPreviews(),
  ]);

  const error = results.find((result) => !result.ok)?.error ?? null;
  if (error) {
    return { ok: false, error };
  }

  return { ok: true };
}
