import { useCallback, useEffect, useMemo, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import {
  createSavedPhraseKey,
  normalizeSavedPhrases,
  type SavedPhrase,
  type SavePhraseInput,
} from '@/types/savedPhrase';

function createSavedPhraseId() {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `saved-phrase-${Date.now()}-${randomSuffix}`;
}

export function useSavedPhrases() {
  const [savedPhrases, setSavedPhrases] = useState<SavedPhrase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const storedValue = await readStoredValue<unknown>(STORAGE_KEYS.SAVED_PHRASES);
      setSavedPhrases(normalizeSavedPhrases(storedValue));
    } catch (caughtError) {
      setSavedPhrases([]);
      setError(caughtError instanceof Error ? caughtError.message : 'Saved phrases could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const persist = useCallback(async (nextPhrases: SavedPhrase[]) => {
    setIsSaving(true);
    setError(null);

    try {
      await writeStoredValue(STORAGE_KEYS.SAVED_PHRASES, nextPhrases);
      setSavedPhrases(nextPhrases);
      return true;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Saved phrases could not be updated.');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const savedPhraseKeys = useMemo(() => new Set(savedPhrases.map(createSavedPhraseKey)), [savedPhrases]);

  const isPhraseSaved = useCallback(
    (phrase: Pick<SavedPhrase, 'sourceModule' | 'japanese' | 'romaji' | 'englishMeaning'>) => {
      return savedPhraseKeys.has(createSavedPhraseKey(phrase));
    },
    [savedPhraseKeys],
  );

  const savePhrase = useCallback(
    async (phrase: SavePhraseInput) => {
      if (isPhraseSaved(phrase)) return true;

      const now = new Date().toISOString();
      const nextPhrase: SavedPhrase = {
        ...phrase,
        id: createSavedPhraseId(),
        resultSource: phrase.resultSource,
        situation: phrase.situation.trim(),
        category: phrase.category.trim(),
        japanese: phrase.japanese.trim(),
        romaji: phrase.romaji.trim(),
        englishMeaning: phrase.englishMeaning.trim(),
        taglishMeaning: phrase.taglishMeaning?.trim() || undefined,
        notes: phrase.notes?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };

      return persist([nextPhrase, ...savedPhrases]);
    },
    [isPhraseSaved, persist, savedPhrases],
  );

  const removePhrase = useCallback(
    async (phraseOrId: string | Pick<SavedPhrase, 'sourceModule' | 'japanese' | 'romaji' | 'englishMeaning'>) => {
      const nextPhrases =
        typeof phraseOrId === 'string'
          ? savedPhrases.filter((phrase) => phrase.id !== phraseOrId)
          : savedPhrases.filter((phrase) => createSavedPhraseKey(phrase) !== createSavedPhraseKey(phraseOrId));

      return persist(nextPhrases);
    },
    [persist, savedPhrases],
  );

  const toggleSavedPhrase = useCallback(
    async (phrase: SavePhraseInput) => {
      if (isPhraseSaved(phrase)) {
        return removePhrase(phrase);
      }

      return savePhrase(phrase);
    },
    [isPhraseSaved, removePhrase, savePhrase],
  );

  const clearSavedPhrases = useCallback(async () => {
    return persist([]);
  }, [persist]);

  return {
    savedPhrases,
    isLoading,
    isSaving,
    error,
    reload,
    savePhrase,
    removePhrase,
    isPhraseSaved,
    toggleSavedPhrase,
    clearSavedPhrases,
  };
}
