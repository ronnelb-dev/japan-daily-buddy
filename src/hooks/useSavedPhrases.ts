import { useCallback, useEffect, useMemo, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import type { SavedPhrase, SavePhraseInput } from '@/types/savedPhrase';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanOptionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function normalizeSavedPhrase(value: unknown): SavedPhrase | null {
  if (!isPlainObject(value)) return null;

  const sourceModule = value.sourceModule;
  const id = value.id;
  const situation = value.situation;
  const category = value.category;
  const japanese = value.japanese;
  const romaji = value.romaji;
  const englishMeaning = value.englishMeaning;
  const createdAt = value.createdAt;

  if (sourceModule !== 'clinic' && sourceModule !== 'conversation' && sourceModule !== 'work') {
    return null;
  }

  if (
    typeof id !== 'string' ||
    typeof situation !== 'string' ||
    typeof category !== 'string' ||
    typeof japanese !== 'string' ||
    typeof romaji !== 'string' ||
    typeof englishMeaning !== 'string' ||
    typeof createdAt !== 'string'
  ) {
    return null;
  }

  const normalized: SavedPhrase = {
    id: id.trim(),
    sourceModule,
    situation: situation.trim(),
    category: category.trim(),
    japanese: japanese.trim(),
    romaji: romaji.trim(),
    englishMeaning: englishMeaning.trim(),
    taglishMeaning: cleanOptionalString(value.taglishMeaning),
    notes: cleanOptionalString(value.notes),
    createdAt: createdAt.trim(),
  };

  if (
    !normalized.id ||
    !normalized.situation ||
    !normalized.category ||
    !normalized.japanese ||
    !normalized.romaji ||
    !normalized.englishMeaning ||
    Number.isNaN(Date.parse(normalized.createdAt))
  ) {
    return null;
  }

  return normalized;
}

export function normalizeSavedPhrases(value: unknown): SavedPhrase[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(normalizeSavedPhrase)
    .filter((phrase): phrase is SavedPhrase => phrase !== null);
}

function getPhraseKey(phrase: Pick<SavedPhrase, 'sourceModule' | 'japanese' | 'romaji' | 'englishMeaning'>) {
  return [phrase.sourceModule, phrase.japanese, phrase.romaji, phrase.englishMeaning]
    .map((part) => part.trim().toLowerCase())
    .join('|');
}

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

  const savedPhraseKeys = useMemo(() => new Set(savedPhrases.map(getPhraseKey)), [savedPhrases]);

  const isPhraseSaved = useCallback(
    (phrase: Pick<SavedPhrase, 'sourceModule' | 'japanese' | 'romaji' | 'englishMeaning'>) => {
      return savedPhraseKeys.has(getPhraseKey(phrase));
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
        situation: phrase.situation.trim(),
        category: phrase.category.trim(),
        japanese: phrase.japanese.trim(),
        romaji: phrase.romaji.trim(),
        englishMeaning: phrase.englishMeaning.trim(),
        taglishMeaning: phrase.taglishMeaning?.trim() || undefined,
        notes: phrase.notes?.trim() || undefined,
        createdAt: now,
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
          : savedPhrases.filter((phrase) => getPhraseKey(phrase) !== getPhraseKey(phraseOrId));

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
