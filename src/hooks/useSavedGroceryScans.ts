import { useCallback, useEffect, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import type {
  GroceryConcern,
  GroceryLanguageMode,
  SavedGroceryScan,
} from '@/modules/grocery/grocery.types';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';

type SaveGroceryScanInput = Omit<SavedGroceryScan, 'id' | 'createdAt'>;
type SaveGroceryScanResult = 'saved' | 'duplicate' | 'error';

const GROCERY_LANGUAGE_MODES: GroceryLanguageMode[] = ['english', 'taglish'];
const GROCERY_CONCERNS: GroceryConcern[] = [
  'allergies',
  'pork',
  'alcohol',
  'caffeine',
  'spicyFood',
  'dairy',
  'seafood',
  'vegetarianConcern',
  'expirationDate',
  'cookingInstructions',
];
const DEFAULT_GROCERY_DISCLAIMER =
  'This is only a guide. For serious allergies or medical dietary needs, confirm with the product label, store staff, or a professional.';
const FALLBACK_DETAIL = 'Not saved in this older grocery scan.';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.map(normalizeText).filter((item) => item.length > 0);
}

function normalizeConcerns(value: unknown): GroceryConcern[] {
  if (!Array.isArray(value)) return [];

  return value.filter((concern): concern is GroceryConcern =>
    typeof concern === 'string' && GROCERY_CONCERNS.includes(concern as GroceryConcern),
  );
}

function normalizeSavedGroceryScan(value: unknown): SavedGroceryScan | null {
  if (!isPlainObject(value)) return null;

  const {
    id,
    inputPreview,
    productType,
    simpleExplanation,
    ingredientsSummary,
    nutritionInfo,
    allergenWarnings,
    dietaryWarnings,
    expirationInfo,
    storageInfo,
    cookingInstructions,
    suggestedAction,
    warnings,
    disclaimer,
    languageMode,
    concerns,
    createdAt,
  } = value;
  const normalizedLanguageMode = normalizeText(languageMode) || 'english';

  if (
    typeof id !== 'string' ||
    typeof inputPreview !== 'string' ||
    typeof productType !== 'string' ||
    typeof simpleExplanation !== 'string' ||
    typeof suggestedAction !== 'string' ||
    typeof createdAt !== 'string' ||
    !GROCERY_LANGUAGE_MODES.includes(normalizedLanguageMode as GroceryLanguageMode) ||
    Number.isNaN(Date.parse(createdAt))
  ) {
    return null;
  }

  const normalized: SavedGroceryScan = {
    id: id.trim(),
    inputPreview: inputPreview.trim(),
    productType: productType.trim(),
    extractedText: normalizeText((value as { extractedText?: unknown }).extractedText) || undefined,
    simpleExplanation: simpleExplanation.trim(),
    ingredientsSummary: normalizeText(ingredientsSummary) || FALLBACK_DETAIL,
    nutritionInfo: normalizeText(nutritionInfo) || FALLBACK_DETAIL,
    allergenWarnings: normalizeStringList(allergenWarnings),
    dietaryWarnings: normalizeStringList(dietaryWarnings),
    expirationInfo: normalizeText(expirationInfo) || FALLBACK_DETAIL,
    storageInfo: normalizeText(storageInfo) || FALLBACK_DETAIL,
    cookingInstructions: normalizeText(cookingInstructions) || FALLBACK_DETAIL,
    suggestedAction: suggestedAction.trim(),
    warnings: normalizeStringList(warnings),
    disclaimer: normalizeText(disclaimer) || DEFAULT_GROCERY_DISCLAIMER,
    languageMode: normalizedLanguageMode as GroceryLanguageMode,
    concerns: normalizeConcerns(concerns),
    createdAt: createdAt.trim(),
    updatedAt:
      typeof (value as { updatedAt?: unknown }).updatedAt === 'string' &&
      !Number.isNaN(Date.parse((value as { updatedAt?: string }).updatedAt as string))
        ? ((value as { updatedAt?: string }).updatedAt as string).trim()
        : createdAt.trim(),
  };

  if (
    !normalized.id ||
    !normalized.inputPreview ||
    !normalized.productType ||
    !normalized.simpleExplanation ||
    !normalized.suggestedAction
  ) {
    return null;
  }

  return normalized;
}

export function normalizeSavedGroceryScans(value: unknown): SavedGroceryScan[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(normalizeSavedGroceryScan)
    .filter((scan): scan is SavedGroceryScan => scan !== null);
}

function createSavedGroceryScanId() {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `saved-grocery-${Date.now()}-${randomSuffix}`;
}

function isDuplicateScan(savedScan: SavedGroceryScan, input: SaveGroceryScanInput) {
  return (
    savedScan.inputPreview === input.inputPreview.trim() &&
    savedScan.productType === input.productType.trim() &&
    savedScan.simpleExplanation === input.simpleExplanation.trim() &&
    savedScan.languageMode === input.languageMode
  );
}

export function useSavedGroceryScans() {
  const [savedGroceryScans, setSavedGroceryScans] = useState<SavedGroceryScan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const storedValue = await readStoredValue<unknown>(STORAGE_KEYS.SAVED_GROCERY_SCANS);
      setSavedGroceryScans(normalizeSavedGroceryScans(storedValue));
    } catch (caughtError) {
      setSavedGroceryScans([]);
      setError(caughtError instanceof Error ? caughtError.message : 'Saved grocery scans could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const persist = useCallback(async (nextScans: SavedGroceryScan[]) => {
    setIsSaving(true);
    setError(null);

    try {
      await writeStoredValue(STORAGE_KEYS.SAVED_GROCERY_SCANS, nextScans);
      setSavedGroceryScans(nextScans);
      return true;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Saved grocery scans could not be updated.');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const saveGroceryScan = useCallback(
    async (scan: SaveGroceryScanInput): Promise<SaveGroceryScanResult> => {
      if (savedGroceryScans.some((savedScan) => isDuplicateScan(savedScan, scan))) {
        return 'duplicate';
      }

      const nextScan: SavedGroceryScan = {
        ...scan,
        id: createSavedGroceryScanId(),
        inputPreview: scan.inputPreview.trim(),
        productType: scan.productType.trim(),
        extractedText: normalizeText(scan.extractedText) || undefined,
        simpleExplanation: scan.simpleExplanation.trim(),
        ingredientsSummary: scan.ingredientsSummary.trim(),
        nutritionInfo: scan.nutritionInfo?.trim() || FALLBACK_DETAIL,
        suggestedAction: scan.suggestedAction.trim(),
        expirationInfo: scan.expirationInfo.trim(),
        storageInfo: scan.storageInfo.trim(),
        cookingInstructions: scan.cookingInstructions.trim(),
        disclaimer: scan.disclaimer.trim(),
        warnings: scan.warnings ?? [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      return (await persist([nextScan, ...savedGroceryScans])) ? 'saved' : 'error';
    },
    [persist, savedGroceryScans],
  );

  const removeGroceryScan = useCallback(
    async (id: string) => {
      return persist(savedGroceryScans.filter((scan) => scan.id !== id));
    },
    [persist, savedGroceryScans],
  );

  const clearSavedGroceryScans = useCallback(async () => {
    return persist([]);
  }, [persist]);

  return {
    savedGroceryScans,
    isLoading,
    isSaving,
    error,
    reload,
    saveGroceryScan,
    removeGroceryScan,
    clearSavedGroceryScans,
  };
}
