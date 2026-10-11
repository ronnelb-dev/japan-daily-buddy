import { STORAGE_KEYS } from '@/constants/storageKeys';
import { cancelAllNotifications } from '@/services/notifications/notificationService';
import { supabase } from '@/services/supabase/supabaseClient';
import { deleteAllAppData, readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { deleteCloudExpenses } from '@/services/sync/expenseSyncService';
import { deleteCloudSavedPhrases } from '@/services/sync/savedPhraseSyncService';
import { deleteCloudGarbageSettings } from '@/services/sync/garbageSettingsSyncService';
import { deleteCloudProfileSettings } from '@/services/sync/syncService';
import {
  buildPrivacyExportPayload,
  deleteAllLocalPrivacyData,
  deleteCloudBackupData,
} from '@/services/privacy/privacyDataService';

jest.mock('@/services/storage/storage', () => ({
  readStoredValue: jest.fn(),
  writeStoredValue: jest.fn(),
  deleteAllAppData: jest.fn(),
  removeStoredValue: jest.fn(),
}));
jest.mock('@/services/notifications/notificationService', () => ({
  cancelAllNotifications: jest.fn(),
}));
jest.mock('@/services/supabase/supabaseClient', () => ({
  supabase: { auth: { getSession: jest.fn(), signOut: jest.fn() } },
}));
jest.mock('@/services/sync/expenseSyncService', () => ({ deleteCloudExpenses: jest.fn() }));
jest.mock('@/services/sync/savedPhraseSyncService', () => ({ deleteCloudSavedPhrases: jest.fn() }));
jest.mock('@/services/sync/garbageSettingsSyncService', () => ({ deleteCloudGarbageSettings: jest.fn() }));
jest.mock('@/services/sync/syncService', () => ({ deleteCloudProfileSettings: jest.fn() }));
jest.mock('@/services/sync/aiHistorySyncService', () => ({ deleteCloudAiHistoryPreviews: jest.fn() }));
jest.mock('@/services/sync/documentSummarySyncService', () => ({ deleteCloudDocumentSummaries: jest.fn() }));
jest.mock('@/services/sync/groceryScanSyncService', () => ({ deleteCloudGroceryScans: jest.fn() }));

const store = new Map<string, unknown>();

beforeEach(() => {
  jest.clearAllMocks();
  store.clear();
  (readStoredValue as jest.Mock).mockImplementation(async (key: string) => store.get(key) ?? null);
  (writeStoredValue as jest.Mock).mockImplementation(async (key: string, value: unknown) => { store.set(key, value); });
  (cancelAllNotifications as jest.Mock).mockResolvedValue(undefined);
  (deleteAllAppData as jest.Mock).mockResolvedValue(undefined);
  (supabase!.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null });
  (supabase!.auth.signOut as jest.Mock).mockResolvedValue({ error: null });
});

it('exports each setting from its matching storage key', async () => {
  store.set(STORAGE_KEYS.USER_PROFILE, {
    displayName: 'Ana', languagePreference: 'taglish', beginnerMode: true,
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  });
  store.set(STORAGE_KEYS.GARBAGE_SETTINGS, {
    localId: 'garbage-settings', prefecture: 'Tokyo', city: 'Shinjuku', ward: 'Shinjuku',
    selectedCategories: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  });
  store.set(STORAGE_KEYS.REMINDER_SETTINGS, { weeklyExpenseReviewEnabled: true });
  store.set(STORAGE_KEYS.AI_SETTINGS, { realAiEnabled: true, provider: 'gemini', requireConfirmationBeforeSending: false });
  store.set(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, { enabled: true, syncExpenses: true });

  const payload = await buildPrivacyExportPayload();
  expect(payload.data.settings.profile?.displayName).toBe('Ana');
  expect(payload.data.settings.garbageSettings?.ward).toBe('Shinjuku');
  expect(payload.data.settings.reminderSettings?.weeklyExpenseReviewEnabled).toBe(true);
  expect(payload.data.settings.aiSettings?.realAiEnabled).toBe(true);
  expect(payload.data.settings.cloudSyncSettings.syncExpenses).toBe(true);
});

it('cancels reminders, signs out locally, and clears every app storage key', async () => {
  await deleteAllLocalPrivacyData();
  expect(cancelAllNotifications).toHaveBeenCalledTimes(1);
  expect(supabase!.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  expect(deleteAllAppData).toHaveBeenCalledTimes(1);
  expect((cancelAllNotifications as jest.Mock).mock.invocationCallOrder[0])
    .toBeLessThan((supabase!.auth.signOut as jest.Mock).mock.invocationCallOrder[0]);
});

it('does not claim a completed reset when local sign-out fails', async () => {
  (supabase!.auth.signOut as jest.Mock).mockResolvedValueOnce({ error: new Error('sign-out failed') });
  await expect(deleteAllLocalPrivacyData()).rejects.toThrow('sign-out failed');
  expect(deleteAllAppData).not.toHaveBeenCalled();
});

it('deletes non-sensitive cloud records and disables only their switches', async () => {
  store.set(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, {
    enabled: true, syncExpenses: true, syncSavedPhrases: true,
    syncGarbageSettings: true, syncProfileSettings: true, syncSensitiveData: true,
    syncDocumentSummaries: true,
  });
  for (const fn of [deleteCloudExpenses, deleteCloudSavedPhrases, deleteCloudGarbageSettings, deleteCloudProfileSettings]) {
    (fn as jest.Mock).mockResolvedValue({ ok: true });
  }
  expect(await deleteCloudBackupData()).toEqual({ ok: true });
  expect(deleteCloudProfileSettings).toHaveBeenCalledTimes(1);
  expect(store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS)).toMatchObject({
    enabled: true, syncExpenses: false, syncSavedPhrases: false,
    syncGarbageSettings: false, syncProfileSettings: false,
    syncSensitiveData: true, syncDocumentSummaries: true,
  });
});

it('keeps failed categories enabled and turns off categories that were deleted', async () => {
  const settings = {
    enabled: true,
    syncExpenses: true,
    syncSavedPhrases: true,
    lastExpenseSyncedAt: '2026-01-01T00:00:00Z',
    lastSavedPhraseSyncedAt: '2026-01-01T00:00:00Z',
  };
  store.set(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, settings);
  (deleteCloudExpenses as jest.Mock).mockResolvedValue({ ok: false, error: 'network error' });
  for (const fn of [deleteCloudSavedPhrases, deleteCloudGarbageSettings, deleteCloudProfileSettings]) {
    (fn as jest.Mock).mockResolvedValue({ ok: true });
  }
  expect(await deleteCloudBackupData()).toEqual({ ok: false, error: 'network error' });
  expect(store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS)).toMatchObject({
    enabled: true,
    syncExpenses: true,
    syncSavedPhrases: false,
    lastExpenseSyncedAt: '2026-01-01T00:00:00Z',
  });
  expect((store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS) as Record<string, unknown>).lastSavedPhraseSyncedAt)
    .toBeUndefined();
});
