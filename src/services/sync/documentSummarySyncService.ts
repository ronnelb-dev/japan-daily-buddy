import { STORAGE_KEYS } from '@/constants/storageKeys';
import { type SavedDocumentSummary } from '@/modules/document/document.types';
import { supabase } from '@/services/supabase/supabaseClient';
import { COPY } from '@/constants/copy';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { normalizeCloudSyncSettings, type CloudSyncSettings } from '@/types/cloudSync';

type CloudDocumentSummaryRow = {
  id: string;
  user_id: string;
  local_id: string | null;
  document_type: SavedDocumentSummary['documentType'];
  input_preview: string;
  simple_summary: string;
  translation: string;
  important_fields: unknown;
  suggested_action: string;
  warnings: unknown;
  disclaimer: string;
  language_mode: SavedDocumentSummary['languageMode'];
  result_source: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type DocumentSummarySyncResult = {
  ok: boolean;
  error?: string;
  summaries?: SavedDocumentSummary[];
  syncedAt?: string;
};

const DOCUMENT_SUMMARY_SYNC_NOTICE =
  'Saved document summaries are stored on this device. They will sync when cloud backup and sensitive backup are available.';

function isDocumentSummarySyncEnabled(settings: CloudSyncSettings) {
  return settings.enabled && settings.syncSensitiveData && settings.syncDocumentSummaries;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeImportantFields(value: unknown): SavedDocumentSummary['importantFields'] {
  if (!Array.isArray(value)) return [];

  return value
    .map((field) => {
      if (!isPlainObject(field)) return null;

      const label = normalizeText(field.label);
      const itemValue = normalizeText(field.value);
      const explanation = normalizeText(field.explanation);

      if (!label || !itemValue) return null;

      return {
        label,
        value: itemValue,
        ...(explanation ? { explanation } : {}),
      };
    })
    .filter((field): field is SavedDocumentSummary['importantFields'][number] => field !== null);
}

function normalizeWarnings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.map(normalizeText).filter(Boolean).slice(0, 10);
}

function normalizeSavedDocumentSummaries(value: unknown): SavedDocumentSummary[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (!isPlainObject(item)) return null;

      const id = normalizeText(item.id);
      const documentType = normalizeText(item.documentType) as SavedDocumentSummary['documentType'];
      const inputPreview = normalizeText(item.inputPreview).slice(0, 240);
      const simpleSummary = normalizeText(item.simpleSummary);
      const translation = normalizeText(item.translation);
      const suggestedAction = normalizeText(item.suggestedAction);
      const disclaimer = normalizeText(item.disclaimer);
      const languageMode =
        normalizeText(item.languageMode) === 'taglish' ? 'taglish' : 'english';
      const createdAt = normalizeText(item.createdAt);

      if (
        !id ||
        !documentType ||
        !inputPreview ||
        !simpleSummary ||
        !translation ||
        !suggestedAction ||
        !disclaimer ||
        !createdAt ||
        Number.isNaN(Date.parse(createdAt))
      ) {
        return null;
      }

      return {
        id,
        documentType,
        inputPreview,
        simpleSummary,
        translation,
        importantFields: normalizeImportantFields(item.importantFields),
        suggestedAction,
        warnings: normalizeWarnings(item.warnings),
        disclaimer,
        languageMode,
        createdAt,
      } satisfies SavedDocumentSummary;
    })
    .filter((item): item is SavedDocumentSummary => item !== null);
}

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

async function readCloudSyncSettings() {
  return normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
}

async function updateDocumentSummarySyncTimestamp() {
  const current = await readCloudSyncSettings();
  const now = new Date().toISOString();
  const nextSettings: CloudSyncSettings = {
    ...current,
    updatedAt: now,
    lastDocumentSummarySyncedAt: now,
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

function normalizeCloudRow(row: CloudDocumentSummaryRow): SavedDocumentSummary | null {
  if (row.deleted_at) return null;

  return normalizeSavedDocumentSummaries([
    {
      id: row.local_id ?? row.id,
      documentType: row.document_type,
      inputPreview: row.input_preview,
      simpleSummary: row.simple_summary,
      translation: row.translation,
      importantFields: row.important_fields,
      suggestedAction: row.suggested_action,
      warnings: row.warnings,
      disclaimer: row.disclaimer,
      languageMode: row.language_mode,
      createdAt: row.created_at,
    },
  ])[0] ?? null;
}

function toCloudRow(summary: SavedDocumentSummary, userId: string): CloudDocumentSummaryRow {
  return {
    id: summary.id,
    user_id: userId,
    local_id: summary.id,
    document_type: summary.documentType,
    input_preview: summary.inputPreview.slice(0, 240),
    simple_summary: summary.simpleSummary,
    translation: summary.translation,
    important_fields: summary.importantFields,
    suggested_action: summary.suggestedAction,
    warnings: summary.warnings,
    disclaimer: summary.disclaimer,
    language_mode: summary.languageMode,
    result_source: null,
    created_at: summary.createdAt,
    updated_at: summary.createdAt,
    deleted_at: null,
  };
}

function compareTimestamp(a: string, b: string) {
  return a.localeCompare(b);
}

function mergeDocumentSummaries(localSummaries: SavedDocumentSummary[], cloudSummaries: SavedDocumentSummary[]) {
  const byId = new Map<string, SavedDocumentSummary>();

  const consider = (summary: SavedDocumentSummary) => {
    const current = byId.get(summary.id);
    if (!current) {
      byId.set(summary.id, summary);
      return;
    }

    const currentTimestamp = current.createdAt;
    const nextTimestamp = summary.createdAt;
    if (compareTimestamp(currentTimestamp, nextTimestamp) < 0) {
      byId.set(summary.id, summary);
    }
  };

  for (const summary of localSummaries) consider(summary);
  for (const summary of cloudSummaries) consider(summary);

  return [...byId.values()].sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

export function mergeLocalAndCloudDocumentSummaries(
  localSummaries: SavedDocumentSummary[],
  cloudSummaries: SavedDocumentSummary[],
) {
  return mergeDocumentSummaries(localSummaries, cloudSummaries);
}

export async function getLastDocumentSummarySyncAt() {
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  return settings.lastDocumentSummarySyncedAt ?? null;
}

export async function softDeleteCloudDocumentSummary(
  summaryId: string,
): Promise<DocumentSummarySyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('saved_document_summaries')
    .update({ deleted_at: now, updated_at: now })
    .eq('user_id', user.id)
    .eq('local_id', summaryId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteCloudDocumentSummaries(): Promise<DocumentSummarySyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in to delete cloud document summaries.' };

  const { error } = await supabase
    .from('saved_document_summaries')
    .delete()
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function syncDocumentSummariesToCloud(): Promise<DocumentSummarySyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isDocumentSummarySyncEnabled(settings)) {
    return { ok: false, error: 'Document summary cloud backup is off.' };
  }

  const localSummaries = normalizeSavedDocumentSummaries(
    await readStoredValue<unknown>(STORAGE_KEYS.SAVED_DOCUMENT_SUMMARIES),
  );
  const localIds = new Set(localSummaries.map((summary) => summary.id));

  const { data: existingRows, error: fetchError } = await supabase
    .from('saved_document_summaries')
    .select('id, local_id, deleted_at')
    .eq('user_id', user.id);

  if (fetchError) return { ok: false, error: fetchError.message };

  const rows = localSummaries.map((summary) => toCloudRow(summary, user.id));
  const { error } = await supabase
    .from('saved_document_summaries')
    .upsert(rows, { onConflict: 'user_id,local_id' });

  if (error) return { ok: false, error: error.message };

  const cloudIdsToDelete = (existingRows ?? [])
    .filter((row) => row.local_id && !localIds.has(row.local_id) && !row.deleted_at)
    .map((row) => row.local_id as string);

  for (const summaryId of cloudIdsToDelete) {
    const deleted = await softDeleteCloudDocumentSummary(summaryId);
    if (!deleted.ok) return deleted;
  }

  const nextSettings = await updateDocumentSummarySyncTimestamp();
  return { ok: true, syncedAt: nextSettings.lastDocumentSummarySyncedAt ?? undefined };
}

export async function pullDocumentSummariesFromCloud(): Promise<DocumentSummarySyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isDocumentSummarySyncEnabled(settings)) {
    return { ok: false, error: 'Document summary cloud backup is off.' };
  }

  const localSummaries = normalizeSavedDocumentSummaries(
    await readStoredValue<unknown>(STORAGE_KEYS.SAVED_DOCUMENT_SUMMARIES),
  );

  const { data, error } = await supabase
    .from('saved_document_summaries')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });

  if (error) return { ok: false, error: error.message };

  const cloudSummaries = (data ?? [])
    .map((row) => normalizeCloudRow(row as CloudDocumentSummaryRow))
    .filter((summary): summary is SavedDocumentSummary => summary !== null);
  const merged = mergeDocumentSummaries(localSummaries, cloudSummaries);

  await writeStoredValue(STORAGE_KEYS.SAVED_DOCUMENT_SUMMARIES, merged);
  const nextSettings = await updateDocumentSummarySyncTimestamp();
  return {
    ok: true,
    summaries: merged,
    syncedAt: nextSettings.lastDocumentSummarySyncedAt ?? undefined,
  };
}
