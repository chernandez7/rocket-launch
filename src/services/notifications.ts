import * as Notifications from "expo-notifications";
import type { Launch } from "../types/launch";

function isWebRuntime(): boolean {
  const isJest =
    typeof process !== "undefined" && Boolean(process.env.JEST_WORKER_ID);
  if (isJest) {
    return false;
  }
  return typeof window !== "undefined" && typeof document !== "undefined";
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function isSchedulingAvailable(): boolean {
  if (isWebRuntime()) {
    return false;
  }

  return true;
}

export async function getAllScheduledNotificationsSafe(): Promise<
  Notifications.NotificationRequest[]
> {
  if (
    !isSchedulingAvailable() ||
    typeof Notifications.getAllScheduledNotificationsAsync !== "function"
  ) {
    return [];
  }
  return Notifications.getAllScheduledNotificationsAsync();
}

export async function checkNotificationPermission(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  return (
    existing.granted ||
    existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

export async function requestNotificationPermission(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  if (
    existing.granted ||
    existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: false,
      allowSound: true,
    },
  });

  return requested.granted;
}

export async function scheduleLaunchNotification(
  launch: Launch,
  minutesBefore: number,
  existingIdentifier?: string | null,
): Promise<string | null> {
  if (
    !isSchedulingAvailable() ||
    typeof Notifications.scheduleNotificationAsync !== "function"
  ) {
    return null;
  }

  const launchTs = Date.parse(launch.netUtc);
  if (!Number.isFinite(launchTs)) {
    return null;
  }

  const triggerAt = launchTs - minutesBefore * 60 * 1000;
  if (triggerAt <= Date.now()) {
    return null;
  }

  if (existingIdentifier) {
    try {
      if (typeof Notifications.cancelScheduledNotificationAsync === "function") {
        await Notifications.cancelScheduledNotificationAsync(existingIdentifier);
      }
    } catch {
      // Ignore stale ids that are already gone.
    }
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Launch window soon",
      body: `${launch.name} launches in about ${minutesBefore} minutes.`,
      data: {
        launchId: launch.id,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(triggerAt),
    },
  });
}

export async function cancelScheduledNotification(
  notificationId: string,
): Promise<void> {
  if (
    !isSchedulingAvailable() ||
    typeof Notifications.cancelScheduledNotificationAsync !== "function"
  ) {
    return;
  }
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function cancelAllScheduledNotifications(): Promise<void> {
  if (
    !isSchedulingAvailable() ||
    typeof Notifications.cancelAllScheduledNotificationsAsync !== "function"
  ) {
    return;
  }
  await Notifications.cancelAllScheduledNotificationsAsync();
}
