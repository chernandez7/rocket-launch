import { describe, expect, it, jest } from "@jest/globals";

describe("useIAPSafe", () => {
  it("returns stub in Expo Go", async () => {
    jest.resetModules();
    jest.doMock("expo-constants", () => ({
      __esModule: true,
      default: { appOwnership: "expo" },
    }));

    const mod = await import("./useIAPSafe");
    const state = mod.useIAPSafe();

    expect(state.connected).toBe(false);
    await expect(state.reconnect()).resolves.toBe(false);
    await expect(state.requestPurchase({})).resolves.toBeNull();
  });

  it("uses expo-iap hook when available outside Expo Go", async () => {
    jest.resetModules();
    const useIAPMock = jest.fn(() => ({
      connected: true,
      products: [{ id: "p1" }],
      availablePurchases: [],
      fetchProducts: async () => {},
      requestPurchase: async () => ({}),
      getAvailablePurchases: async () => {},
      restorePurchases: async () => {},
      finishTransaction: async () => {},
      reconnect: async () => true,
    }));

    jest.doMock("expo-constants", () => ({
      __esModule: true,
      default: { appOwnership: "standalone" },
    }));
    jest.doMock("expo-iap", () => ({
      useIAP: useIAPMock,
    }));

    const mod = await import("./useIAPSafe");
    const opts = { onError: jest.fn() };
    const state = mod.useIAPSafe(opts);

    expect(useIAPMock).toHaveBeenCalled();
    expect(state.connected).toBe(true);
    expect(state.products).toEqual([{ id: "p1" }]);
  });

  it("falls back to stub when expo-iap throws", async () => {
    jest.resetModules();
    jest.doMock("expo-constants", () => ({
      __esModule: true,
      default: { appOwnership: "standalone" },
    }));
    jest.doMock("expo-iap", () => {
      throw new Error("native module missing");
    });

    const mod = await import("./useIAPSafe");
    const state = mod.useIAPSafe();

    expect(state.connected).toBe(false);
    await expect(state.restorePurchases()).resolves.toBeUndefined();
  });
});
