import {
  DEFAULT_MIN_ELEVATION_DEG,
  DEFAULT_ROCKET_ALTITUDE_KM,
} from "../config/constants";
import type { VisibilityResult } from "../types/launch";

type Point = {
  latitude: number;
  longitude: number;
};

const EARTH_RADIUS_KM = 6371;

const toRadians = (value: number) => (value * Math.PI) / 180;

export function haversineDistanceKm(a: Point, b: Point): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);

  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const term =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);

  const arc = 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
  return EARTH_RADIUS_KM * arc;
}

export function estimateVisibility(
  observer: Point | null,
  launchSite: Point | null,
  minElevationDeg = DEFAULT_MIN_ELEVATION_DEG,
  rocketAltitudeKm = DEFAULT_ROCKET_ALTITUDE_KM,
): VisibilityResult {
  if (!observer) {
    return {
      visible: false,
      distanceKm: null,
      maxVisibleDistanceKm: null,
      confidence: 0,
      reason: "Location missing",
    };
  }

  if (!launchSite) {
    return {
      visible: false,
      distanceKm: null,
      maxVisibleDistanceKm: null,
      confidence: 0,
      reason: "Launch pad coordinates unavailable",
    };
  }

  const minElevationRad = toRadians(minElevationDeg);
  const maxVisibleDistanceKm = rocketAltitudeKm / Math.tan(minElevationRad);
  const distanceKm = haversineDistanceKm(observer, launchSite);
  const visible = distanceKm <= maxVisibleDistanceKm;

  const confidence = visible
    ? Math.max(0.25, 1 - distanceKm / Math.max(maxVisibleDistanceKm, 1))
    : Math.max(0, 0.25 - (distanceKm - maxVisibleDistanceKm) / 1000);

  return {
    visible,
    distanceKm,
    maxVisibleDistanceKm,
    confidence,
    reason: visible
      ? "Within estimated visibility range"
      : "Outside estimated visibility range",
  };
}
