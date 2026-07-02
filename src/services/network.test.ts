import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const fetchMock = jest.fn() as jest.Mock;
const addListenerMock = jest.fn() as jest.Mock;

jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: {
    fetch: fetchMock,
    addEventListener: addListenerMock,
  },
}));

import {
  getCurrentConnectivityStatus,
  subscribeConnectivityStatus,
} from "./network";

describe("network connectivity", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns offline when disconnected", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve({
        isConnected: false,
        isInternetReachable: true,
      }),
    );

    await expect(getCurrentConnectivityStatus()).resolves.toBe("offline");
  });

  it("returns offline when internet is unreachable", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve({
        isConnected: true,
        isInternetReachable: false,
      }),
    );

    await expect(getCurrentConnectivityStatus()).resolves.toBe("offline");
  });

  it("returns online when both connected and reachable", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve({
        isConnected: true,
        isInternetReachable: true,
      }),
    );

    await expect(getCurrentConnectivityStatus()).resolves.toBe("online");
  });

  it("returns degraded for unknown states", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve({
        isConnected: null,
        isInternetReachable: null,
      }),
    );

    await expect(getCurrentConnectivityStatus()).resolves.toBe("degraded");
  });

  it("maps listener updates and returns unsubscribe", () => {
    let callback:
      | ((state: {
          isConnected: boolean | null;
          isInternetReachable: boolean | null;
        }) => void)
      | undefined;
    const unsubscribe = jest.fn();
    addListenerMock.mockImplementation(((
      cb: (state: {
        isConnected: boolean | null;
        isInternetReachable: boolean | null;
      }) => void,
    ) => {
      callback = cb;
      return unsubscribe;
    }) as unknown as (...args: unknown[]) => unknown);

    const onChange = jest.fn();
    const stop = subscribeConnectivityStatus(onChange);

    callback?.({ isConnected: true, isInternetReachable: true });
    callback?.({ isConnected: false, isInternetReachable: true });
    callback?.({ isConnected: null, isInternetReachable: null });

    expect(onChange.mock.calls.map((call) => call[0])).toEqual([
      "online",
      "offline",
      "degraded",
    ]);

    stop();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
