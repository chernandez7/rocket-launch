import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type * as Notifications from "expo-notifications";
import * as Haptics from "expo-haptics";
import {
  type ConnectivityStatus,
  getCurrentConnectivityStatus,
  subscribeConnectivityStatus,
} from "../../src/services/network";
import {
  enqueueCancelAlertOperation,
  enqueueCancelAllAlertsOperation,
  getOfflineQueueSize,
  processOfflineAlertQueue,
} from "../../src/services/offlineQueue";
import {
  cancelAllScheduledNotifications,
  cancelScheduledNotification,
  getAllScheduledNotificationsSafe,
} from "../../src/services/notifications";

type ScheduledAlert = Notifications.NotificationRequest;

function formatTriggerDate(trigger: Notifications.NotificationTrigger): string {
  if (!trigger) {
    return "Unknown time";
  }

  if ("date" in trigger && trigger.date) {
    const dt = new Date(trigger.date);
    return Number.isNaN(dt.getTime()) ? "Unknown time" : dt.toLocaleString();
  }

  return "Scheduled";
}

export default function NotificationsTab() {
  const [alerts, setAlerts] = useState<ScheduledAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [connectivityStatus, setConnectivityStatus] =
    useState<ConnectivityStatus>("degraded");
  const [queueSize, setQueueSize] = useState(0);

  const loadAlerts = useCallback(async () => {
    try {
      const items = await getAllScheduledNotificationsSafe();
      items.sort((a, b) => {
        const aTime =
          a.trigger && "date" in a.trigger && a.trigger.date
            ? new Date(a.trigger.date).getTime()
            : Number.MAX_SAFE_INTEGER;
        const bTime =
          b.trigger && "date" in b.trigger && b.trigger.date
            ? new Date(b.trigger.date).getTime()
            : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
      setAlerts(items);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    let active = true;

    getCurrentConnectivityStatus()
      .then((status) => {
        if (active) {
          setConnectivityStatus(status);
        }
      })
      .catch(() => null);

    getOfflineQueueSize()
      .then((size) => {
        if (active) {
          setQueueSize(size);
        }
      })
      .catch(() => null);

    const unsubscribe = subscribeConnectivityStatus((status) => {
      if (active) {
        setConnectivityStatus(status);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (connectivityStatus !== "online") {
      return;
    }

    processOfflineAlertQueue()
      .then(async (result) => {
        setQueueSize(result.remaining);
        if (result.processed > 0) {
          setSuccess(`Synced ${result.processed} queued action(s)`);
          await loadAlerts();
        }
      })
      .catch(() => null);
  }, [connectivityStatus, loadAlerts]);

  useEffect(() => {
    if (!success) {
      return;
    }
    const timer = setTimeout(() => setSuccess(null), 2500);
    return () => clearTimeout(timer);
  }, [success]);

  async function refresh() {
    setRefreshing(true);
    await loadAlerts();
  }

  async function cancelOne(id: string) {
    try {
      if (connectivityStatus === "offline") {
        await enqueueCancelAlertOperation(id);
        setQueueSize((prev) => prev + 1);
        setSuccess("Queued cancel action. It will sync when online.");
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        ).catch(() => null);
        return;
      }

      await cancelScheduledNotification(id);
      setSuccess("Alert canceled");
      await loadAlerts();
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel alert");
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => null);
    }
  }

  async function cancelAll() {
    try {
      if (connectivityStatus === "offline") {
        await enqueueCancelAllAlertsOperation();
        setQueueSize((prev) => prev + 1);
        setSuccess("Queued cancel-all action. It will sync when online.");
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        ).catch(() => null);
        return;
      }

      await cancelAllScheduledNotifications();
      setSuccess("All alerts canceled");
      await loadAlerts();
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel alerts");
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => null);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
      >
        <Text testID="alerts-title" style={styles.title}>
          Scheduled Alerts
        </Text>
        <Text style={styles.subtitle}>
          Manage launch alerts currently scheduled on this device.
        </Text>

        {connectivityStatus === "offline" && (
          <View style={styles.bannerOffline}>
            <Text style={styles.bannerOfflineText}>
              Offline mode: cancel actions will be queued.
            </Text>
          </View>
        )}

        {queueSize > 0 && (
          <View style={styles.bannerQueue}>
            <Text style={styles.bannerQueueText}>
              {queueSize} queued action{queueSize === 1 ? "" : "s"} pending sync
            </Text>
          </View>
        )}

        <View style={styles.actionsRow}>
          <Pressable
            testID="alerts-refresh"
            style={styles.button}
            onPress={refresh}
          >
            <Text style={styles.buttonText}>Refresh</Text>
          </Pressable>
          <Pressable
            testID="alerts-cancel-all"
            style={[styles.button, styles.dangerButton]}
            onPress={cancelAll}
            disabled={alerts.length === 0}
          >
            <Text style={styles.buttonText}>Cancel All</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color="#7cd3ff" size="large" />
        ) : alerts.length === 0 ? (
          <Text style={styles.emptyState}>
            No alerts scheduled yet. Set an alert from the Launches tab.
          </Text>
        ) : (
          <View style={styles.list}>
            {alerts.map((alert) => (
              <View key={alert.identifier} style={styles.card}>
                <Text style={styles.alertTitle}>
                  {alert.content.title ?? "Launch alert"}
                </Text>
                <Text style={styles.alertBody}>
                  {alert.content.body ?? "Launch notification"}
                </Text>
                <Text style={styles.alertMeta}>
                  {formatTriggerDate(alert.trigger)}
                </Text>

                <Pressable
                  style={styles.cancelOneButton}
                  onPress={() => cancelOne(alert.identifier)}
                >
                  <Text style={styles.cancelOneButtonText}>Cancel</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {!!error && <Text style={styles.errorText}>{error}</Text>}
        {!!success && <Text style={styles.successText}>{success}</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#040b14",
  },
  content: {
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#f5fbff",
  },
  subtitle: {
    color: "#9bb3c8",
    fontSize: 14,
  },
  bannerOffline: {
    backgroundColor: "#563e1f",
    borderColor: "#9b7a45",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  bannerOfflineText: {
    color: "#ffe4bd",
    fontSize: 13,
    fontWeight: "600",
  },
  bannerQueue: {
    backgroundColor: "#1f3d56",
    borderColor: "#356b91",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  bannerQueueText: {
    color: "#cfe8ff",
    fontSize: 13,
    fontWeight: "600",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  button: {
    backgroundColor: "#17304f",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dangerButton: {
    backgroundColor: "#5a2b2b",
  },
  buttonText: {
    color: "#eef8ff",
    fontWeight: "700",
  },
  list: {
    gap: 10,
  },
  card: {
    borderWidth: 1,
    borderColor: "#17354f",
    borderRadius: 12,
    padding: 12,
    gap: 6,
    backgroundColor: "#091627",
  },
  alertTitle: {
    color: "#eff8ff",
    fontSize: 15,
    fontWeight: "700",
  },
  alertBody: {
    color: "#bcd4e8",
    fontSize: 13,
  },
  alertMeta: {
    color: "#8ca6bb",
    fontSize: 12,
  },
  cancelOneButton: {
    alignSelf: "flex-start",
    marginTop: 4,
    borderColor: "#7e3b3b",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cancelOneButtonText: {
    color: "#ffbcbc",
    fontWeight: "600",
    fontSize: 12,
  },
  emptyState: {
    color: "#9bb3c8",
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 28,
  },
  errorText: {
    color: "#ffb7b7",
    fontWeight: "600",
  },
  successText: {
    color: "#88ffcc",
    fontWeight: "600",
  },
});
