import { safeParseJson } from './validation.ts';
import type {
  GeminiProviderConfig,
  StructuredJsonRequest,
  StructuredJsonResponse,
} from './types.ts';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

function extractCandidateText(payload: unknown) {
  if (!payload || typeof payload !== 'object') return '';

  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';

  const firstCandidate = candidates[0];
  if (!firstCandidate || typeof firstCandidate !== 'object') return '';

  const content = (firstCandidate as { content?: unknown }).content;
  if (!content || typeof content !== 'object') return '';

  const parts = (content as { parts?: unknown }).parts;
  if (!Array.isArray(parts)) return '';

  return parts
    .map((part) => {
      if (!part || typeof part !== 'object') return '';
      const text = (part as { text?: unknown }).text;
      return typeof text === 'string' ? text : '';
    })
    .join('')
    .trim();
}

function extractJsonText(payload: unknown) {
  const text = extractCandidateText(payload);
  if (!text) return '';

  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (fenced ? fenced[1] : text).trim();
}

export function createGeminiProvider(config: GeminiProviderConfig) {
  const apiKey = config.apiKey;
  const model = config.model?.trim() || DEFAULT_GEMINI_MODEL;
  const fetchImpl = config.fetchImpl ?? fetch;

  return {
    provider: 'gemini' as const,
    model,
    async generateJson<T>(request: StructuredJsonRequest): Promise<StructuredJsonResponse<T>> {
      if (!apiKey) {
        return {
          ok: false,
          provider: 'gemini',
          model,
          error: 'GEMINI_API_KEY is missing.',
        };
      }

      const response = await fetchImpl(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: request.systemInstruction,
              },
            ],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: [
                    request.expectedJsonSchemaDescription,
                    '',
                    request.prompt,
                  ].join('\n'),
                },
                ...(request.imageBase64 && request.mimeType
                  ? [
                      {
                        inlineData: {
                          mimeType: request.mimeType,
                          data: request.imageBase64,
                        },
                      },
                    ]
                  : []),
              ],
            },
          ],
          generationConfig: {
            temperature: request.temperature ?? 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        return {
          ok: false,
          provider: 'gemini',
          model,
          error: `Gemini request failed with status ${response.status}.`,
        };
      }

      const payload = (await response.json()) as unknown;
      const candidateText = extractJsonText(payload);

      if (!candidateText) {
        return {
          ok: false,
          provider: 'gemini',
          model,
          error: 'Gemini response did not contain text.',
        };
      }

      const parsed = safeParseJson(candidateText);
      if (!parsed.ok) {
        return {
          ok: false,
          provider: 'gemini',
          model,
          error: parsed.error,
        };
      }

      return {
        ok: true,
        provider: 'gemini',
        model,
        data: parsed.data as T,
      };
    },
  };
}
