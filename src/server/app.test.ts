import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Database } from "bun:sqlite";
import { createApp } from "./app";
import { openDb, recordEvent } from "./db";
import { localDate } from "./notes";

let dir: string;
let db: Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "app-test-"));
  db = openDb(join(dir, "app.db"));
});

afterEach(() => {
  db.close(); // close before deleting: Windows refuses to delete an open file
  rmSync(dir, { recursive: true, force: true });
});

const app = () => createApp(db, join(dir, "notes"));
const capture = (text: string) =>
  app().request("/api/captures", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

test("health answers ok", async () => {
  const res = await app().request("/health");
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("ok");
});

test("events are counted by type, with zeros for types not seen", async () => {
  expect(await (await app().request("/api/events/count")).json()).toEqual({ captured: 0 });
  recordEvent(db, "captured");
  recordEvent(db, "captured");
  expect(await (await app().request("/api/events/count")).json()).toEqual({ captured: 2 });
});

test("a capture returns today's note including it", async () => {
  const res = await capture("buy milk");
  expect(res.status).toBe(200);
  const note = (await res.json()) as { date: string; text: string };
  expect(note.date).toBe(localDate(new Date()));
  expect(note.text).toContain(" buy milk\n");
});

test("captures survive a restart and each records a captured event", async () => {
  await capture("first thought");
  await capture("second thought");
  db.close();
  db = openDb(join(dir, "app.db")); // a fresh app over the same DATA_DIR

  const note = (await (await app().request("/api/notes/today")).json()) as { text: string };
  expect(note.text).toContain("first thought");
  expect(note.text).toContain("second thought");
  expect(await (await app().request("/api/events/count")).json()).toEqual({ captured: 2 });
});

test("stats prints the same format with no database at all", () => {
  const empty = mkdtempSync(join(tmpdir(), "stats-test-"));
  try {
    const p = Bun.spawnSync(["bun", "scripts/stats.ts"], { env: { ...process.env, DATA_DIR: empty }, stdout: "pipe" });
    expect(p.stdout.toString().trim()).toBe("captured 0");
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

test("an empty capture is refused and records no event", async () => {
  for (const text of ["", "  \n "]) {
    const res = await capture(text);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Nothing to capture." });
  }
  expect(await (await app().request("/api/events/count")).json()).toEqual({ captured: 0 });
  expect(((await (await app().request("/api/notes/today")).json()) as { text: string }).text).toBe("");
});

test("a capture that cannot be written fails and records no event", async () => {
  writeFileSync(join(dir, "notes"), ""); // a file where the notes folder should be
  const res = await capture("lost?");
  expect(res.status).toBe(500);
  expect(await (await app().request("/api/events/count")).json()).toEqual({ captured: 0 });
});
