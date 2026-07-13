import { createGeminiProvider } from './geminiProvider.ts';
import type { GeminiProviderConfig, StructuredJsonRequest, StructuredJsonResponse } from './types.ts';

export type AiProvider = {
  provider: 'gemini' | 'openai';
  model: string;
  generateJson<T>(request: StructuredJsonRequest): Promise<StructuredJsonResponse<T>>;
};

export function createAiProvider(config: GeminiProviderConfig): AiProvider {
  return createGeminiProvider(config);
}
