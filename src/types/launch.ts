export type Launch = {
  id: string;
  name: string;
  netUtc: string;
  providerName: string;
  missionName: string | null;
  padName: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type VisibilityResult = {
  visible: boolean;
  distanceKm: number | null;
  maxVisibleDistanceKm: number | null;
  confidence: number;
  reason: string;
};
