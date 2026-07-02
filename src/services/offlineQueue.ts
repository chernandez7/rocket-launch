import { getKV, setKV } from "../data/storage";
import type { Launch } from "../types/launch";
import {
  cancelAllScheduledNotifications,
  cancelScheduledNotification,
  scheduleLaunchNotification,
} from "./notifications";

const OFFLINE_QUEUE_KEY = "offline_alert_queue_v1";

type ScheduleAlertOp = {
  id: string;
  type: "schedule_alert";
  launch: Launch;
  minutesBefore: number;
  existingIdentifier?: string | null;
  createdAt: string;
};

type CancelAlertOp = {
  id: string;
  type: "cancel_alert";
  notificationId: string;
  createdAt: string;
};

type CancelAllAlertsOp = {
  id: string;
  type: "cancel_all_alerts";
  createdAt: string;
};

export type OfflineAlertOperation =
  | ScheduleAlertOp
  | CancelAlertOp
  | CancelAllAlertsOp;

export function compactOfflineAlertQueue(
  queue: OfflineAlertOperation[],
): OfflineAlertOperation[] {
  const compacted: OfflineAlertOperation[] = [];

  for (const op of queue) {
    if (op.type === "cancel_all_alerts") {
      compacted.length = 0;
      compacted.push(op);
      continue;
    }

    if (op.type === "schedule_alert") {
      // Keep only the most recent schedule operation per launch.
      for (let idx = compacted.length - 1; idx >= 0; idx -= 1) {
        const prior = compacted[idx];
        if (
          prior.type === "schedule_alert" &&
          prior.launch.id === op.launch.id
        ) {
          compacted.splice(idx, 1);
          break;
        }
      }
      compacted.push(op);
      continue;
    }

    if (op.type === "cancel_alert") {
      // Keep only the most recent cancel operation per notification id.
      for (let idx = compacted.length - 1; idx >= 0; idx -= 1) {
        const prior = compacted[idx];
        if (
          prior.type === "cancel_alert" &&
          prior.notificationId === op.notificationId
        ) {
          compacted.splice(idx, 1);
          break;
        }
      }
      compacted.push(op);
    }
  }

  return compacted;
}

function buildId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function loadQueue(): Promise<OfflineAlertOperation[]> {
  const raw = await getKV(OFFLINE_QUEUE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as OfflineAlertOperation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveQueue(queue: OfflineAlertOperation[]): Promise<void> {
  await setKV(
    OFFLINE_QUEUE_KEY,
    JSON.stringify(compactOfflineAlertQueue(queue)),
  );
}

export async function getOfflineQueueSize(): Promise<number> {
  const queue = await loadQueue();
  return queue.length;
}

export async function enqueueScheduleAlertOperation(
  launch: Launch,
  minutesBefore: number,
  existingIdentifier?: string | null,
): Promise<void> {
  const queue = await loadQueue();
  queue.push({
    id: buildId(),
    type: "schedule_alert",
    launch,
    minutesBefore,
    existingIdentifier,
    createdAt: new Date().toISOString(),
  });
  await saveQueue(queue);
}

export async function enqueueCancelAlertOperation(
  notificationId: string,
): Promise<void> {
  const queue = await loadQueue();
  queue.push({
    id: buildId(),
    type: "cancel_alert",
    notificationId,
    createdAt: new Date().toISOString(),
  });
  await saveQueue(queue);
}

export async function enqueueCancelAllAlertsOperation(): Promise<void> {
  const queue = await loadQueue();
  queue.push({
    id: buildId(),
    type: "cancel_all_alerts",
    createdAt: new Date().toISOString(),
  });
  await saveQueue(queue);
}

export async function processOfflineAlertQueue(): Promise<{
  processed: number;
  remaining: number;
}> {
  const queue = await loadQueue();
  if (queue.length === 0) {
    return { processed: 0, remaining: 0 };
  }

  let processed = 0;
  const remaining: OfflineAlertOperation[] = [];

  for (const op of queue) {
    try {
      if (op.type === "schedule_alert") {
        const notificationId = await scheduleLaunchNotification(
          op.launch,
          op.minutesBefore,
          op.existingIdentifier,
        );
        if (notificationId) {
          await setKV(`notif_${op.launch.id}`, notificationId);
        }
      }

      if (op.type === "cancel_alert") {
        await cancelScheduledNotification(op.notificationId);
      }

      if (op.type === "cancel_all_alerts") {
        await cancelAllScheduledNotifications();
      }

      processed += 1;
    } catch {
      remaining.push(op);
    }
  }

  await saveQueue(remaining);
  return { processed, remaining: remaining.length };
}
