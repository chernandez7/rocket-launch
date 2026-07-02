import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { Launch } from "../types/launch";

const getPermissionsAsync = jest.fn() as jest.Mock;
const requestPermissionsAsync = jest.fn() as jest.Mock;
const cancelScheduledNotificationAsync = jest.fn() as jest.Mock;
const scheduleNotificationAsync = jest.fn() as jest.Mock;
const cancelAllScheduledNotificationsAsync = jest.fn() as jest.Mock;
const setNotificationHandler = jest.fn() as jest.Mock;

jest.mock("expo-notifications", () => ({
  getPermissionsAsync,
  requestPermissionsAsync,
  cancelScheduledNotificationAsync,
  scheduleNotificationAsync,
  cancelAllScheduledNotificationsAsync,
  setNotificationHandler,
  IosAuthorizationStatus: {
    PROVISIONAL: "PROVISIONAL",
  },
  SchedulableTriggerInputTypes: {
    DATE: "date",
  },
}));

import {
  cancelAllScheduledNotifications,
  cancelScheduledNotification,
  checkNotificationPermission,
  requestNotificationPermission,
  scheduleLaunchNotification,
} from "./notifications";

const launch: Launch = {
  id: "l1",
  name: "Falcon 9",
  netUtc: "2030-01-01T01:00:00.000Z",
  providerName: "SpaceX",
  missionName: null,
  padName: null,
  latitude: null,
  longitude: null,
};

describe("notifications service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2030-01-01T00:00:00.000Z"));
  });

  it("treats granted or provisional as permitted", async () => {
    getPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: true, ios: { status: "DENIED" } }),
    );
    await expect(checkNotificationPermission()).resolves.toBe(true);

    getPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: false, ios: { status: "PROVISIONAL" } }),
    );
    await expect(checkNotificationPermission()).resolves.toBe(true);

    getPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: false, ios: { status: "DENIED" } }),
    );
    await expect(checkNotificationPermission()).resolves.toBe(false);
  });

  it("does not request permission if already granted/provisional", async () => {
    getPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: true, ios: { status: "DENIED" } }),
    );
    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(requestPermissionsAsync).not.toHaveBeenCalled();

    getPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: false, ios: { status: "PROVISIONAL" } }),
    );
    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it("requests permission when needed", async () => {
    getPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: false, ios: { status: "DENIED" } }),
    );
    requestPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: true }),
    );

    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(requestPermissionsAsync).toHaveBeenCalledWith({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
  });

  it("returns null for invalid launch netUtc", async () => {
    await expect(
      scheduleLaunchNotification({ ...launch, netUtc: "bad-date" }, 10),
    ).resolves.toBeNull();
  });

  it("returns null when trigger time is in the past", async () => {
    await expect(scheduleLaunchNotification(launch, 120)).resolves.toBeNull();
  });

  it("cancels existing id before rescheduling and returns new notification id", async () => {
    cancelScheduledNotificationAsync.mockImplementation(() =>
      Promise.resolve(undefined),
    );
    scheduleNotificationAsync.mockImplementation(() =>
      Promise.resolve("notif-123"),
    );

    const result = await scheduleLaunchNotification(launch, 10, "old-id");

    expect(cancelScheduledNotificationAsync).toHaveBeenCalledWith("old-id");
    expect(scheduleNotificationAsync).toHaveBeenCalledWith({
      content: {
        title: "Launch window soon",
        body: "Falcon 9 launches in about 10 minutes.",
        data: { launchId: "l1" },
      },
      trigger: {
        type: "date",
        date: new Date("2030-01-01T00:50:00.000Z"),
      },
    });
    expect(result).toBe("notif-123");
  });

  it("ignores stale existing ids that fail cancel", async () => {
    cancelScheduledNotificationAsync.mockImplementation(() =>
      Promise.reject(new Error("missing")),
    );
    scheduleNotificationAsync.mockImplementation(() =>
      Promise.resolve("notif-123"),
    );

    await expect(
      scheduleLaunchNotification(launch, 10, "stale-id"),
    ).resolves.toBe("notif-123");
  });

  it("forwards cancel APIs", async () => {
    cancelScheduledNotificationAsync.mockImplementation(() =>
      Promise.resolve(undefined),
    );
    cancelAllScheduledNotificationsAsync.mockImplementation(() =>
      Promise.resolve(undefined),
    );

    await cancelScheduledNotification("n1");
    await cancelAllScheduledNotifications();

    expect(cancelScheduledNotificationAsync).toHaveBeenCalledWith("n1");
    expect(cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
  });
});
