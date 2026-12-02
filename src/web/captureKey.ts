// The capture key: a plain `n`, never while a text field has focus (engineering.md, UI).
export function isCaptureKey(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
}): boolean {
  if (e.key !== "n" || e.ctrlKey || e.metaKey || e.altKey) return false;
  const t = e.target as { tagName?: string; isContentEditable?: boolean } | null;
  if (!t) return true;
  return !t.isContentEditable && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName ?? "");
}
