import { useEffect, useState } from "react";
import { afterSave, type CaptureBox, captureSaver, type DailyNote } from "./capture";
import { isCaptureKey } from "./captureKey";

// One saver for the page, outside the component, so re-renders never make a second in-flight flag.
const sendCapture = captureSaver();

// The home screen: today's daily note, and a one-line capture box opened with `n`.
export function App() {
  const [note, setNote] = useState<DailyNote | null>(null);
  const [box, setBox] = useState<CaptureBox>({ open: false, draft: "", error: null });

  useEffect(() => {
    fetch("/api/notes/today")
      .then((res) => res.json())
      .then(setNote);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isCaptureKey(e)) return;
      e.preventDefault(); // so the `n` is not typed into the box
      setBox((b) => ({ ...b, open: true }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function save() {
    const sent = box.draft;
    const result = await sendCapture(sent);
    if (result === null) return; // a save is already in flight
    if ("note" in result) setNote(result.note);
    setBox((b) => afterSave(b, sent, result));
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      {box.open && (
        <input
          type="text"
          autoFocus
          aria-label="Capture"
          value={box.draft}
          onChange={(e) => setBox({ ...box, draft: e.target.value, error: null })}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setBox({ ...box, open: false });
          }}
          style={{ width: "100%", boxSizing: "border-box", fontSize: "1rem", padding: "0.5rem" }}
        />
      )}
      {box.open && box.error && (
        <p role="alert" style={{ color: "#b00020", margin: "0.25rem 0 0" }}>
          {box.error}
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
