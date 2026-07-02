import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchUpcomingSpaceXLaunches } from "../data/launchApi";
import {
  getKV,
  initStorage,
  loadLaunches,
  saveLaunches,
  setKV,
} from "../data/storage";
import {
  getCurrentUserLocation,
  type UserLocation,
} from "../services/location";
import { estimateVisibility } from "../services/visibility";
import type { Launch } from "../types/launch";

export type LaunchWithVisibility = Launch & {
  visibilityReason: string;
  distanceKm: number | null;
  visible: boolean;
};

function launchSiteFor(launch: Launch): UserLocation | null {
  if (launch.latitude === null || launch.longitude === null) {
    return null;
  }

  return {
    latitude: launch.latitude,
    longitude: launch.longitude,
  };
}

export function useLaunches() {
  const [launches, setLaunches] = useState<Launch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncUtc, setLastSyncUtc] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);

  const launchesWithVisibility: LaunchWithVisibility[] = useMemo(
    () =>
      launches.map((launch) => {
        const visibility = estimateVisibility(
          userLocation,
          launchSiteFor(launch),
        );
        return {
          ...launch,
          visibilityReason: visibility.reason,
          visible: visibility.visible,
          distanceKm: visibility.distanceKm,
        };
      }),
    [launches, userLocation],
  );

  // Bootstrap: load cached launches and sync time
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        await initStorage();

        const [cachedLaunches, cachedSync] = await Promise.all([
          loadLaunches(),
          getKV("last_sync_utc"),
        ]);

        if (!active) {
          return;
        }

        setLaunches(cachedLaunches);
        setLastSyncUtc(cachedSync);
      } catch (bootstrapError) {
        if (active) {
          setError(
            bootstrapError instanceof Error
              ? bootstrapError.message
              : "Bootstrap failed",
          );
        }
      }
    }

    bootstrap().finally(() => {
      if (active) {
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const refreshLaunches = useCallback(async () => {
    setRefreshing(true);
    setError(null);

    try {
      const freshLaunches = await fetchUpcomingSpaceXLaunches();
      const sync = new Date().toISOString();

      await Promise.all([
        saveLaunches(freshLaunches),
        setKV("last_sync_utc", sync),
      ]);

      setLaunches(freshLaunches);
      setLastSyncUtc(sync);
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "Failed to refresh launches",
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  const updateUserLocation = useCallback((location: UserLocation | null) => {
    setUserLocation(location);
  }, []);

  return {
    launches,
    launchesWithVisibility,
    loading,
    refreshing,
    error,
    lastSyncUtc,
    userLocation,
    refreshLaunches,
    updateUserLocation,
    setError,
  };
}
