import { AI_USAGE_LIMITS } from '@/constants/aiUsage';

export type AiUsageState = {
  dateKey: string;
  textRequestsUsed: number;
  imageRequestsUsed: number;
  lastRequestAt?: string;
  updatedAt: string;
};

export function getLocalDateKey(now = new Date()) {
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultAiUsageState(now = new Date()): AiUsageState {
  const dateKey = getLocalDateKey(now);
  const updatedAt = now.toISOString();

  return {
    dateKey,
    textRequestsUsed: 0,
    imageRequestsUsed: 0,
    updatedAt,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCount(value: unknown) {
  const count = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.max(0, count);
}

function normalizeTimestamp(value: unknown, fallback: string) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

export function normalizeAiUsageState(value: unknown, now = new Date()): AiUsageState {
  const defaults = createDefaultAiUsageState(now);

  if (!isPlainObject(value)) return defaults;

  const dateKey = typeof value.dateKey === 'string' && value.dateKey.trim() ? value.dateKey.trim() : defaults.dateKey;
  const textRequestsUsed = normalizeCount(value.textRequestsUsed);
  const imageRequestsUsed = normalizeCount(value.imageRequestsUsed);
  const lastRequestAt = typeof value.lastRequestAt === 'string' && !Number.isNaN(Date.parse(value.lastRequestAt))
    ? value.lastRequestAt
    : undefined;
  const updatedAt = normalizeTimestamp(value.updatedAt, defaults.updatedAt);

  if (dateKey !== defaults.dateKey) {
    return defaults;
  }

  return {
    dateKey,
    textRequestsUsed: Math.min(textRequestsUsed, AI_USAGE_LIMITS.textRequestsPerDay),
    imageRequestsUsed: Math.min(imageRequestsUsed, AI_USAGE_LIMITS.imageRequestsPerDay),
    ...(lastRequestAt ? { lastRequestAt } : {}),
    updatedAt,
  };
}

export function ensureAiUsageForToday(value: AiUsageState | null | undefined, now = new Date()) {
  const defaults = createDefaultAiUsageState(now);
  if (!value || value.dateKey !== defaults.dateKey) return defaults;
  return value;
}
