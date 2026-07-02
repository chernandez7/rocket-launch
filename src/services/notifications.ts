import * as Notifications from "expo-notifications";
import type { Launch } from "../types/launch";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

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
      await Notifications.cancelScheduledNotificationAsync(existingIdentifier);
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
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function cancelAllScheduledNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
