import type {
  ClinicPhraseResponse,
  ConversationHelpResponse,
  DocumentImageResponse,
  DocumentSummaryResponse,
  GroceryLabelResponse,
  WorkPhraseResponse,
} from './types.ts';

export type ValidationResult<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: string;
    };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeString(value: unknown, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
}

export function parseJsonCandidate(text: string) {
  const trimmed = text.trim();

  if (!trimmed) {
    return null;
  }

  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch) {
    return fencedMatch[1].trim();
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return trimmed;
  }

  return trimmed.slice(firstBrace, lastBrace + 1);
}

export function safeParseJson(text: string): ValidationResult<Record<string, unknown>> {
  const candidate = parseJsonCandidate(text);

  if (!candidate) {
    return {
      ok: false,
      error: 'Gemini returned an empty response.',
    };
  }

  try {
    const parsed = JSON.parse(candidate);

    if (!isRecord(parsed)) {
      return {
        ok: false,
        error: 'Gemini returned JSON, but not an object.',
      };
    }

    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      error: 'Gemini returned invalid JSON.',
    };
  }
}

export function parseJsonWithCodeFenceStrip(text: string) {
  const candidate = parseJsonCandidate(text);
  if (!candidate) {
    throw new Error('Gemini returned an empty response.');
  }

  return JSON.parse(candidate);
}

export function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => normalizeString(item))
    .filter((item) => item.length > 0);
}

export const MAX_GEMINI_TEXT_LENGTH = 6000;
export const MAX_GEMINI_IMAGE_BYTES = 5 * 1024 * 1024;

export function base64ByteLength(value: string) {
  const trimmed = value.trim().replace(/^data:[^;]+;base64,/, '');
  if (!trimmed) return 0;
  const padding = trimmed.endsWith('==') ? 2 : trimmed.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((trimmed.length * 3) / 4) - padding);
}

export function normalizeBase64Payload(value: string) {
  return value.trim().replace(/^data:[^;]+;base64,/, '');
}

export function validateGeminiTextInput(value: unknown, fieldName: string) {
  const text = normalizeString(value);
  if (!text) return { ok: false as const, error: `${fieldName} is required.` };
  if (text.length > MAX_GEMINI_TEXT_LENGTH) {
    return {
      ok: false as const,
      error: `${fieldName} is too long. Keep it under ${MAX_GEMINI_TEXT_LENGTH} characters.`,
    };
  }
  return { ok: true as const, value: text };
}

export function validateGeminiImageInput(value: unknown, mimeType: unknown, fieldName = 'imageBase64') {
  const imageBase64 = normalizeString(value);
  if (!imageBase64) return { ok: false as const, error: `${fieldName} is required.` };

  const normalizedMimeType = normalizeString(mimeType);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(normalizedMimeType)) {
    return {
      ok: false as const,
      error: 'mimeType must be image/jpeg, image/png, or image/webp.',
    };
  }

  const imageBytes = base64ByteLength(imageBase64);
  if (!imageBytes) {
    return { ok: false as const, error: `${fieldName} is empty.` };
  }

  if (imageBytes > MAX_GEMINI_IMAGE_BYTES) {
    return {
      ok: false as const,
      error: `Image is too large. Keep it at ${Math.round(MAX_GEMINI_IMAGE_BYTES / (1024 * 1024))} MB or smaller.`,
    };
  }

  return {
    ok: true as const,
    imageBase64: normalizeBase64Payload(imageBase64),
    mimeType: normalizedMimeType as 'image/jpeg' | 'image/png' | 'image/webp',
    imageBytes,
  };
}

export function normalizeImportantFields(value: unknown) {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (!isRecord(item)) return null;
      const label = normalizeString(item.label);
      const fieldValue = normalizeString(item.value);
      const explanation = normalizeString(item.explanation);

      if (!label || !fieldValue || !explanation) return null;

      return {
        label,
        value: fieldValue,
        explanation,
      };
    })
    .filter((item): item is { label: string; value: string; explanation: string } => item !== null);
}

export function parseDocumentSummaryResponse(value: unknown): ValidationResult<DocumentSummaryResponse> {
  if (!isRecord(value)) {
    return { ok: false, error: 'Document response must be an object.' };
  }

  const detectedLanguage = normalizeString(value.detectedLanguage);
  const simpleSummary = normalizeString(value.simpleSummary);
  const translation = normalizeString(value.translation);
  const suggestedAction = normalizeString(value.suggestedAction);
  const warnings = normalizeStringArray(value.warnings);
  const disclaimer = normalizeString(value.disclaimer);
  const importantFields = normalizeImportantFields(value.importantFields);

  if (!detectedLanguage || !simpleSummary || !translation || !suggestedAction || !disclaimer) {
    return {
      ok: false,
      error: 'Document response is missing required fields.',
    };
  }

  return {
    ok: true,
    data: {
      detectedLanguage,
      simpleSummary,
      translation,
      importantFields,
      suggestedAction,
      warnings,
      disclaimer,
    },
  };
}

export function parseDocumentImageResponse(value: unknown): ValidationResult<DocumentImageResponse> {
  if (!isRecord(value)) {
    return { ok: false, error: 'Document image response must be an object.' };
  }

  const detectedLanguage = normalizeString(value.detectedLanguage);
  const extractedText = normalizeString(value.extractedText);
  const simpleSummary = normalizeString(value.simpleSummary);
  const translation = normalizeString(value.translation);
  const suggestedAction = normalizeString(value.suggestedAction);
  const warnings = normalizeStringArray(value.warnings);
  const disclaimer = normalizeString(value.disclaimer);
  const importantFields = normalizeImportantFields(value.importantFields);

  if (!detectedLanguage || !extractedText || !simpleSummary || !translation || !suggestedAction || !disclaimer) {
    return {
      ok: false,
      error: 'Document image response is missing required fields.',
    };
  }

  return {
    ok: true,
    data: {
      detectedLanguage,
      extractedText,
      simpleSummary,
      translation,
      importantFields,
      suggestedAction,
      warnings,
      disclaimer,
    },
  };
}

export function parseGroceryLabelResponse(value: unknown): ValidationResult<GroceryLabelResponse> {
  if (!isRecord(value)) {
    return { ok: false, error: 'Grocery response must be an object.' };
  }

  const productType = normalizeString(value.productType);
  const extractedText = normalizeString(value.extractedText);
  const ingredientsSummary = normalizeString(value.ingredientsSummary);
  const allergenWarnings = normalizeStringArray(value.allergenWarnings);
  const dietaryWarnings = normalizeStringArray(value.dietaryWarnings);
  const expirationInfo = normalizeString(value.expirationInfo);
  const storageInfo = normalizeString(value.storageInfo);
  const cookingInstructions = normalizeString(value.cookingInstructions);
  const simpleExplanation = normalizeString(value.simpleExplanation);
  const suggestedAction = normalizeString(value.suggestedAction);
  const warnings = normalizeStringArray(value.warnings);
  const disclaimer = normalizeString(value.disclaimer);

  if (
    !productType ||
    !ingredientsSummary ||
    !expirationInfo ||
    !storageInfo ||
    !cookingInstructions ||
    !simpleExplanation ||
    !suggestedAction ||
    !disclaimer
  ) {
    return {
      ok: false,
      error: 'Grocery response is missing required fields.',
    };
  }

  return {
    ok: true,
    data: {
      productType,
      extractedText: extractedText || undefined,
      ingredientsSummary,
      allergenWarnings,
      dietaryWarnings,
      expirationInfo,
      storageInfo,
      cookingInstructions,
      simpleExplanation,
      suggestedAction,
      warnings,
      disclaimer,
    },
  };
}

export function parseConversationHelpResponse(value: unknown): ValidationResult<ConversationHelpResponse> {
  if (!isRecord(value)) {
    return { ok: false, error: 'Conversation response must be an object.' };
  }

  const japanesePhrase = normalizeString(value.japanesePhrase);
  const romaji = normalizeString(value.romaji);
  const englishMeaning = normalizeString(value.englishMeaning);
  const taglishMeaning = normalizeString(value.taglishMeaning);
  const suggestedReplies = normalizeStringArray(value.suggestedReplies);
  const usageNotes = normalizeStringArray(value.usageNotes);
  const warnings = normalizeStringArray(value.warnings);
  const disclaimer = normalizeString(value.disclaimer);

  if (!japanesePhrase || !romaji || !englishMeaning || !disclaimer) {
    return {
      ok: false,
      error: 'Conversation response is missing required fields.',
    };
  }

  return {
    ok: true,
    data: {
      japanesePhrase,
      romaji,
      englishMeaning,
      taglishMeaning: taglishMeaning || undefined,
      suggestedReplies,
      usageNotes,
      warnings,
      disclaimer,
    },
  };
}

export function parseClinicPhraseResponse(value: unknown): ValidationResult<ClinicPhraseResponse> {
  if (!isRecord(value)) {
    return { ok: false, error: 'Clinic response must be an object.' };
  }

  const japanesePhrase = normalizeString(value.japanesePhrase);
  const romaji = normalizeString(value.romaji);
  const englishMeaning = normalizeString(value.englishMeaning);
  const taglishMeaning = normalizeString(value.taglishMeaning);
  const doctorMayAsk = normalizeStringArray(value.doctorMayAsk);
  const suggestedReplies = normalizeStringArray(value.suggestedReplies);
  const usageNotes = normalizeStringArray(value.usageNotes);
  const warnings = normalizeStringArray(value.warnings);
  const disclaimer = normalizeString(value.disclaimer);

  if (!japanesePhrase || !romaji || !englishMeaning || !disclaimer) {
    return {
      ok: false,
      error: 'Clinic response is missing required fields.',
    };
  }

  return {
    ok: true,
    data: {
      japanesePhrase,
      romaji,
      englishMeaning,
      taglishMeaning: taglishMeaning || undefined,
      doctorMayAsk,
      suggestedReplies,
      usageNotes,
      warnings,
      disclaimer,
    },
  };
}

export function parseWorkPhraseResponse(value: unknown): ValidationResult<WorkPhraseResponse> {
  if (!isRecord(value)) {
    return { ok: false, error: 'Work response must be an object.' };
  }

  const japanesePhrase = normalizeString(value.japanesePhrase);
  const romaji = normalizeString(value.romaji);
  const englishMeaning = normalizeString(value.englishMeaning);
  const taglishMeaning = normalizeString(value.taglishMeaning);
  const usageNotes = normalizeStringArray(value.usageNotes);
  const alternativePhrases = normalizeStringArray(value.alternativePhrases);
  const managerMaySay = normalizeStringArray(value.managerMaySay);
  const suggestedReplies = normalizeStringArray(value.suggestedReplies);
  const warnings = normalizeStringArray(value.warnings);
  const disclaimer = normalizeString(value.disclaimer);

  if (!japanesePhrase || !romaji || !englishMeaning || !disclaimer) {
    return {
      ok: false,
      error: 'Work response is missing required fields.',
    };
  }

  return {
    ok: true,
    data: {
      japanesePhrase,
      romaji,
      englishMeaning,
      taglishMeaning: taglishMeaning || undefined,
      usageNotes,
      alternativePhrases,
      managerMaySay,
      suggestedReplies,
      warnings,
      disclaimer,
    },
  };
}

export async function readJsonBody<T>(
  request: Request,
): Promise<ValidationResult<T>> {
  try {
    const text = await request.text();

    if (!text.trim()) {
      return {
        ok: false,
        error: 'Request body is required.',
      };
    }

    return {
      ok: true,
      data: JSON.parse(text) as T,
    };
  } catch {
    return {
      ok: false,
      error: 'Request body must be valid JSON.',
    };
  }
}
