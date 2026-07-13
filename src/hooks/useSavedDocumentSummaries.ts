import { useCallback, useEffect, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import type {
  DocumentImportantField,
  DocumentLanguageMode,
  DocumentType,
  SavedDocumentSummary,
} from '@/modules/document/document.types';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';

type SaveDocumentSummaryInput = Omit<SavedDocumentSummary, 'id' | 'createdAt'>;
type SaveDocumentSummaryResult = 'saved' | 'duplicate' | 'error';

const DOCUMENT_TYPES: DocumentType[] = [
  'cityHall',
  'apartment',
  'bill',
  'clinic',
  'work',
  'school',
  'delivery',
  'other',
];

const LANGUAGE_MODES: DocumentLanguageMode[] = ['english', 'taglish'];
const DEFAULT_DOCUMENT_DISCLAIMER =
  'This is only a guide. For legal, immigration, medical, or financial matters, confirm with the proper office or professional.';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeImportantFields(value: unknown): DocumentImportantField[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((field) => {
      if (!isPlainObject(field)) return null;

      const label = normalizeText(field.label);
      const fieldValue = normalizeText(field.value);
      const explanation = normalizeText(field.explanation);

      if (!label || !fieldValue) return null;

      return {
        label,
        value: fieldValue,
        ...(explanation ? { explanation } : {}),
      };
    })
    .filter((field): field is DocumentImportantField => field !== null);
}

function normalizeWarnings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(normalizeText)
    .filter((warning) => warning.length > 0);
}

function normalizeSavedDocumentSummary(value: unknown): SavedDocumentSummary | null {
  if (!isPlainObject(value)) return null;

  const {
    id,
    documentType,
    inputPreview,
    simpleSummary,
    summary,
    translation,
    importantFields,
    suggestedAction,
    warnings,
    disclaimer,
    languageMode,
    createdAt,
  } = value;

  const normalizedSimpleSummary = normalizeText(simpleSummary) || normalizeText(summary);
  const normalizedLanguageMode = normalizeText(languageMode) || 'english';

  if (
    typeof id !== 'string' ||
    typeof documentType !== 'string' ||
    typeof inputPreview !== 'string' ||
    typeof translation !== 'string' ||
    typeof suggestedAction !== 'string' ||
    typeof createdAt !== 'string'
  ) {
    return null;
  }

  if (
    !DOCUMENT_TYPES.includes(documentType as DocumentType) ||
    !LANGUAGE_MODES.includes(normalizedLanguageMode as DocumentLanguageMode) ||
    Number.isNaN(Date.parse(createdAt))
  ) {
    return null;
  }

  const normalized: SavedDocumentSummary = {
    id: id.trim(),
    documentType: documentType as DocumentType,
    inputPreview: inputPreview.trim(),
    simpleSummary: normalizedSimpleSummary,
    translation: translation.trim(),
    importantFields: normalizeImportantFields(importantFields),
    suggestedAction: suggestedAction.trim(),
    warnings: normalizeWarnings(warnings),
    disclaimer: normalizeText(disclaimer) || DEFAULT_DOCUMENT_DISCLAIMER,
    languageMode: normalizedLanguageMode as DocumentLanguageMode,
    createdAt: createdAt.trim(),
  };

  if (
    !normalized.id ||
    !normalized.inputPreview ||
    !normalized.simpleSummary ||
    !normalized.translation ||
    !normalized.suggestedAction
  ) {
    return null;
  }

  return normalized;
}

export function normalizeSavedDocumentSummaries(value: unknown): SavedDocumentSummary[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(normalizeSavedDocumentSummary)
    .filter((summary): summary is SavedDocumentSummary => summary !== null);
}

function createSavedDocumentSummaryId() {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `saved-document-${Date.now()}-${randomSuffix}`;
}

function isDuplicateSummary(savedSummary: SavedDocumentSummary, input: SaveDocumentSummaryInput) {
  return (
    savedSummary.documentType === input.documentType &&
    savedSummary.languageMode === input.languageMode &&
    savedSummary.inputPreview === input.inputPreview.trim() &&
    savedSummary.simpleSummary === input.simpleSummary.trim() &&
    savedSummary.translation === input.translation.trim()
  );
}

export function useSavedDocumentSummaries() {
  const [savedDocumentSummaries, setSavedDocumentSummaries] = useState<SavedDocumentSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const storedValue = await readStoredValue<unknown>(STORAGE_KEYS.SAVED_DOCUMENT_SUMMARIES);
      setSavedDocumentSummaries(normalizeSavedDocumentSummaries(storedValue));
    } catch (caughtError) {
      setSavedDocumentSummaries([]);
      setError(caughtError instanceof Error ? caughtError.message : 'Saved document summaries could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const persist = useCallback(async (nextSummaries: SavedDocumentSummary[]) => {
    setIsSaving(true);
    setError(null);

    try {
      await writeStoredValue(STORAGE_KEYS.SAVED_DOCUMENT_SUMMARIES, nextSummaries);
      setSavedDocumentSummaries(nextSummaries);
      return true;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Saved document summaries could not be updated.');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const saveDocumentSummary = useCallback(
    async (summary: SaveDocumentSummaryInput): Promise<SaveDocumentSummaryResult> => {
      if (savedDocumentSummaries.some((savedSummary) => isDuplicateSummary(savedSummary, summary))) {
        return 'duplicate';
      }

      const nextSummary: SavedDocumentSummary = {
        ...summary,
        id: createSavedDocumentSummaryId(),
        inputPreview: summary.inputPreview.trim(),
        simpleSummary: summary.simpleSummary.trim(),
        translation: summary.translation.trim(),
        importantFields: summary.importantFields,
        suggestedAction: summary.suggestedAction.trim(),
        warnings: summary.warnings,
        disclaimer: summary.disclaimer.trim(),
        createdAt: new Date().toISOString(),
      };

      return (await persist([nextSummary, ...savedDocumentSummaries])) ? 'saved' : 'error';
    },
    [persist, savedDocumentSummaries],
  );

  const removeDocumentSummary = useCallback(
    async (id: string) => {
      return persist(savedDocumentSummaries.filter((summary) => summary.id !== id));
    },
    [persist, savedDocumentSummaries],
  );

  const clearSavedDocumentSummaries = useCallback(async () => {
    return persist([]);
  }, [persist]);

  return {
    savedDocumentSummaries,
    isLoading,
    isSaving,
    error,
    reload,
    saveDocumentSummary,
    removeDocumentSummary,
    clearSavedDocumentSummaries,
  };
}
