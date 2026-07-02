import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  type ConnectivityStatus,
  getCurrentConnectivityStatus,
  subscribeConnectivityStatus,
} from "../services/network";
import {
  getOfflineQueueSize,
  processOfflineAlertQueue,
} from "../services/offlineQueue";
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
  const [connectivityStatus, setConnectivityStatus] =
    useState<ConnectivityStatus>("degraded");
  const [offlineQueueSize, setOfflineQueueSize] = useState(0);
  const [queueProcessing, setQueueProcessing] = useState(false);
  const previousConnectivityRef = useRef<ConnectivityStatus>("degraded");
  const autoSyncRunningRef = useRef(false);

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
        const queued = await getOfflineQueueSize();

        if (!active) {
          return;
        }

        setLaunches(cachedLaunches);
        setLastSyncUtc(cachedSync);
        setOfflineQueueSize(queued);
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

  useEffect(() => {
    let active = true;

    getCurrentConnectivityStatus()
      .then((status) => {
        if (active) {
          setConnectivityStatus(status);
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

  const refreshLaunches = useCallback(async () => {
    if (connectivityStatus === "offline") {
      setError("Offline mode: showing saved launches. Reconnect to sync.");
      return;
    }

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
      const cachedLaunches = await loadLaunches().catch(() => [] as Launch[]);
      if (cachedLaunches.length > 0) {
        setLaunches(cachedLaunches);
      }

      setError(
        refreshError instanceof Error
          ? `${refreshError.message}. Showing saved launches.`
          : "Failed to refresh launches",
      );
    } finally {
      setRefreshing(false);
    }
  }, [connectivityStatus]);

  const refreshOfflineQueueSize = useCallback(async () => {
    const queued = await getOfflineQueueSize().catch(() => 0);
    setOfflineQueueSize(queued);
  }, []);

  const processQueuedAlerts = useCallback(async () => {
    if (queueProcessing) {
      return;
    }

    setQueueProcessing(true);
    try {
      const result = await processOfflineAlertQueue();
      setOfflineQueueSize(result.remaining);

      if (result.processed > 0 && result.remaining === 0) {
        setError(null);
      }
    } catch {
      const queued = await getOfflineQueueSize().catch(() => 0);
      setOfflineQueueSize(queued);
    } finally {
      setQueueProcessing(false);
    }
  }, [queueProcessing, setError]);

  useEffect(() => {
    const previous = previousConnectivityRef.current;
    previousConnectivityRef.current = connectivityStatus;

    const becameOnline =
      previous !== "online" && connectivityStatus === "online";

    if (!becameOnline || autoSyncRunningRef.current) {
      return;
    }

    autoSyncRunningRef.current = true;
    processQueuedAlerts()
      .then(() => refreshLaunches())
      .finally(() => {
        autoSyncRunningRef.current = false;
      });
  }, [connectivityStatus, processQueuedAlerts, refreshLaunches]);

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
    connectivityStatus,
    isOffline: connectivityStatus === "offline",
    offlineQueueSize,
    queueProcessing,
    userLocation,
    refreshLaunches,
    processQueuedAlerts,
    refreshOfflineQueueSize,
    updateUserLocation,
    setError,
  };
}
