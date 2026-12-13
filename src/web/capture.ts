// Sends one capture; every failure comes back as an error to show, never thrown
// (engineering.md: failures are never silent).

export type DailyNote = { date: string; text: string };

export const SAVE_FAILED = "Couldn't save. Your text is still here; try again.";

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export async function saveCapture(text: string, fetchFn: Fetch = fetch): Promise<{ note: DailyNote } | { error: string }> {
  try {
    const res = await fetchFn("/api/captures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (res.ok) return { note: (await res.json()) as DailyNote };
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    return { error: typeof body?.error === "string" ? body.error : SAVE_FAILED };
  } catch {
    return { error: SAVE_FAILED };
  }
}

/** Sends captures one at a time: while one is in flight, another call sends nothing and returns null. */
export function captureSaver(fetchFn: Fetch = fetch) {
  let inFlight = false;
  return async (text: string): Promise<{ note: DailyNote } | { error: string } | null> => {
    if (inFlight) return null;
    inFlight = true;
    try {
      return await saveCapture(text, fetchFn);
    } finally {
      inFlight = false;
    }
  };
}

/** The capture box: whether it is open, what is typed in it, and the error to show under it. */
export type CaptureBox = { open: boolean; draft: string; error: string | null };

/**
 * The box after a save of `sent`: a failed save keeps it open with the typed text and shows the error.
 * A successful save closes it, unless text was typed while the save was in flight; that text stays
 * in the open box, without the part that was saved.
 */
export function afterSave(box: CaptureBox, sent: string, result: { note: DailyNote } | { error: string }): CaptureBox {
  if ("error" in result) return { ...box, error: result.error };
  const rest = box.draft.startsWith(sent) ? box.draft.slice(sent.length).trimStart() : box.draft;
  if (rest.trim() === "") return { open: false, draft: "", error: null };
  return { open: true, draft: rest, error: null };
}
