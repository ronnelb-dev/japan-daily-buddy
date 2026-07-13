import type { GeminiProviderConfig, StructuredJsonRequest, StructuredJsonResponse } from './types.ts';

export function createOpenAiProvider(_config: GeminiProviderConfig) {
  return {
    provider: 'openai' as const,
    model: 'openai-placeholder',
    async generateJson<T>(_request: StructuredJsonRequest): Promise<StructuredJsonResponse<T>> {
      return {
        ok: false,
        provider: 'openai',
        model: 'openai-placeholder',
        error: 'OpenAI provider is not implemented for this MVP backend foundation.',
      };
    },
  };
}
