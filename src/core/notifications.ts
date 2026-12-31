import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import type { StoredReminder } from "./storage";

const NOTIFICATION_ID_MAX = 2147483646;

function getNotificationId(id: number): number {
  const value = String(id);
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0) % NOTIFICATION_ID_MAX + 1;
}

function getReminderDate(reminder: StoredReminder): Date {
  const [year, month, day] = reminder.date.split("-").map(Number);
  const [hour, minute] = reminder.time.split(":").map(Number);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    throw new Error("Invalid reminder date or time.");
  }

  const date = new Date(year, month - 1, day, hour, minute, 0, 0);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    throw new Error("Invalid reminder date or time.");
  }

  return date;
}

async function ensureNotificationPermission(): Promise<void> {
  let permission = await LocalNotifications.checkPermissions();

  if (permission.display !== "granted") {
    permission = await LocalNotifications.requestPermissions();
  }

  if (permission.display !== "granted") {
    throw new Error("Notification permission was not granted.");
  }
}

export async function cancelReminderNotification(
  reminderId: number,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  await LocalNotifications.cancel({
    notifications: [{ id: getNotificationId(reminderId) }],
  });
}

export async function scheduleReminderNotification(
  reminder: StoredReminder,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  const notificationId = getNotificationId(reminder.id);

  await cancelReminderNotification(reminder.id);

  if (!reminder.enabled) {
    return;
  }

  const date = getReminderDate(reminder);

  if (reminder.repeat === "none" && date.getTime() <= Date.now()) {
    return;
  }

  await ensureNotificationPermission();

  const schedule =
    reminder.repeat === "daily"
      ? {
          on: {
            hour: date.getHours(),
            minute: date.getMinutes(),
            second: 0,
          },
        }
      : reminder.repeat === "weekly"
        ? {
            on: {
              weekday: date.getDay() + 1,
              hour: date.getHours(),
              minute: date.getMinutes(),
              second: 0,
            },
          }
        : {
            at: date,
            allowWhileIdle: true,
          };

  await LocalNotifications.schedule({
    notifications: [
      {
        id: notificationId,
        title: reminder.title,
        body: reminder.description || "زمان یادآوری فرا رسیده است.",
        schedule,
        isExactNotification: true,
        isExactMandatory: false,
        extra: {
          karinoReminder: true,
          reminderId: reminder.id,
        },
      },
    ],
  });
}

export async function syncReminderNotifications(
  reminders: StoredReminder[],
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  const usedIds = new Map<number, number>();

  for (const reminder of reminders) {
    const notificationId = getNotificationId(reminder.id);
    const existingReminderId = usedIds.get(notificationId);

    if (existingReminderId !== undefined) {
      throw new Error("Notification ID collision detected.");
    }

    usedIds.set(notificationId, reminder.id);
  }

  const enabledReminders = reminders.filter(
    (reminder) => reminder.enabled,
  );

  if (enabledReminders.length > 0) {
    await ensureNotificationPermission();
  }

  for (const reminder of reminders) {
    await scheduleReminderNotification(reminder);
  }
}