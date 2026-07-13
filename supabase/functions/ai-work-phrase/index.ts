import { createCorsResponse } from '../_shared/cors.ts';
import { createAiProvider } from '../_shared/aiProvider.ts';
import { buildWorkPhrasePrompt } from '../_shared/prompts.ts';
import { errorResponse, okResponse } from '../_shared/responses.ts';
import {
  isRecord,
  parseWorkPhraseResponse,
  readJsonBody,
  validateGeminiTextInput,
} from '../_shared/validation.ts';
import type { WorkPhraseRequest } from '../_shared/types.ts';

const DISCLAIMER =
  'This is only a language guide. Actual workplace wording may depend on your job, manager, and workplace situation.';

const ALLOWED_JOB_TYPES = new Set<WorkPhraseRequest['jobType']>([
  'general',
  'conbini',
  'restaurant',
  'warehouse',
  'office',
]);
const ALLOWED_TONES = new Set<WorkPhraseRequest['tone']>(['polite', 'casual', 'workplace']);
const ALLOWED_LANGUAGE_MODES = new Set<WorkPhraseRequest['languageMode']>([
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

    const bodyResult = await readJsonBody<WorkPhraseRequest>(request);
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
        suggestedAction: 'Describe the work situation and try again.',
        warnings: ['Invalid request body.'],
      });
    }

    const situationResult = validateGeminiTextInput(body.situation, 'situation');
    if (!situationResult.ok) {
      return jsonError('invalid_request', situationResult.error, 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Describe the work situation and try again.',
        warnings: [situationResult.error],
      });
    }
    const situation = situationResult.value;

    const jobType = ALLOWED_JOB_TYPES.has(body.jobType as WorkPhraseRequest['jobType'])
      ? (body.jobType as WorkPhraseRequest['jobType'])
      : null;
    if (!jobType) {
      return jsonError('invalid_request', 'jobType is invalid.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose a supported job type and try again.',
        warnings: ['Invalid jobType.'],
      });
    }

    const tone = ALLOWED_TONES.has(body.tone as WorkPhraseRequest['tone'])
      ? (body.tone as WorkPhraseRequest['tone'])
      : null;
    if (!tone) {
      return jsonError('invalid_request', 'tone is invalid.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose a supported tone and try again.',
        warnings: ['Invalid tone.'],
      });
    }

    const languageMode = ALLOWED_LANGUAGE_MODES.has(
      body.languageMode as WorkPhraseRequest['languageMode'],
    )
      ? (body.languageMode as WorkPhraseRequest['languageMode'])
      : null;
    if (!languageMode) {
      return jsonError('invalid_request', 'languageMode must be english or taglish.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose a language mode and try again.',
        warnings: ['Invalid languageMode.'],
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

    const prompt = buildWorkPhrasePrompt({
      situation,
      jobType,
      tone,
      languageMode,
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

    const normalized = parseWorkPhraseResponse(result.data);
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
