import { createCorsResponse } from '../_shared/cors.ts';
import { createAiProvider } from '../_shared/aiProvider.ts';
import { buildConversationHelpPrompt } from '../_shared/prompts.ts';
import { errorResponse, okResponse } from '../_shared/responses.ts';
import {
  isRecord,
  parseConversationHelpResponse,
  readJsonBody,
  validateGeminiTextInput,
} from '../_shared/validation.ts';
import type { ConversationHelpRequest } from '../_shared/types.ts';

const DISCLAIMER =
  'This is only a language guide. For urgent or serious situations, contact local staff, emergency services, or a medical professional.';

const ALLOWED_TONES = new Set<ConversationHelpRequest['tone']>(['polite', 'casual', 'verySimple']);
const ALLOWED_LANGUAGE_MODES = new Set<ConversationHelpRequest['languageMode']>([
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

    const bodyResult = await readJsonBody<ConversationHelpRequest>(request);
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
        suggestedAction: 'Describe the conversation situation and try again.',
        warnings: ['Invalid request body.'],
      });
    }

    const situationResult = validateGeminiTextInput(body.situation, 'situation');
    if (!situationResult.ok) {
      return jsonError('invalid_request', situationResult.error, 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Describe the situation and what you want to say.',
        warnings: [situationResult.error],
      });
    }

    const userMessageResult = validateGeminiTextInput(body.userMessage, 'userMessage');
    if (!userMessageResult.ok) {
      return jsonError('invalid_request', userMessageResult.error, 400, {
        disclaimer: DISCLAIMER,
        suggestedAction: 'Describe the situation and what you want to say.',
        warnings: [userMessageResult.error],
      });
    }
    const situation = situationResult.value;
    const userMessage = userMessageResult.value;

    const tone = ALLOWED_TONES.has(body.tone as ConversationHelpRequest['tone'])
      ? (body.tone as ConversationHelpRequest['tone'])
      : 'polite';

    const languageMode = ALLOWED_LANGUAGE_MODES.has(
      body.languageMode as ConversationHelpRequest['languageMode'],
    )
      ? (body.languageMode as ConversationHelpRequest['languageMode'])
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

    const prompt = buildConversationHelpPrompt({
      situation,
      userMessage,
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

    const normalized = parseConversationHelpResponse(result.data);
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
