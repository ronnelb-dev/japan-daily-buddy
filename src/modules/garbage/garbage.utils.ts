export { GARBAGE_CATEGORY_LABELS } from '@/data/garbage';

import {
  GARBAGE_CATEGORY_LABELS,
  GARBAGE_LOCATIONS,
  SAMPLE_GARBAGE_RULES,
  VERIFIED_GARBAGE_RULES,
} from '@/data/garbage';
import type { GarbageCategory, GarbageDataStatus, GarbageRule } from '@/data/garbage';
import type { CollectionDay, GarbageLocationSettings, NextCollectionDay } from '@/modules/garbage/garbage.types';

const WEEKDAYS: CollectionDay[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const ALL_GARBAGE_RULES = [...VERIFIED_GARBAGE_RULES, ...SAMPLE_GARBAGE_RULES];

function normalize(value: string | undefined | null) {
  return value?.trim().toLowerCase() ?? '';
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeGarbageLocation(value: unknown): GarbageLocationSettings | null {
  if (!isPlainRecord(value)) return null;

  const prefecture = typeof value.prefecture === 'string' ? value.prefecture.trim() : '';
  const city = typeof value.city === 'string' ? value.city.trim() : '';
  const ward = typeof value.ward === 'string' ? value.ward.trim() : '';

  if (!prefecture || !city || !ward) return null;

  return {
    prefecture,
    city,
    ward,
  };
}

export function isSameGarbageLocation(
  first: GarbageLocationSettings,
  second: GarbageLocationSettings,
) {
  return (
    normalize(first.prefecture) === normalize(second.prefecture) &&
    normalize(first.city) === normalize(second.city) &&
    normalize(first.ward) === normalize(second.ward)
  );
}

export function hasGarbageLocation(value: GarbageLocationSettings | null | undefined) {
  return Boolean(value?.prefecture?.trim() && value.city?.trim() && value.ward?.trim());
}

export function formatGarbageLocation(location: GarbageLocationSettings) {
  return `${location.prefecture} / ${location.city} / ${location.ward}`;
}

export function getGarbageRulesByLocation(
  rules: GarbageRule[],
  location: GarbageLocationSettings | null | undefined,
) {
  if (!location || !hasGarbageLocation(location)) return [];

  return rules.filter((rule) => isSameGarbageLocation(rule as GarbageLocationSettings, location));
}

export function formatCollectionDays(days: CollectionDay[]) {
  if (days.length === 0) return 'No regular collection day';
  if (days.length === 1) return days[0];

  return `${days.slice(0, -1).join(', ')} and ${days[days.length - 1]}`;
}

export function getNextCollectionDay(rule: GarbageRule, fromDate = new Date()): NextCollectionDay {
  if (rule.collectionDays.length === 0) {
    return {
      status: 'No schedule found',
      dayLabel: 'No regular collection',
      daysUntil: null,
    };
  }

  const todayIndex = fromDate.getDay();
  const collectionOffsets = rule.collectionDays
    .map((day) => {
      const dayIndex = WEEKDAYS.indexOf(day);
      return dayIndex >= todayIndex ? dayIndex - todayIndex : dayIndex + 7 - todayIndex;
    })
    .sort((first, second) => first - second);
  const daysUntil = collectionOffsets[0];
  const nextDay = WEEKDAYS[(todayIndex + daysUntil) % 7];

  if (daysUntil === 0) {
    return { status: 'Today', dayLabel: nextDay, daysUntil };
  }

  if (daysUntil === 1) {
    return { status: 'Tomorrow', dayLabel: nextDay, daysUntil };
  }

  return { status: 'Later this week', dayLabel: nextDay, daysUntil };
}

export function searchGarbageItems(rules: GarbageRule[], query: string) {
  const normalizedQuery = normalize(query);

  if (!normalizedQuery) return rules;

  return rules.filter((rule) => {
    const searchableText = [
      GARBAGE_CATEGORY_LABELS[rule.category],
      rule.category,
      rule.notes,
      rule.warningText ?? '',
      ...rule.exampleItems,
    ]
      .join(' ')
      .toLowerCase();

    return searchableText.includes(normalizedQuery);
  });
}

export function getAvailableGarbageLocations() {
  return GARBAGE_LOCATIONS;
}

export function getGarbageRulesByCategory(
  rules: GarbageRule[],
  category: GarbageCategory,
) {
  return rules.filter((rule) => rule.category === category);
}

export function searchGarbageRulesByItem(
  rules: GarbageRule[],
  query: string,
  location?: GarbageLocationSettings | null,
) {
  const scopedRules = location ? getGarbageRulesByLocation(rules, location) : rules;
  return searchGarbageItems(scopedRules, query);
}

export function getGarbageDataStatus(rules: GarbageRule[]) {
  if (rules.some((rule) => rule.dataStatus === 'needsVerification'))
    return 'needsVerification' satisfies GarbageDataStatus;
  if (rules.some((rule) => rule.dataStatus === 'verified')) return 'verified' satisfies GarbageDataStatus;
  return 'sample' as const;
}

export function formatGarbageSource(rule: GarbageRule) {
  return `${rule.sourceName} · ${new Date(rule.lastCheckedAt).toLocaleDateString()}`;
}

export function getGarbageRulesForLocation(location: GarbageLocationSettings | null | undefined) {
  return location ? getGarbageRulesByLocation(ALL_GARBAGE_RULES, location) : [];
}

export function getNextCollectionReminder(rules: GarbageRule[]) {
  const scheduledRules = rules
    .map((rule) => ({ rule, nextCollection: getNextCollectionDay(rule) }))
    .filter((item) => item.nextCollection.daysUntil !== null)
    .sort((first, second) => {
      return (first.nextCollection.daysUntil ?? 99) - (second.nextCollection.daysUntil ?? 99);
    });

  return scheduledRules[0] ?? null;
}

export function getNextGarbageReminder(
  rules: GarbageRule[],
  location: GarbageLocationSettings | null | undefined,
) {
  const locationRules = getGarbageRulesByLocation(rules, location);

  return {
    rules: locationRules,
    reminder: getNextCollectionReminder(locationRules),
  };
}

export function getTodayGarbageRules(
  rules: GarbageRule[],
  location: GarbageLocationSettings | null | undefined,
) {
  return getGarbageRulesByLocation(rules, location).filter((rule) => {
    return getNextCollectionDay(rule).status === 'Today';
  });
}

export function getTomorrowGarbageRules(
  rules: GarbageRule[],
  location: GarbageLocationSettings | null | undefined,
) {
  return getGarbageRulesByLocation(rules, location).filter((rule) => {
    return getNextCollectionDay(rule).status === 'Tomorrow';
  });
}
