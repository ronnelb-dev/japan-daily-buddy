import { useCallback, useEffect, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import {
  createDefaultAiSettings,
  normalizeAiSettings,
  normalizeLegacyAiSettings,
  type AiSettings,
} from '@/types/ai';

export function useAiSettings() {
  const [value, setValue] = useState<AiSettings>(createDefaultAiSettings());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const storedValue = await readStoredValue<unknown>(STORAGE_KEYS.AI_SETTINGS);

      if (storedValue === null) {
        const legacyValue = await readStoredValue<unknown>(STORAGE_KEYS.SETTINGS);
        const migratedLegacy = normalizeLegacyAiSettings(legacyValue);

        if (migratedLegacy) {
          const nextValue = normalizeAiSettings({
            ...createDefaultAiSettings(),
            ...migratedLegacy,
          });
          setValue(nextValue);
          await writeStoredValue(STORAGE_KEYS.AI_SETTINGS, nextValue);
          return;
        }

        setValue(createDefaultAiSettings());
        return;
      }

      setValue(normalizeAiSettings(storedValue));
    } catch (caughtError) {
      setValue(createDefaultAiSettings());
      setError(caughtError instanceof Error ? caughtError.message : 'AI settings could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const save = useCallback(async (nextValue: AiSettings) => {
    setIsSaving(true);
    setError(null);

    try {
      await writeStoredValue(STORAGE_KEYS.AI_SETTINGS, nextValue);
      setValue(nextValue);
      return true;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'AI settings could not be saved.');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  return {
    value,
    isLoading,
    isSaving,
    error,
    reload,
    save,
  };
}
