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
import * as Notifications from "expo-notifications";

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

  const loadAlerts = useCallback(async () => {
    try {
      const items = await Notifications.getAllScheduledNotificationsAsync();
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
      await Notifications.cancelScheduledNotificationAsync(id);
      setSuccess("Alert canceled");
      await loadAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel alert");
    }
  }

  async function cancelAll() {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      setSuccess("All alerts canceled");
      await loadAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel alerts");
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
        <Text style={styles.title}>Scheduled Alerts</Text>
        <Text style={styles.subtitle}>
          Manage launch alerts currently scheduled on this device.
        </Text>

        <View style={styles.actionsRow}>
          <Pressable style={styles.button} onPress={refresh}>
            <Text style={styles.buttonText}>Refresh</Text>
          </Pressable>
          <Pressable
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
