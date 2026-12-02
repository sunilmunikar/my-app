import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The only code that touches the notes folder. Notes are markdown files and the source of truth:
// this module only creates a file or appends to one, never rewrites or deletes.

export type DailyNote = { date: string; text: string };

const pad = (n: number) => String(n).padStart(2, "0");

/** The local date as YYYY-MM-DD (never toISOString, which is UTC). */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The local time as HH:MM. */
export function localTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function dailyNotePath(notesDir: string, date: string): string {
  return join(notesDir, `${date}.md`);
}

/** Today's daily note; empty text when it does not exist yet. Reading never creates a file. */
export function readDailyNote(notesDir: string, now = new Date()): DailyNote {
  const date = localDate(now);
  const path = dailyNotePath(notesDir, date);
  return { date, text: existsSync(path) ? readFileSync(path, "utf8") : "" };
}

/**
 * Appends one capture line, `- HH:MM <text>`, to today's daily note, creating it if needed.
 * Returns null when the text is empty after normalizing: nothing is written.
 */
export function appendCapture(notesDir: string, text: string, now = new Date()): DailyNote | null {
  const line = text.replace(/\s*[\r\n]+\s*/g, " ").trim(); // one capture is one line
  if (line === "") return null;
  const date = localDate(now);
  const path = dailyNotePath(notesDir, date);
  mkdirSync(notesDir, { recursive: true });
  try {
    writeFileSync(path, `# ${date}\n\n`, { flag: "wx" }); // wx: create only, never overwrite
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  appendFileSync(path, `- ${localTime(now)} ${line}\n`);
  return readDailyNote(notesDir, now);
}
