import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { localDate } from "./notes";

// Every event the app records, named once. The server writes them and `bun run stats` reads them,
// so both import this list instead of typing the strings.
export const EVENT_TYPES = ["captured", "old_note_opened"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

// One SQLite file holds the app's data. Tables are created here, and schema changes
// are additive: add a table or a column, never drop or rename one.
export function openDb(path: string): Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true });
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    at TEXT NOT NULL
  );`);
  return db;
}

export function recordEvent(db: Database, type: EventType, at = new Date()): void {
  db.query("INSERT INTO events (type, at) VALUES (?, ?)").run(type, at.toISOString());
}

/**
 * Events recorded at or after `since`, counted per local day (`YYYY-MM-DD`) and type. Days come from
 * the same `localDate` the daily notes use, so "a day" means one thing everywhere. Days with no events
 * are absent; a day that is present has every type, with 0 for types not seen.
 */
export function countEventsByDay(db: Database, since: Date): Map<string, Record<EventType, number>> {
  const byDay = new Map<string, Record<EventType, number>>();
  const rows = db.query("SELECT type, at FROM events WHERE at >= ?").all(since.toISOString()) as { type: string; at: string }[];
  for (const row of rows) {
    if (!(EVENT_TYPES as readonly string[]).includes(row.type)) continue;
    const day = localDate(new Date(row.at));
    let counts = byDay.get(day);
    if (!counts) {
      counts = Object.fromEntries(EVENT_TYPES.map((t) => [t, 0])) as Record<EventType, number>;
      byDay.set(day, counts);
    }
    counts[row.type as EventType] += 1;
  }
  return byDay;
}
