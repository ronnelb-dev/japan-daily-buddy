import type { GarbageLocationSettings } from '@/modules/garbage/garbage.types';

export type GarbageSettingsRecord = GarbageLocationSettings & {
  selectedCategories: string[];
  localId: string;
  createdAt: string;
  updatedAt: string;
};

export const GARBAGE_SETTINGS_LOCAL_ID = 'garbage-settings';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeTimestamp(value: unknown, fallback: string) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

function normalizeStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];

  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

export function normalizeStoredGarbageSettings(value: unknown): GarbageSettingsRecord | null {
  if (!isPlainObject(value)) return null;

  const prefecture = typeof value.prefecture === 'string' ? value.prefecture.trim() : '';
  const city = typeof value.city === 'string' ? value.city.trim() : '';
  const ward = typeof value.ward === 'string' ? value.ward.trim() : '';

  if (!prefecture || !city || !ward) return null;

  const now = new Date().toISOString();
  const createdAt = normalizeTimestamp(value.createdAt, now);
  const updatedAt = normalizeTimestamp(value.updatedAt, createdAt);

  return {
    prefecture,
    city,
    ward,
    selectedCategories: normalizeStringArray(value.selectedCategories),
    localId:
      typeof value.localId === 'string' && value.localId.trim()
        ? value.localId.trim()
        : GARBAGE_SETTINGS_LOCAL_ID,
    createdAt,
    updatedAt,
  };
}

export function createGarbageSettingsRecord(
  location: GarbageLocationSettings,
  selectedCategories: string[],
  existing?: GarbageSettingsRecord | null,
  now = new Date().toISOString(),
): GarbageSettingsRecord {
  return {
    prefecture: location.prefecture.trim(),
    city: location.city.trim(),
    ward: location.ward?.trim() ?? '',
    selectedCategories: Array.from(new Set(selectedCategories.map((item) => item.trim()).filter(Boolean))),
    localId: existing?.localId ?? GARBAGE_SETTINGS_LOCAL_ID,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

export function toGarbageLocation(record: GarbageSettingsRecord | null | undefined): GarbageLocationSettings | null {
  if (!record?.prefecture?.trim() || !record.city?.trim() || !record.ward?.trim()) return null;

  return {
    prefecture: record.prefecture.trim(),
    city: record.city.trim(),
    ward: record.ward.trim(),
  };
}
