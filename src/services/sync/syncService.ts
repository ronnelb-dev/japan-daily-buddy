import { STORAGE_KEYS } from '@/constants/storageKeys';
import { COPY } from '@/constants/copy';
import { cancelAllNotifications, getNotificationPermissions } from '@/services/notifications/notificationService';
import { enableLocalReminder, getReminderReadiness } from '@/services/notifications/reminderScheduler';
import { supabase } from '@/services/supabase/supabaseClient';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { normalizeAiSettings } from '@/types/ai';
import { normalizeCloudSyncSettings, withCloudSyncCategory, type CloudSyncSettings } from '@/types/cloudSync';
import { normalizeReminderSettings, type ReminderSettings } from '@/types/reminders';
import type { UserProfile } from '@/types/user';

type CloudProfileRow = {
  display_name: string | null;
  language_preference: string | null;
  beginner_mode: boolean | null;
  prefecture: string | null;
  city: string | null;
  ward: string | null;
  created_at: string;
  updated_at: string;
};

type CloudUserSettingsRow = {
  ai_settings: unknown;
  reminder_settings: unknown;
};

type SyncResult = {
  ok: boolean;
  error?: string;
  syncedAt?: string;
  restoredProfile?: boolean;
  restoredSettings?: boolean;
  warnings?: string[];
};

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

async function readCloudSyncSettings() {
  return normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
}

async function recordSuccessfulSync(): Promise<string> {
  const current = await readCloudSyncSettings();
  const timestamp = new Date().toISOString();
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, {
    ...current,
    lastProfileSettingsSyncedAt: timestamp,
    updatedAt: timestamp,
  } satisfies CloudSyncSettings);
  return timestamp;
}

function cloudProfileToLocal(row: CloudProfileRow): UserProfile | null {
  if (!row.display_name?.trim()) return null;
  return {
    displayName: row.display_name.trim(),
    languagePreference: row.language_preference === 'taglish' || row.language_preference === 'jp'
      ? row.language_preference : 'en',
    prefecture: row.prefecture?.trim() || undefined,
    city: row.city?.trim() || undefined,
    ward: row.ward?.trim() || undefined,
    beginnerMode: row.beginner_mode === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function stripDeviceNotificationIds(settings: ReminderSettings): ReminderSettings {
  const {
    trashReminderNotificationIds: _trash,
    moveInReminderNotificationIds: _moveIn,
    emergencyBagReminderNotificationId: _emergency,
    weeklyExpenseReviewNotificationId: _weekly,
    ...portableSettings
  } = settings;
  return portableSettings;
}

async function restoreLocalReminders(cloudValue: unknown): Promise<{ settings: ReminderSettings; warnings: string[] }> {
  let settings = stripDeviceNotificationIds(normalizeReminderSettings(cloudValue));
  const warnings: string[] = [];
  await cancelAllNotifications();
  const permissions = await getNotificationPermissions();
  const reminderTypes = [
    ['trashReminder', 'trashRemindersEnabled'],
    ['emergencyBagReminder', 'emergencyBagReminderEnabled'],
    ['weeklyExpenseReview', 'weeklyExpenseReviewEnabled'],
  ] as const;
  for (const [type, field] of reminderTypes) {
    if (!settings[field]) continue;
    const readiness = await getReminderReadiness(type);
    if (!permissions.granted || !readiness.ready) {
      settings = { ...settings, [field]: false };
      warnings.push(`${type}: ${permissions.granted ? readiness.message : 'notification permission is unavailable'}`);
      continue;
    }
    try {
      settings = (await enableLocalReminder(type, settings)).settings;
    } catch (error) {
      settings = { ...settings, [field]: false };
      warnings.push(`${type}: ${error instanceof Error ? error.message : 'could not be scheduled'}`);
    }
  }
  if (settings.moveInRemindersEnabled) {
    settings = { ...settings, moveInRemindersEnabled: false };
    warnings.push('Move-in reminders need task due dates and were not restored.');
  }
  return { settings, warnings };
}

export async function setProfileSettingsBackupEnabled(enabled: boolean) {
  const current = await readCloudSyncSettings();
  const next = withCloudSyncCategory(current, 'syncProfileSettings', enabled);
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, next);
  return next;
}

export async function backupProfileSettingsToCloud(): Promise<SyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };
  const settings = await readCloudSyncSettings();
  if (!settings.enabled || !settings.syncProfileSettings) {
    return { ok: false, error: 'Profile and settings backup is off.' };
  }
  try {
    const [profile, reminderValue, aiValue] = await Promise.all([
      readStoredValue<UserProfile | null>(STORAGE_KEYS.USER_PROFILE),
      readStoredValue<unknown>(STORAGE_KEYS.REMINDER_SETTINGS),
      readStoredValue<unknown>(STORAGE_KEYS.AI_SETTINGS),
    ]);
    if (!profile && reminderValue === null && aiValue === null) {
      return { ok: false, error: 'There is no local profile or settings to back up.' };
    }
    if (profile) {
      const { error } = await supabase.from('profiles').upsert({
        user_id: user.id,
        email: user.email ?? null,
        display_name: profile.displayName,
        language_preference: profile.languagePreference,
        beginner_mode: profile.beginnerMode,
        prefecture: profile.prefecture ?? null,
        city: profile.city ?? null,
        ward: profile.ward ?? null,
        created_at: profile.createdAt,
        updated_at: profile.updatedAt,
      }, { onConflict: 'user_id' });
      if (error) return { ok: false, error: error.message };
    }
    const reminders = stripDeviceNotificationIds(normalizeReminderSettings(reminderValue));
    const ai = normalizeAiSettings(aiValue);
    const now = new Date().toISOString();
    const { error } = await supabase.from('user_settings').upsert({
      user_id: user.id,
      language_preference: profile?.languagePreference ?? null,
      beginner_mode: profile?.beginnerMode ?? null,
      ai_settings: ai,
      reminder_settings: reminders,
      created_at: reminders.createdAt,
      updated_at: now,
    }, { onConflict: 'user_id' });
    if (error) return { ok: false, error: error.message };
    return { ok: true, syncedAt: await recordSuccessfulSync() };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Profile and settings could not be backed up.' };
  }
}

export async function restoreProfileSettingsFromCloud(): Promise<SyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };
  const settings = await readCloudSyncSettings();
  if (!settings.enabled || !settings.syncProfileSettings) {
    return { ok: false, error: 'Profile and settings backup is off.' };
  }
  try {
    const [profileResult, settingsResult] = await Promise.all([
      supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    if (profileResult.error) return { ok: false, error: profileResult.error.message };
    if (settingsResult.error) return { ok: false, error: settingsResult.error.message };
    const profile = profileResult.data ? cloudProfileToLocal(profileResult.data as CloudProfileRow) : null;
    const cloudSettings = settingsResult.data as CloudUserSettingsRow | null;
    if (!profile && !cloudSettings) return { ok: false, error: 'No profile or settings backup was found.' };

    if (profile) await writeStoredValue(STORAGE_KEYS.USER_PROFILE, profile);
    if (cloudSettings?.ai_settings != null) {
      await writeStoredValue(STORAGE_KEYS.AI_SETTINGS, normalizeAiSettings(cloudSettings.ai_settings));
    }
    let warnings: string[] = [];
    if (cloudSettings?.reminder_settings != null) {
      const restored = await restoreLocalReminders(cloudSettings.reminder_settings);
      warnings = restored.warnings;
      await writeStoredValue(STORAGE_KEYS.REMINDER_SETTINGS, restored.settings);
    }
    return {
      ok: true,
      syncedAt: await recordSuccessfulSync(),
      restoredProfile: Boolean(profile),
      restoredSettings: Boolean(cloudSettings),
      warnings,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Profile and settings could not be restored.' };
  }
}

export async function deleteCloudProfileSettings(): Promise<SyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };
  const [profileResult, settingsResult] = await Promise.all([
    supabase.from('profiles').delete().eq('user_id', user.id),
    supabase.from('user_settings').delete().eq('user_id', user.id),
  ]);
  const error = profileResult.error ?? settingsResult.error;
  return error ? { ok: false, error: error.message } : { ok: true };
}
