// A zone far from UTC (+14), so a slip from local to UTC date or time fails these tests.
process.env.TZ = "Pacific/Kiritimati";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendCapture, readDailyNote } from "./notes";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "notes-test-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const at = (h: number, m: number) => new Date(2026, 10, 5, h, m); // local time, 5 Nov 2026

test("captures append to the local day's file, one line each", () => {
  appendCapture(dir, "first", at(9, 4));
  const note = appendCapture(dir, "second", at(23, 59));
  const expected = "# 2026-11-05\n\n- 09:04 first\n- 23:59 second\n";
  expect(readFileSync(join(dir, "2026-11-05.md"), "utf8")).toBe(expected);
  expect(note).toEqual({ date: "2026-11-05", text: expected });
  expect(note).toEqual(readDailyNote(dir, at(12, 0)));
});

test("reading a day with no note returns empty text and creates no file", () => {
  expect(readDailyNote(dir, at(9, 0))).toEqual({ date: "2026-11-05", text: "" });
  expect(existsSync(join(dir, "2026-11-05.md"))).toBe(false);
});

test("a capture with line breaks is written as one line", () => {
  appendCapture(dir, "one\ntwo\r\nthree", at(9, 0));
  expect(readFileSync(join(dir, "2026-11-05.md"), "utf8")).toBe("# 2026-11-05\n\n- 09:00 one two three\n");
});

test("an empty or whitespace-only capture writes nothing", () => {
  expect(appendCapture(dir, "", at(9, 0))).toBeNull();
  expect(appendCapture(dir, "   \n\t ", at(9, 0))).toBeNull();
  expect(existsSync(join(dir, "2026-11-05.md"))).toBe(false);
});

test("a capture is written without surrounding whitespace", () => {
  appendCapture(dir, "  hi \n", at(9, 0));
  expect(readFileSync(join(dir, "2026-11-05.md"), "utf8")).toBe("# 2026-11-05\n\n- 09:00 hi\n");
});
