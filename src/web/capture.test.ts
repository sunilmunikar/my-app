import { expect, test } from "bun:test";
import { afterSave, captureSaver, SAVE_FAILED, saveCapture } from "./capture";

const answering = (res: Response) => async () => res;

test("a saved capture returns the note the server sent", async () => {
  const note = { date: "2026-11-05", text: "# 2026-11-05\n\n- 09:00 hi\n" };
  expect(await saveCapture("hi", answering(Response.json(note)))).toEqual({ note });
});

test("the server's own error message is shown", async () => {
  const res = Response.json({ error: "Nothing to capture." }, { status: 400 });
  expect(await saveCapture("", answering(res))).toEqual({ error: "Nothing to capture." });
});

test("a server failure without a message shows the generic error", async () => {
  const res = new Response("Internal Server Error", { status: 500 });
  expect(await saveCapture("hi", answering(res))).toEqual({ error: SAVE_FAILED });
});

test("a request that never reaches the server shows the generic error, not a throw", async () => {
  const offline = async (): Promise<Response> => {
    throw new TypeError("fetch failed");
  };
  expect(await saveCapture("hi", offline)).toEqual({ error: SAVE_FAILED });
});

const typed = { open: true, draft: "half a thought", error: null };

test("a failed save keeps the box open with the typed text and shows the error", () => {
  expect(afterSave(typed, "half a thought", { error: SAVE_FAILED })).toEqual({ open: true, draft: "half a thought", error: SAVE_FAILED });
});

test("a successful save clears and closes the box", () => {
  const failed = { ...typed, error: SAVE_FAILED };
  expect(afterSave(failed, "half a thought", { note: { date: "2026-11-05", text: "" } })).toEqual({ open: false, draft: "", error: null });
});

const note = { date: "2026-11-05", text: "# 2026-11-05\n\n- 09:00 first thought\n" };

test("a second save while one is in flight sends nothing", async () => {
  let calls = 0;
  let release!: (r: Response) => void;
  const pending = () => {
    calls++;
    return new Promise<Response>((r) => (release = r));
  };
  const save = captureSaver(pending);
  const first = save("first thought");
  expect(await save("first thought")).toBeNull();
  expect(calls).toBe(1);
  release(Response.json(note));
  expect(await first).toEqual({ note });
});

test("after a save returns, the next one is sent", async () => {
  let calls = 0;
  const save = captureSaver(async () => {
    calls++;
    return Response.json(note);
  });
  await save("one");
  expect(await save("two")).toEqual({ note });
  expect(calls).toBe(2);
});

test("after a save fails, the next one is sent", async () => {
  let calls = 0;
  const save = captureSaver(async () => {
    calls++;
    throw new TypeError("fetch failed");
  });
  await save("one");
  expect(await save("one")).toEqual({ error: SAVE_FAILED });
  expect(calls).toBe(2);
});

test("text typed while a save was in flight stays in the box, without the saved part", () => {
  const box = { open: true, draft: "first thought more", error: null };
  expect(afterSave(box, "first thought", { note })).toEqual({ open: true, draft: "more", error: null });
});

test("a draft edited while a save was in flight is kept whole", () => {
  const box = { open: true, draft: "something else", error: null };
  expect(afterSave(box, "first", { note })).toEqual({ open: true, draft: "something else", error: null });
});

test("a failed save keeps text typed while it was in flight", () => {
  const box = { open: true, draft: "first thought more", error: null };
  expect(afterSave(box, "first thought", { error: SAVE_FAILED })).toEqual({
    open: true,
    draft: "first thought more",
    error: SAVE_FAILED,
  });
});
