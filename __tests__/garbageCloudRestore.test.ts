import { STORAGE_KEYS } from '@/constants/storageKeys';
import { supabase } from '@/services/supabase/supabaseClient';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { disableLocalReminder } from '@/services/notifications/reminderScheduler';
import { pullGarbageSettingsFromCloud } from '@/services/sync/garbageSettingsSyncService';
import { createDefaultReminderSettings } from '@/types/reminders';

jest.mock('@/services/supabase/supabaseClient', () => ({
  supabase: { auth: { getUser: jest.fn() }, from: jest.fn() },
}));
jest.mock('@/services/storage/storage', () => ({ readStoredValue: jest.fn(), writeStoredValue: jest.fn() }));
jest.mock('@/services/notifications/notificationService', () => ({ getNotificationPermissions: jest.fn() }));
jest.mock('@/services/notifications/reminderScheduler', () => ({
  disableLocalReminder: jest.fn(), enableLocalReminder: jest.fn(),
}));

const store = new Map<string, unknown>();

beforeEach(() => {
  jest.clearAllMocks();
  store.clear();
  store.set(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, { enabled: true, syncGarbageSettings: true });
  store.set(STORAGE_KEYS.GARBAGE_SETTINGS, {
    prefecture: 'Osaka', city: 'Osaka', ward: 'Naniwa', selectedCategories: ['burnable'],
    localId: 'garbage-settings', createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-14T00:00:00Z',
  });
  store.set(STORAGE_KEYS.REMINDER_SETTINGS, createDefaultReminderSettings('2026-10-14T00:00:00Z'));
  (readStoredValue as jest.Mock).mockImplementation(async (key: string) => store.get(key) ?? null);
  (writeStoredValue as jest.Mock).mockImplementation(async (key: string, value: unknown) => { store.set(key, value); });
  (supabase!.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'user-1' } } });
  const cloudRow = {
    id: 'uuid-1', user_id: 'user-1', local_id: 'demo-2026-garbage',
    prefecture: 'Tokyo', city: 'Shinjuku', ward: 'Shinjuku',
    selected_categories: ['burnable', 'plastic'], reminder_enabled: false,
    evening_reminder_time: '18:00', morning_reminder_time: '08:00',
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', deleted_at: null,
  };
  (supabase!.from as jest.Mock).mockReturnValue({
    select: () => ({ eq: () => ({ is: () => ({ order: () => ({ limit: () => ({
      maybeSingle: async () => ({ data: cloudRow, error: null }),
    }) }) }) }) }),
  });
  (disableLocalReminder as jest.Mock).mockImplementation(async (_type, settings) => ({
    ...settings, trashRemindersEnabled: false,
  }));
});

it('explicit restore accepts an older cloud copy over newer local garbage settings', async () => {
  const result = await pullGarbageSettingsFromCloud({ preferCloud: true });
  expect(result.ok).toBe(true);
  expect(store.get(STORAGE_KEYS.GARBAGE_SETTINGS)).toMatchObject({
    prefecture: 'Tokyo', city: 'Shinjuku', ward: 'Shinjuku', localId: 'demo-2026-garbage',
  });
  expect(store.get(STORAGE_KEYS.CLOUD_SYNC_SETTINGS)).toHaveProperty('lastGarbageSettingsSyncedAt');
});

it('ordinary sync still keeps a newer local copy', async () => {
  const result = await pullGarbageSettingsFromCloud();
  expect(result.ok).toBe(true);
  expect(store.get(STORAGE_KEYS.GARBAGE_SETTINGS)).toMatchObject({ prefecture: 'Osaka' });
});
