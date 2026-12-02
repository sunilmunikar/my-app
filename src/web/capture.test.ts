import { expect, test } from "bun:test";
import { SAVE_FAILED, saveCapture } from "./capture";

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
