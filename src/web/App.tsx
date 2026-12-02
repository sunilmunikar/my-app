import { useEffect, useState } from "react";
import { type DailyNote, saveCapture } from "./capture";
import { isCaptureKey } from "./captureKey";

// The home screen: today's daily note, and a one-line capture box opened with `n`.
export function App() {
  const [note, setNote] = useState<DailyNote | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/notes/today")
      .then((res) => res.json())
      .then(setNote);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isCaptureKey(e)) return;
      e.preventDefault(); // so the `n` is not typed into the box
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function save() {
    const result = await saveCapture(draft);
    if ("error" in result) {
      setError(result.error); // the box stays open with the draft in it
      return;
    }
    setNote(result.note);
    setDraft("");
    setError(null);
    setOpen(false);
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      {open && (
        <input
          type="text"
          autoFocus
          aria-label="Capture"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setOpen(false);
          }}
          style={{ width: "100%", boxSizing: "border-box", fontSize: "1rem", padding: "0.5rem" }}
        />
      )}
      {open && error && (
        <p role="alert" style={{ color: "#b00020", margin: "0.25rem 0 0" }}>
          {error}
        </p>
      )}
      {note && (
        <>
          <h1>{note.date}</h1>
          {note.text ? (
            <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{note.text}</pre>
          ) : (
            <p>Press n to capture.</p>
          )}
        </>
      )}
    </main>
  );
}
