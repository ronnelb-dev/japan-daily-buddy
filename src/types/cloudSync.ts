export type CloudSyncSettings = {
  enabled: boolean;
  syncExpenses: boolean;
  syncSavedPhrases: boolean;
  syncGarbageSettings: boolean;
  syncSensitiveData: boolean;
  syncDocumentSummaries: boolean;
  syncGroceryScans: boolean;
  syncAiHistoryPreviews: boolean;
  lastExpenseSyncedAt?: string;
  lastSavedPhraseSyncedAt?: string;
  lastGarbageSettingsSyncedAt?: string;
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
