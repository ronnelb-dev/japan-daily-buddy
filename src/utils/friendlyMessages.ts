import { COPY } from '@/constants/copy';

export function toFriendlyErrorMessage(error: unknown, fallback: string = COPY.ai.tryAgain) {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid_gemini_json') || normalized.includes('unexpected result format')) {
    return COPY.ai.invalidResult;
  }

  if (
    normalized.includes('network request failed') ||
    normalized.includes('networkerror') ||
    normalized.includes('failed to fetch') ||
    normalized.includes('offline')
  ) {
    return COPY.ai.offline;
  }

  if (normalized.includes('timeout') || normalized.includes('timed out')) {
    return 'Gemini AI took too long to respond. Please try again or use mock mode.';
  }

  if (normalized.includes('backend') && normalized.includes('unavailable')) {
    return COPY.ai.unavailable;
  }

  if (
    normalized.includes('api key') ||
    normalized.includes('backend url') ||
    normalized.includes('environment') ||
    normalized.includes('endpoint')
  ) {
    return COPY.ai.unavailable;
  }

  return fallback;
}
