import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Constants from "expo-constants";
import { getKV, setKV } from "../../src/data/storage";
import {
  getCurrentUserLocation,
  requestLocationPermission,
} from "../../src/services/location";
import {
  requestNotificationPermission,
  checkNotificationPermission,
} from "../../src/services/notifications";
import {
  ALERT_MINUTES_OPTIONS,
  REMOVE_ADS_PRODUCT_ID,
} from "../../src/config/constants";
import { useIAPSafe } from "../../src/services/useIAPSafe";
import type { AlertMinutes } from "../../src/config/constants";

const isExpoGo = Constants.appOwnership === "expo";
const isWeb = Platform.OS === "web";
const isIAPConfigured = REMOVE_ADS_PRODUCT_ID.length > 0;
const isIAPUnavailable = isExpoGo || isWeb || !isIAPConfigured;

export default function SettingsTab() {
  const [alertMinutes, setAlertMinutes] = useState<AlertMinutes>(15);
  const [locationGranted, setLocationGranted] = useState(false);
  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [adFree, setAdFree] = useState(false);
  const [purchaseBusy, setPurchaseBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    connected,
    availablePurchases,
    products,
    fetchProducts,
    requestPurchase,
    getAvailablePurchases,
    restorePurchases,
    finishTransaction,
    reconnect,
  } = useIAPSafe({
    onError: (iapError: { message: string }) => {
      setError(iapError.message);
    },
  });

  // Load settings on mount
  useEffect(() => {
    async function load() {
      try {
        const saved = await getKV("alert_minutes");
        if (saved) {
          const parsed = parseInt(saved, 10);
          if (ALERT_MINUTES_OPTIONS.includes(parsed as AlertMinutes)) {
            setAlertMinutes(parsed as AlertMinutes);
          }
        }

        const adFreeRaw = await getKV("ad_free_enabled");
        if (adFreeRaw === "1") {
          setAdFree(true);
        }

        // Check location permission
        const location = await getCurrentUserLocation();
        if (location) {
          setLocationGranted(true);
        }

        // Check notification permission
        const notif = await checkNotificationPermission();
        setNotificationsGranted(notif);
      } catch (err) {
        console.error("Failed to load settings:", err);
      }
    }

    load();
  }, []);

  // Initialize IAP
  useEffect(() => {
    if (isIAPUnavailable) {
      return;
    }

    if (!connected) {
      reconnect().catch(() => null);
      return;
    }

    fetchProducts({ skus: [REMOVE_ADS_PRODUCT_ID], type: "in-app" }).catch(
      () => null,
    );
    getAvailablePurchases().catch(() => null);
  }, [connected, fetchProducts, getAvailablePurchases, reconnect]);

  // Check for existing purchase
  useEffect(() => {
    if (isIAPUnavailable) {
      return;
    }

    const ownsRemoveAds = availablePurchases.some(
      (purchase) => purchase.productId === REMOVE_ADS_PRODUCT_ID,
    );
    if (ownsRemoveAds) {
      setAdFree(true);
      setKV("ad_free_enabled", "1").catch(() => null);
    }
  }, [availablePurchases]);

  async function changeAlertMinutes(minutes: AlertMinutes) {
    setAlertMinutes(minutes);
    try {
      await setKV("alert_minutes", minutes.toString());
    } catch (err) {
      setError("Failed to save notification lead time");
    }
  }

  async function enableLocation() {
    try {
      const granted = await requestLocationPermission();
      setLocationGranted(granted);
      if (granted) {
        const location = await getCurrentUserLocation();
        setError(null);
      } else {
        setError("Location permission denied");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to enable location",
      );
    }
  }

  async function enableNotifications() {
    try {
      const granted = await requestNotificationPermission();
      setNotificationsGranted(granted);
      if (!granted) {
        setError("Notification permission denied");
      } else {
        setError(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to enable notifications",
      );
    }
  }

  async function buyRemoveAds() {
    if (isIAPUnavailable) {
      setError(
        "In-app purchases are unavailable on this platform. Use an iOS or Android development/production build.",
      );
      return;
    }

    setPurchaseBusy(true);
    setError(null);

    try {
      const purchase = await requestPurchase({
        type: "in-app",
        request: {
          apple: { sku: REMOVE_ADS_PRODUCT_ID },
          google: { skus: [REMOVE_ADS_PRODUCT_ID] },
        },
      });

      if (purchase) {
        const normalized = Array.isArray(purchase) ? purchase : [purchase];
        for (const item of normalized) {
          await finishTransaction({ purchase: item, isConsumable: false });
        }
      }

      await getAvailablePurchases();
      setError("Purchase successful!");
    } catch (purchaseError) {
      setError(
        purchaseError instanceof Error
          ? purchaseError.message
          : "Purchase failed",
      );
    } finally {
      setPurchaseBusy(false);
    }
  }

  async function restore() {
    if (isIAPUnavailable) {
      setError(
        "Restore purchases are unavailable on this platform. Use an iOS or Android development/production build.",
      );
      return;
    }

    setPurchaseBusy(true);
    setError(null);

    try {
      await restorePurchases();
      await getAvailablePurchases();
      setError("Purchases restored!");
    } catch (restoreError) {
      setError(
        restoreError instanceof Error ? restoreError.message : "Restore failed",
      );
    } finally {
      setPurchaseBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text testID="settings-title" style={styles.title}>
        Settings
      </Text>

      {isWeb && (
        <View style={styles.webAlertCard}>
          <Text style={styles.webAlertTitle}>Web Build Alert</Text>
          <Text style={styles.webAlertText}>
            Purchases are available only on iOS or Android development/
            production builds.
          </Text>
        </View>
      )}

      {/* Notification Lead Time */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Notification Lead Time</Text>
        <Text style={styles.cardDescription}>
          Alert me this many minutes before a launch
        </Text>

        <View style={styles.optionsGrid}>
          {ALERT_MINUTES_OPTIONS.map((minutes) => (
            <Pressable
              key={minutes}
              style={[
                styles.option,
                alertMinutes === minutes && styles.optionSelected,
              ]}
              onPress={() => changeAlertMinutes(minutes as AlertMinutes)}
            >
              <Text
                style={[
                  styles.optionText,
                  alertMinutes === minutes && styles.optionTextSelected,
                ]}
              >
                {minutes} min
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Location */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Location</Text>
            <Text style={styles.cardDescription}>
              {locationGranted ? "✓ Enabled" : "Not enabled"}
            </Text>
          </View>
          <Pressable
            testID="settings-enable-location"
            style={styles.button}
            onPress={enableLocation}
          >
            <Text style={styles.buttonText}>
              {locationGranted ? "Update" : "Enable"}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Notifications */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Notifications</Text>
            <Text style={styles.cardDescription}>
              {notificationsGranted ? "✓ Enabled" : "Not enabled"}
            </Text>
          </View>
          <Pressable
            testID="settings-enable-notifications"
            style={styles.button}
            onPress={enableNotifications}
          >
            <Text style={styles.buttonText}>
              {notificationsGranted ? "Update" : "Enable"}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Remove Ads */}
      {!adFree && !isIAPUnavailable && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Remove Ads</Text>
          <Text style={styles.cardDescription}>
            Support the app and remove banner ads forever
          </Text>

          <Pressable
            style={styles.primaryButton}
            disabled={purchaseBusy}
            onPress={buyRemoveAds}
          >
            <Text style={styles.primaryButtonText}>
              {purchaseBusy ? "Processing..." : "Remove Ads Forever"}
            </Text>
          </Pressable>

          <Pressable
            style={styles.secondaryButton}
            disabled={purchaseBusy}
            onPress={restore}
          >
            <Text style={styles.secondaryButtonText}>Restore Purchase</Text>
          </Pressable>

          {products.length === 0 && (
            <Text style={styles.hint}>
              In-app purchases loading... This requires a production or
              development build (not Expo Go).
            </Text>
          )}
        </View>
      )}

      {!adFree && isExpoGo && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Remove Ads</Text>
          <Text style={styles.cardDescription}>
            In-app purchases are disabled in Expo Go. Use a development build to
            test purchases.
          </Text>
        </View>
      )}

      {adFree && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Ad-Free ✓</Text>
          <Text style={styles.cardDescription}>
            Thank you for supporting the app!
          </Text>
        </View>
      )}

      {/* Error/Status */}
      {!!error && (
        <Text
          style={[
            styles.statusText,
            error.includes("successful") || error.includes("restored")
              ? styles.statusSuccess
              : styles.statusError,
          ]}
        >
          {error}
        </Text>
      )}
    </ScrollView>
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
    paddingBottom: 60,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#f5fbff",
    marginBottom: 8,
  },
  card: {
    borderRadius: 12,
    borderColor: "#1d3956",
    borderWidth: 1,
    backgroundColor: "#081426",
    padding: 16,
    gap: 12,
  },
  webAlertCard: {
    borderRadius: 12,
    borderColor: "#e2a63b",
    borderWidth: 1,
    borderLeftWidth: 4,
    backgroundColor: "#2d2211",
    padding: 16,
    gap: 8,
  },
  webAlertTitle: {
    color: "#ffe3a6",
    fontSize: 16,
    fontWeight: "800",
  },
  webAlertText: {
    color: "#ffd089",
    fontSize: 13,
    lineHeight: 19,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    color: "#eef8ff",
    fontSize: 16,
    fontWeight: "700",
  },
  cardDescription: {
    color: "#8ca6bb",
    fontSize: 13,
    marginTop: 4,
  },
  button: {
    backgroundColor: "#17304f",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  buttonText: {
    color: "#7cd3ff",
    fontWeight: "600",
    fontSize: 13,
  },
  primaryButton: {
    backgroundColor: "#0f69a7",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 8,
  },
  primaryButtonText: {
    color: "#f5fbff",
    fontWeight: "700",
    fontSize: 15,
  },
  secondaryButton: {
    borderColor: "#50718c",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 8,
  },
  secondaryButtonText: {
    color: "#bcd4e8",
    fontWeight: "600",
    fontSize: 14,
  },
  optionsGrid: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  option: {
    backgroundColor: "#17304f",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#1d3956",
  },
  optionSelected: {
    backgroundColor: "#0f69a7",
    borderColor: "#7cd3ff",
  },
  optionText: {
    color: "#bcd4e8",
    fontWeight: "600",
    fontSize: 13,
  },
  optionTextSelected: {
    color: "#f5fbff",
  },
  hint: {
    color: "#8ca6bb",
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 8,
  },
  statusText: {
    fontWeight: "600",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    textAlign: "center",
  },
  statusError: {
    backgroundColor: "#4f2a2a",
    color: "#ffb7b7",
  },
  statusSuccess: {
    backgroundColor: "#125a3f",
    color: "#88ffcc",
  },
});
