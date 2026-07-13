export type SavedPhraseSourceModule = 'clinic' | 'conversation' | 'work';
export type SavedPhraseResultSource = 'mock' | 'geminiText' | 'mockGenerated';

export type SavedPhrase = {
  id: string;
  sourceModule: SavedPhraseSourceModule;
  resultSource?: SavedPhraseResultSource;
  situation: string;
  category: string;
  japanese: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type SavePhraseInput = Omit<SavedPhrase, 'id' | 'createdAt' | 'updatedAt'>;

export function createSavedPhraseKey(
  phrase: Pick<SavedPhrase, 'sourceModule' | 'japanese' | 'romaji' | 'englishMeaning'>,
) {
  return [phrase.sourceModule, phrase.japanese, phrase.romaji, phrase.englishMeaning]
    .map((part) => part.trim().toLowerCase())
    .join('|');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanOptionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function normalizeSavedPhrase(value: unknown): SavedPhrase | null {
  if (!isPlainObject(value)) return null;

  const sourceModule = value.sourceModule;
  const resultSource = value.resultSource;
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
    typeof resultSource !== 'undefined' &&
    resultSource !== 'mock' &&
    resultSource !== 'geminiText' &&
    resultSource !== 'mockGenerated'
  ) {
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
    resultSource:
      resultSource === 'mock' || resultSource === 'geminiText' || resultSource === 'mockGenerated'
        ? resultSource
        : undefined,
    situation: situation.trim(),
    category: category.trim(),
    japanese: japanese.trim(),
    romaji: romaji.trim(),
    englishMeaning: englishMeaning.trim(),
    taglishMeaning: cleanOptionalString(value.taglishMeaning),
    notes: cleanOptionalString(value.notes),
    createdAt: createdAt.trim(),
    updatedAt:
      typeof value.updatedAt === 'string' && !Number.isNaN(Date.parse(value.updatedAt))
        ? value.updatedAt.trim()
        : createdAt.trim(),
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
