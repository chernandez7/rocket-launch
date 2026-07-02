import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLaunches } from "../../src/hooks/useLaunches";
import {
  getCurrentUserLocation,
  requestLocationPermission,
} from "../../src/services/location";

function formatLaunchLocal(utc: string): string {
  const dt = new Date(utc);
  if (Number.isNaN(dt.getTime())) {
    return "Unknown time";
  }
  return dt.toLocaleString();
}

export default function NearbyTab() {
  const {
    launchesWithVisibility,
    loading,
    refreshing,
    refreshLaunches,
    updateUserLocation,
    setError,
  } = useLaunches();

  const [locationGranted, setLocationGranted] = useState(false);

  async function requestLocation() {
    try {
      const granted = await requestLocationPermission();
      if (!granted) {
        setError(
          "Location permission denied. Cannot show nearby launches without location access.",
        );
        setLocationGranted(false);
        return;
      }

      const location = await getCurrentUserLocation();
      if (location) {
        updateUserLocation(location);
        setLocationGranted(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get location");
    }
  }

  const visibleLaunches = launchesWithVisibility
    .filter((launch) => launch.visible)
    .sort((a, b) => {
      const distA = a.distanceKm ?? Infinity;
      const distB = b.distanceKm ?? Infinity;
      return distA - distB;
    });

  if (!locationGranted) {
    return (
      <View style={styles.screen}>
        <View style={styles.centerContent}>
          <Text style={styles.promptIcon}>📍</Text>
          <Text testID="nearby-location-required" style={styles.promptTitle}>
            Location Required
          </Text>
          <Text style={styles.promptText}>
            Enable location access to see SpaceX launches visible from your
            location.
          </Text>

          <Pressable
            testID="nearby-enable-location"
            style={styles.primaryButton}
            onPress={requestLocation}
          >
            <Text style={styles.buttonText}>Enable Location</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refreshLaunches} />
        }
      >
        <Text testID="nearby-visible-title" style={styles.title}>
          Visible Launches
        </Text>

        {loading ? (
          <ActivityIndicator color="#7cd3ff" size="large" />
        ) : (
          <View style={styles.list}>
            {visibleLaunches.map((launch) => (
              <View key={launch.id} style={styles.launchCard}>
                <Text style={styles.launchName}>{launch.name}</Text>
                <Text style={styles.launchMeta}>
                  {formatLaunchLocal(launch.netUtc)}
                </Text>
                <Text style={styles.launchMeta}>
                  {launch.padName ?? "Unknown pad"}
                </Text>
                {launch.distanceKm !== null && (
                  <Text style={styles.distance}>
                    📏 {Math.round(launch.distanceKm)} km away
                  </Text>
                )}
              </View>
            ))}

            {visibleLaunches.length === 0 && (
              <Text style={styles.emptyState}>
                No SpaceX launches visible from your location in the next 14
                days.
                {launchesWithVisibility.length > 0 && (
                  <Text style={styles.emptyStateHint}>
                    {"\n"}Try checking back soon or visiting a different
                    location!
                  </Text>
                )}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#040b14",
  },
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  promptIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  promptTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#f5fbff",
    marginBottom: 8,
    textAlign: "center",
  },
  promptText: {
    fontSize: 14,
    color: "#9bb3c8",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: "#0f69a7",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: {
    color: "#eef8ff",
    fontWeight: "700",
    fontSize: 15,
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
  distance: {
    color: "#7cd3ff",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },
  emptyState: {
    color: "#9bb3c8",
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: 40,
    lineHeight: 20,
  },
  emptyStateHint: {
    color: "#8ca6bb",
    fontSize: 12,
  },
});
