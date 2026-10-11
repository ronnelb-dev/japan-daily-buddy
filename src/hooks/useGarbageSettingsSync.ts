import { useCallback, useEffect, useMemo, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { useStoredState } from '@/hooks/useStoredState';
import {
  disableGarbageSettingsCloudSync,
  enableGarbageSettingsCloudSync,
  getGarbageSettingsSyncStatus,
  getLastGarbageSettingsSyncAt,
  pullGarbageSettingsFromCloud,
  syncGarbageSettingsToCloud,
} from '@/services/sync/garbageSettingsSyncService';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';

export function useGarbageSettingsSync() {
  const storedSyncSettings = useStoredState<CloudSyncSettings>(
    STORAGE_KEYS.CLOUD_SYNC_SETTINGS,
    createDefaultCloudSyncSettings(),
  );
  const reloadStoredSyncSettings = storedSyncSettings.reload;
  const [status, setStatus] = useState<
    Awaited<ReturnType<typeof getGarbageSettingsSyncStatus>> | null
  >(null);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncSettings = useMemo(
    () => normalizeCloudSyncSettings(storedSyncSettings.value),
    [storedSyncSettings.value],
  );

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);

    try {
      await reloadStoredSyncSettings();
      const nextStatus = await getGarbageSettingsSyncStatus();
      setStatus(nextStatus);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Garbage settings sync could not be loaded.',
      );
    } finally {
      setIsRefreshing(false);
    }
  }, [reloadStoredSyncSettings]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const enableBackup = useCallback(async () => {
    setError(null);
    const nextSettings: CloudSyncSettings = await enableGarbageSettingsCloudSync();
    await storedSyncSettings.save(nextSettings);
    await refresh();
    return nextSettings;
  }, [refresh, storedSyncSettings]);

  const disableBackup = useCallback(async () => {
    setError(null);
    const nextSettings: CloudSyncSettings = await disableGarbageSettingsCloudSync();
    await storedSyncSettings.save(nextSettings);
    await refresh();
    return nextSettings;
  }, [refresh, storedSyncSettings]);

  const syncNow = useCallback(async () => {
    setIsSyncing(true);
    setError(null);

    try {
      const pushResult = await syncGarbageSettingsToCloud();
      if (!pushResult.ok) {
        throw new Error(pushResult.error ?? 'Garbage settings backup could not be uploaded.');
      }

      const pullResult = await pullGarbageSettingsFromCloud();
      if (!pullResult.ok) {
        throw new Error(pullResult.error ?? 'Garbage settings backup could not be restored.');
      }

      const updatedAt = await getLastGarbageSettingsSyncAt();
      await refresh();

      return { ok: true as const, syncedAt: updatedAt ?? pullResult.syncedAt ?? null };
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : 'Garbage settings could not be synced.';
      setError(message);
      return { ok: false as const, error: message };
    } finally {
      setIsSyncing(false);
    }
  }, [refresh]);

  return {
    status,
    syncSettings,
    isRefreshing,
    isSyncing,
    error: error ?? storedSyncSettings.error ?? null,
    enableBackup,
    disableBackup,
    syncNow,
    refresh,
  };
}
