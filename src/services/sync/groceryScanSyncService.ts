import { STORAGE_KEYS } from '@/constants/storageKeys';
import { type SavedGroceryScan } from '@/modules/grocery/grocery.types';
import { supabase } from '@/services/supabase/supabaseClient';
import { COPY } from '@/constants/copy';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { normalizeCloudSyncSettings, type CloudSyncSettings } from '@/types/cloudSync';

type CloudGroceryScanRow = {
  id: string;
  user_id: string;
  local_id: string | null;
  input_preview: string;
  product_type: string;
  simple_explanation: string;
  ingredients_summary: string;
  allergen_warnings: unknown;
  dietary_warnings: unknown;
  expiration_info: string;
  storage_info: string;
  cooking_instructions: string;
  suggested_action: string;
  warnings: unknown;
  disclaimer: string;
  language_mode: SavedGroceryScan['languageMode'];
  concerns: unknown;
  result_source: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type GroceryScanSyncResult = {
  ok: boolean;
  error?: string;
  groceryScans?: SavedGroceryScan[];
  syncedAt?: string;
};

const GROCERY_SCAN_SYNC_NOTICE =
  'Saved grocery scans are stored on this device. They will sync when cloud backup is available.';

function isGroceryScanSyncEnabled(settings: CloudSyncSettings) {
  return settings.enabled && settings.syncSensitiveData && settings.syncGroceryScans;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.map(normalizeText).filter(Boolean).slice(0, 10);
}

function normalizeConcerns(value: unknown): SavedGroceryScan['concerns'] {
  const allowedConcerns: SavedGroceryScan['concerns'] = [
    'allergies',
    'pork',
    'alcohol',
    'caffeine',
    'spicyFood',
    'dairy',
    'seafood',
    'vegetarianConcern',
    'expirationDate',
    'cookingInstructions',
  ];

  if (!Array.isArray(value)) return [];

  return value.filter(
    (item): item is SavedGroceryScan['concerns'][number] =>
      typeof item === 'string' && allowedConcerns.includes(item as SavedGroceryScan['concerns'][number]),
  );
}

function normalizeUpdatedAt(value: unknown, fallback: string) {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) return value.trim();
  return fallback;
}

function normalizeSavedGroceryScans(value: unknown): SavedGroceryScan[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (!isPlainObject(item)) return null;

      const id = normalizeText(item.id);
      const inputPreview = normalizeText(item.inputPreview).slice(0, 120);
      const productType = normalizeText(item.productType);
      const simpleExplanation = normalizeText(item.simpleExplanation);
      const ingredientsSummary = normalizeText(item.ingredientsSummary);
      const expirationInfo = normalizeText(item.expirationInfo);
      const storageInfo = normalizeText(item.storageInfo);
      const cookingInstructions = normalizeText(item.cookingInstructions);
      const suggestedAction = normalizeText(item.suggestedAction);
      const disclaimer = normalizeText(item.disclaimer);
      const languageMode =
        normalizeText(item.languageMode) === 'taglish' ? 'taglish' : 'english';
      const createdAt = normalizeText(item.createdAt);
      const updatedAt = normalizeUpdatedAt(item.updatedAt, createdAt);

      if (
        !id ||
        !inputPreview ||
        !productType ||
        !simpleExplanation ||
        !ingredientsSummary ||
        !expirationInfo ||
        !storageInfo ||
        !cookingInstructions ||
        !suggestedAction ||
        !disclaimer ||
        !createdAt ||
        Number.isNaN(Date.parse(createdAt))
      ) {
        return null;
      }

      return {
        id,
        inputPreview,
        productType,
        simpleExplanation,
        ingredientsSummary,
        allergenWarnings: normalizeStringList(item.allergenWarnings),
        dietaryWarnings: normalizeStringList(item.dietaryWarnings),
        expirationInfo,
        storageInfo,
        cookingInstructions,
        suggestedAction,
        warnings: normalizeStringList(item.warnings),
        disclaimer,
        languageMode,
        concerns: normalizeConcerns(item.concerns),
        createdAt,
        updatedAt,
      };
    })
    .filter((item) => item !== null) as SavedGroceryScan[];
}

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

async function readCloudSyncSettings() {
  return normalizeCloudSyncSettings(await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS));
}

async function updateGroceryScanSyncTimestamp() {
  const current = await readCloudSyncSettings();
  const now = new Date().toISOString();
  const nextSettings: CloudSyncSettings = {
    ...current,
    updatedAt: now,
    lastGroceryScanSyncedAt: now,
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

function normalizeCloudRow(row: CloudGroceryScanRow): SavedGroceryScan | null {
  if (row.deleted_at) return null;

  return normalizeSavedGroceryScans([
    {
      id: row.local_id ?? row.id,
      inputPreview: row.input_preview,
      productType: row.product_type,
      simpleExplanation: row.simple_explanation,
      ingredientsSummary: row.ingredients_summary,
      allergenWarnings: row.allergen_warnings,
      dietaryWarnings: row.dietary_warnings,
      expirationInfo: row.expiration_info,
      storageInfo: row.storage_info,
      cookingInstructions: row.cooking_instructions,
      suggestedAction: row.suggested_action,
      warnings: row.warnings,
      disclaimer: row.disclaimer,
      languageMode: row.language_mode,
      concerns: row.concerns,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  ])[0] ?? null;
}

export function toCloudRow(scan: SavedGroceryScan, userId: string): Omit<CloudGroceryScanRow, 'id'> {
  return {
    user_id: userId,
    local_id: scan.id,
    input_preview: scan.inputPreview.slice(0, 120),
    product_type: scan.productType,
    simple_explanation: scan.simpleExplanation,
    ingredients_summary: scan.ingredientsSummary,
    allergen_warnings: scan.allergenWarnings,
    dietary_warnings: scan.dietaryWarnings,
    expiration_info: scan.expirationInfo,
    storage_info: scan.storageInfo,
    cooking_instructions: scan.cookingInstructions,
    suggested_action: scan.suggestedAction,
    warnings: scan.warnings ?? [],
    disclaimer: scan.disclaimer,
    language_mode: scan.languageMode,
    concerns: scan.concerns,
    result_source: null,
    created_at: scan.createdAt,
    updated_at: scan.updatedAt ?? scan.createdAt,
    deleted_at: null,
  };
}

function mergeGroceryScans(localScans: SavedGroceryScan[], cloudScans: SavedGroceryScan[]) {
  const byId = new Map<string, SavedGroceryScan>();

  const consider = (scan: SavedGroceryScan) => {
    const current = byId.get(scan.id);
    if (!current) {
      byId.set(scan.id, scan);
      return;
    }

    const currentTimestamp = current.updatedAt ?? current.createdAt;
    const nextTimestamp = scan.updatedAt ?? scan.createdAt;
    if (currentTimestamp.localeCompare(nextTimestamp) < 0) {
      byId.set(scan.id, scan);
    }
  };

  for (const scan of localScans) consider(scan);
  for (const scan of cloudScans) consider(scan);

  return [...byId.values()].sort((first, second) => {
    const firstTimestamp = first.updatedAt ?? first.createdAt;
    const secondTimestamp = second.updatedAt ?? second.createdAt;
    return secondTimestamp.localeCompare(firstTimestamp);
  });
}

export function mergeLocalAndCloudGroceryScans(
  localScans: SavedGroceryScan[],
  cloudScans: SavedGroceryScan[],
) {
  return mergeGroceryScans(localScans, cloudScans);
}

export async function getLastGroceryScanSyncAt() {
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  return settings.lastGroceryScanSyncedAt ?? null;
}

export async function softDeleteCloudGroceryScan(scanId: string): Promise<GroceryScanSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('saved_grocery_scans')
    .update({ deleted_at: now, updated_at: now })
    .eq('user_id', user.id)
    .eq('local_id', scanId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteCloudGroceryScans(): Promise<GroceryScanSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in to delete cloud grocery scans.' };

  const { error } = await supabase
    .from('saved_grocery_scans')
    .delete()
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function syncGroceryScansToCloud(): Promise<GroceryScanSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isGroceryScanSyncEnabled(settings)) {
    return { ok: false, error: 'Grocery scan cloud backup is off.' };
  }

  const localScans = normalizeSavedGroceryScans(
    await readStoredValue<unknown>(STORAGE_KEYS.SAVED_GROCERY_SCANS),
  );
  const localIds = new Set(localScans.map((scan) => scan.id));

  const { data: existingRows, error: fetchError } = await supabase
    .from('saved_grocery_scans')
    .select('id, local_id, deleted_at')
    .eq('user_id', user.id);

  if (fetchError) return { ok: false, error: fetchError.message };

  const rows = localScans.map((scan) => toCloudRow(scan, user.id));
  const { error } = await supabase
    .from('saved_grocery_scans')
    .upsert(rows, { onConflict: 'user_id,local_id' });

  if (error) return { ok: false, error: error.message };

  const cloudIdsToDelete = (existingRows ?? [])
    .filter((row) => row.local_id && !localIds.has(row.local_id) && !row.deleted_at)
    .map((row) => row.local_id as string);

  for (const scanId of cloudIdsToDelete) {
    const deleted = await softDeleteCloudGroceryScan(scanId);
    if (!deleted.ok) return deleted;
  }

  const nextSettings = await updateGroceryScanSyncTimestamp();
  return { ok: true, syncedAt: nextSettings.lastGroceryScanSyncedAt ?? undefined };
}

export async function pullGroceryScansFromCloud(): Promise<GroceryScanSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = await readCloudSyncSettings();
  if (!isGroceryScanSyncEnabled(settings)) {
    return { ok: false, error: 'Grocery scan cloud backup is off.' };
  }

  const localScans = normalizeSavedGroceryScans(
    await readStoredValue<unknown>(STORAGE_KEYS.SAVED_GROCERY_SCANS),
  );

  const { data, error } = await supabase
    .from('saved_grocery_scans')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });

  if (error) return { ok: false, error: error.message };

  const cloudScans = (data ?? [])
    .map((row) => normalizeCloudRow(row as CloudGroceryScanRow))
    .filter((scan): scan is SavedGroceryScan => scan !== null);
  const merged = mergeGroceryScans(localScans, cloudScans);

  await writeStoredValue(STORAGE_KEYS.SAVED_GROCERY_SCANS, merged);
  const nextSettings = await updateGroceryScanSyncTimestamp();
  return {
    ok: true,
    groceryScans: merged,
    syncedAt: nextSettings.lastGroceryScanSyncedAt ?? undefined,
  };
}
