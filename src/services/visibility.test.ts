import { describe, expect, it, jest } from "@jest/globals";

jest.mock("../config/constants", () => ({
  DEFAULT_MIN_ELEVATION_DEG: 8,
  DEFAULT_ROCKET_ALTITUDE_KM: 120,
}));

import { estimateVisibility, haversineDistanceKm } from "./visibility";

describe("haversineDistanceKm", () => {
  it("returns ~0 for identical points", () => {
    const point = { latitude: 28.5721, longitude: -80.648 };
    const distance = haversineDistanceKm(point, point);

    expect(distance).toBeCloseTo(0, 6);
  });

  it("returns a realistic distance between nearby Florida points", () => {
    const observer = { latitude: 28.5383, longitude: -81.3792 }; // Orlando
    const launchSite = { latitude: 28.5721, longitude: -80.648 }; // KSC
    const distance = haversineDistanceKm(observer, launchSite);

    expect(distance).toBeGreaterThan(70);
    expect(distance).toBeLessThan(90);
  });
});

describe("estimateVisibility", () => {
  it("returns missing-location reason when observer is absent", () => {
    const result = estimateVisibility(null, { latitude: 0, longitude: 0 });

    expect(result.visible).toBe(false);
    expect(result.reason).toBe("Location missing");
    expect(result.distanceKm).toBeNull();
  });

  it("marks very close launch sites as visible", () => {
    const observer = { latitude: 28.5721, longitude: -80.648 };
    const launchSite = { latitude: 28.5721, longitude: -80.648 };
    const result = estimateVisibility(observer, launchSite);

    expect(result.visible).toBe(true);
    expect(result.reason).toBe("Within estimated visibility range");
    expect(result.distanceKm).toBeCloseTo(0, 6);
    expect(result.maxVisibleDistanceKm).toBeGreaterThan(0);
  });

  it("marks extremely distant launch sites as not visible", () => {
    const observer = { latitude: 28.5721, longitude: -80.648 }; // Florida
    const launchSite = { latitude: 35.2472, longitude: -116.7933 }; // Mojave
    const result = estimateVisibility(observer, launchSite);

    expect(result.visible).toBe(false);
    expect(result.reason).toBe("Outside estimated visibility range");
    expect(result.distanceKm).not.toBeNull();
    expect(result.maxVisibleDistanceKm).not.toBeNull();
    expect(result.distanceKm as number).toBeGreaterThan(
      result.maxVisibleDistanceKm as number,
    );
  });
});
