import * as SQLite from "expo-sqlite";
import type { Launch } from "../types/launch";

const DB_NAME = "rocketwindow.db";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME);
  }
  return dbPromise;
}

export async function initStorage() {
  const db = await getDb();

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS launches (
      id TEXT PRIMARY KEY NOT NULL,
      net_utc TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);
}

export async function saveLaunches(launches: Launch[]) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.execAsync("DELETE FROM launches;");
    for (const launch of launches) {
      await db.runAsync(
        "INSERT INTO launches (id, net_utc, payload_json) VALUES (?, ?, ?);",
        launch.id,
        launch.netUtc,
        JSON.stringify(launch),
      );
    }
  });
}

export async function loadLaunches(): Promise<Launch[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ payload_json: string; net_utc: string }>(
    "SELECT payload_json, net_utc FROM launches ORDER BY datetime(net_utc) ASC;",
  );

  return rows
    .map((row) => {
      try {
        return JSON.parse(row.payload_json) as Launch;
      } catch {
        return null;
      }
    })
    .filter((row): row is Launch => row !== null);
}

export async function setKV(key: string, value: string) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO kv (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
    key,
    value,
  );
}

export async function getKV(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM kv WHERE key = ?;",
    key,
  );
  return row?.value ?? null;
}
