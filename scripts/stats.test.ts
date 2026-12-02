// A zone far from UTC (+14), so a slip from local to UTC date fails these tests.
process.env.TZ = "Pacific/Kiritimati";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { countEventsByDay, openDb, recordEvent } from "../src/server/db";
import { report, windowStart } from "./stats";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "stats-test-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const now = new Date(2026, 10, 12, 15, 0); // local time, 12 Nov 2026

test("with no events it prints 14 zero rows and zero totals", () => {
  const lines = report(new Map(), now);
  expect(lines).toHaveLength(17);
  expect(lines[0]).toBe("date        captured  old_opened");
  expect(lines[1]).toBe("2026-10-30  0         0");
  expect(lines[14]).toBe("2026-11-12  0         0");
  expect(lines[15]).toBe("captured    total=0 avg_per_day=0.0 days_with_any=0/14");
  expect(lines[16]).toBe("old_opened  total=0 days_with_any=0/14");
});

test("events are counted on their local day across the window", () => {
  const db = openDb(join(dir, "app.db"));
  recordEvent(db, "captured", new Date(2026, 10, 12, 9, 0));
  recordEvent(db, "captured", new Date(2026, 10, 12, 14, 0));
  recordEvent(db, "captured", new Date(2026, 10, 9, 0, 30)); // UTC date is 8 Nov
  recordEvent(db, "old_note_opened", new Date(2026, 10, 11, 12, 0));
  recordEvent(db, "captured", new Date(2026, 9, 29, 23, 59)); // the day before the window
  const lines = report(countEventsByDay(db, windowStart(now)), now);
  db.close();

  expect(lines).toHaveLength(17);
  expect(lines[1]).toBe("2026-10-30  0         0");
  expect(lines[10]).toBe("2026-11-08  0         0");
  expect(lines[11]).toBe("2026-11-09  1         0");
  expect(lines[13]).toBe("2026-11-11  0         1");
  expect(lines[14]).toBe("2026-11-12  2         0");
  expect(lines[15]).toBe("captured    total=3 avg_per_day=0.2 days_with_any=2/14");
  expect(lines[16]).toBe("old_opened  total=1 days_with_any=1/14");
});

test("bun run stats prints the same format with no database at all", () => {
  const p = Bun.spawnSync(["bun", "scripts/stats.ts"], { env: { ...process.env, DATA_DIR: dir }, stdout: "pipe" });
  const lines = p.stdout.toString().trimEnd().split(/\r?\n/);
  expect(p.exitCode).toBe(0);
  expect(lines).toHaveLength(17);
  expect(lines[0]).toBe("date        captured  old_opened");
  expect(lines[15]).toBe("captured    total=0 avg_per_day=0.0 days_with_any=0/14");
  expect(lines[16]).toBe("old_opened  total=0 days_with_any=0/14");
  expect(existsSync(join(dir, "app.db"))).toBe(false);
});
