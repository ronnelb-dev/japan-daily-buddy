import { type User } from '@supabase/supabase-js';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { supabase } from '@/services/supabase/supabaseClient';
import { COPY } from '@/constants/copy';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { getNotificationPermissions } from '@/services/notifications/notificationService';
import { disableLocalReminder, enableLocalReminder } from '@/services/notifications/reminderScheduler';
import { normalizeReminderSettings, type ReminderSettings } from '@/types/reminders';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';
import type { GarbageLocationSettings } from '@/modules/garbage/garbage.types';
import { getGarbageRulesForLocation, normalizeGarbageLocation } from '@/modules/garbage/garbage.utils';
import {
  GARBAGE_SETTINGS_LOCAL_ID,
  createGarbageSettingsRecord,
  normalizeStoredGarbageSettings,
  toGarbageLocation,
  type GarbageSettingsRecord,
} from '@/types/garbageSettings';
import type { UserProfile } from '@/types/user';

type CloudGarbageSettingsRow = {
  id?: string;
  user_id: string;
  local_id: string | null;
  prefecture: string | null;
  city: string | null;
  ward: string | null;
  selected_categories: unknown;
  reminder_enabled: boolean;
  evening_reminder_time: string | null;
  morning_reminder_time: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type GarbageSettingsSyncResult = {
  ok: boolean;
  error?: string;
  syncedAt?: string;
  garbageSettings?: GarbageSettingsRecord | null;
  reminderSettings?: ReminderSettings;
};

type GarbageSettingsSyncStatus = {
  isConfigured: boolean;
  isSignedIn: boolean;
  userEmail: string | null;
  enabled: boolean;
  syncGarbageSettings: boolean;
  lastGarbageSettingsSyncedAt: string | null;
  canSync: boolean;
  notice: string;
};

const GARBAGE_SYNC_NOTICE =
  'Garbage settings are saved on this device. They will sync when cloud backup is available.';

function isGarbageSettingsSyncEnabled(settings: CloudSyncSettings) {
  return settings.enabled && settings.syncGarbageSettings && settings.syncSensitiveData === false;
}

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

async function readCloudSyncSettings() {
  return normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
}

async function updateLastSyncedAt() {
  const current = await readCloudSyncSettings();
  const nextSettings: CloudSyncSettings = {
    ...current,
    lastGarbageSettingsSyncedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

function getLocationFromProfile(profile: UserProfile | null): GarbageLocationSettings | null {
  return normalizeGarbageLocation(profile);
}

async function getCurrentLocalState() {
  const [storedGarbageSettings, storedProfile, storedReminderSettings] = await Promise.all([
    readStoredValue<unknown>(STORAGE_KEYS.GARBAGE_SETTINGS),
    readStoredValue<UserProfile | null>(STORAGE_KEYS.USER_PROFILE),
    readStoredValue<unknown>(STORAGE_KEYS.REMINDER_SETTINGS),
  ]);

  const garbageSettings = normalizeStoredGarbageSettings(storedGarbageSettings);
  const reminderSettings = normalizeReminderSettings(storedReminderSettings);
  const profileLocation = getLocationFromProfile(storedProfile);

  const activeLocation = toGarbageLocation(garbageSettings) ?? profileLocation;
  const locationForSync = activeLocation
    ? garbageSettings ??
      createGarbageSettingsRecord(activeLocation, [], garbageSettings ?? undefined, reminderSettings.updatedAt)
    : null;
  const derivedSelectedCategories = activeLocation
    ? Array.from(new Set(getGarbageRulesForLocation(activeLocation).map((rule) => rule.category)))
    : [];

  const combinedUpdatedAt = [
    locationForSync?.updatedAt,
    reminderSettings.updatedAt,
    storedProfile?.updatedAt,
  ]
    .filter((value): value is string => Boolean(value && !Number.isNaN(Date.parse(value))))
    .sort((first, second) => second.localeCompare(first))[0] ?? new Date().toISOString();

  return {
    location: activeLocation,
    locationRecord: locationForSync
      ? {
          ...locationForSync,
          selectedCategories:
            locationForSync.selectedCategories.length > 0
              ? locationForSync.selectedCategories
              : derivedSelectedCategories,
        }
      : null,
    reminderSettings,
    combinedUpdatedAt,
  };
}

function deriveSelectedCategories(location: GarbageLocationSettings | null) {
  if (!location) return [];

  return Array.from(new Set(getGarbageRulesForLocation(location).map((rule) => rule.category)));
}

function toCloudRow(
  userId: string,
  locationRecord: GarbageSettingsRecord | null,
  reminderSettings: ReminderSettings,
  combinedUpdatedAt: string,
): CloudGarbageSettingsRow {
  return {
    user_id: userId,
    local_id: locationRecord?.localId ?? GARBAGE_SETTINGS_LOCAL_ID,
    prefecture: locationRecord?.prefecture ?? null,
    city: locationRecord?.city ?? null,
    ward: locationRecord?.ward ?? null,
    selected_categories: locationRecord?.selectedCategories ?? [],
    reminder_enabled: reminderSettings.trashRemindersEnabled,
    evening_reminder_time: reminderSettings.trashReminderEveningTime,
    morning_reminder_time: reminderSettings.trashReminderMorningTime,
    created_at: locationRecord?.createdAt ?? reminderSettings.createdAt,
    updated_at: combinedUpdatedAt,
    deleted_at: null,
  };
}

function fromCloudRow(row: CloudGarbageSettingsRow): {
  location: GarbageSettingsRecord | null;
  reminderSettings: ReminderSettings;
  updatedAt: string;
} {
  const location =
    row.prefecture && row.city && row.ward
      ? {
          prefecture: row.prefecture.trim(),
          city: row.city.trim(),
          ward: row.ward.trim(),
          selectedCategories: Array.isArray(row.selected_categories)
            ? row.selected_categories
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim())
                .filter(Boolean)
            : [],
          localId: row.local_id?.trim() || GARBAGE_SETTINGS_LOCAL_ID,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }
      : null;

  return {
    location,
    reminderSettings: normalizeReminderSettings({
      trashRemindersEnabled: row.reminder_enabled,
      moveInRemindersEnabled: false,
      emergencyBagReminderEnabled: false,
      weeklyExpenseReviewEnabled: false,
      trashReminderEveningTime: row.evening_reminder_time ?? '18:00',
      trashReminderMorningTime: row.morning_reminder_time ?? '08:00',
      weeklyExpenseReviewDay: 'Sunday',
      weeklyExpenseReviewTime: '18:00',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }),
    updatedAt: row.updated_at,
  };
}

async function rescheduleTrashReminder(
  location: GarbageLocationSettings | null,
  reminderSettings: ReminderSettings,
  currentSettings: ReminderSettings,
) {
  const nextSettings = await disableLocalReminder('trashReminder', currentSettings);

  if (!reminderSettings.trashRemindersEnabled || !location) {
    return nextSettings;
  }

  const permissions = await getNotificationPermissions();
  if (!permissions.granted) {
    return {
      ...nextSettings,
      trashRemindersEnabled: true,
      trashReminderEveningTime: reminderSettings.trashReminderEveningTime,
      trashReminderMorningTime: reminderSettings.trashReminderMorningTime,
      updatedAt: new Date().toISOString(),
    };
  }

  const enabledSettings = await enableLocalReminder('trashReminder', reminderSettings);
  return enabledSettings.settings;
}

export async function getGarbageSettingsSyncStatus(): Promise<GarbageSettingsSyncStatus> {
  const settings = await readCloudSyncSettings();
  const user = await getCurrentUser();

  return {
    isConfigured: Boolean(supabase),
    isSignedIn: Boolean(user),
    userEmail: user?.email ?? null,
    enabled: settings.enabled,
    syncGarbageSettings: settings.enabled && settings.syncGarbageSettings,
    lastGarbageSettingsSyncedAt: settings.lastGarbageSettingsSyncedAt ?? null,
    canSync: Boolean(user && supabase && settings.enabled && settings.syncGarbageSettings),
    notice: GARBAGE_SYNC_NOTICE,
  };
}

export async function enableGarbageSettingsCloudSync() {
  const current = await readCloudSyncSettings();
  const nextSettings: CloudSyncSettings = {
    ...createDefaultCloudSyncSettings(),
    ...current,
    enabled: true,
    syncGarbageSettings: true,
    syncSensitiveData: false,
    updatedAt: new Date().toISOString(),
  };

  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function disableGarbageSettingsCloudSync() {
  const current = await readCloudSyncSettings();
  const nextSettings: CloudSyncSettings = {
    ...current,
    syncGarbageSettings: false,
    syncSensitiveData: false,
    enabled:
      current.syncExpenses ||
      current.syncSavedPhrases ||
      current.syncDocumentSummaries ||
      current.syncGroceryScans ||
      current.syncAiHistoryPreviews ||
      current.syncSensitiveData,
    updatedAt: new Date().toISOString(),
  };

  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function syncGarbageSettingsToCloud(): Promise<GarbageSettingsSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isGarbageSettingsSyncEnabled(settings)) {
    return { ok: false, error: 'Garbage settings cloud backup is off.' };
  }

  const local = await getCurrentLocalState();
  const locationRecord = local.location
    ? createGarbageSettingsRecord(
        local.location,
        deriveSelectedCategories(local.location),
        local.locationRecord,
        local.combinedUpdatedAt,
      )
    : null;
  const row = toCloudRow(user.id, locationRecord, local.reminderSettings, local.combinedUpdatedAt);

  const { error } = await supabase.from('garbage_settings').upsert(row, {
    onConflict: 'user_id,local_id',
  });
  if (error) return { ok: false, error: error.message };

  const nextSettings = await updateLastSyncedAt();
  return { ok: true, syncedAt: nextSettings.lastGarbageSettingsSyncedAt };
}

export async function pullGarbageSettingsFromCloud(): Promise<GarbageSettingsSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isGarbageSettingsSyncEnabled(settings)) {
    return { ok: false, error: 'Garbage settings cloud backup is off.' };
  }

  const local = await getCurrentLocalState();
  const { data, error } = await supabase
    .from('garbage_settings')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!data) {
    const nextSettings = await updateLastSyncedAt();
    return {
      ok: true,
      syncedAt: nextSettings.lastGarbageSettingsSyncedAt,
      garbageSettings: local.locationRecord,
      reminderSettings: local.reminderSettings,
    };
  }

  const cloud = fromCloudRow(data as CloudGarbageSettingsRow);
  if (!cloud.location && !local.locationRecord) {
    const nextSettings = await updateLastSyncedAt();
    return {
      ok: true,
      syncedAt: nextSettings.lastGarbageSettingsSyncedAt,
      garbageSettings: null,
      reminderSettings: local.reminderSettings,
    };
  }

  const cloudUpdatedAt = cloud.updatedAt;
  if (cloudUpdatedAt.localeCompare(local.combinedUpdatedAt) <= 0) {
    const nextSettings = await updateLastSyncedAt();
    return {
      ok: true,
      syncedAt: nextSettings.lastGarbageSettingsSyncedAt,
      garbageSettings: local.locationRecord,
      reminderSettings: local.reminderSettings,
    };
  }

  const nextLocation =
    cloud.location ??
    (local.location
      ? createGarbageSettingsRecord(local.location, [], local.locationRecord, cloud.updatedAt)
      : null);
  if (nextLocation) {
    await writeStoredValue(STORAGE_KEYS.GARBAGE_SETTINGS, nextLocation);
  }

  const currentReminderSettings = local.reminderSettings;
  const nextReminderSettings = await rescheduleTrashReminder(
    toGarbageLocation(nextLocation),
    cloud.reminderSettings,
    currentReminderSettings,
  );
  await writeStoredValue(STORAGE_KEYS.REMINDER_SETTINGS, nextReminderSettings);

  const nextSettings = await updateLastSyncedAt();
  return {
    ok: true,
    syncedAt: nextSettings.lastGarbageSettingsSyncedAt,
    garbageSettings: nextLocation,
    reminderSettings: nextReminderSettings,
  };
}

export async function mergeLocalAndCloudGarbageSettings(): Promise<GarbageSettingsSyncResult> {
  const pulled = await pullGarbageSettingsFromCloud();
  if (!pulled.ok) return pulled;

  return pulled;
}

export async function getLastGarbageSettingsSyncAt() {
  const settings = await readCloudSyncSettings();
  return settings.lastGarbageSettingsSyncedAt ?? null;
}

export async function deleteCloudGarbageSettings() {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in to delete cloud garbage settings.' };

  const [profileResult, settingsResult, garbageResult] = await Promise.all([
    supabase.from('profiles').delete().eq('user_id', user.id),
    supabase.from('user_settings').delete().eq('user_id', user.id),
    supabase.from('garbage_settings').delete().eq('user_id', user.id),
  ]);

  const error = profileResult.error ?? settingsResult.error ?? garbageResult.error;
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
