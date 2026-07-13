import type * as ExpoNotifications from 'expo-notifications';
import { Platform } from 'react-native';

export const LOCAL_REMINDERS_CHANNEL_ID = 'jdb-local-reminders';

export type NotificationPermissionResult = {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
  error?: string;
};

export type ScheduleLocalNotificationInput = {
  title: string;
  body: string;
  triggerDate?: Date;
  trigger?: LocalNotificationTrigger;
  data?: Record<string, unknown>;
};

export type LocalNotificationTrigger =
  | null
  | { type: 'date'; date: Date }
  | { type: 'weekly'; weekday: number; hour: number; minute: number }
  | { type: 'monthly'; day: number; hour: number; minute: number }
  | { type: 'timeInterval'; seconds: number; repeats?: boolean };

let isNotificationHandlerConfigured = false;

async function loadNotifications(): Promise<typeof ExpoNotifications> {
  return import('expo-notifications');
}

function messageFromError(error: unknown) {
  return error instanceof Error ? error.message : 'Notifications are not available right now.';
}

function withAndroidChannel<T extends Record<string, unknown>>(trigger: T) {
  if (Platform.OS !== 'android') return trigger;

  return {
    ...trigger,
    channelId: LOCAL_REMINDERS_CHANNEL_ID,
  };
}

function toExpoTrigger(
  Notifications: typeof ExpoNotifications,
  input: ScheduleLocalNotificationInput,
): ExpoNotifications.NotificationTriggerInput {
  const trigger = input.trigger ?? (input.triggerDate ? { type: 'date' as const, date: input.triggerDate } : null);

  if (trigger === null) return null;

  switch (trigger.type) {
    case 'date':
      return withAndroidChannel({
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: trigger.date,
      }) as ExpoNotifications.DateTriggerInput;
    case 'weekly':
      return withAndroidChannel({
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: trigger.weekday,
        hour: trigger.hour,
        minute: trigger.minute,
      }) as ExpoNotifications.WeeklyTriggerInput;
    case 'monthly':
      return withAndroidChannel({
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day: trigger.day,
        hour: trigger.hour,
        minute: trigger.minute,
      }) as ExpoNotifications.MonthlyTriggerInput;
    case 'timeInterval':
      return withAndroidChannel({
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: trigger.seconds,
        repeats: trigger.repeats,
      }) as ExpoNotifications.TimeIntervalTriggerInput;
  }
}

export async function configureNotificationHandler() {
  if (Platform.OS === 'web') return;
  if (isNotificationHandlerConfigured) return;

  const Notifications = await loadNotifications();

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  isNotificationHandlerConfigured = true;
}

export async function requestNotificationPermissions(): Promise<NotificationPermissionResult> {
  try {
    const Notifications = await loadNotifications();
    const existingPermissions = await Notifications.getPermissionsAsync();

    if (existingPermissions.granted) {
      return {
        granted: true,
        status: existingPermissions.status,
        canAskAgain: existingPermissions.canAskAgain,
      };
    }

    const requestedPermissions = await Notifications.requestPermissionsAsync();

    return {
      granted: requestedPermissions.granted,
      status: requestedPermissions.status,
      canAskAgain: requestedPermissions.canAskAgain,
    };
  } catch (error) {
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error: messageFromError(error),
    };
  }
}

export async function getNotificationPermissions(): Promise<NotificationPermissionResult> {
  try {
    const Notifications = await loadNotifications();
    const permissions = await Notifications.getPermissionsAsync();

    return {
      granted: permissions.granted,
      status: permissions.status,
      canAskAgain: permissions.canAskAgain,
    };
  } catch (error) {
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error: messageFromError(error),
    };
  }
}

export async function createAndroidNotificationChannel() {
  if (Platform.OS !== 'android') return null;

  const Notifications = await loadNotifications();

  return Notifications.setNotificationChannelAsync(LOCAL_REMINDERS_CHANNEL_ID, {
    name: 'Japan Daily Buddy reminders',
    description: 'Local reminders for Japan Daily Buddy MVP tasks.',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function scheduleLocalNotification({
  title,
  body,
  triggerDate,
  trigger,
  data,
}: ScheduleLocalNotificationInput) {
  await createAndroidNotificationChannel();

  const Notifications = await loadNotifications();

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: {
        ...data,
        localOnly: true,
      },
    },
    trigger: toExpoTrigger(Notifications, { title, body, triggerDate, trigger, data }),
  });
}

export async function cancelNotification(notificationId: string) {
  if (!notificationId.trim()) return;

  const Notifications = await loadNotifications();

  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function cancelAllNotifications() {
  const Notifications = await loadNotifications();

  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function getScheduledNotifications() {
  const Notifications = await loadNotifications();

  return Notifications.getAllScheduledNotificationsAsync();
}
