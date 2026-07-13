import { STORAGE_KEYS } from '@/constants/storageKeys';
import {
  GARBAGE_CATEGORY_LABELS,
  getGarbageRulesForLocation,
  normalizeGarbageLocation,
} from '@/modules/garbage/garbage.utils';
import type { CollectionDay, GarbageRule } from '@/modules/garbage/garbage.types';
import { readStoredValue } from '@/services/storage/storage';
import {
  cancelNotification,
  scheduleLocalNotification,
} from '@/services/notifications/notificationService';
import type { ReminderSettings, ReminderType, WeeklyExpenseReviewDay } from '@/types/reminders';
import type { UserProfile } from '@/types/user';

type ReminderScheduleResult = {
  settings: ReminderSettings;
  scheduledCount: number;
  message: string;
};

type ReminderReadiness = {
  ready: boolean;
  title?: string;
  message?: string;
};

type ClockTime = {
  hour: number;
  minute: number;
};

const WEEKDAY_TO_EXPO: Record<CollectionDay | WeeklyExpenseReviewDay, number> = {
  Sunday: 1,
  Monday: 2,
  Tuesday: 3,
  Wednesday: 4,
  Thursday: 5,
  Friday: 6,
  Saturday: 7,
};

const COLLECTION_DAYS: CollectionDay[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function parseTime(value: string): ClockTime {
  const [hourText, minuteText] = value.split(':');

  return {
    hour: Number(hourText),
    minute: Number(minuteText),
  };
}

function previousCollectionDay(day: CollectionDay): CollectionDay {
  const index = COLLECTION_DAYS.indexOf(day);
  const previousIndex = index === 0 ? COLLECTION_DAYS.length - 1 : index - 1;

  return COLLECTION_DAYS[previousIndex];
}

function uniqueNotificationIds(ids: Array<string | undefined>) {
  return Array.from(new Set(ids.filter((id): id is string => Boolean(id?.trim()))));
}

async function cancelNotificationIds(ids: Array<string | undefined> | undefined) {
  const safeIds = uniqueNotificationIds(ids ?? []);

  await Promise.all(safeIds.map((id) => cancelNotification(id)));
}

async function getSelectedGarbageRules() {
  const [savedGarbageLocation, storedProfile] = await Promise.all([
    readStoredValue<unknown>(STORAGE_KEYS.GARBAGE_SETTINGS),
    readStoredValue<UserProfile | null>(STORAGE_KEYS.USER_PROFILE),
  ]);
  const location = normalizeGarbageLocation(savedGarbageLocation) ?? normalizeGarbageLocation(storedProfile);

  if (!location) {
    return {
      location: null,
      rules: [],
    };
  }

  return {
    location,
    rules: getGarbageRulesForLocation(location),
  };
}

function groupGarbageRulesByCollectionDay(rules: GarbageRule[]) {
  const groups = new Map<CollectionDay, GarbageRule[]>();

  rules.forEach((rule) => {
    rule.collectionDays.forEach((day) => {
      const existingRules = groups.get(day) ?? [];
      groups.set(day, [...existingRules, rule]);
    });
  });

  return groups;
}

function formatCategoryList(rules: GarbageRule[]) {
  return rules.map((rule) => GARBAGE_CATEGORY_LABELS[rule.category]).join(', ');
}

function withUpdatedAt(settings: ReminderSettings, values: Partial<ReminderSettings>) {
  return {
    ...settings,
    ...values,
    updatedAt: new Date().toISOString(),
  };
}

function clearReminderIds(settings: ReminderSettings, reminderType: ReminderType) {
  switch (reminderType) {
    case 'trashReminder':
      return withUpdatedAt(settings, {
        trashRemindersEnabled: false,
        trashReminderNotificationIds: undefined,
      });
    case 'moveInReminder':
      return withUpdatedAt(settings, {
        moveInRemindersEnabled: false,
        moveInReminderNotificationIds: undefined,
      });
    case 'emergencyBagReminder':
      return withUpdatedAt(settings, {
        emergencyBagReminderEnabled: false,
        emergencyBagReminderNotificationId: undefined,
      });
    case 'weeklyExpenseReview':
      return withUpdatedAt(settings, {
        weeklyExpenseReviewEnabled: false,
        weeklyExpenseReviewNotificationId: undefined,
      });
  }
}

export async function getReminderReadiness(reminderType: ReminderType): Promise<ReminderReadiness> {
  if (reminderType === 'moveInReminder') {
    return {
      ready: false,
      title: 'Move-in due dates are not ready yet',
      message:
        'Move-in tasks do not have due dates yet, so Japan Daily Buddy will not schedule fake task reminders.',
    };
  }

  if (reminderType === 'trashReminder') {
    const { location, rules } = await getSelectedGarbageRules();

    if (!location) {
      return {
        ready: false,
        title: 'Choose a trash location first',
        message: 'Set Tokyo / Shinjuku or Osaka / Naniwa in Garbage Helper before enabling trash reminders.',
      };
    }

    if (rules.length === 0) {
      return {
        ready: false,
        title: 'No sample trash rules found',
        message: 'This location does not have sample collection rules yet, so reminders were not scheduled.',
      };
    }
  }

  return { ready: true };
}

export async function disableLocalReminder(
  reminderType: ReminderType,
  settings: ReminderSettings,
): Promise<ReminderSettings> {
  switch (reminderType) {
    case 'trashReminder':
      await cancelNotificationIds(settings.trashReminderNotificationIds);
      break;
    case 'moveInReminder':
      await cancelNotificationIds(settings.moveInReminderNotificationIds);
      break;
    case 'emergencyBagReminder':
      await cancelNotificationIds([settings.emergencyBagReminderNotificationId]);
      break;
    case 'weeklyExpenseReview':
      await cancelNotificationIds([settings.weeklyExpenseReviewNotificationId]);
      break;
  }

  return clearReminderIds(settings, reminderType);
}

async function scheduleTrashReminder(settings: ReminderSettings): Promise<ReminderScheduleResult> {
  const disabledSettings = await disableLocalReminder('trashReminder', settings);
  const { rules } = await getSelectedGarbageRules();
  const collectionGroups = groupGarbageRulesByCollectionDay(rules);

  if (collectionGroups.size === 0) {
    return {
      settings: disabledSettings,
      scheduledCount: 0,
      message: 'No regular sample collection days were found for this location.',
    };
  }

  const eveningTime = parseTime(settings.trashReminderEveningTime);
  const morningTime = parseTime(settings.trashReminderMorningTime);
  const scheduledIds: string[] = [];

  for (const [collectionDay, dayRules] of collectionGroups.entries()) {
    const categories = formatCategoryList(dayRules);
    const eveningDay = previousCollectionDay(collectionDay);

    const eveningId = await scheduleLocalNotification({
      title: 'Trash reminder',
      body: `Trash reminder: ${categories} trash may be collected tomorrow.`,
      trigger: {
        type: 'weekly',
        weekday: WEEKDAY_TO_EXPO[eveningDay],
        hour: eveningTime.hour,
        minute: eveningTime.minute,
      },
      data: {
        reminderType: 'trashReminder',
        collectionDay,
        reminderTiming: 'eveningBefore',
      },
    });

    const morningId = await scheduleLocalNotification({
      title: 'Trash reminder',
      body: `Good morning. Check if today is a trash collection day. ${categories} may be collected.`,
      trigger: {
        type: 'weekly',
        weekday: WEEKDAY_TO_EXPO[collectionDay],
        hour: morningTime.hour,
        minute: morningTime.minute,
      },
      data: {
        reminderType: 'trashReminder',
        collectionDay,
        reminderTiming: 'morningOf',
      },
    });

    scheduledIds.push(eveningId, morningId);
  }

  return {
    settings: withUpdatedAt(disabledSettings, {
      trashRemindersEnabled: true,
      trashReminderNotificationIds: scheduledIds,
    }),
    scheduledCount: scheduledIds.length,
    message: `Trash reminders were scheduled for ${collectionGroups.size} sample collection days.`,
  };
}

async function scheduleEmergencyBagReminder(
  settings: ReminderSettings,
): Promise<ReminderScheduleResult> {
  const disabledSettings = await disableLocalReminder('emergencyBagReminder', settings);
  const notificationId = await scheduleLocalNotification({
    title: 'Emergency check',
    body: 'Emergency check: Review your emergency bag and important contacts.',
    trigger: {
      type: 'monthly',
      day: 1,
      hour: 10,
      minute: 0,
    },
    data: {
      reminderType: 'emergencyBagReminder',
    },
  });

  return {
    settings: withUpdatedAt(disabledSettings, {
      emergencyBagReminderEnabled: true,
      emergencyBagReminderNotificationId: notificationId,
    }),
    scheduledCount: 1,
    message: 'Emergency bag reminder was scheduled monthly on this device.',
  };
}

async function scheduleWeeklyExpenseReview(
  settings: ReminderSettings,
): Promise<ReminderScheduleResult> {
  const disabledSettings = await disableLocalReminder('weeklyExpenseReview', settings);
  const reviewTime = parseTime(settings.weeklyExpenseReviewTime);
  const notificationId = await scheduleLocalNotification({
    title: 'Weekly expense check',
    body: 'Weekly expense check: Review your spending in Japan.',
    trigger: {
      type: 'weekly',
      weekday: WEEKDAY_TO_EXPO[settings.weeklyExpenseReviewDay],
      hour: reviewTime.hour,
      minute: reviewTime.minute,
    },
    data: {
      reminderType: 'weeklyExpenseReview',
    },
  });

  return {
    settings: withUpdatedAt(disabledSettings, {
      weeklyExpenseReviewEnabled: true,
      weeklyExpenseReviewNotificationId: notificationId,
    }),
    scheduledCount: 1,
    message: `Weekly expense review was scheduled for ${settings.weeklyExpenseReviewDay} at ${settings.weeklyExpenseReviewTime}.`,
  };
}

export async function enableLocalReminder(
  reminderType: ReminderType,
  settings: ReminderSettings,
): Promise<ReminderScheduleResult> {
  switch (reminderType) {
    case 'trashReminder':
      return scheduleTrashReminder(settings);
    case 'moveInReminder':
      // TODO: Connect move-in reminders when MoveInTask includes due-date metadata.
      return {
        settings: await disableLocalReminder('moveInReminder', settings),
        scheduledCount: 0,
        message: 'Move-in task reminders need task due dates before they can be scheduled.',
      };
    case 'emergencyBagReminder':
      return scheduleEmergencyBagReminder(settings);
    case 'weeklyExpenseReview':
      return scheduleWeeklyExpenseReview(settings);
  }
}

export async function sendDevelopmentTestNotification() {
  return scheduleLocalNotification({
    title: 'Japan Daily Buddy test',
    body: 'This is a development-only local test notification.',
    trigger: {
      type: 'timeInterval',
      seconds: 5,
    },
    data: {
      reminderType: 'developmentTest',
    },
  });
}
