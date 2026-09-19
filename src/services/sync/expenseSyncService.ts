import { type User } from '@supabase/supabase-js';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { supabase } from '@/services/supabase/supabaseClient';
import { COPY } from '@/constants/copy';
import { readStoredValue, writeStoredValue } from '@/services/storage/storage';
import { type Expense } from '@/modules/expenses/expenses.types';
import { normalizeStoredExpenses, sortRecentExpenses } from '@/modules/expenses/expenses.utils';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';

type CloudExpenseRow = {
  id: string;
  user_id: string;
  title: string;
  amount_yen: number;
  category: Expense['category'];
  date: string;
  note: string | null;
  local_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type ExpenseSyncResult = {
  ok: boolean;
  error?: string;
  expenses?: Expense[];
  syncedAt?: string;
};

const EXPENSE_SYNC_NOTICE =
  'Expenses are saved on this device. They will sync when cloud backup is available.';

function isExpenseSyncEnabled(settings: CloudSyncSettings) {
  return settings.enabled && settings.syncExpenses && settings.syncSensitiveData === false;
}

function toCloudRow(expense: Expense, userId: string): CloudExpenseRow {
  return {
    id: expense.id,
    user_id: userId,
    title: expense.title,
    amount_yen: expense.amountYen,
    category: expense.category,
    date: expense.date,
    note: expense.note ?? null,
    local_id: expense.id,
    created_at: expense.createdAt,
    updated_at: expense.updatedAt,
    deleted_at: null,
  };
}

function fromCloudRow(row: CloudExpenseRow): Expense | null {
  if (row.deleted_at) return null;

  const expense = {
    id: row.local_id ?? row.id,
    title: row.title,
    amountYen: Number(row.amount_yen),
    category: row.category,
    date: row.date,
    note: row.note ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  } satisfies Expense;

  return normalizeStoredExpenses([expense])[0] ?? null;
}

function mergeExpensesById(localExpenses: Expense[], cloudExpenses: Expense[]) {
  const byId = new Map<string, Expense>();

  for (const expense of [...localExpenses, ...cloudExpenses]) {
    const current = byId.get(expense.id);
    if (!current || current.updatedAt.localeCompare(expense.updatedAt) < 0) {
      byId.set(expense.id, expense);
    }
  }

  return sortRecentExpenses(Array.from(byId.values()));
}

async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function getLastExpenseSyncAt() {
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  return settings.lastExpenseSyncedAt ?? null;
}

export async function getCloudSyncStatus() {
  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const user = await getCurrentUser();

  return {
    isConfigured: Boolean(supabase),
    isSignedIn: Boolean(user),
    userEmail: user?.email ?? null,
    enabled: settings.enabled,
    syncExpenses: settings.enabled && settings.syncExpenses,
    lastExpenseSyncedAt: settings.lastExpenseSyncedAt ?? null,
    canSync: Boolean(user && supabase && settings.enabled),
    notice: EXPENSE_SYNC_NOTICE,
  };
}

export async function enableCloudSync() {
  const current = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const nextSettings: CloudSyncSettings = {
    ...current,
    enabled: true,
    syncExpenses: true,
    syncSensitiveData: false,
    updatedAt: new Date().toISOString(),
  };

  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function disableCloudSync() {
  const current = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const nextSettings: CloudSyncSettings = {
    ...current,
    syncExpenses: false,
    syncSensitiveData: false,
    enabled:
      current.syncSavedPhrases ||
      current.syncGarbageSettings ||
      current.syncDocumentSummaries ||
      current.syncGroceryScans ||
      current.syncAiHistoryPreviews ||
      current.syncSensitiveData,
    updatedAt: new Date().toISOString(),
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function updateLastSyncedAt() {
  const current = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  const nextSettings: CloudSyncSettings = {
    ...current,
    lastExpenseSyncedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await writeStoredValue(STORAGE_KEYS.CLOUD_SYNC_SETTINGS, nextSettings);
  return nextSettings;
}

export async function softDeleteCloudExpense(expenseId: string): Promise<ExpenseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const { error } = await supabase
    .from('expenses')
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .eq('local_id', expenseId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteCloudExpenses(): Promise<ExpenseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in to delete cloud expenses.' };

  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function syncExpensesToCloud(): Promise<ExpenseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  if (!isExpenseSyncEnabled(settings)) {
    return { ok: false, error: 'Expense cloud backup is off.' };
  }

  const localExpenses = normalizeStoredExpenses(
    await readStoredValue<unknown>(STORAGE_KEYS.EXPENSES),
  );
  const localIds = new Set(localExpenses.map((expense) => expense.id));

  const { data: existingRows, error: fetchError } = await supabase
    .from('expenses')
    .select('id, local_id, deleted_at')
    .eq('user_id', user.id);

  if (fetchError) return { ok: false, error: fetchError.message };

  const rows = localExpenses.map((expense) => toCloudRow(expense, user.id));
  const { error } = await supabase.from('expenses').upsert(rows, { onConflict: 'user_id,local_id' });
  if (error) return { ok: false, error: error.message };

  const cloudIdsToDelete = (existingRows ?? [])
    .filter((row) => row.local_id && !localIds.has(row.local_id) && !row.deleted_at)
    .map((row) => row.local_id as string);

  for (const expenseId of cloudIdsToDelete) {
    const deleted = await softDeleteCloudExpense(expenseId);
    if (!deleted.ok) return deleted;
  }

  const nextSettings = await updateLastSyncedAt();
  return { ok: true, syncedAt: nextSettings.lastExpenseSyncedAt };
}

export async function pullExpensesFromCloud(): Promise<ExpenseSyncResult> {
  if (!supabase) return { ok: false, error: COPY.privacy.cloudUnavailable };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: COPY.privacy.signInForBackup };

  const settings = normalizeCloudSyncSettings(
    await readStoredValue<unknown>(STORAGE_KEYS.CLOUD_SYNC_SETTINGS),
  );
  if (!isExpenseSyncEnabled(settings)) {
    return { ok: false, error: 'Expense cloud backup is off.' };
  }

  const localExpenses = normalizeStoredExpenses(
    await readStoredValue<unknown>(STORAGE_KEYS.EXPENSES),
  );

  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });

  if (error) return { ok: false, error: error.message };

  const cloudExpenses = (data ?? []).map(fromCloudRow).filter(Boolean) as Expense[];
  const merged = mergeExpensesById(localExpenses, cloudExpenses);

  await writeStoredValue(STORAGE_KEYS.EXPENSES, merged);
  const nextSettings = await updateLastSyncedAt();

  return {
    ok: true,
    expenses: merged,
    syncedAt: nextSettings.lastExpenseSyncedAt,
  };
}

export async function mergeLocalAndCloudExpenses(): Promise<ExpenseSyncResult> {
  const pulled = await pullExpensesFromCloud();
  if (!pulled.ok || !pulled.expenses) return pulled;

  return {
    ok: true,
    expenses: sortRecentExpenses(pulled.expenses),
    syncedAt: pulled.syncedAt,
  };
}
