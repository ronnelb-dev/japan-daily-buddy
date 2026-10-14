export type CloudSyncSettings = {
  enabled: boolean;
  syncExpenses: boolean;
  syncSavedPhrases: boolean;
  syncGarbageSettings: boolean;
  syncProfileSettings: boolean;
  syncSensitiveData: boolean;
  syncDocumentSummaries: boolean;
  syncGroceryScans: boolean;
  syncAiHistoryPreviews: boolean;
  lastExpenseSyncedAt?: string;
  lastSavedPhraseSyncedAt?: string;
  lastGarbageSettingsSyncedAt?: string;
  lastProfileSettingsSyncedAt?: string;
  lastDocumentSummarySyncedAt?: string;
  lastGroceryScanSyncedAt?: string;
  lastAiHistoryPreviewSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export function createDefaultCloudSyncSettings(now = new Date().toISOString()): CloudSyncSettings {
  return {
    enabled: false,
    syncExpenses: false,
    syncSavedPhrases: false,
    syncGarbageSettings: false,
    syncProfileSettings: false,
    syncSensitiveData: false,
    syncDocumentSummaries: false,
    syncGroceryScans: false,
    syncAiHistoryPreviews: false,
    lastAiHistoryPreviewSyncedAt: undefined,
    createdAt: now,
    updatedAt: now,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeTimestamp(value: unknown, fallback: string) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

export function normalizeCloudSyncSettings(value: unknown): CloudSyncSettings {
  const defaults = createDefaultCloudSyncSettings();

  if (!isPlainObject(value)) return defaults;

  return {
    enabled: value.enabled === true,
    syncExpenses: value.syncExpenses === true,
    syncSavedPhrases: value.syncSavedPhrases === true,
    syncGarbageSettings: value.syncGarbageSettings === true,
    syncProfileSettings: value.syncProfileSettings === true,
    syncSensitiveData: value.syncSensitiveData === true,
    syncDocumentSummaries: value.syncDocumentSummaries === true,
    syncGroceryScans: value.syncGroceryScans === true,
    syncAiHistoryPreviews: value.syncAiHistoryPreviews === true,
    lastExpenseSyncedAt:
      typeof value.lastExpenseSyncedAt === 'string' &&
      !Number.isNaN(Date.parse(value.lastExpenseSyncedAt))
        ? value.lastExpenseSyncedAt
        : typeof value.lastSyncedAt === 'string' && !Number.isNaN(Date.parse(value.lastSyncedAt))
        ? value.lastSyncedAt
        : undefined,
    lastSavedPhraseSyncedAt:
      typeof value.lastSavedPhraseSyncedAt === 'string' &&
      !Number.isNaN(Date.parse(value.lastSavedPhraseSyncedAt))
        ? value.lastSavedPhraseSyncedAt
        : typeof value.lastSyncedAt === 'string' && !Number.isNaN(Date.parse(value.lastSyncedAt))
        ? value.lastSyncedAt
        : undefined,
    lastGarbageSettingsSyncedAt:
      typeof value.lastGarbageSettingsSyncedAt === 'string' &&
      !Number.isNaN(Date.parse(value.lastGarbageSettingsSyncedAt))
        ? value.lastGarbageSettingsSyncedAt
        : typeof value.lastSyncedAt === 'string' && !Number.isNaN(Date.parse(value.lastSyncedAt))
        ? value.lastSyncedAt
        : undefined,
    lastProfileSettingsSyncedAt:
      typeof value.lastProfileSettingsSyncedAt === 'string' &&
      !Number.isNaN(Date.parse(value.lastProfileSettingsSyncedAt))
        ? value.lastProfileSettingsSyncedAt
        : undefined,
    lastDocumentSummarySyncedAt:
      typeof value.lastDocumentSummarySyncedAt === 'string' &&
      !Number.isNaN(Date.parse(value.lastDocumentSummarySyncedAt))
        ? value.lastDocumentSummarySyncedAt
        : typeof value.lastSyncedAt === 'string' && !Number.isNaN(Date.parse(value.lastSyncedAt))
        ? value.lastSyncedAt
        : undefined,
    lastGroceryScanSyncedAt:
      typeof value.lastGroceryScanSyncedAt === 'string' &&
      !Number.isNaN(Date.parse(value.lastGroceryScanSyncedAt))
        ? value.lastGroceryScanSyncedAt
        : typeof value.lastSyncedAt === 'string' && !Number.isNaN(Date.parse(value.lastSyncedAt))
        ? value.lastSyncedAt
        : undefined,
    lastAiHistoryPreviewSyncedAt:
      typeof value.lastAiHistoryPreviewSyncedAt === 'string' &&
      !Number.isNaN(Date.parse(value.lastAiHistoryPreviewSyncedAt))
        ? value.lastAiHistoryPreviewSyncedAt
        : typeof value.lastSyncedAt === 'string' && !Number.isNaN(Date.parse(value.lastSyncedAt))
        ? value.lastSyncedAt
        : undefined,
    createdAt: normalizeTimestamp(value.createdAt, defaults.createdAt),
    updatedAt: normalizeTimestamp(value.updatedAt, defaults.updatedAt),
  };
}

export type CloudSyncCategory =
  | 'syncExpenses'
  | 'syncSavedPhrases'
  | 'syncGarbageSettings'
  | 'syncProfileSettings';

export function hasEnabledCloudSyncCategory(settings: CloudSyncSettings): boolean {
  return settings.syncExpenses || settings.syncSavedPhrases || settings.syncGarbageSettings ||
    settings.syncProfileSettings || settings.syncSensitiveData || settings.syncDocumentSummaries ||
    settings.syncGroceryScans || settings.syncAiHistoryPreviews;
}

export function withCloudSyncCategory(
  settings: CloudSyncSettings,
  category: CloudSyncCategory,
  enabled: boolean,
): CloudSyncSettings {
  const next = { ...settings, [category]: enabled, updatedAt: new Date().toISOString() };
  return { ...next, enabled: enabled || hasEnabledCloudSyncCategory(next) };
}

export function withCloudSyncPatch(
  settings: CloudSyncSettings,
  changes: Partial<Pick<CloudSyncSettings,
    'syncSensitiveData' | 'syncDocumentSummaries' | 'syncGroceryScans' | 'syncAiHistoryPreviews'>>,
): CloudSyncSettings {
  const next = { ...settings, ...changes, updatedAt: new Date().toISOString() };
  return { ...next, enabled: hasEnabledCloudSyncCategory(next) };
}
