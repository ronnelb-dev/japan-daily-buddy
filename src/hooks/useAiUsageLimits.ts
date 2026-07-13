import { useCallback, useEffect, useMemo, useState } from 'react';

import { AI_USAGE_LIMITS } from '@/constants/aiUsage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import {
  createDefaultAiUsageState,
  ensureAiUsageForToday,
  getLocalDateKey,
  normalizeAiUsageState,
  type AiUsageState,
} from '@/types/aiUsage';

type UsageKind = 'text' | 'image';

function isToday(value: AiUsageState | null) {
  return Boolean(value && value.dateKey === getLocalDateKey());
}

export function useAiUsageLimits() {
  const [usageState, setUsageState] = useState<AiUsageState>(createDefaultAiUsageState());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persist = useCallback(async (nextState: AiUsageState) => {
    setIsSaving(true);
    setError(null);

    try {
      await writeStoredValue(STORAGE_KEYS.AI_USAGE_LIMITS, nextState);
      setUsageState(nextState);
      return true;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'AI usage limits could not be saved.');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const storedValue = await readStoredValue<unknown>(STORAGE_KEYS.AI_USAGE_LIMITS);
      const normalized = normalizeAiUsageState(storedValue);
      setUsageState(normalized);
      if (!storedValue || !isToday(normalized)) {
        await writeStoredValue(STORAGE_KEYS.AI_USAGE_LIMITS, normalized);
      }
    } catch (caughtError) {
      const defaults = createDefaultAiUsageState();
      setUsageState(defaults);
      setError(caughtError instanceof Error ? caughtError.message : 'AI usage limits could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const resetUsageForToday = useCallback(async () => {
    return persist(createDefaultAiUsageState());
  }, [persist]);

  const ensureToday = useCallback(async () => {
    const todayState = ensureAiUsageForToday(usageState);
    if (todayState.dateKey !== usageState.dateKey) {
      await persist(todayState);
      return todayState;
    }
    return usageState;
  }, [persist, usageState]);

  const canUseTextAi = useCallback(() => {
    const activeState = ensureAiUsageForToday(usageState);
    return activeState.textRequestsUsed < AI_USAGE_LIMITS.textRequestsPerDay;
  }, [usageState]);

  const canUseImageAi = useCallback(() => {
    const activeState = ensureAiUsageForToday(usageState);
    return activeState.imageRequestsUsed < AI_USAGE_LIMITS.imageRequestsPerDay;
  }, [usageState]);

  const incrementUsage = useCallback(
    async (kind: UsageKind) => {
      const activeState = await ensureToday();
      const nextState = {
        ...activeState,
        textRequestsUsed:
          kind === 'text'
            ? Math.min(activeState.textRequestsUsed + 1, AI_USAGE_LIMITS.textRequestsPerDay)
            : activeState.textRequestsUsed,
        imageRequestsUsed:
          kind === 'image'
            ? Math.min(activeState.imageRequestsUsed + 1, AI_USAGE_LIMITS.imageRequestsPerDay)
            : activeState.imageRequestsUsed,
        lastRequestAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return persist(nextState);
    },
    [ensureToday, persist],
  );

  const incrementTextUsage = useCallback(async () => incrementUsage('text'), [incrementUsage]);
  const incrementImageUsage = useCallback(async () => incrementUsage('image'), [incrementUsage]);

  const getRemainingTextRequests = useCallback(() => {
    const activeState = ensureAiUsageForToday(usageState);
    return Math.max(0, AI_USAGE_LIMITS.textRequestsPerDay - activeState.textRequestsUsed);
  }, [usageState]);

  const getRemainingImageRequests = useCallback(() => {
    const activeState = ensureAiUsageForToday(usageState);
    return Math.max(0, AI_USAGE_LIMITS.imageRequestsPerDay - activeState.imageRequestsUsed);
  }, [usageState]);

  const activeUsageState = useMemo(() => ensureAiUsageForToday(usageState), [usageState]);

  return {
    usageState: activeUsageState,
    isLoading,
    isSaving,
    error,
    reload,
    canUseTextAi,
    canUseImageAi,
    incrementTextUsage,
    incrementImageUsage,
    resetUsageForToday,
    getRemainingTextRequests,
    getRemainingImageRequests,
  };
}
