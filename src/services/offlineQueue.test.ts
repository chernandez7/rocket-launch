import type { Launch } from "../types/launch";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  compactOfflineAlertQueue,
  enqueueCancelAlertOperation,
  enqueueCancelAllAlertsOperation,
  enqueueScheduleAlertOperation,
  getOfflineQueueSize,
  processOfflineAlertQueue,
} from "./offlineQueue";

const kvStore = new Map<string, string>();

jest.mock("../data/storage", () => ({
  getKV: jest.fn(async (key: string) => kvStore.get(key) ?? null),
  setKV: jest.fn(async (key: string, value: string) => {
    kvStore.set(key, value);
  }),
}));

jest.mock("./notifications", () => ({
  scheduleLaunchNotification: jest.fn(async () => null),
  cancelScheduledNotification: jest.fn(async () => undefined),
  cancelAllScheduledNotifications: jest.fn(async () => undefined),
}));

const notificationsMock = jest.requireMock("./notifications") as {
  scheduleLaunchNotification: jest.MockedFunction<
    (typeof import("./notifications"))["scheduleLaunchNotification"]
  >;
  cancelScheduledNotification: jest.MockedFunction<
    (typeof import("./notifications"))["cancelScheduledNotification"]
  >;
  cancelAllScheduledNotifications: jest.MockedFunction<
    (typeof import("./notifications"))["cancelAllScheduledNotifications"]
  >;
};

const scheduleLaunchNotificationMock =
  notificationsMock.scheduleLaunchNotification;
const cancelScheduledNotificationMock =
  notificationsMock.cancelScheduledNotification;
const cancelAllScheduledNotificationsMock =
  notificationsMock.cancelAllScheduledNotifications;

function buildLaunch(id: string): Launch {
  return {
    id,
    name: `Launch ${id}`,
    netUtc: "2030-01-01T00:00:00.000Z",
    providerName: "SpaceX",
    missionName: null,
    padName: null,
    latitude: 0,
    longitude: 0,
  };
}

describe("offline queue compaction", () => {
  beforeEach(() => {
    kvStore.clear();
    scheduleLaunchNotificationMock.mockReset();
    cancelScheduledNotificationMock.mockReset();
    cancelAllScheduledNotificationsMock.mockReset();
  });

  it("keeps only latest schedule per launch", () => {
    const launch = buildLaunch("a");
    const queue = compactOfflineAlertQueue([
      {
        id: "1",
        type: "schedule_alert",
        launch,
        minutesBefore: 5,
        existingIdentifier: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "2",
        type: "schedule_alert",
        launch,
        minutesBefore: 30,
        existingIdentifier: null,
        createdAt: "2026-01-01T00:01:00.000Z",
      },
    ]);

    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({
      type: "schedule_alert",
      minutesBefore: 30,
    });
  });

  it("keeps only latest cancel per notification id", () => {
    const queue = compactOfflineAlertQueue([
      {
        id: "1",
        type: "cancel_alert",
        notificationId: "notif_1",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "2",
        type: "cancel_alert",
        notificationId: "notif_1",
        createdAt: "2026-01-01T00:01:00.000Z",
      },
    ]);

    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({
      type: "cancel_alert",
      notificationId: "notif_1",
    });
  });

  it("resets prior operations when cancel-all is queued", () => {
    const launch = buildLaunch("b");
    const queue = compactOfflineAlertQueue([
      {
        id: "1",
        type: "schedule_alert",
        launch,
        minutesBefore: 10,
        existingIdentifier: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "2",
        type: "cancel_all_alerts",
        createdAt: "2026-01-01T00:01:00.000Z",
      },
      {
        id: "3",
        type: "cancel_alert",
        notificationId: "notif_9",
        createdAt: "2026-01-01T00:02:00.000Z",
      },
    ]);

    expect(queue).toHaveLength(2);
    expect(queue[0]).toMatchObject({ type: "cancel_all_alerts" });
    expect(queue[1]).toMatchObject({
      type: "cancel_alert",
      notificationId: "notif_9",
    });
  });
});

describe("offline queue replay", () => {
  beforeEach(() => {
    kvStore.clear();
    scheduleLaunchNotificationMock.mockReset();
    cancelScheduledNotificationMock.mockReset();
    cancelAllScheduledNotificationsMock.mockReset();
  });

  it("replays queued operations and empties queue on success", async () => {
    scheduleLaunchNotificationMock.mockResolvedValue("notif_new");
    cancelScheduledNotificationMock.mockResolvedValue(undefined);
    cancelAllScheduledNotificationsMock.mockResolvedValue(undefined);

    await enqueueScheduleAlertOperation(buildLaunch("l1"), 15, null);
    await enqueueCancelAlertOperation("notif_old");

    expect(await getOfflineQueueSize()).toBe(2);

    const result = await processOfflineAlertQueue();

    expect(result).toEqual({ processed: 2, remaining: 0 });
    expect(await getOfflineQueueSize()).toBe(0);
    expect(scheduleLaunchNotificationMock).toHaveBeenCalledTimes(1);
    expect(cancelScheduledNotificationMock).toHaveBeenCalledTimes(1);
    expect(kvStore.get("notif_l1")).toBe("notif_new");
  });

  it("keeps failed operations queued for retry", async () => {
    scheduleLaunchNotificationMock.mockRejectedValue(new Error("network"));

    await enqueueScheduleAlertOperation(buildLaunch("l2"), 10, null);

    const result = await processOfflineAlertQueue();

    expect(result).toEqual({ processed: 0, remaining: 1 });
    expect(await getOfflineQueueSize()).toBe(1);
  });

  it("compacts queued operations as they are enqueued", async () => {
    await enqueueScheduleAlertOperation(buildLaunch("l3"), 5, null);
    await enqueueScheduleAlertOperation(buildLaunch("l3"), 20, null);
    await enqueueCancelAllAlertsOperation();
    await enqueueCancelAlertOperation("notif_100");

    expect(await getOfflineQueueSize()).toBe(2);

    const result = await processOfflineAlertQueue();
    expect(result).toEqual({ processed: 2, remaining: 0 });
    expect(cancelAllScheduledNotificationsMock).toHaveBeenCalledTimes(1);
    expect(cancelScheduledNotificationMock).toHaveBeenCalledTimes(1);
  });
});
