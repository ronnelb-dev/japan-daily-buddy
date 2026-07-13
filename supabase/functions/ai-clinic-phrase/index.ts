import { createCorsResponse } from '../_shared/cors.ts';
import { createAiProvider } from '../_shared/aiProvider.ts';
import { buildClinicPhrasePrompt } from '../_shared/prompts.ts';
import { errorResponse, okResponse } from '../_shared/responses.ts';
import {
  isRecord,
  parseClinicPhraseResponse,
  readJsonBody,
  validateGeminiTextInput,
} from '../_shared/validation.ts';
import type { ClinicPhraseRequest } from '../_shared/types.ts';

const DISCLAIMER =
  'This is only a language guide and not medical advice. For urgent or serious symptoms, call emergency services or visit a medical professional.';

const ALLOWED_LANGUAGE_MODES = new Set<ClinicPhraseRequest['languageMode']>(['english', 'taglish']);
const ALLOWED_URGENCY_LEVELS = new Set<ClinicPhraseRequest['urgencyLevel']>([
  'normal',
  'urgent',
  'emergency',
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

    const bodyResult = await readJsonBody<ClinicPhraseRequest>(request);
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
        suggestedAction: 'Describe the clinic situation and try again.',
        warnings: ['Invalid request body.'],
      });
    }

    const situationResult = validateGeminiTextInput(body.situation, 'situation');
    if (!situationResult.ok) {
      return jsonError('invalid_request', situationResult.error, 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Describe the situation and symptoms, then try again.',
        warnings: [situationResult.error],
      });
    }

    const symptomsResult = validateGeminiTextInput(body.symptoms, 'symptoms');
    if (!symptomsResult.ok) {
      return jsonError('invalid_request', symptomsResult.error, 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Describe the situation and symptoms, then try again.',
        warnings: [symptomsResult.error],
      });
    }
    const situation = situationResult.value;
    const symptoms = symptomsResult.value;

    const languageMode = ALLOWED_LANGUAGE_MODES.has(
      body.languageMode as ClinicPhraseRequest['languageMode'],
    )
      ? (body.languageMode as ClinicPhraseRequest['languageMode'])
      : null;
    if (!languageMode) {
      return jsonError('invalid_request', 'languageMode must be english or taglish.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose a language mode and try again.',
        warnings: ['Invalid languageMode.'],
      });
    }

    const urgencyLevel = ALLOWED_URGENCY_LEVELS.has(
      body.urgencyLevel as ClinicPhraseRequest['urgencyLevel'],
    )
      ? (body.urgencyLevel as ClinicPhraseRequest['urgencyLevel'])
      : null;
    if (!urgencyLevel) {
      return jsonError('invalid_request', 'urgencyLevel must be normal, urgent, or emergency.', 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Choose an urgency level and try again.',
        warnings: ['Invalid urgencyLevel.'],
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

    const prompt = buildClinicPhrasePrompt({
      situation,
      symptoms,
      languageMode,
      urgencyLevel,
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

    const normalized = parseClinicPhraseResponse(result.data);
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
