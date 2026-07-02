import {
  LAUNCH_LOOKAHEAD_DAYS,
  SPACEDEVS_BASE_URL,
  SPACEX_PROVIDER_NAME,
} from "../config/constants";
import type { Launch } from "../types/launch";

type SpaceDevsLaunch = {
  id: string;
  name: string;
  net: string;
  launch_service_provider?: { name?: string | null } | null;
  mission?: { name?: string | null } | null;
  pad?: {
    name?: string | null;
    latitude?: string | number | null;
    longitude?: string | number | null;
  } | null;
};

type SpaceDevsResponse = {
  results?: SpaceDevsLaunch[];
};

const toNum = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const isUpcoming = (netUtc: string): boolean => {
  const netTs = Date.parse(netUtc);
  if (!Number.isFinite(netTs)) {
    return false;
  }
  const now = Date.now();
  const maxTs = now + LAUNCH_LOOKAHEAD_DAYS * 24 * 60 * 60 * 1000;
  return netTs > now && netTs <= maxTs;
};

const normalize = (row: SpaceDevsLaunch): Launch => ({
  id: row.id,
  name: row.name,
  netUtc: row.net,
  providerName: row.launch_service_provider?.name ?? "Unknown",
  missionName: row.mission?.name ?? null,
  padName: row.pad?.name ?? null,
  latitude: toNum(row.pad?.latitude),
  longitude: toNum(row.pad?.longitude),
});

export async function fetchUpcomingLaunches(
  signal?: AbortSignal,
): Promise<Launch[]> {
  const params = new URLSearchParams({
    limit: "100",
    ordering: "net",
  });

  const response = await fetch(
    `${SPACEDEVS_BASE_URL}/launch/upcoming/?${params.toString()}`,
    {
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(`Launch API failed with ${response.status}`);
  }

  const json = (await response.json()) as SpaceDevsResponse;
  const rows = json.results ?? [];

  return rows
    .map(normalize)
    .filter((launch) => isUpcoming(launch.netUtc))
    .sort((a, b) => Date.parse(a.netUtc) - Date.parse(b.netUtc));
}

// Legacy export for backward compatibility
export const fetchUpcomingSpaceXLaunches = fetchUpcomingLaunches;
