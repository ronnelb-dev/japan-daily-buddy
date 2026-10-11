import { useCallback, useEffect, useMemo, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { useStoredState } from '@/hooks/useStoredState';
import {
  disableCloudSync,
  enableCloudSync,
  getCloudSyncStatus,
  getLastExpenseSyncAt,
  pullExpensesFromCloud,
  syncExpensesToCloud,
} from '@/services/sync/expenseSyncService';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';

export function useExpenseSync() {
  const storedSyncSettings = useStoredState<CloudSyncSettings>(
    STORAGE_KEYS.CLOUD_SYNC_SETTINGS,
    createDefaultCloudSyncSettings(),
  );
  const reloadStoredSyncSettings = storedSyncSettings.reload;
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getCloudSyncStatus>> | null>(
    null,
  );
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
      const nextStatus = await getCloudSyncStatus();
      setStatus(nextStatus);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Cloud sync could not be loaded.');
    } finally {
      setIsRefreshing(false);
    }
  }, [reloadStoredSyncSettings]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const enableBackup = useCallback(async () => {
    setError(null);
    const nextSettings: CloudSyncSettings = await enableCloudSync();
    await storedSyncSettings.save(nextSettings);
    await refresh();
    return nextSettings;
  }, [refresh, storedSyncSettings]);

  const disableBackup = useCallback(async () => {
    setError(null);
    const nextSettings: CloudSyncSettings = await disableCloudSync();
    await storedSyncSettings.save(nextSettings);
    await refresh();
    return nextSettings;
  }, [refresh, storedSyncSettings]);

  const syncNow = useCallback(async () => {
    setIsSyncing(true);
    setError(null);

    try {
      const pushResult = await syncExpensesToCloud();
      if (!pushResult.ok) {
        throw new Error(pushResult.error ?? 'Expense backup could not be uploaded.');
      }

      const pullResult = await pullExpensesFromCloud();
      if (!pullResult.ok) {
        throw new Error(pullResult.error ?? 'Expense backup could not be restored.');
      }

      const updatedAt = await getLastExpenseSyncAt();
      await refresh();

      return { ok: true as const, syncedAt: updatedAt ?? pullResult.syncedAt ?? null };
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Expenses could not be synced.');
      return { ok: false as const, error: caughtError instanceof Error ? caughtError.message : 'Expenses could not be synced.' };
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
