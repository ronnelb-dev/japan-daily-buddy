import type {
  DocumentAiResult,
  DocumentImportantField,
  DocumentLanguageMode,
  DocumentType,
} from '@/modules/document/document.types';
import type { WorkJobType, WorkPoliteLevel } from '@/modules/work/work.types';
import type {
  GroceryConcern,
  GroceryLabelAnalysisResult,
  GroceryLanguageMode,
} from '@/modules/grocery/grocery.types';

type GeminiDocumentSummaryRequest = {
  text: string;
  documentType: DocumentType;
  languageMode: DocumentLanguageMode;
};

type GeminiGroceryLabelRequest = {
  text: string;
  languageMode: GroceryLanguageMode;
  concerns: GroceryConcern[];
};

type GeminiGroceryImageRequest = {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  languageMode: GroceryLanguageMode;
  concerns: GroceryConcern[];
};

type GeminiConversationHelpRequest = {
  situation: string;
  userMessage: string;
  tone: 'polite' | 'casual' | 'verySimple';
  languageMode: 'english' | 'taglish';
};

type GeminiDocumentSummaryResponse = {
  detectedLanguage: 'ja' | 'en' | 'unknown' | string;
  simpleSummary: string;
  translation: string;
  importantFields: Array<{
    label: string;
    value: string;
    explanation: string;
  }>;
  suggestedAction: string;
  warnings: string[];
  disclaimer: string;
};

type GeminiDocumentImageRequest = {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  documentType: DocumentType;
  languageMode: DocumentLanguageMode;
};

type GeminiDocumentImageResponse = {
  detectedLanguage: 'ja' | 'en' | 'unknown' | string;
  extractedText: string;
  simpleSummary: string;
  translation: string;
  importantFields: Array<{
    label: string;
    value: string;
    explanation: string;
  }>;
  suggestedAction: string;
  warnings: string[];
  disclaimer: string;
};

type GeminiGroceryLabelResponse = {
  productType: string;
  extractedText?: string;
  ingredientsSummary: string;
  allergenWarnings: string[];
  dietaryWarnings: string[];
  expirationInfo: string;
  storageInfo: string;
  cookingInstructions: string;
  simpleExplanation: string;
  suggestedAction: string;
  warnings: string[];
  disclaimer: string;
};

type GeminiConversationHelpResponse = {
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  suggestedReplies: string[];
  usageNotes: string[];
  warnings: string[];
  disclaimer: string;
};

type GeminiClinicPhraseRequest = {
  situation: string;
  symptoms: string;
  languageMode: 'english' | 'taglish';
  urgencyLevel: 'normal' | 'urgent' | 'emergency';
};

type GeminiClinicPhraseResponse = {
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  doctorMayAsk: string[];
  suggestedReplies: string[];
  usageNotes: string[];
  warnings: string[];
  disclaimer: string;
};

type GeminiWorkPhraseRequest = {
  situation: string;
  jobType: WorkJobType;
  tone: WorkPoliteLevel;
  languageMode: 'english' | 'taglish';
};

type GeminiWorkPhraseResponse = {
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  usageNotes: string[];
  alternativePhrases: string[];
  managerMaySay: string[];
  suggestedReplies: string[];
  warnings: string[];
  disclaimer: string;
};

type ApiEnvelope<T> = {
  ok: true;
  data: T;
};

type ApiErrorEnvelope = {
  ok: false;
  error: string;
  code?: string;
};

type AiRequestErrorCode =
  | 'missing_backend_url'
  | 'missing_supabase_anon_key'
  | 'offline'
  | 'network_timeout'
  | 'backend_unavailable'
  | 'gemini_api_error'
  | 'invalid_gemini_json'
  | 'request_too_large'
  | 'unsupported_image_type'
  | 'permission_denied'
  | 'user_cancelled_confirmation'
  | 'unknown_error';

type AiRequestOptions = {
  endpoint: string;
  request: RequestInit;
  fallbackMessage: string;
  timeoutMs?: number;
};

const DEFAULT_AI_TIMEOUT_MS = 40_000;
const CONNECTIVITY_PROBE_TIMEOUT_MS = 3_000;
const CONNECTIVITY_PROBE_URL = 'https://clients3.google.com/generate_204';

class AiRequestError extends Error {
  code: AiRequestErrorCode;
  endpoint: string;
  backendCode?: string;

  constructor(code: AiRequestErrorCode, message: string, endpoint: string, backendCode?: string) {
    super(message);
    this.name = 'AiRequestError';
    this.code = code;
    this.endpoint = endpoint;
    this.backendCode = backendCode;
  }
}

function isDevelopment() {
  return process.env.NODE_ENV !== 'production';
}

function getBaseUrlOrThrow() {
  try {
    return getAiBackendBaseUrl();
  } catch {
    throw new AiRequestError(
      'missing_backend_url',
      'AI backend is not configured. Turn on mock mode or set the backend URL in settings.',
      'ai-client',
    );
  }
}

function getAiBackendBaseUrl() {
  const directBaseUrl = process.env.EXPO_PUBLIC_AI_BACKEND_URL?.trim();
  const supabaseFunctionsBaseUrl = process.env.EXPO_PUBLIC_SUPABASE_FUNCTIONS_URL?.trim();
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();

  const baseUrl = directBaseUrl || supabaseFunctionsBaseUrl || supabaseUrl;

  if (!baseUrl) {
    throw new Error(
      'AI backend URL is not configured. Set EXPO_PUBLIC_AI_BACKEND_URL or EXPO_PUBLIC_SUPABASE_FUNCTIONS_URL.',
    );
  }

  if (directBaseUrl || supabaseFunctionsBaseUrl) {
    return baseUrl.replace(/\/$/, '');
  }

  return `${baseUrl.replace(/\/$/, '')}/functions/v1`;
}

export function canUseGeminiBackend() {
  return Boolean(
    process.env.EXPO_PUBLIC_AI_BACKEND_URL?.trim() ||
      process.env.EXPO_PUBLIC_SUPABASE_FUNCTIONS_URL?.trim() ||
      process.env.EXPO_PUBLIC_SUPABASE_URL?.trim(),
  );
}

function getSupabaseAnonKey() {
  return process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
}

function buildAiErrorMessage(
  code: AiRequestErrorCode,
  fallbackMessage: string,
  endpoint: string,
  backendCode?: string,
) {
  const suffix = isDevelopment() && backendCode ? ` (${endpoint}${backendCode ? `, ${backendCode}` : ''})` : '';

  switch (code) {
    case 'missing_backend_url':
      return 'AI backend is not configured. Turn on mock mode or set the backend URL in settings.';
    case 'missing_supabase_anon_key':
      return `AI request is missing a required key. Turn on mock mode or check your environment setup.${suffix}`;
    case 'offline':
      return 'You appear to be offline. Please reconnect and try again, or use mock mode.';
    case 'network_timeout':
      return 'Gemini AI took too long to respond. Please try again or use mock mode.';
    case 'backend_unavailable':
      return 'Gemini AI is temporarily unavailable. Please try again or use mock mode.';
    case 'gemini_api_error':
      return 'Gemini AI could not process this right now. You can try again or use mock mode.';
    case 'invalid_gemini_json':
      return 'Gemini AI returned an unexpected result. Please try again or use mock mode.';
    case 'request_too_large':
      return 'This image or request is too large. Please use a smaller image or shorter text.';
    case 'unsupported_image_type':
      return 'This image type is not supported. Please use a JPG, PNG, or WebP image.';
    case 'permission_denied':
      return 'Permission was denied. Please allow access and try again.';
    case 'user_cancelled_confirmation':
      return 'The request was cancelled.';
    case 'unknown_error':
    default:
      return fallbackMessage;
  }
}

function toFriendlyAiError(
  code: AiRequestErrorCode,
  endpoint: string,
  fallbackMessage: string,
  backendCode?: string,
) {
  const message = buildAiErrorMessage(code, fallbackMessage, endpoint, backendCode);
  return new AiRequestError(code, message, endpoint, backendCode);
}

export async function isGeminiNetworkAvailable() {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    if (!navigator.onLine) return false;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONNECTIVITY_PROBE_TIMEOUT_MS);

  try {
    await fetch(CONNECTIVITY_PROBE_URL, {
      method: 'GET',
      cache: 'no-store',
      mode: 'no-cors',
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function logAiError(error: unknown, endpoint: string) {
  if (!isDevelopment()) return;

  if (error instanceof AiRequestError) {
    // eslint-disable-next-line no-console
    console.error(`[AI:${endpoint}] ${error.code}`, error.backendCode ?? '', error.message);
    return;
  }

  // eslint-disable-next-line no-console
  console.error(`[AI:${endpoint}]`, error);
}

function getErrorCodeFromPayload(payload: unknown) {
  if (!payload || typeof payload !== 'object') return undefined;
  const code = (payload as { errorCode?: unknown; code?: unknown }).errorCode ?? (payload as { code?: unknown }).code;
  return typeof code === 'string' && code.trim() ? code.trim() : undefined;
}

function normalizeBackendError(payload: unknown, fallbackMessage: string, endpoint = 'ai-client') {
  if (typeof payload !== 'object' || payload === null) {
    return { message: fallbackMessage, code: undefined as string | undefined };
  }

  const error = (payload as { error?: unknown; message?: unknown }).message ?? (payload as { error?: unknown }).error;
  const code = getErrorCodeFromPayload(payload);

  return {
    message: typeof error === 'string' && error.trim() ? error.trim() : fallbackMessage,
    code,
    endpoint,
  };
}

async function fetchJsonWithTimeout(endpoint: string, request: RequestInit, timeoutMs = DEFAULT_AI_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      ...request,
      signal: controller.signal,
    });
    return response;
  } catch (error) {
    if (controller.signal.aborted) {
      throw toFriendlyAiError('network_timeout', endpoint, 'Gemini AI took too long to respond. Please try again or use mock mode.');
    }

    throw toFriendlyAiError('backend_unavailable', endpoint, 'Gemini AI is temporarily unavailable. Please try again or use mock mode.');
  } finally {
    clearTimeout(timeout);
  }
}

async function sendAiRequest<T>(options: AiRequestOptions, responseTypeGuard: (value: unknown) => T) {
  const baseUrl = getBaseUrlOrThrow();
  const endpoint = `${baseUrl}/${options.endpoint.replace(/^\//, '')}`;

  try {
    const response = await fetchJsonWithTimeout(endpoint, options.request, options.timeoutMs);
    const responseText = await response.text();

    let payload: unknown;
    try {
      payload = parseJsonResponseText(responseText);
    } catch {
      if (isDevelopment()) {
        throw toFriendlyAiError('invalid_gemini_json', endpoint, `${options.fallbackMessage} Invalid response: ${responseText}`);
      }
      throw toFriendlyAiError('invalid_gemini_json', endpoint, options.fallbackMessage);
    }

    if (!response.ok) {
      const backendCode = getErrorCodeFromPayload(payload);
      const normalized = normalizeBackendError(payload, options.fallbackMessage, endpoint);
      const code =
        backendCode === 'image_too_large'
          ? 'request_too_large'
          : backendCode === 'unsupported_mime_type'
          ? 'unsupported_image_type'
          : backendCode === 'missing_gemini_api_key'
          ? 'missing_supabase_anon_key'
          : 'gemini_api_error';

      throw toFriendlyAiError(code, endpoint, normalized.message, backendCode);
    }

    return responseTypeGuard(payload);
  } catch (error) {
    if (error instanceof AiRequestError) {
      logAiError(error, endpoint);
      throw error;
    }

    logAiError(error, endpoint);
    throw toFriendlyAiError('unknown_error', endpoint, options.fallbackMessage);
  }
}

function normalizeImportantFields(fields: GeminiDocumentSummaryResponse['importantFields']): DocumentImportantField[] {
  return fields.map((field) => ({
    label: field.label.trim(),
    value: field.value.trim(),
    explanation: field.explanation.trim(),
  }));
}

function normalizeDocumentImageResponse(payload: unknown): GeminiDocumentImageResponse {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'ok' in payload &&
    (payload as ApiEnvelope<GeminiDocumentImageResponse> | ApiErrorEnvelope).ok === true &&
    'data' in payload
  ) {
    return (payload as ApiEnvelope<GeminiDocumentImageResponse>).data;
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'detectedLanguage' in payload &&
    'extractedText' in payload &&
    'simpleSummary' in payload &&
    'translation' in payload &&
    'importantFields' in payload &&
    'suggestedAction' in payload &&
    'warnings' in payload &&
    'disclaimer' in payload
  ) {
    return payload as GeminiDocumentImageResponse;
  }

  throw new Error('Gemini AI returned an unexpected response.');
}

function parseJsonResponseText(text: string) {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function normalizeGroceryResponse(payload: unknown): GeminiGroceryLabelResponse {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'ok' in payload &&
    (payload as ApiEnvelope<GeminiGroceryLabelResponse> | ApiErrorEnvelope).ok === true &&
    'data' in payload
  ) {
    return (payload as ApiEnvelope<GeminiGroceryLabelResponse>).data;
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'productType' in payload &&
    'ingredientsSummary' in payload &&
    'allergenWarnings' in payload &&
    'dietaryWarnings' in payload &&
    'expirationInfo' in payload &&
    'storageInfo' in payload &&
    'cookingInstructions' in payload &&
    'simpleExplanation' in payload &&
    'suggestedAction' in payload &&
    'warnings' in payload &&
    'disclaimer' in payload
  ) {
  return payload as GeminiGroceryLabelResponse;
}

  throw new Error('Gemini AI returned an unexpected response.');
}

function normalizeConversationResponse(payload: unknown): GeminiConversationHelpResponse {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'ok' in payload &&
    (payload as ApiEnvelope<GeminiConversationHelpResponse> | ApiErrorEnvelope).ok === true &&
    'data' in payload
  ) {
    return (payload as ApiEnvelope<GeminiConversationHelpResponse>).data;
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'japanesePhrase' in payload &&
    'romaji' in payload &&
    'englishMeaning' in payload &&
    'suggestedReplies' in payload &&
    'usageNotes' in payload &&
    'warnings' in payload &&
    'disclaimer' in payload
  ) {
    return payload as GeminiConversationHelpResponse;
  }

  throw new Error('Gemini AI returned an unexpected response.');
}

function normalizeClinicResponse(payload: unknown): GeminiClinicPhraseResponse {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'ok' in payload &&
    (payload as ApiEnvelope<GeminiClinicPhraseResponse> | ApiErrorEnvelope).ok === true &&
    'data' in payload
  ) {
    return (payload as ApiEnvelope<GeminiClinicPhraseResponse>).data;
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'japanesePhrase' in payload &&
    'romaji' in payload &&
    'englishMeaning' in payload &&
    'doctorMayAsk' in payload &&
    'suggestedReplies' in payload &&
    'usageNotes' in payload &&
    'warnings' in payload &&
    'disclaimer' in payload
  ) {
    return payload as GeminiClinicPhraseResponse;
  }

  throw new Error('Gemini AI returned an unexpected response.');
}

function normalizeWorkResponse(payload: unknown): GeminiWorkPhraseResponse {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'ok' in payload &&
    (payload as ApiEnvelope<GeminiWorkPhraseResponse> | ApiErrorEnvelope).ok === true &&
    'data' in payload
  ) {
    return (payload as ApiEnvelope<GeminiWorkPhraseResponse>).data;
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'japanesePhrase' in payload &&
    'romaji' in payload &&
    'englishMeaning' in payload &&
    'usageNotes' in payload &&
    'alternativePhrases' in payload &&
    'managerMaySay' in payload &&
    'suggestedReplies' in payload &&
    'warnings' in payload &&
    'disclaimer' in payload
  ) {
    return payload as GeminiWorkPhraseResponse;
  }

  throw new Error('Gemini AI returned an unexpected response.');
}

function buildRequestHeaders() {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  const anonKey = getSupabaseAnonKey();
  if (anonKey) {
    headers.Authorization = `Bearer ${anonKey}`;
  }

  return headers;
}

export async function summarizeDocumentWithGemini(
  request: GeminiDocumentSummaryRequest,
): Promise<DocumentAiResult> {
  const data = await sendAiRequest(
    {
      endpoint: 'ai-document-summary',
      request: {
        method: 'POST',
        headers: buildRequestHeaders(),
        body: JSON.stringify(request),
      },
      fallbackMessage: 'Gemini AI could not analyze this document right now.',
    },
    normalizeBackendPayload,
  );

  if (
    typeof data.detectedLanguage !== 'string' ||
    typeof data.simpleSummary !== 'string' ||
    typeof data.translation !== 'string' ||
    typeof data.suggestedAction !== 'string' ||
    typeof data.disclaimer !== 'string' ||
    !Array.isArray(data.importantFields) ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error('Gemini AI returned an incomplete response.');
  }

  return {
    detectedLanguage: data.detectedLanguage,
    simpleSummary: data.simpleSummary,
    translation: data.translation,
    importantFields: normalizeImportantFields(data.importantFields),
    suggestedAction: data.suggestedAction,
    warnings: data.warnings.filter((item): item is string => typeof item === 'string'),
    disclaimer: data.disclaimer,
  };
}

export async function analyzeDocumentImageWithGemini(
  request: GeminiDocumentImageRequest,
): Promise<DocumentAiResult> {
  const data = await sendAiRequest(
    {
      endpoint: 'ai-document-image',
      request: {
        method: 'POST',
        headers: buildRequestHeaders(),
        body: JSON.stringify(request),
      },
      fallbackMessage: 'Gemini AI could not analyze this document image right now.',
    },
    normalizeDocumentImageResponse,
  );

  if (
    typeof data.detectedLanguage !== 'string' ||
    typeof data.extractedText !== 'string' ||
    typeof data.simpleSummary !== 'string' ||
    typeof data.translation !== 'string' ||
    typeof data.suggestedAction !== 'string' ||
    typeof data.disclaimer !== 'string' ||
    !Array.isArray(data.importantFields) ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error('Gemini AI returned an incomplete response.');
  }

  return {
    detectedLanguage: data.detectedLanguage,
    extractedText: data.extractedText,
    simpleSummary: data.simpleSummary,
    translation: data.translation,
    importantFields: normalizeImportantFields(data.importantFields),
    suggestedAction: data.suggestedAction,
    warnings: data.warnings.filter((item): item is string => typeof item === 'string'),
    disclaimer: data.disclaimer,
  };
}

export async function analyzeGroceryLabelWithGemini(
  request: GeminiGroceryLabelRequest,
): Promise<GroceryLabelAnalysisResult> {
  const data = await sendAiRequest(
    {
      endpoint: 'ai-grocery-label',
      request: {
        method: 'POST',
        headers: buildRequestHeaders(),
        body: JSON.stringify(request),
      },
      fallbackMessage: 'Gemini AI could not analyze this grocery label right now.',
    },
    normalizeGroceryResponse,
  );

  if (
    typeof data.productType !== 'string' ||
    typeof data.ingredientsSummary !== 'string' ||
    !Array.isArray(data.allergenWarnings) ||
    !Array.isArray(data.dietaryWarnings) ||
    typeof data.expirationInfo !== 'string' ||
    typeof data.storageInfo !== 'string' ||
    typeof data.cookingInstructions !== 'string' ||
    typeof data.simpleExplanation !== 'string' ||
    typeof data.suggestedAction !== 'string' ||
    typeof data.disclaimer !== 'string' ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error('Gemini AI returned an incomplete response.');
  }

  return {
    productType: data.productType,
    extractedText: data.extractedText,
    ingredientsSummary: data.ingredientsSummary,
    allergenWarnings: data.allergenWarnings.filter((item): item is string => typeof item === 'string'),
    dietaryWarnings: data.dietaryWarnings.filter((item): item is string => typeof item === 'string'),
    expirationInfo: data.expirationInfo,
    storageInfo: data.storageInfo,
    cookingInstructions: data.cookingInstructions,
    simpleExplanation: data.simpleExplanation,
    suggestedAction: data.suggestedAction,
    warnings: data.warnings.filter((item): item is string => typeof item === 'string'),
    disclaimer: data.disclaimer,
  };
}

export async function analyzeGroceryImageWithGemini(
  request: GeminiGroceryImageRequest,
): Promise<GroceryLabelAnalysisResult> {
  const data = await sendAiRequest(
    {
      endpoint: 'ai-grocery-image',
      request: {
        method: 'POST',
        headers: buildRequestHeaders(),
        body: JSON.stringify(request),
      },
      fallbackMessage: 'Gemini AI could not analyze this grocery label image right now.',
    },
    normalizeGroceryResponse,
  );

  if (
    typeof data.productType !== 'string' ||
    typeof data.ingredientsSummary !== 'string' ||
    !Array.isArray(data.allergenWarnings) ||
    !Array.isArray(data.dietaryWarnings) ||
    typeof data.expirationInfo !== 'string' ||
    typeof data.storageInfo !== 'string' ||
    typeof data.cookingInstructions !== 'string' ||
    typeof data.simpleExplanation !== 'string' ||
    typeof data.suggestedAction !== 'string' ||
    typeof data.disclaimer !== 'string' ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error('Gemini AI returned an incomplete response.');
  }

  return {
    productType: data.productType,
    extractedText: data.extractedText,
    ingredientsSummary: data.ingredientsSummary,
    allergenWarnings: data.allergenWarnings.filter((item): item is string => typeof item === 'string'),
    dietaryWarnings: data.dietaryWarnings.filter((item): item is string => typeof item === 'string'),
    expirationInfo: data.expirationInfo,
    storageInfo: data.storageInfo,
    cookingInstructions: data.cookingInstructions,
    simpleExplanation: data.simpleExplanation,
    suggestedAction: data.suggestedAction,
    warnings: data.warnings.filter((item): item is string => typeof item === 'string'),
    disclaimer: data.disclaimer,
  };
}

function normalizeBackendPayload(payload: unknown): GeminiDocumentSummaryResponse {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'ok' in payload &&
    (payload as ApiEnvelope<GeminiDocumentSummaryResponse> | ApiErrorEnvelope).ok === true &&
    'data' in payload
  ) {
    return (payload as ApiEnvelope<GeminiDocumentSummaryResponse>).data;
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'detectedLanguage' in payload &&
    'simpleSummary' in payload &&
    'translation' in payload &&
    'importantFields' in payload &&
    'suggestedAction' in payload &&
    'warnings' in payload &&
    'disclaimer' in payload
  ) {
    return payload as GeminiDocumentSummaryResponse;
  }

  throw new Error('Gemini AI returned an unexpected response.');
}

export async function generateConversationHelpWithGemini(
  request: GeminiConversationHelpRequest,
): Promise<{
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  suggestedReplies: string[];
  usageNotes: string[];
  warnings: string[];
  disclaimer: string;
}> {
  const data = await sendAiRequest(
    {
      endpoint: 'ai-conversation-help',
      request: {
        method: 'POST',
        headers: buildRequestHeaders(),
        body: JSON.stringify(request),
      },
      fallbackMessage: 'Gemini AI could not generate a conversation helper response right now.',
    },
    normalizeConversationResponse,
  );

  if (
    typeof data.japanesePhrase !== 'string' ||
    typeof data.romaji !== 'string' ||
    typeof data.englishMeaning !== 'string' ||
    typeof data.disclaimer !== 'string' ||
    !Array.isArray(data.suggestedReplies) ||
    !Array.isArray(data.usageNotes) ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error('Gemini AI returned an incomplete response.');
  }

  return {
    japanesePhrase: data.japanesePhrase,
    romaji: data.romaji,
    englishMeaning: data.englishMeaning,
    taglishMeaning: data.taglishMeaning,
    suggestedReplies: data.suggestedReplies.filter((item): item is string => typeof item === 'string'),
    usageNotes: data.usageNotes.filter((item): item is string => typeof item === 'string'),
    warnings: data.warnings.filter((item): item is string => typeof item === 'string'),
    disclaimer: data.disclaimer,
  };
}

export async function generateClinicPhraseWithGemini(
  request: GeminiClinicPhraseRequest,
): Promise<{
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  doctorMayAsk: string[];
  suggestedReplies: string[];
  usageNotes: string[];
  warnings: string[];
  disclaimer: string;
}> {
  const data = await sendAiRequest(
    {
      endpoint: 'ai-clinic-phrase',
      request: {
        method: 'POST',
        headers: buildRequestHeaders(),
        body: JSON.stringify(request),
      },
      fallbackMessage: 'Gemini AI could not generate a clinic phrase right now.',
    },
    normalizeClinicResponse,
  );

  if (
    typeof data.japanesePhrase !== 'string' ||
    typeof data.romaji !== 'string' ||
    typeof data.englishMeaning !== 'string' ||
    typeof data.disclaimer !== 'string' ||
    !Array.isArray(data.doctorMayAsk) ||
    !Array.isArray(data.suggestedReplies) ||
    !Array.isArray(data.usageNotes) ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error('Gemini AI returned an incomplete response.');
  }

  return {
    japanesePhrase: data.japanesePhrase,
    romaji: data.romaji,
    englishMeaning: data.englishMeaning,
    taglishMeaning: data.taglishMeaning,
    doctorMayAsk: data.doctorMayAsk.filter((item): item is string => typeof item === 'string'),
    suggestedReplies: data.suggestedReplies.filter((item): item is string => typeof item === 'string'),
    usageNotes: data.usageNotes.filter((item): item is string => typeof item === 'string'),
    warnings: data.warnings.filter((item): item is string => typeof item === 'string'),
    disclaimer: data.disclaimer,
  };
}

export async function generateWorkPhraseWithGemini(
  request: GeminiWorkPhraseRequest,
): Promise<{
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  usageNotes: string[];
  alternativePhrases: string[];
  managerMaySay: string[];
  suggestedReplies: string[];
  warnings: string[];
  disclaimer: string;
}> {
  const data = await sendAiRequest(
    {
      endpoint: 'ai-work-phrase',
      request: {
        method: 'POST',
        headers: buildRequestHeaders(),
        body: JSON.stringify(request),
      },
      fallbackMessage: 'Gemini AI could not generate a work phrase right now.',
    },
    normalizeWorkResponse,
  );

  if (
    typeof data.japanesePhrase !== 'string' ||
    typeof data.romaji !== 'string' ||
    typeof data.englishMeaning !== 'string' ||
    typeof data.disclaimer !== 'string' ||
    !Array.isArray(data.usageNotes) ||
    !Array.isArray(data.alternativePhrases) ||
    !Array.isArray(data.managerMaySay) ||
    !Array.isArray(data.suggestedReplies) ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error('Gemini AI returned an incomplete response.');
  }

  return {
    japanesePhrase: data.japanesePhrase,
    romaji: data.romaji,
    englishMeaning: data.englishMeaning,
    taglishMeaning: data.taglishMeaning,
    usageNotes: data.usageNotes.filter((item): item is string => typeof item === 'string'),
    alternativePhrases: data.alternativePhrases.filter((item): item is string => typeof item === 'string'),
    managerMaySay: data.managerMaySay.filter((item): item is string => typeof item === 'string'),
    suggestedReplies: data.suggestedReplies.filter((item): item is string => typeof item === 'string'),
    warnings: data.warnings.filter((item): item is string => typeof item === 'string'),
    disclaimer: data.disclaimer,
  };
}
