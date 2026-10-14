import { STORAGE_KEYS } from '@/constants/storageKeys';
import { COPY } from '@/constants/copy';
import { readStoredValue } from '@/services/storage/storage';
import { supabase } from '@/services/supabase/supabaseClient';
import { pullExpensesFromCloud } from '@/services/sync/expenseSyncService';
import { pullSavedPhrasesFromCloud } from '@/services/sync/savedPhraseSyncService';
import { pullGarbageSettingsFromCloud } from '@/services/sync/garbageSettingsSyncService';
import { restoreProfileSettingsFromCloud } from '@/services/sync/syncService';
import { pullDocumentSummariesFromCloud } from '@/services/sync/documentSummarySyncService';
import { pullGroceryScansFromCloud } from '@/services/sync/groceryScanSyncService';
import { pullAiHistoryPreviewsFromCloud } from '@/services/sync/aiHistorySyncService';
import { normalizeCloudSyncSettings, type CloudSyncSettings } from '@/types/cloudSync';

export type RestoreCategory =
  | 'Profile and settings' | 'Expenses' | 'Saved phrases' | 'Garbage settings'
  | 'Document summaries' | 'Grocery scans' | 'AI history previews';

export type RestoreCategoryResult = {
  category: RestoreCategory;
  status: 'restored' | 'skipped' | 'failed';
  detail?: string;
};

export type RestoreAllResult = {
  ok: boolean;
  error?: string;
  categories: RestoreCategoryResult[];
};

type RestoreStep = {
  category: RestoreCategory;
  enabled: (settings: CloudSyncSettings) => boolean;
  tables: string[];
  restore: () => Promise<{ ok: boolean; error?: string; warnings?: string[] }>;
};

const RESTORE_STEPS: RestoreStep[] = [
  { category: 'Profile and settings', enabled: (s) => s.syncProfileSettings,
    tables: ['profiles', 'user_settings'], restore: restoreProfileSettingsFromCloud },
  { category: 'Expenses', enabled: (s) => s.syncExpenses,
    tables: ['expenses'], restore: pullExpensesFromCloud },
  { category: 'Saved phrases', enabled: (s) => s.syncSavedPhrases,
    tables: ['saved_phrases'], restore: pullSavedPhrasesFromCloud },
  { category: 'Garbage settings', enabled: (s) => s.syncGarbageSettings,
    tables: ['garbage_settings'], restore: () => pullGarbageSettingsFromCloud({ preferCloud: true }) },
  { category: 'Document summaries', enabled: (s) => s.syncSensitiveData && s.syncDocumentSummaries,
    tables: ['saved_document_summaries'], restore: pullDocumentSummariesFromCloud },
  { category: 'Grocery scans', enabled: (s) => s.syncSensitiveData && s.syncGroceryScans,
    tables: ['saved_grocery_scans'], restore: pullGroceryScansFromCloud },
  { category: 'AI history previews', enabled: (s) => s.syncSensitiveData && s.syncAiHistoryPreviews,
    tables: ['ai_history_previews'], restore: pullAiHistoryPreviewsFromCloud },
];

async function hasCloudCopy(tables: string[], userId: string): Promise<boolean> {
  if (!supabase) throw new Error(COPY.privacy.cloudUnavailable);
  for (const table of tables) {
    let query = supabase.from(table).select('id').eq('user_id', userId);
    if (table !== 'profiles' && table !== 'user_settings') {
      query = query.is('deleted_at', null);
    }
    const { data, error } = await query.limit(1);
    if (error) throw new Error(error.message);
    if (data?.length) return true;
  }
  return false;
}

/** Pull only. Never use a push-first "Sync now" action to restore a fresh device. */
export async function restoreAllEnabledBackups(): Promise<RestoreAllResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable, categories: [] };
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return { ok: false, error: error?.message ?? COPY.privacy.signInForBackup, categories: [] };
  }
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const categories: RestoreCategoryResult[] = [];
  for (const step of RESTORE_STEPS) {
    if (!settings.enabled || !step.enabled(settings)) {
      categories.push({ category: step.category, status: 'skipped', detail: 'Backup switch is off.' });
      continue;
    }
    try {
      if (!(await hasCloudCopy(step.tables, data.user.id))) {
        categories.push({ category: step.category, status: 'skipped', detail: 'No cloud copy found.' });
        continue;
      }
      const result = await step.restore();
      categories.push(result.ok
        ? { category: step.category, status: 'restored', detail: result.warnings?.join('; ') }
        : { category: step.category, status: 'failed', detail: result.error ?? 'Restore failed.' });
    } catch (caughtError) {
      categories.push({ category: step.category, status: 'failed',
        detail: caughtError instanceof Error ? caughtError.message : 'Restore failed.' });
    }
  }
  return { ok: categories.every((item) => item.status !== 'failed'), categories };
}
