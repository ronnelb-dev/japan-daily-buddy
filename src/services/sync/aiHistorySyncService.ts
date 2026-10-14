import { STORAGE_KEYS } from '@/constants/storageKeys';
import { type AiHistoryItem, type AiHistoryResultSource, type AiHistorySourceModule } from '@/types/aiHistory';
import { supabase } from '@/services/supabase/supabaseClient';
import { COPY } from '@/constants/copy';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { normalizeCloudSyncSettings, type CloudSyncSettings } from '@/types/cloudSync';

type CloudAiHistoryPreviewRow = {
  id: string;
  user_id: string;
  local_id: string | null;
  source_module: AiHistorySourceModule;
  result_source: AiHistoryResultSource;
  title: string | null;
  input_preview: string | null;
  result_preview: string | null;
  saved_result_id: string | null;
  warnings: unknown;
  disclaimer: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type AiHistoryPreviewSyncResult = {
  ok: boolean;
  error?: string;
  aiHistory?: AiHistoryItem[];
  syncedAt?: string;
};

type NormalizedAiHistoryPreview = AiHistoryItem & {
  updatedAt: string;
};

const AI_HISTORY_PREVIEW_SYNC_NOTICE =
  'AI history is stored on this device. It will sync when cloud backup is available.';
const SOURCE_MODULES: AiHistorySourceModule[] = ['document', 'grocery', 'conversation', 'clinic', 'work'];
const RESULT_SOURCES: AiHistoryResultSource[] = ['mock', 'geminiText', 'geminiImage', 'mockOcr'];

function isAiHistoryPreviewSyncEnabled(settings: CloudSyncSettings) {
  return settings.enabled && settings.syncSensitiveData && settings.syncAiHistoryPreviews;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: unknown, limit = 240) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, limit);
}

function normalizeWarnings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => normalizeText(item, 120)).filter(Boolean).slice(0, 5);
}

function normalizeAiHistoryItems(value: unknown): NormalizedAiHistoryPreview[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (!isPlainObject(item)) return null;

      const id = normalizeText(item.id, 120);
      const sourceModule = normalizeText(item.sourceModule, 40) as AiHistorySourceModule;
      const resultSource = normalizeText(item.resultSource, 40) as AiHistoryResultSource;
      const title = normalizeText(item.title, 160);
      const inputPreview = normalizeText(item.inputPreview, 160);
      const resultPreview = normalizeText(item.resultPreview, 240);
      const savedResultId = normalizeText(item.savedResultId, 120);
      const createdAt = normalizeText(item.createdAt, 40);
      const updatedAt = normalizeText(item.updatedAt, 40) || createdAt;
      const warnings = normalizeWarnings(item.warnings);
      const disclaimer = normalizeText(item.disclaimer, 240);

      if (!id || !title || !inputPreview || !resultPreview || !createdAt) return null;
      if (!SOURCE_MODULES.includes(sourceModule) || !RESULT_SOURCES.includes(resultSource)) return null;

      return {
        id,
        sourceModule,
        resultSource,
        title,
        inputPreview,
        resultPreview,
        createdAt,
        updatedAt,
        ...(savedResultId ? { savedResultId } : {}),
        ...(warnings.length ? { warnings } : {}),
        ...(disclaimer ? { disclaimer } : {}),
      } satisfies NormalizedAiHistoryPreview;
    })
    .filter((item): item is NormalizedAiHistoryPreview => item !== null);
}

function normalizeCloudRow(row: CloudAiHistoryPreviewRow): NormalizedAiHistoryPreview | null {
  if (row.deleted_at) return null;

  return normalizeAiHistoryItems([
    {
      id: row.local_id ?? row.id,
      sourceModule: row.source_module,
      resultSource: row.result_source,
      title: row.title,
      inputPreview: row.input_preview,
      resultPreview: row.result_preview,
      savedResultId: row.saved_result_id,
      warnings: row.warnings,
      disclaimer: row.disclaimer,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  ])[0] ?? null;
}

export function toCloudRow(item: AiHistoryItem, userId: string): Omit<CloudAiHistoryPreviewRow, 'id'> {
  return {
    user_id: userId,
    local_id: item.id,
    source_module: item.sourceModule,
    result_source: item.resultSource,
    title: item.title,
    input_preview: item.inputPreview.slice(0, 160),
    result_preview: item.resultPreview.slice(0, 240),
    saved_result_id: item.savedResultId ?? null,
    warnings: item.warnings ?? [],
    disclaimer: item.disclaimer ?? null,
    created_at: item.createdAt,
    updated_at: item.updatedAt ?? item.createdAt,
    deleted_at: null,
  };
}

function mergeAiHistoryPreviews(localItems: AiHistoryItem[], cloudItems: AiHistoryItem[]) {
  const byId = new Map<string, AiHistoryItem>();

  const consider = (item: AiHistoryItem) => {
    const current = byId.get(item.id);
    if (!current) {
      byId.set(item.id, item);
      return;
    }

    const currentTimestamp = current.updatedAt ?? current.createdAt;
    const nextTimestamp = item.updatedAt ?? item.createdAt;
    if (currentTimestamp.localeCompare(nextTimestamp) < 0) {
      byId.set(item.id, item);
    }
  };

  for (const item of localItems) consider(item);
  for (const item of cloudItems) consider(item);

  return [...byId.values()].sort((first, second) => {
    const firstTimestamp = first.updatedAt ?? first.createdAt;
    const secondTimestamp = second.updatedAt ?? second.createdAt;
    return secondTimestamp.localeCompare(firstTimestamp);
  });
}

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

async function readCloudSyncSettings() {
  return normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
}

async function updateAiHistoryPreviewSyncTimestamp() {
  const current = await readCloudSyncSettings();
  const now = new Date().toISOString();
  const nextSettings: CloudSyncSettings = {
    ...current,
    updatedAt: now,
    lastAiHistoryPreviewSyncedAt: now,
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export function mergeLocalAndCloudAiHistoryPreviews(localItems: AiHistoryItem[], cloudItems: AiHistoryItem[]) {
  return mergeAiHistoryPreviews(localItems, cloudItems);
}

export async function getLastAiHistoryPreviewSyncAt() {
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  return settings.lastAiHistoryPreviewSyncedAt ?? null;
}

export async function softDeleteCloudAiHistoryPreview(historyId: string): Promise<AiHistoryPreviewSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('ai_history_previews')
    .update({ deleted_at: now, updated_at: now })
    .eq('user_id', user.id)
    .eq('local_id', historyId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteCloudAiHistoryPreviews(): Promise<AiHistoryPreviewSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in to delete cloud AI history previews.' };

  const { error } = await supabase
    .from('ai_history_previews')
    .delete()
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function syncAiHistoryPreviewsToCloud(): Promise<AiHistoryPreviewSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isAiHistoryPreviewSyncEnabled(settings)) {
    return { ok: false, error: 'AI history preview cloud backup is off.' };
  }

  const localItems = normalizeAiHistoryItems(
    await readStoredValue<unknown>(STORAGE_KEYS.AI_HISTORY),
  );
  const localIds = new Set(localItems.map((item) => item.id));

  const { data: existingRows, error: fetchError } = await supabase
    .from('ai_history_previews')
    .select('id, local_id, deleted_at')
    .eq('user_id', user.id);
  if (fetchError) return { ok: false, error: fetchError.message };

  const rows = localItems.map((item) => toCloudRow(item, user.id));
  const { error } = await supabase
    .from('ai_history_previews')
    .upsert(rows, { onConflict: 'user_id,local_id' });
  if (error) return { ok: false, error: error.message };

  const cloudIdsToDelete = (existingRows ?? [])
    .filter((row) => row.local_id && !localIds.has(row.local_id) && !row.deleted_at)
    .map((row) => row.local_id as string);

  for (const historyId of cloudIdsToDelete) {
    const deleted = await softDeleteCloudAiHistoryPreview(historyId);
    if (!deleted.ok) return deleted;
  }

  const nextSettings = await updateAiHistoryPreviewSyncTimestamp();
  return { ok: true, syncedAt: nextSettings.lastAiHistoryPreviewSyncedAt ?? undefined };
}

export async function pullAiHistoryPreviewsFromCloud(): Promise<AiHistoryPreviewSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isAiHistoryPreviewSyncEnabled(settings)) {
    return { ok: false, error: 'AI history preview cloud backup is off.' };
  }

  const localItems = normalizeAiHistoryItems(await readStoredValue<unknown>(STORAGE_KEYS.AI_HISTORY));

  const { data, error } = await supabase
    .from('ai_history_previews')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });

  if (error) return { ok: false, error: error.message };

  const cloudItems = (data ?? [])
    .map((row) => normalizeCloudRow(row as CloudAiHistoryPreviewRow))
    .filter((item): item is NormalizedAiHistoryPreview => item !== null);
  const merged = mergeAiHistoryPreviews(localItems, cloudItems);

  await writeStoredValue(STORAGE_KEYS.AI_HISTORY, merged);
  const nextSettings = await updateAiHistoryPreviewSyncTimestamp();
  return {
    ok: true,
    aiHistory: merged,
    syncedAt: nextSettings.lastAiHistoryPreviewSyncedAt ?? undefined,
  };
}
