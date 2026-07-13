import { createCorsResponse } from '../_shared/cors.ts';
import { createAiProvider } from '../_shared/aiProvider.ts';
import { buildGroceryLabelImagePrompt } from '../_shared/prompts.ts';
import { errorResponse, okResponse } from '../_shared/responses.ts';
import {
  isRecord,
  parseGroceryLabelResponse,
  readJsonBody,
  validateGeminiImageInput,
} from '../_shared/validation.ts';
import type { GroceryLabelImageRequest } from '../_shared/types.ts';

const DISCLAIMER =
  'This is only a guide. For serious allergies or medical dietary needs, confirm with the product label, store staff, or a professional.';

const ALLOWED_LANGUAGE_MODES = new Set<GroceryLabelImageRequest['languageMode']>([
  'english',
  'taglish',
]);

const ALLOWED_CONCERNS = new Set<GroceryLabelImageRequest['concerns'][number]>([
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

    const bodyResult = await readJsonBody<GroceryLabelImageRequest>(request);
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
        suggestedAction: 'Select a grocery label image and try again.',
        warnings: ['Invalid request body.'],
      });
    }

    const imageResult = validateGeminiImageInput(body.imageBase64, body.mimeType);
    if (!imageResult.ok) {
      const status = imageResult.error.includes('too large') ? 413 : 400;
      const code = imageResult.error.includes('mimeType')
        ? 'unsupported_mime_type'
        : imageResult.error.includes('too large')
        ? 'image_too_large'
        : 'invalid_request';
      return jsonError(code, imageResult.error, status, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Select a grocery label image and try again.',
        warnings: [imageResult.error],
      });
    }
    const { imageBase64, mimeType } = imageResult;

    const languageMode = ALLOWED_LANGUAGE_MODES.has(body.languageMode)
      ? body.languageMode
      : null;
    if (!languageMode) {
      return jsonError('invalid_request', 'languageMode must be english or taglish.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose a language mode and try again.',
        warnings: ['Invalid languageMode.'],
      });
    }

    const concerns = Array.isArray(body.concerns)
      ? body.concerns.filter(
          (item): item is GroceryLabelImageRequest['concerns'][number] =>
            typeof item === 'string' && ALLOWED_CONCERNS.has(item as GroceryLabelImageRequest['concerns'][number]),
        )
      : [];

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

    const prompt = buildGroceryLabelImagePrompt({
      imageBase64,
      mimeType,
      languageMode,
      concerns,
    });

    const result = await provider.generateJson({
      systemInstruction: prompt.systemInstruction,
      prompt: prompt.userPrompt,
      expectedJsonSchemaDescription: prompt.expectedJsonSchemaDescription,
      imageBase64,
      mimeType,
    });

    if (!result.ok) {
      return jsonError('gemini_api_error', result.error, 502, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Try again later or use the mock local flow in the app.',
        warnings: [result.error],
      });
    }

    const normalized = parseGroceryLabelResponse(result.data);
    if (!normalized.ok) {
      return jsonError('invalid_gemini_json', normalized.error, 502, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Try again later or use the mock local flow in the app.',
        warnings: [normalized.error],
      });
    }

    return okResponse({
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
