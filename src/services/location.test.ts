import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const requestForegroundPermissionsAsync = jest.fn() as jest.Mock;
const getForegroundPermissionsAsync = jest.fn() as jest.Mock;
const getCurrentPositionAsync = jest.fn() as jest.Mock;

jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync,
  getForegroundPermissionsAsync,
  getCurrentPositionAsync,
  Accuracy: {
    Balanced: "balanced",
  },
}));

import { getCurrentUserLocation, requestLocationPermission } from "./location";

describe("location service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns permission grant state", async () => {
    requestForegroundPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: true }),
    );
    await expect(requestLocationPermission()).resolves.toBe(true);

    requestForegroundPermissionsAsync.mockImplementationOnce(() =>
      Promise.resolve({ granted: false }),
    );
    await expect(requestLocationPermission()).resolves.toBe(false);
  });

  it("returns null when foreground permission is denied", async () => {
    getForegroundPermissionsAsync.mockImplementation(() =>
      Promise.resolve({ granted: false }),
    );

    await expect(getCurrentUserLocation()).resolves.toBeNull();
    expect(getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it("returns lat/lon when permission is granted", async () => {
    getForegroundPermissionsAsync.mockImplementation(() =>
      Promise.resolve({ granted: true }),
    );
    getCurrentPositionAsync.mockImplementation(() =>
      Promise.resolve({
        coords: { latitude: 10.5, longitude: 20.6 },
      }),
    );

    await expect(getCurrentUserLocation()).resolves.toEqual({
      latitude: 10.5,
      longitude: 20.6,
    });
    expect(getCurrentPositionAsync).toHaveBeenCalledWith({
      accuracy: "balanced",
    });
  });
});
