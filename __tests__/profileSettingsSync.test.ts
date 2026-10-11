import { STORAGE_KEYS } from '@/constants/storageKeys';
import { cancelAllNotifications, getNotificationPermissions } from '@/services/notifications/notificationService';
import { getReminderReadiness } from '@/services/notifications/reminderScheduler';
import { supabase } from '@/services/supabase/supabaseClient';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import {
  backupProfileSettingsToCloud,
  deleteCloudProfileSettings,
  restoreProfileSettingsFromCloud,
  stripDeviceNotificationIds,
} from '@/services/sync/syncService';
import { createDefaultReminderSettings } from '@/types/reminders';

jest.mock('@/services/storage/storage', () => ({
  readStoredValue: jest.fn(),
  writeStoredValue: jest.fn(),
}));
jest.mock('@/services/supabase/supabaseClient', () => ({
  supabase: { auth: { getUser: jest.fn() }, from: jest.fn() },
}));
jest.mock('@/services/notifications/notificationService', () => ({
  cancelAllNotifications: jest.fn(),
  getNotificationPermissions: jest.fn(),
}));
jest.mock('@/services/notifications/reminderScheduler', () => ({
  enableLocalReminder: jest.fn(),
  getReminderReadiness: jest.fn(),
}));

const store = new Map<string, unknown>();
const upsert = jest.fn();
const deleteEq = jest.fn();
const maybeSingle = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  store.clear();
  store.set(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, { enabled: true, syncProfileSettings: true });
  (readStoredValue as jest.Mock).mockImplementation(async (key: string) => store.get(key) ?? null);
  (writeStoredValue as jest.Mock).mockImplementation(async (key: string, value: unknown) => { store.set(key, value); });
  (supabase!.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'user-1', email: 'ana@example.com' } } });
  upsert.mockResolvedValue({ error: null });
  deleteEq.mockResolvedValue({ error: null });
  maybeSingle.mockResolvedValue({ data: null, error: null });
  (supabase!.from as jest.Mock).mockImplementation(() => ({
    upsert,
    select: () => ({ eq: () => ({ maybeSingle }) }),
    delete: () => ({ eq: deleteEq }),
  }));
  (cancelAllNotifications as jest.Mock).mockResolvedValue(undefined);
  (getNotificationPermissions as jest.Mock).mockResolvedValue({ granted: false });
  (getReminderReadiness as jest.Mock).mockResolvedValue({ ready: true });
});

it('backs up the full profile repeatedly using user_id and excludes notification IDs', async () => {
  store.set(STORAGE_KEYS.USER_PROFILE, {
    displayName: 'Ana', languagePreference: 'taglish', beginnerMode: true,
    prefecture: 'Tokyo', city: 'Shinjuku', ward: 'Shinjuku',
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  });
  store.set(STORAGE_KEYS.REMINDER_SETTINGS, {
    ...createDefaultReminderSettings(), weeklyExpenseReviewEnabled: true,
    weeklyExpenseReviewNotificationId: 'device-specific-id',
  });
  store.set(STORAGE_KEYS.AI_SETTINGS, { realAiEnabled: true, provider: 'gemini', requireConfirmationBeforeSending: true });

  expect((await backupProfileSettingsToCloud()).ok).toBe(true);
  expect((await backupProfileSettingsToCloud()).ok).toBe(true);
  expect(upsert).toHaveBeenCalledTimes(4);
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
    prefecture: 'Tokyo', city: 'Shinjuku', ward: 'Shinjuku',
  }), { onConflict: 'user_id' });
  const settingsRow = upsert.mock.calls[1][0];
  expect(settingsRow.reminder_settings.weeklyExpenseReviewNotificationId).toBeUndefined();
  expect(store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS)).toHaveProperty('lastProfileSettingsSyncedAt');
});

it('does not record success when the cloud write fails', async () => {
  store.set(STORAGE_KEYS.USER_PROFILE, {
    displayName: 'Ana', languagePreference: 'en', beginnerMode: true,
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  });
  upsert.mockResolvedValueOnce({ error: { message: 'network error' } });
  expect(await backupProfileSettingsToCloud()).toEqual({ ok: false, error: 'network error' });
  expect(store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS)).not.toHaveProperty('lastProfileSettingsSyncedAt');
});

it('keeps local values when no cloud backup exists', async () => {
  store.set(STORAGE_KEYS.USER_PROFILE, { displayName: 'Local' });
  expect(await restoreProfileSettingsFromCloud()).toEqual({
    ok: false, error: 'No profile or settings backup was found.',
  });
  expect(store.get(STORAGE_KEYS.USER_PROFILE)).toEqual({ displayName: 'Local' });
  expect(store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS)).not.toHaveProperty('lastProfileSettingsSyncedAt');
});

it('keeps local values and the timestamp unchanged when cloud restore fails', async () => {
  maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'request failed' } });
  store.set(STORAGE_KEYS.USER_PROFILE, { displayName: 'Local' });
  expect(await restoreProfileSettingsFromCloud()).toEqual({ ok: false, error: 'request failed' });
  expect(store.get(STORAGE_KEYS.USER_PROFILE)).toEqual({ displayName: 'Local' });
  expect(store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS)).not.toHaveProperty('lastProfileSettingsSyncedAt');
});

it('replaces matching local values and reports reminders that cannot be scheduled', async () => {
  const profile = {
    display_name: 'Cloud Ana', language_preference: 'taglish', beginner_mode: false,
    prefecture: 'Osaka', city: 'Osaka', ward: 'Naniwa',
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-02-01T00:00:00Z',
  };
  const reminders = {
    ...createDefaultReminderSettings(), weeklyExpenseReviewEnabled: true,
    weeklyExpenseReviewNotificationId: 'old-device-id',
  };
  maybeSingle
    .mockResolvedValueOnce({ data: profile, error: null })
    .mockResolvedValueOnce({ data: { ai_settings: { realAiEnabled: true }, reminder_settings: reminders }, error: null });
  store.set(STORAGE_KEYS.USER_PROFILE, { displayName: 'Local' });
  const result = await restoreProfileSettingsFromCloud();
  expect(result.ok).toBe(true);
  expect(result.warnings?.length).toBe(1);
  expect(store.get(STORAGE_KEYS.USER_PROFILE)).toMatchObject({ displayName: 'Cloud Ana', ward: 'Naniwa' });
  expect(store.get(STORAGE_KEYS.REMINDER_SETTINGS)).toMatchObject({
    weeklyExpenseReviewEnabled: false,
  });
  expect((store.get(STORAGE_KEYS.REMINDER_SETTINGS) as Record<string, unknown>).weeklyExpenseReviewNotificationId).toBeUndefined();
  expect(cancelAllNotifications).toHaveBeenCalledTimes(1);
});

it('strips all device-specific notification IDs', () => {
  expect(stripDeviceNotificationIds({
    ...createDefaultReminderSettings(),
    trashReminderNotificationIds: ['trash'],
    moveInReminderNotificationIds: ['move'],
    emergencyBagReminderNotificationId: 'bag',
    weeklyExpenseReviewNotificationId: 'week',
  })).toEqual(expect.not.objectContaining({
    trashReminderNotificationIds: expect.anything(),
  }));
});

it('deletes both profile and app preference rows by user', async () => {
  expect(await deleteCloudProfileSettings()).toEqual({ ok: true });
  expect(supabase!.from).toHaveBeenCalledWith('profiles');
  expect(supabase!.from).toHaveBeenCalledWith('user_settings');
  expect(deleteEq).toHaveBeenCalledTimes(2);
  expect(deleteEq).toHaveBeenCalledWith('user_id', 'user-1');
});
