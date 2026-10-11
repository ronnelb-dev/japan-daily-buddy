import { supabase } from '@/services/supabase/supabaseClient';
import { deleteCloudGarbageSettings } from '@/services/sync/garbageSettingsSyncService';

jest.mock('@/services/supabase/supabaseClient', () => ({
  supabase: { auth: { getUser: jest.fn() }, from: jest.fn() },
}));
jest.mock('@/services/notifications/notificationService', () => ({
  getNotificationPermissions: jest.fn(),
}));
jest.mock('@/services/notifications/reminderScheduler', () => ({
  disableLocalReminder: jest.fn(), enableLocalReminder: jest.fn(),
}));
jest.mock('@/services/storage/storage', () => ({
  readStoredValue: jest.fn(), writeStoredValue: jest.fn(),
}));

it('deletes only the garbage settings table', async () => {
  (supabase!.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'user-1' } } });
  const eq = jest.fn().mockResolvedValue({ error: null });
  (supabase!.from as jest.Mock).mockReturnValue({ delete: () => ({ eq }) });

  expect(await deleteCloudGarbageSettings()).toEqual({ ok: true });
  expect(supabase!.from).toHaveBeenCalledTimes(1);
  expect(supabase!.from).toHaveBeenCalledWith('garbage_settings');
  expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
});
