import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../config/constants", () => ({
  LAUNCH_LOOKAHEAD_DAYS: 14,
  SPACEDEVS_BASE_URL: "https://ll.thespacedevs.com/2.2.0",
  SPACEX_PROVIDER_NAME: "SpaceX",
}));

import { fetchUpcomingLaunches } from "./launchApi";

function makeResponse(ok: boolean, payload: unknown, status = 200): Response {
  return {
    ok,
    status,
    json: async () => payload,
  } as Response;
}

describe("fetchUpcomingLaunches", () => {
  const fetchMock = jest.fn() as jest.Mock;

  beforeEach(() => {
    jest.resetAllMocks();
    (globalThis as { fetch: unknown }).fetch = fetchMock;
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  });

  it("builds the expected endpoint and sorts upcoming launches", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        makeResponse(true, {
          results: [
            {
              id: "2",
              name: "Later Launch",
              net: "2026-01-03T00:00:00.000Z",
              launch_service_provider: { name: "SpaceX" },
              mission: { name: "Mission B" },
              pad: { name: "Pad B", latitude: "28.5", longitude: "-80.5" },
            },
            {
              id: "1",
              name: "Soon Launch",
              net: "2026-01-02T00:00:00.000Z",
              launch_service_provider: { name: "SpaceX" },
              mission: { name: "Mission A" },
              pad: { name: "Pad A", latitude: "28.4", longitude: "-80.6" },
            },
          ],
        }),
      ),
    );

    const launches = await fetchUpcomingLaunches();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=100&ordering=net",
      { signal: undefined },
    );
    expect(launches.map((launch) => launch.id)).toEqual(["1", "2"]);
    expect(launches[0]).toMatchObject({
      missionName: "Mission A",
      padName: "Pad A",
      latitude: 28.4,
      longitude: -80.6,
    });
  });

  it("filters launches outside lookahead or invalid NET values", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        makeResponse(true, {
          results: [
            {
              id: "past",
              name: "Past",
              net: "2025-12-31T23:59:00.000Z",
            },
            {
              id: "far",
              name: "Far",
              net: "2026-02-20T00:00:00.000Z",
            },
            {
              id: "bad",
              name: "Bad",
              net: "not-a-date",
            },
            {
              id: "valid",
              name: "Valid",
              net: "2026-01-05T12:00:00.000Z",
            },
          ],
        }),
      ),
    );

    const launches = await fetchUpcomingLaunches();

    expect(launches).toHaveLength(1);
    expect(launches[0].id).toBe("valid");
  });

  it("defaults missing fields and normalizes invalid coordinates to null", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        makeResponse(true, {
          results: [
            {
              id: "defaults",
              name: "Defaults",
              net: "2026-01-04T00:00:00.000Z",
              launch_service_provider: null,
              mission: null,
              pad: {
                name: null,
                latitude: "not-a-num",
                longitude: undefined,
              },
            },
          ],
        }),
      ),
    );

    const launches = await fetchUpcomingLaunches();

    expect(launches[0]).toMatchObject({
      providerName: "Unknown",
      missionName: null,
      padName: null,
      latitude: null,
      longitude: null,
    });
  });

  it("throws a clear error for non-ok HTTP responses", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(makeResponse(false, { results: [] }, 503)),
    );

    await expect(fetchUpcomingLaunches()).rejects.toThrow(
      "Launch API failed with 503",
    );
  });

  it("handles missing results key", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(makeResponse(true, {})));

    const launches = await fetchUpcomingLaunches();
    expect(launches).toEqual([]);
  });
});
