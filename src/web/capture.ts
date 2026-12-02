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

/** The capture box: whether it is open, what is typed in it, and the error to show under it. */
export type CaptureBox = { open: boolean; draft: string; error: string | null };

/** The box after a save: a failed save keeps it open with the typed text and shows the error. */
export function afterSave(box: CaptureBox, result: { note: DailyNote } | { error: string }): CaptureBox {
  if ("error" in result) return { ...box, error: result.error };
  return { open: false, draft: "", error: null };
}
