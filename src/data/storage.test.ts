import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { Launch } from "../types/launch";

const execAsync = jest.fn(
  async (..._args: unknown[]) => undefined,
) as jest.Mock;
const withTransactionAsync = jest.fn(async (cb: () => Promise<void>) =>
  cb(),
) as jest.Mock;
const runAsync = jest.fn(async (..._args: unknown[]) => undefined) as jest.Mock;
const getAllAsync = jest.fn(
  async (..._args: unknown[]) =>
    [] as Array<{ payload_json: string; net_utc: string }>,
) as jest.Mock;
const getFirstAsync = jest.fn(
  async (..._args: unknown[]) => null as { value: string } | null,
) as jest.Mock;

const openDatabaseAsync = jest.fn(async () => ({
  execAsync,
  withTransactionAsync,
  runAsync,
  getAllAsync,
  getFirstAsync,
}));

jest.mock("expo-sqlite", () => ({
  openDatabaseAsync,
}));

import {
  getKV,
  initStorage,
  loadLaunches,
  saveLaunches,
  setKV,
} from "./storage";

const sampleLaunch: Launch = {
  id: "launch-1",
  name: "Starship",
  netUtc: "2030-01-01T00:00:00.000Z",
  providerName: "SpaceX",
  missionName: "Moon",
  padName: "Pad 39A",
  latitude: 28.608,
  longitude: -80.604,
};

describe("storage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("initializes launches and kv tables", async () => {
    await initStorage();

    expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
    expect(execAsync).toHaveBeenCalledTimes(1);
    const query = execAsync.mock.calls[0][0] as string;
    expect(query).toContain("CREATE TABLE IF NOT EXISTS launches");
    expect(query).toContain("CREATE TABLE IF NOT EXISTS kv");
  });

  it("saves launches in a transaction and replaces existing rows", async () => {
    await saveLaunches([sampleLaunch]);

    expect(withTransactionAsync).toHaveBeenCalledTimes(1);
    expect(execAsync).toHaveBeenCalledWith("DELETE FROM launches;");
    expect(runAsync).toHaveBeenCalledWith(
      "INSERT INTO launches (id, net_utc, payload_json) VALUES (?, ?, ?);",
      sampleLaunch.id,
      sampleLaunch.netUtc,
      JSON.stringify(sampleLaunch),
    );
  });

  it("loads launches sorted query and skips invalid JSON rows", async () => {
    getAllAsync.mockImplementationOnce(() =>
      Promise.resolve([
        {
          payload_json: JSON.stringify(sampleLaunch),
          net_utc: sampleLaunch.netUtc,
        },
        { payload_json: "not-json", net_utc: sampleLaunch.netUtc },
      ]),
    );

    const launches = await loadLaunches();

    expect(getAllAsync).toHaveBeenCalledWith(
      "SELECT payload_json, net_utc FROM launches ORDER BY datetime(net_utc) ASC;",
    );
    expect(launches).toEqual([sampleLaunch]);
  });

  it("sets kv values with upsert behavior", async () => {
    await setKV("last_sync_utc", "2026-01-01T00:00:00.000Z");

    expect(runAsync).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT(key) DO UPDATE"),
      "last_sync_utc",
      "2026-01-01T00:00:00.000Z",
    );
  });

  it("gets kv values and returns null when absent", async () => {
    getFirstAsync.mockImplementationOnce(() =>
      Promise.resolve({ value: "abc" }),
    );
    await expect(getKV("k")).resolves.toBe("abc");

    getFirstAsync.mockImplementationOnce(() => Promise.resolve(null));
    await expect(getKV("k")).resolves.toBeNull();
  });
});
