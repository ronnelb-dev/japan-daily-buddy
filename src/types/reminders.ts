export const REMINDER_TYPES = [
  'trashReminder',
  'moveInReminder',
  'emergencyBagReminder',
  'weeklyExpenseReview',
] as const;

export type ReminderType = (typeof REMINDER_TYPES)[number];

export type WeeklyExpenseReviewDay =
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export type ReminderSettings = {
  trashRemindersEnabled: boolean;
  moveInRemindersEnabled: boolean;
  emergencyBagReminderEnabled: boolean;
  weeklyExpenseReviewEnabled: boolean;
  trashReminderEveningTime: string;
  trashReminderMorningTime: string;
  weeklyExpenseReviewDay: WeeklyExpenseReviewDay;
  weeklyExpenseReviewTime: string;
  createdAt: string;
  updatedAt: string;
  trashReminderNotificationIds?: string[];
  moveInReminderNotificationIds?: string[];
  emergencyBagReminderNotificationId?: string;
  weeklyExpenseReviewNotificationId?: string;
};

const WEEKLY_REVIEW_DAYS: WeeklyExpenseReviewDay[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function createDefaultReminderSettings(now = new Date().toISOString()): ReminderSettings {
  return {
    trashRemindersEnabled: false,
    moveInRemindersEnabled: false,
    emergencyBagReminderEnabled: false,
    weeklyExpenseReviewEnabled: false,
    trashReminderEveningTime: '18:00',
    trashReminderMorningTime: '08:00',
    weeklyExpenseReviewDay: 'Sunday',
    weeklyExpenseReviewTime: '18:00',
    createdAt: now,
    updatedAt: now,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeTime(value: unknown, fallback: string) {
  return typeof value === 'string' && TIME_PATTERN.test(value) ? value : fallback;
}

function normalizeDateString(value: unknown, fallback: string) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

function normalizeOptionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function normalizeOptionalStringArray(value: unknown) {
  if (!Array.isArray(value)) return undefined;

  const strings = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);

  return strings.length > 0 ? Array.from(new Set(strings)) : undefined;
}

function normalizeNotificationIds(arrayValue: unknown, legacyValue: unknown) {
  return normalizeOptionalStringArray(arrayValue) ?? normalizeLegacyNotificationId(legacyValue);
}

function normalizeLegacyNotificationId(value: unknown) {
  const normalized = normalizeOptionalString(value);
  return normalized ? [normalized] : undefined;
}

function normalizeWeeklyReviewDay(value: unknown): WeeklyExpenseReviewDay {
  return typeof value === 'string' && WEEKLY_REVIEW_DAYS.includes(value as WeeklyExpenseReviewDay)
    ? (value as WeeklyExpenseReviewDay)
    : 'Sunday';
}

function normalizeNestedReminderSettings(
  value: Record<string, unknown>,
  defaults: ReminderSettings,
): ReminderSettings {
  const trashReminder = isPlainObject(value.trashReminder) ? value.trashReminder : {};
  const moveInReminder = isPlainObject(value.moveInReminder) ? value.moveInReminder : {};
  const emergencyBagReminder = isPlainObject(value.emergencyBagReminder)
    ? value.emergencyBagReminder
    : {};
  const weeklyExpenseReview = isPlainObject(value.weeklyExpenseReview)
    ? value.weeklyExpenseReview
    : {};

  return {
    ...defaults,
    trashRemindersEnabled: trashReminder.enabled === true,
    moveInRemindersEnabled: moveInReminder.enabled === true,
    emergencyBagReminderEnabled: emergencyBagReminder.enabled === true,
    weeklyExpenseReviewEnabled: weeklyExpenseReview.enabled === true,
    updatedAt:
      normalizeOptionalString(weeklyExpenseReview.updatedAt) ??
      normalizeOptionalString(emergencyBagReminder.updatedAt) ??
      normalizeOptionalString(moveInReminder.updatedAt) ??
      normalizeOptionalString(trashReminder.updatedAt) ??
      defaults.updatedAt,
    trashReminderNotificationIds: normalizeLegacyNotificationId(trashReminder.notificationId),
    moveInReminderNotificationIds: normalizeLegacyNotificationId(moveInReminder.notificationId),
    emergencyBagReminderNotificationId: normalizeOptionalString(emergencyBagReminder.notificationId),
    weeklyExpenseReviewNotificationId: normalizeOptionalString(weeklyExpenseReview.notificationId),
  };
}

export function normalizeReminderSettings(value: unknown): ReminderSettings {
  const defaults = createDefaultReminderSettings();

  if (!isPlainObject(value)) return defaults;

  if (
    'trashReminder' in value ||
    'moveInReminder' in value ||
    'emergencyBagReminder' in value ||
    'weeklyExpenseReview' in value
  ) {
    return normalizeNestedReminderSettings(value, defaults);
  }

  const createdAt = normalizeDateString(value.createdAt, defaults.createdAt);

  return {
    trashRemindersEnabled: value.trashRemindersEnabled === true,
    moveInRemindersEnabled: value.moveInRemindersEnabled === true,
    emergencyBagReminderEnabled: value.emergencyBagReminderEnabled === true,
    weeklyExpenseReviewEnabled: value.weeklyExpenseReviewEnabled === true,
    trashReminderEveningTime: normalizeTime(
      value.trashReminderEveningTime,
      defaults.trashReminderEveningTime,
    ),
    trashReminderMorningTime: normalizeTime(
      value.trashReminderMorningTime,
      defaults.trashReminderMorningTime,
    ),
    weeklyExpenseReviewDay: normalizeWeeklyReviewDay(value.weeklyExpenseReviewDay),
    weeklyExpenseReviewTime: normalizeTime(
      value.weeklyExpenseReviewTime,
      defaults.weeklyExpenseReviewTime,
    ),
    createdAt,
    updatedAt: normalizeDateString(value.updatedAt, createdAt),
    trashReminderNotificationIds: normalizeNotificationIds(
      value.trashReminderNotificationIds,
      value.trashReminderNotificationId,
    ),
    moveInReminderNotificationIds: normalizeNotificationIds(
      value.moveInReminderNotificationIds,
      value.moveInReminderNotificationId,
    ),
    emergencyBagReminderNotificationId: normalizeOptionalString(
      value.emergencyBagReminderNotificationId,
    ),
    weeklyExpenseReviewNotificationId: normalizeOptionalString(
      value.weeklyExpenseReviewNotificationId,
    ),
  };
}
