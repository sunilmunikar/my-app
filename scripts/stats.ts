// `bun run stats`: the PRD's bet signal. For the 14 local days ending today it prints one row per day
// with each event type's count, then one summary line per type:
//   date        captured  old_opened
//   2026-10-30  0         0
//   ...
//   captured    total=<n> avg_per_day=<x.x> days_with_any=<d>/14
//   old_opened  total=<n> days_with_any=<d>/14
// It prints the same format with zeros when there is no data or no database yet, and never creates one.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { EVENT_TYPES, type EventType, countEventsByDay, openDb } from "../src/server/db";
import { localDate } from "../src/server/notes";

export const DAYS = 14;

// Each event type's column. Typed by EventType, so adding an event without a column fails to compile.
const COLUMNS: Record<EventType, { label: string; avg: boolean }> = {
  captured: { label: "captured", avg: true },
  old_note_opened: { label: "old_opened", avg: false },
};

/** Local midnight at the start of the window. Constructor arithmetic, so a DST change never skips a day. */
export function windowStart(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1));
}

/** The DAYS local dates ending with `now`'s, oldest first. */
export function lastDays(now: Date): string[] {
  const start = windowStart(now);
  return Array.from({ length: DAYS }, (_, i) =>
    localDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)),
  );
}

/** The report's lines, from per-day counts as `countEventsByDay` returns them. */
export function report(byDay: Map<string, Record<EventType, number>>, now: Date): string[] {
  const days = lastDays(now);
  const row = (first: string, cells: string[]) =>
    first.padEnd(12) + cells.map((c, i) => (i < cells.length - 1 ? c.padEnd(10) : c)).join("");
  const lines = [row("date", EVENT_TYPES.map((t) => COLUMNS[t].label))];
  for (const day of days) lines.push(row(day, EVENT_TYPES.map((t) => String(byDay.get(day)?.[t] ?? 0))));
  for (const type of EVENT_TYPES) {
    const counts = days.map((day) => byDay.get(day)?.[type] ?? 0);
    const total = counts.reduce((a, b) => a + b, 0);
    const avg = COLUMNS[type].avg ? ` avg_per_day=${(total / DAYS).toFixed(1)}` : "";
    const withAny = counts.filter((n) => n > 0).length;
    lines.push(`${COLUMNS[type].label.padEnd(12)}total=${total}${avg} days_with_any=${withAny}/${DAYS}`);
  }
  return lines;
}

if (import.meta.main) {
  const now = new Date();
  const path = join(process.env.DATA_DIR ?? "data", "app.db");
  let byDay = new Map<string, Record<EventType, number>>();
  if (existsSync(path)) {
    const db = openDb(path);
    byDay = countEventsByDay(db, windowStart(now));
    db.close();
  }
  console.log(report(byDay, now).join("\n"));
}
