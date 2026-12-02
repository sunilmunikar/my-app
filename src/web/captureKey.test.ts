import { expect, test } from "bun:test";
import { isCaptureKey } from "./captureKey";

const key = (k: string, target: object | null = { tagName: "BODY" }, mods = {}) =>
  isCaptureKey({ key: k, ctrlKey: false, metaKey: false, altKey: false, target: target as EventTarget | null, ...mods });

test("a plain n with no text field focused opens capture", () => {
  expect(key("n")).toBe(true);
  expect(key("n", null)).toBe(true);
});

test("n never fires while a text field has focus", () => {
  expect(key("n", { tagName: "INPUT" })).toBe(false);
  expect(key("n", { tagName: "TEXTAREA" })).toBe(false);
  expect(key("n", { tagName: "SELECT" })).toBe(false);
  expect(key("n", { tagName: "DIV", isContentEditable: true })).toBe(false);
});

test("modified or shifted n does not open capture", () => {
  expect(key("n", undefined, { ctrlKey: true })).toBe(false);
  expect(key("n", undefined, { metaKey: true })).toBe(false);
  expect(key("n", undefined, { altKey: true })).toBe(false);
  expect(key("N")).toBe(false);
});
