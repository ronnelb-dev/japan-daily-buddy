export type AiSettings = {
  realAiEnabled: boolean;
  provider: 'gemini';
  requireConfirmationBeforeSending: boolean;
  createdAt: string;
  updatedAt: string;
};

export function createDefaultAiSettings(now = new Date().toISOString()): AiSettings {
  return {
    realAiEnabled: false,
    provider: 'gemini',
    requireConfirmationBeforeSending: true,
    createdAt: now,
    updatedAt: now,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeTimestamp(value: unknown, fallback: string) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

export function normalizeAiSettings(value: unknown): AiSettings {
  const defaults = createDefaultAiSettings();

  if (!isPlainObject(value)) return defaults;

  return {
    realAiEnabled: value.realAiEnabled === true,
    provider: value.provider === 'gemini' ? 'gemini' : defaults.provider,
    requireConfirmationBeforeSending:
      value.requireConfirmationBeforeSending !== false,
    createdAt: normalizeTimestamp(value.createdAt, defaults.createdAt),
    updatedAt: normalizeTimestamp(value.updatedAt, defaults.updatedAt),
  };
}

export function normalizeLegacyAiSettings(value: unknown): Partial<AiSettings> | null {
  if (!isPlainObject(value)) return null;

  if (typeof value.realAiEnabled !== 'boolean') return null;

  return {
    realAiEnabled: value.realAiEnabled,
  } satisfies Partial<AiSettings>;
}
