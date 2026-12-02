import { Hono } from "hono";
import type { Database } from "bun:sqlite";
import { countEvents, recordEvent } from "./db";
import { appendCapture, readDailyNote } from "./notes";

// The API. Every route the UI calls lives under /api. /health answers once the app can serve.
export function createApp(db: Database, notesDir: string): Hono {
  const app = new Hono();
  app.get("/health", (c) => c.text("ok"));
  app.get("/api/events/count", (c) => c.json(countEvents(db)));
  app.get("/api/notes/today", (c) => c.json(readDailyNote(notesDir)));
  app.post("/api/captures", async (c) => {
    const { text } = await c.req.json<{ text: string }>();
    const note = appendCapture(notesDir, text);
    // The note is saved: a failed event write is logged, not reported, so a retry never duplicates it.
    try {
      recordEvent(db, "captured");
    } catch (e) {
      console.error("captured event not recorded:", e);
    }
    return c.json(note);
  });
  return app;
}
