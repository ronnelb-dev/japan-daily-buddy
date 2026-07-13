import { useCallback, useEffect, useMemo, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import {
  createAiHistoryId,
  createAiHistoryKey,
  normalizeAiHistory,
  type AiHistoryInput,
  type AiHistoryItem,
  type AiHistoryResultSource,
  type AiHistorySourceModule,
} from '@/types/aiHistory';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';

type AddAiHistoryItemInput = AiHistoryInput;

export function useAiHistory() {
  const [aiHistory, setAiHistory] = useState<AiHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const storedValue = await readStoredValue<unknown>(STORAGE_KEYS.AI_HISTORY);
      setAiHistory(normalizeAiHistory(storedValue));
    } catch (caughtError) {
      setAiHistory([]);
      setError(caughtError instanceof Error ? caughtError.message : 'AI history could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const persist = useCallback(async (nextHistory: AiHistoryItem[]) => {
    setIsSaving(true);
    setError(null);

    try {
      await writeStoredValue(STORAGE_KEYS.AI_HISTORY, nextHistory);
      setAiHistory(nextHistory);
      return true;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'AI history could not be updated.');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const addAiHistoryItem = useCallback(
    async (input: AddAiHistoryItemInput) => {
      const normalizedInput = {
        ...input,
        title: input.title.trim(),
        inputPreview: input.inputPreview.trim(),
        resultPreview: input.resultPreview.trim(),
        savedResultId: input.savedResultId?.trim() || undefined,
        warnings: input.warnings?.map((item) => item.trim()).filter(Boolean).slice(0, 5),
        disclaimer: input.disclaimer?.trim() || undefined,
      };

      if (!normalizedInput.title || !normalizedInput.inputPreview || !normalizedInput.resultPreview) {
        return false;
      }

      const nextKey = createAiHistoryKey(normalizedInput);
      if (aiHistory.some((item) => createAiHistoryKey(item) === nextKey)) {
        return true;
      }

      const nextItem: AiHistoryItem = {
        ...normalizedInput,
        id: createAiHistoryId(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      return persist([nextItem, ...aiHistory]);
    },
    [aiHistory, persist],
  );

  const removeAiHistoryItem = useCallback(
    async (id: string) => persist(aiHistory.filter((item) => item.id !== id)),
    [aiHistory, persist],
  );

  const clearAiHistory = useCallback(async () => persist([]), [persist]);

  const getAiHistoryByModule = useCallback(
    (module: AiHistorySourceModule) => aiHistory.filter((item) => item.sourceModule === module),
    [aiHistory],
  );

  const getRecentAiHistory = useCallback(
    (count = 10) => aiHistory.slice(0, count),
    [aiHistory],
  );

  const historyByModule = useMemo(
    () =>
      ({
        document: aiHistory.filter((item) => item.sourceModule === 'document'),
        grocery: aiHistory.filter((item) => item.sourceModule === 'grocery'),
        conversation: aiHistory.filter((item) => item.sourceModule === 'conversation'),
        clinic: aiHistory.filter((item) => item.sourceModule === 'clinic'),
        work: aiHistory.filter((item) => item.sourceModule === 'work'),
      }) as Record<AiHistorySourceModule, AiHistoryItem[]>,
    [aiHistory],
  );

  return {
    aiHistory,
    historyByModule,
    isLoading,
    isSaving,
    error,
    reload,
    addAiHistoryItem,
    removeAiHistoryItem,
    clearAiHistory,
    getAiHistoryByModule,
    getRecentAiHistory,
  };
}
