export type AiHistorySourceModule = 'document' | 'grocery' | 'conversation' | 'clinic' | 'work';

export type AiHistoryResultSource = 'mock' | 'geminiText' | 'geminiImage' | 'mockOcr';

export type AiHistoryItem = {
  id: string;
  sourceModule: AiHistorySourceModule;
  resultSource: AiHistoryResultSource;
  title: string;
  inputPreview: string;
  resultPreview: string;
  savedResultId?: string;
  createdAt: string;
  updatedAt?: string;
  warnings?: string[];
  disclaimer?: string;
};

export type AiHistoryInput = Omit<AiHistoryItem, 'id' | 'createdAt'>;

const SOURCE_MODULES: AiHistorySourceModule[] = ['document', 'grocery', 'conversation', 'clinic', 'work'];
const RESULT_SOURCES: AiHistoryResultSource[] = ['mock', 'geminiText', 'geminiImage', 'mockOcr'];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: unknown, limit = 120) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, limit);
}

function normalizeWarnings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => normalizeText(item, 120)).filter(Boolean).slice(0, 5);
}

function normalizeTimestamp(value: unknown, fallback = new Date().toISOString()) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

export function normalizeAiHistoryItem(value: unknown): AiHistoryItem | null {
  if (!isPlainObject(value)) return null;

  const id = normalizeText(value.id, 120);
  const sourceModule = normalizeText(value.sourceModule, 40) as AiHistorySourceModule;
  const resultSource = normalizeText(value.resultSource, 40) as AiHistoryResultSource;
  const title = normalizeText(value.title, 160);
  const inputPreview = normalizeText(value.inputPreview, 160);
  const resultPreview = normalizeText(value.resultPreview, 240);
  const savedResultId = normalizeText(value.savedResultId, 120);
  const createdAt = normalizeTimestamp(value.createdAt);
  const updatedAt = normalizeTimestamp(value.updatedAt, createdAt);
  const warnings = normalizeWarnings(value.warnings);
  const disclaimer = normalizeText(value.disclaimer, 240);

  if (!id || !title || !inputPreview || !resultPreview) return null;
  if (!SOURCE_MODULES.includes(sourceModule)) return null;
  if (!RESULT_SOURCES.includes(resultSource)) return null;

  const normalized: AiHistoryItem = {
    id,
    sourceModule,
    resultSource,
    title,
    inputPreview,
    resultPreview,
    createdAt,
    updatedAt,
  };

  if (savedResultId) normalized.savedResultId = savedResultId;
  if (warnings.length) normalized.warnings = warnings;
  if (disclaimer) normalized.disclaimer = disclaimer;

  return normalized;
}

export function normalizeAiHistory(value: unknown): AiHistoryItem[] {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeAiHistoryItem).filter((item): item is AiHistoryItem => item !== null);
}

export function createAiHistoryId() {
  return `ai-history-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createAiHistoryKey(item: Pick<AiHistoryItem, 'sourceModule' | 'resultSource' | 'title' | 'inputPreview' | 'resultPreview'>) {
  return [item.sourceModule, item.resultSource, item.title, item.inputPreview, item.resultPreview]
    .map((part) => part.trim().toLowerCase())
    .join('|');
}

export function toAiHistoryInput(input: AiHistoryInput): AiHistoryInput {
  return {
    ...input,
    title: normalizeText(input.title, 160),
    inputPreview: normalizeText(input.inputPreview, 160),
    resultPreview: normalizeText(input.resultPreview, 240),
    savedResultId: normalizeText(input.savedResultId, 120) || undefined,
    warnings: Array.isArray(input.warnings) ? input.warnings.map((item) => normalizeText(item, 120)).filter(Boolean).slice(0, 5) : undefined,
    disclaimer: normalizeText(input.disclaimer, 240) || undefined,
  };
}
