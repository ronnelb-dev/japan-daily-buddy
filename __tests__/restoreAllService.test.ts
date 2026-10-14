import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { supabase } from '@/services/supabase/supabaseClient';
import { restoreAllEnabledBackups } from '@/services/sync/restoreAllService';
import { pullExpensesFromCloud } from '@/services/sync/expenseSyncService';
import { pullSavedPhrasesFromCloud } from '@/services/sync/savedPhraseSyncService';
import { pullGarbageSettingsFromCloud } from '@/services/sync/garbageSettingsSyncService';
import { restoreProfileSettingsFromCloud } from '@/services/sync/syncService';
import { pullDocumentSummariesFromCloud } from '@/services/sync/documentSummarySyncService';
import { pullGroceryScansFromCloud } from '@/services/sync/groceryScanSyncService';
import { pullAiHistoryPreviewsFromCloud } from '@/services/sync/aiHistorySyncService';

jest.mock('@/services/storage/storage', () => ({ readStoredValue: jest.fn(), writeStoredValue: jest.fn() }));
jest.mock('@/services/supabase/supabaseClient', () => ({
  supabase: { auth: { getUser: jest.fn() }, from: jest.fn() },
}));
jest.mock('@/services/sync/expenseSyncService', () => ({ pullExpensesFromCloud: jest.fn() }));
jest.mock('@/services/sync/savedPhraseSyncService', () => ({ pullSavedPhrasesFromCloud: jest.fn() }));
jest.mock('@/services/sync/garbageSettingsSyncService', () => ({ pullGarbageSettingsFromCloud: jest.fn() }));
jest.mock('@/services/sync/syncService', () => ({ restoreProfileSettingsFromCloud: jest.fn() }));
jest.mock('@/services/sync/documentSummarySyncService', () => ({ pullDocumentSummariesFromCloud: jest.fn() }));
jest.mock('@/services/sync/groceryScanSyncService', () => ({ pullGroceryScansFromCloud: jest.fn() }));
jest.mock('@/services/sync/aiHistorySyncService', () => ({ pullAiHistoryPreviewsFromCloud: jest.fn() }));

const pulls = [
  restoreProfileSettingsFromCloud, pullExpensesFromCloud, pullSavedPhrasesFromCloud,
  pullGarbageSettingsFromCloud, pullDocumentSummariesFromCloud,
  pullGroceryScansFromCloud, pullAiHistoryPreviewsFromCloud,
];
const allSettings = {
  enabled: true, syncProfileSettings: true, syncExpenses: true, syncSavedPhrases: true,
  syncGarbageSettings: true, syncSensitiveData: true, syncDocumentSummaries: true,
  syncGroceryScans: true, syncAiHistoryPreviews: true,
};
let available: Set<string>;

beforeEach(() => {
  jest.clearAllMocks();
  available = new Set([
    'profiles', 'user_settings', 'expenses', 'saved_phrases', 'garbage_settings',
    'saved_document_summaries', 'saved_grocery_scans', 'ai_history_previews',
  ]);
  (readStoredValue as jest.Mock).mockResolvedValue(allSettings);
  (supabase!.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  (supabase!.from as jest.Mock).mockImplementation((table: string) => {
    const response = () => Promise.resolve({ data: available.has(table) ? [{ id: 'row-1' }] : [], error: null });
    return { select: () => ({ eq: () => ({ limit: response, is: () => ({ limit: response }) }) }) };
  });
  for (const pull of pulls) (pull as jest.Mock).mockResolvedValue({ ok: true });
});

it('downloads all seven enabled categories without any upload and prefers cloud garbage settings', async () => {
  const result = await restoreAllEnabledBackups();
  expect(result.ok).toBe(true);
  expect(result.categories).toHaveLength(7);
  expect(result.categories.every((item) => item.status === 'restored')).toBe(true);
  for (const pull of pulls) expect(pull).toHaveBeenCalledTimes(1);
  expect(pullGarbageSettingsFromCloud).toHaveBeenCalledWith({ preferCloud: true });
  expect(writeStoredValue).not.toHaveBeenCalled();
});

it('honors independent switches and sensitive consent', async () => {
  (readStoredValue as jest.Mock).mockResolvedValue({ ...allSettings,
    syncProfileSettings: false, syncSavedPhrases: false, syncGarbageSettings: false,
    syncSensitiveData: false });
  const result = await restoreAllEnabledBackups();
  expect(result.categories.filter((item) => item.status === 'restored').map((item) => item.category)).toEqual(['Expenses']);
  expect(pullExpensesFromCloud).toHaveBeenCalledTimes(1);
  expect(pullDocumentSummariesFromCloud).not.toHaveBeenCalled();
  expect(pullGroceryScansFromCloud).not.toHaveBeenCalled();
  expect(pullAiHistoryPreviewsFromCloud).not.toHaveBeenCalled();
});

it('preserves local data and timestamps when cloud copies are absent', async () => {
  available.clear();
  const result = await restoreAllEnabledBackups();
  expect(result.categories.every((item) => item.status === 'skipped')).toBe(true);
  for (const pull of pulls) expect(pull).not.toHaveBeenCalled();
  expect(writeStoredValue).not.toHaveBeenCalled();
});

it('reports a failed category without hiding successful categories', async () => {
  (pullExpensesFromCloud as jest.Mock).mockResolvedValue({ ok: false, error: 'network error' });
  const result = await restoreAllEnabledBackups();
  expect(result.ok).toBe(false);
  expect(result.categories.find((item) => item.category === 'Expenses')).toEqual({
    category: 'Expenses', status: 'failed', detail: 'network error',
  });
  expect(result.categories.find((item) => item.category === 'Saved phrases')?.status).toBe('restored');
});
