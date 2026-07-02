import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useLaunches } from "../../src/hooks/useLaunches";
import {
  DEFAULT_ALERT_MINUTES,
  ADMOB_BANNER_UNIT_ID_TEST,
} from "../../src/config/constants";
import {
  getCurrentUserLocation,
  requestLocationPermission,
} from "../../src/services/location";
import {
  requestNotificationPermission,
  scheduleLaunchNotification,
  checkNotificationPermission,
} from "../../src/services/notifications";
import { getKV, setKV } from "../../src/data/storage";
import type { Launch } from "../../src/types/launch";
import type { LaunchWithVisibility } from "../../src/hooks/useLaunches";

let BannerAd: React.ComponentType<{ unitId: string; size: unknown }> | null =
  null;
let BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: string } = {
  ANCHORED_ADAPTIVE_BANNER: "ANCHORED_ADAPTIVE_BANNER",
};

// Skip ads in Expo Go (where native modules aren't available)
const isExpoGo = Constants.appOwnership === "expo";
if (!isExpoGo) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AdsModule = require("react-native-google-mobile-ads");
    BannerAd = AdsModule.BannerAd;
    BannerAdSize = AdsModule.BannerAdSize;
  } catch {
    // Ads not available in this build
  }
}

function formatLaunchLocal(utc: string): string {
  const dt = new Date(utc);
  if (Number.isNaN(dt.getTime())) {
    return "Unknown time";
  }
  return dt.toLocaleString();
}

function sameSet<T>(a: Set<T>, b: Set<T>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const value of a) {
    if (!b.has(value)) {
      return false;
    }
  }
  return true;
}

export default function LaunchesTab() {
  const {
    launchesWithVisibility,
    loading,
    refreshing,
    error,
    lastSyncUtc,
    connectivityStatus,
    isOffline,
    offlineQueueSize,
    queueProcessing,
    userLocation,
    refreshLaunches,
    processQueuedAlerts,
    refreshOfflineQueueSize,
    updateUserLocation,
    setError,
  } = useLaunches();

  const [locationAllowed, setLocationAllowed] = useState(false);
  const [notificationAllowed, setNotificationAllowed] = useState(false);
  const [adFree, setAdFree] = useState(false);

  const [selectedLaunch, setSelectedLaunch] =
    useState<LaunchWithVisibility | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showVisibleOnly, setShowVisibleOnly] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [scheduledLaunchIds, setScheduledLaunchIds] = useState<Set<string>>(
    new Set(),
  );
  const [nowTs, setNowTs] = useState(() => Date.now());
  const modalTranslateY = useState(() => new Animated.Value(0))[0];

  const modalPanResponder = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => gestureState.dy > 8,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          modalTranslateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: async (_, gestureState) => {
        if (gestureState.dy > 120) {
          await Haptics.selectionAsync().catch(() => null);
          setModalVisible(false);
          modalTranslateY.setValue(0);
          return;
        }

        Animated.spring(modalTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 0,
          speed: 18,
        }).start();
      },
    }),
  )[0];

  // Read persisted ad-free status without touching native IAP modules in Expo Go.
  useEffect(() => {
    getKV("ad_free_enabled")
      .then((stored) => setAdFree(stored === "1"))
      .catch(() => null);
  }, []);

  // Check notification permission on mount
  useEffect(() => {
    checkNotificationPermission()
      .then((granted) => setNotificationAllowed(granted))
      .catch(() => null);
  }, []);

  // Check location permission on mount
  useEffect(() => {
    getCurrentUserLocation()
      .then((location) => {
        if (location) {
          updateUserLocation(location);
          setLocationAllowed(true);
        }
      })
      .catch(() => null);
  }, [updateUserLocation]);

  // Auto-dismiss success messages after 3 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTs(Date.now());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!modalVisible) {
      modalTranslateY.setValue(0);
    }
  }, [modalTranslateY, modalVisible]);

  const loadScheduledAlerts = useCallback(async () => {
    if (launchesWithVisibility.length === 0) {
      setScheduledLaunchIds((prev) => (prev.size === 0 ? prev : new Set()));
      return;
    }

    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      const scheduledIds = new Set(scheduled.map((item) => item.identifier));

      const pairs = await Promise.all(
        launchesWithVisibility.map(async (launch) => {
          const key = `notif_${launch.id}`;
          const storedId = await getKV(key);
          if (storedId && !scheduledIds.has(storedId)) {
            // Stored mapping is stale (notification was canceled elsewhere).
            await setKV(key, "");
            return [launch.id, null] as const;
          }
          return [launch.id, storedId] as const;
        }),
      );

      const next = new Set(
        pairs
          .filter(([, notifId]) => Boolean(notifId))
          .map(([launchId]) => launchId),
      );
      setScheduledLaunchIds((prev) => (sameSet(prev, next) ? prev : next));
    } catch {
      setScheduledLaunchIds((prev) => (prev.size === 0 ? prev : new Set()));
    }
  }, [launchesWithVisibility]);

  // Read scheduled alert IDs for currently loaded launches.
  useEffect(() => {
    loadScheduledAlerts().catch(() => null);
  }, [loadScheduledAlerts]);

  // Reconcile alert badges whenever this tab comes back into focus.
  useFocusEffect(
    useCallback(() => {
      loadScheduledAlerts().catch(() => null);
    }, [loadScheduledAlerts]),
  );

  async function enableLocation() {
    const granted = await requestLocationPermission();
    setLocationAllowed(granted);

    if (!granted) {
      setError(
        "Location permission denied. Visibility checks need location access.",
      );
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => null);
      return;
    }

    await Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success,
    ).catch(() => null);
    const current = await getCurrentUserLocation();
    updateUserLocation(current);
  }

  async function enableNotifications() {
    const granted = await requestNotificationPermission();
    setNotificationAllowed(granted);

    if (!granted) {
      setError("Notification permission denied. Alerts will not be sent.");
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => null);
      return;
    }

    await Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success,
    ).catch(() => null);
  }

  async function scheduleAlertForLaunch(launch: Launch) {
    if (!notificationAllowed) {
      setError("Enable notifications in Settings tab first.");
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Warning,
      ).catch(() => null);
      return;
    }

    try {
      const kvKey = `notif_${launch.id}`;
      const existing = await getKV(kvKey);

      if (isOffline) {
        const { enqueueScheduleAlertOperation } =
          await import("../../src/services/offlineQueue");
        await enqueueScheduleAlertOperation(
          launch,
          DEFAULT_ALERT_MINUTES,
          existing,
        );
        await refreshOfflineQueueSize();
        setSuccessMessage(
          `Queued alert for ${launch.name}. It will sync when online.`,
        );
        setModalVisible(false);
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        ).catch(() => null);
        return;
      }

      const id = await scheduleLaunchNotification(
        launch,
        DEFAULT_ALERT_MINUTES,
        existing,
      );
      if (!id) {
        setError("Could not schedule alert for this launch.");
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        ).catch(() => null);
        return;
      }

      await setKV(kvKey, id);
      setScheduledLaunchIds((prev) => {
        const next = new Set(prev);
        next.add(launch.id);
        return next;
      });
      setSuccessMessage(`✓ Alert set for ${launch.name}`);
      setModalVisible(false);
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule alert");
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => null);
    }
  }

  async function retryNow() {
    if (isOffline) {
      setError("You are offline. Retry will run automatically when online.");
      return;
    }

    await processQueuedAlerts();
    await refreshLaunches();
  }

  function formatRelativeSync(utc: string | null): string {
    if (!utc) {
      return "Never";
    }

    const ts = Date.parse(utc);
    if (!Number.isFinite(ts)) {
      return "Unknown";
    }

    const diffMs = Math.max(0, nowTs - ts);
    const minutes = Math.floor(diffMs / 60000);

    if (minutes < 1) {
      return "Just now";
    }

    if (minutes < 60) {
      return `${minutes}m ago`;
    }

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      return `${hours}h ago`;
    }

    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refreshLaunches} />
        }
      >
        <Text testID="launches-title" style={styles.title}>
          Upcoming Launches
        </Text>

        {isOffline && (
          <View style={[styles.banner, styles.bannerOffline]}>
            <Text style={styles.bannerTextOffline}>
              Offline mode: showing saved launches. Pull to refresh when you are
              back online.
            </Text>
          </View>
        )}

        {(offlineQueueSize > 0 || queueProcessing) && (
          <View style={[styles.banner, styles.bannerQueue]}>
            <Text style={styles.bannerText}>
              {queueProcessing
                ? "Syncing queued actions..."
                : `${offlineQueueSize} action${offlineQueueSize === 1 ? "" : "s"} queued for sync`}
            </Text>
          </View>
        )}

        <TextInput
          testID="launches-search"
          style={styles.searchInput}
          placeholder="Search launches, pads, companies..."
          placeholderTextColor="#556f8a"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <View style={styles.filterRow}>
          <Pressable
            testID="launches-filter-all"
            style={[
              styles.filterToggle,
              !showVisibleOnly && styles.filterToggleActive,
            ]}
            onPress={() => setShowVisibleOnly(false)}
          >
            <Text
              style={[
                styles.filterToggleText,
                !showVisibleOnly && styles.filterToggleTextActive,
              ]}
            >
              All Launches
            </Text>
          </Pressable>
          <Pressable
            testID="launches-filter-visible"
            style={[
              styles.filterToggle,
              showVisibleOnly && styles.filterToggleActive,
            ]}
            onPress={() => setShowVisibleOnly(true)}
          >
            <Text
              style={[
                styles.filterToggleText,
                showVisibleOnly && styles.filterToggleTextActive,
              ]}
            >
              Visible Only
            </Text>
          </Pressable>
        </View>

        {!locationAllowed && showVisibleOnly && (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              📍 Enable location to use the Visible Only filter
            </Text>
          </View>
        )}

        {!notificationAllowed && (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              🔔 Enable notifications in Settings to get launch alerts
            </Text>
          </View>
        )}

        {loading ? (
          <ActivityIndicator color="#7cd3ff" size="large" />
        ) : (
          <View style={styles.list}>
            {launchesWithVisibility
              .filter((launch) => {
                // Visibility filter
                if (showVisibleOnly && !launch.visible) return false;
                // Search filter
                if (!searchQuery.trim()) return true;
                const query = searchQuery.toLowerCase();
                return (
                  launch.name.toLowerCase().includes(query) ||
                  launch.missionName?.toLowerCase().includes(query) ||
                  launch.padName?.toLowerCase().includes(query) ||
                  launch.providerName.toLowerCase().includes(query)
                );
              })
              .map((launch) => (
                <Pressable
                  key={launch.id}
                  testID={`launch-card-${launch.id}`}
                  style={styles.launchCard}
                  onPress={() => {
                    setSelectedLaunch(launch);
                    setModalVisible(true);
                  }}
                >
                  <Text style={styles.launchName}>{launch.name}</Text>
                  <Text style={styles.launchMeta}>
                    {formatLaunchLocal(launch.netUtc)}
                  </Text>
                  <Text style={styles.launchMeta}>
                    {launch.padName ?? "Unknown pad"}
                  </Text>
                  {scheduledLaunchIds.has(launch.id) && (
                    <Text style={styles.scheduledBadge}>Alert set</Text>
                  )}
                  {userLocation && (
                    <Text
                      style={[
                        styles.badge,
                        launch.visible ? styles.visible : styles.notVisible,
                      ]}
                    >
                      {launch.visible ? "Likely visible" : "Likely not visible"}
                    </Text>
                  )}
                </Pressable>
              ))}

            {launchesWithVisibility.length === 0 && (
              <Text style={styles.emptyState}>
                No upcoming launches in the next 14 days.
              </Text>
            )}
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerLabel}>Last sync</Text>
          <Text style={styles.footerValue}>
            {lastSyncUtc ? formatLaunchLocal(lastSyncUtc) : "Never"}
          </Text>
          <Text style={styles.footerRelative}>
            ({formatRelativeSync(lastSyncUtc)})
          </Text>
          <Text style={styles.footerStatus}>
            Connection: {connectivityStatus}
          </Text>
          <Pressable
            style={[
              styles.retryButton,
              isOffline && styles.retryButtonDisabled,
            ]}
            onPress={retryNow}
            disabled={isOffline || refreshing || queueProcessing}
          >
            <Text style={styles.retryButtonText}>
              {queueProcessing ? "Syncing..." : "Retry Now"}
            </Text>
          </Pressable>
        </View>

        {!!error && <Text style={styles.errorText}>{error}</Text>}
      </ScrollView>

      {!!successMessage && (
        <View pointerEvents="none" style={styles.toastOverlay}>
          <Text style={styles.successText}>{successMessage}</Text>
        </View>
      )}

      {/* Launch Detail Modal */}
      {selectedLaunch && (
        <Modal
          visible={modalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <Animated.View
              {...modalPanResponder.panHandlers}
              style={[
                styles.modalContent,
                {
                  transform: [{ translateY: modalTranslateY }],
                },
              ]}
            >
              <View style={styles.modalHandle} />
              <Pressable
                style={styles.modalCloseButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>

              <Text style={styles.modalTitle}>{selectedLaunch.name}</Text>

              {selectedLaunch.missionName && (
                <View style={styles.modalField}>
                  <Text style={styles.modalLabel}>Mission</Text>
                  <Text style={styles.modalValue}>
                    {selectedLaunch.missionName}
                  </Text>
                </View>
              )}

              <View style={styles.modalField}>
                <Text style={styles.modalLabel}>Launch Time</Text>
                <Text style={styles.modalValue}>
                  {formatLaunchLocal(selectedLaunch.netUtc)}
                </Text>
              </View>

              <View style={styles.modalField}>
                <Text style={styles.modalLabel}>Launch Pad</Text>
                <Text style={styles.modalValue}>
                  {selectedLaunch.padName ?? "Unknown"}
                </Text>
              </View>

              {userLocation && (
                <>
                  <View style={styles.modalField}>
                    <Text style={styles.modalLabel}>Visibility</Text>
                    <Text
                      style={[
                        styles.modalValue,
                        selectedLaunch.visible
                          ? styles.visibilityVisible
                          : styles.visibilityNotVisible,
                      ]}
                    >
                      {selectedLaunch.visible
                        ? "Likely visible"
                        : "Likely not visible"}
                    </Text>
                  </View>

                  <View style={styles.modalField}>
                    <Text style={styles.modalLabel}>Distance</Text>
                    <Text style={styles.modalValue}>
                      {selectedLaunch.distanceKm !== null
                        ? `${Math.round(selectedLaunch.distanceKm)} km`
                        : "N/A"}
                    </Text>
                  </View>

                  <View style={styles.modalField}>
                    <Text style={styles.modalLabel}>Details</Text>
                    <Text style={styles.modalValue}>
                      {selectedLaunch.visibilityReason}
                    </Text>
                  </View>
                </>
              )}

              {!userLocation && (
                <View style={styles.modalField}>
                  <Text style={styles.noLocationText}>
                    Enable location to see visibility details
                  </Text>
                </View>
              )}

              <Pressable
                testID="launch-modal-set-alert"
                style={styles.modalButton}
                onPress={() => scheduleAlertForLaunch(selectedLaunch)}
              >
                <Text style={styles.modalButtonText}>
                  {scheduledLaunchIds.has(selectedLaunch.id)
                    ? "Update Alert"
                    : "Set Alert"}
                </Text>
              </Pressable>

              <Pressable
                testID="launch-modal-close"
                style={styles.modalButtonSecondary}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalButtonSecondaryText}>Close</Text>
              </Pressable>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* Banner Ad */}
      {!adFree &&
      Platform.OS !== "web" &&
      BannerAd &&
      ADMOB_BANNER_UNIT_ID_TEST ? (
        <View style={styles.adContainer}>
          <BannerAd
            unitId={ADMOB_BANNER_UNIT_ID_TEST}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          />
        </View>
      ) : null}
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
    paddingBottom: 120,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#f5fbff",
    marginBottom: 8,
  },
  banner: {
    backgroundColor: "#1d3956",
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  bannerText: {
    color: "#bcd4e8",
    fontSize: 13,
    fontWeight: "500",
  },
  bannerOffline: {
    backgroundColor: "#563e1f",
    borderWidth: 1,
    borderColor: "#9b7a45",
  },
  bannerTextOffline: {
    color: "#ffe4bd",
    fontSize: 13,
    fontWeight: "600",
  },
  bannerQueue: {
    backgroundColor: "#1f3d56",
    borderColor: "#356b91",
    borderWidth: 1,
  },
  searchInput: {
    backgroundColor: "#17304f",
    borderColor: "#1d3956",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#f5fbff",
    fontSize: 14,
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  filterToggle: {
    flex: 1,
    backgroundColor: "#17304f",
    borderColor: "#1d3956",
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  filterToggleActive: {
    backgroundColor: "#0f69a7",
    borderColor: "#7cd3ff",
  },
  filterToggleText: {
    color: "#bcd4e8",
    fontWeight: "600",
    fontSize: 13,
  },
  filterToggleTextActive: {
    color: "#f5fbff",
  },
  list: {
    gap: 10,
  },
  launchCard: {
    borderWidth: 1,
    borderColor: "#17354f",
    borderRadius: 12,
    padding: 12,
    gap: 4,
    backgroundColor: "#091627",
  },
  launchName: {
    color: "#eff8ff",
    fontSize: 16,
    fontWeight: "700",
  },
  launchMeta: {
    color: "#9bb3c8",
    fontSize: 13,
  },
  scheduledBadge: {
    marginTop: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    fontWeight: "700",
    overflow: "hidden",
    fontSize: 12,
    backgroundColor: "#2f4d6a",
    color: "#d7ecff",
  },
  badge: {
    marginTop: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    fontWeight: "700",
    overflow: "hidden",
    fontSize: 12,
  },
  visible: {
    backgroundColor: "#125a3f",
    color: "#ddffef",
  },
  notVisible: {
    backgroundColor: "#4f2a2a",
    color: "#ffe7e7",
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#1d3956",
    paddingTop: 12,
    marginTop: 12,
  },
  footerLabel: {
    color: "#8ca6bb",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  footerValue: {
    color: "#bcd4e8",
    fontSize: 13,
    marginTop: 4,
  },
  footerStatus: {
    color: "#8ca6bb",
    fontSize: 12,
    marginTop: 6,
    textTransform: "capitalize",
  },
  footerRelative: {
    color: "#8ca6bb",
    fontSize: 12,
    marginTop: 3,
  },
  retryButton: {
    marginTop: 10,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#356b91",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#0e2c43",
  },
  retryButtonDisabled: {
    opacity: 0.55,
  },
  retryButtonText: {
    color: "#bcd4e8",
    fontWeight: "700",
    fontSize: 12,
  },
  emptyState: {
    color: "#9bb3c8",
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 24,
  },
  errorText: {
    color: "#ffb7b7",
    fontWeight: "600",
    paddingTop: 8,
  },
  toastOverlay: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    zIndex: 50,
  },
  successText: {
    color: "#88ffcc",
    fontWeight: "600",
    backgroundColor: "#125a3f",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    textAlign: "center",
  },
  adContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingBottom: 8,
    backgroundColor: "#040b14",
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(4, 11, 20, 0.8)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#081426",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
    maxHeight: "85%",
  },
  modalHandle: {
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#2f4d6a",
    alignSelf: "center",
    marginBottom: 10,
  },
  modalCloseButton: {
    alignSelf: "flex-end",
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  modalCloseText: {
    fontSize: 24,
    color: "#8ca6bb",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#f5fbff",
    marginBottom: 16,
  },
  modalField: {
    marginBottom: 12,
  },
  modalLabel: {
    color: "#8ca6bb",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  modalValue: {
    color: "#bcd4e8",
    fontSize: 14,
    fontWeight: "500",
  },
  visibilityVisible: {
    color: "#88ffcc",
    fontWeight: "700",
  },
  visibilityNotVisible: {
    color: "#ffaa99",
    fontWeight: "700",
  },
  noLocationText: {
    color: "#8ca6bb",
    fontStyle: "italic",
  },
  modalButton: {
    backgroundColor: "#0f69a7",
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 16,
    alignItems: "center",
  },
  modalButtonText: {
    color: "#f5fbff",
    fontWeight: "700",
    fontSize: 15,
  },
  modalButtonSecondary: {
    borderColor: "#50718c",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 10,
    alignItems: "center",
  },
  modalButtonSecondaryText: {
    color: "#bcd4e8",
    fontWeight: "600",
  },
});
