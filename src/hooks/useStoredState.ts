import { useCallback, useEffect, useRef, useState } from 'react';

import type { StorageKey } from '@/constants/storageKeys';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';

export function useStoredState<T>(key: StorageKey, defaultValue: T) {
  const defaultValueRef = useRef(defaultValue);
  const [value, setValue] = useState<T>(defaultValue);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const storedValue = await readStoredValue<T>(key);
      setValue(storedValue ?? defaultValueRef.current);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Local data could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, [key]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const save = useCallback(
    async (nextValue: T) => {
      setIsSaving(true);
      setError(null);

      try {
        await writeStoredValue(key, nextValue);
        setValue(nextValue);
        return true;
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : 'Local data could not be saved.');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [key],
  );

  return {
    value,
    isLoading,
    isSaving,
    error,
    reload,
    save,
  };
}
