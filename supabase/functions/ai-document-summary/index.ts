import { createCorsResponse } from '../_shared/cors.ts';
import { createAiProvider } from '../_shared/aiProvider.ts';
import { buildDocumentSummaryPrompt } from '../_shared/prompts.ts';
import { errorResponse, jsonResponse } from '../_shared/responses.ts';
import {
  isRecord,
  parseDocumentSummaryResponse,
  readJsonBody,
  validateGeminiTextInput,
} from '../_shared/validation.ts';
import type { DocumentSummaryRequest } from '../_shared/types.ts';

const DISCLAIMER =
  'This is only a guide. For legal, immigration, medical, or financial matters, confirm with the proper office or professional.';

const ALLOWED_DOCUMENT_TYPES = new Set<DocumentSummaryRequest['documentType']>([
  'cityHall',
  'apartment',
  'bill',
  'clinic',
  'work',
  'school',
  'delivery',
  'other',
]);

const ALLOWED_LANGUAGE_MODES = new Set<DocumentSummaryRequest['languageMode']>([
  'english',
  'taglish',
]);

function jsonError(
  code: string,
  message: string,
  status: number,
  extra: Record<string, unknown> = {},
) {
  return errorResponse(message, status, {
    code,
    ...extra,
  });
}

Deno.serve(async (request) => {
  try {
    if (request.method === 'OPTIONS') {
      return createCorsResponse();
    }

    if (request.method !== 'POST') {
      return jsonError('invalid_request', 'Method not allowed.', 405, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Use POST with JSON body.',
        warnings: ['Method not allowed.'],
      });
    }

    const bodyResult = await readJsonBody<DocumentSummaryRequest>(request);
    if (!bodyResult.ok) {
      return jsonError('invalid_request', bodyResult.error, 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Check the request body and try again.',
        warnings: [bodyResult.error],
      });
    }

    const body = bodyResult.data;
    if (!isRecord(body)) {
      return jsonError('invalid_request', 'Invalid request body.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Paste Japanese text and try again.',
        warnings: ['Invalid request body.'],
      });
    }

    const textResult = validateGeminiTextInput(body.text, 'text');
    if (!textResult.ok) {
      return jsonError('invalid_request', textResult.error, 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Paste Japanese text and try again.',
        warnings: [textResult.error],
      });
    }
    const text = textResult.value;

    const rawLanguageMode = body.languageMode;
    const languageMode = ALLOWED_LANGUAGE_MODES.has(
      rawLanguageMode as DocumentSummaryRequest['languageMode'],
    )
      ? (rawLanguageMode as DocumentSummaryRequest['languageMode'])
      : null;
    if (!languageMode) {
      return jsonError('invalid_request', 'languageMode must be english or taglish.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose a language mode and try again.',
        warnings: ['Invalid languageMode.'],
      });
    }

    const rawDocumentType = body.documentType;
    const documentType = ALLOWED_DOCUMENT_TYPES.has(
      rawDocumentType as DocumentSummaryRequest['documentType'],
    )
      ? (rawDocumentType as DocumentSummaryRequest['documentType'])
      : null;
    if (!documentType) {
      return jsonError('invalid_request', 'documentType is invalid.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose a document type and try again.',
        warnings: ['Invalid documentType.'],
      });
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';
    if (!apiKey) {
      return jsonError('missing_gemini_api_key', 'Gemini is not configured on the server.', 500, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Use the mock local flow in the app for now.',
        warnings: ['Missing GEMINI_API_KEY secret.'],
      });
    }

    const provider = createAiProvider({
      apiKey,
      model: Deno.env.get('GEMINI_MODEL')?.trim() || 'gemini-2.5-flash',
      fetchImpl: fetch,
    });

    const prompt = buildDocumentSummaryPrompt({
      text,
      languageMode,
      documentType,
    });

    const result = await provider.generateJson({
      systemInstruction: prompt.systemInstruction,
      prompt: prompt.userPrompt,
      expectedJsonSchemaDescription: prompt.expectedJsonSchemaDescription,
    });

    if (!result.ok) {
      return jsonError('gemini_api_error', result.error, 502, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Try again later or use the mock local flow in the app.',
        warnings: [result.error],
      });
    }

    const normalized = parseDocumentSummaryResponse(result.data);
    if (!normalized.ok) {
      return jsonError('invalid_gemini_json', normalized.error, 502, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Try again later or use the mock local flow in the app.',
        warnings: [normalized.error],
      });
    }

    return jsonResponse({
      ...normalized.data,
      disclaimer: normalized.data.disclaimer || DISCLAIMER,
    });
  } catch (caughtError) {
    const message =
      caughtError instanceof Error ? caughtError.message : 'Unexpected server error.';
    return jsonError('unknown_error', message, 500, {
      disclaimer: DISCLAIMER,
      suggestedAction: 'Try again later or use the mock local flow in the app.',
      warnings: [message],
    });
  }
});
