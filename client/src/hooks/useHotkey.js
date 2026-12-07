import { useEffect, useRef } from "react";

// "alt+g", "ctrl+shift+s", "f3": modifiers must match exactly, key is case-insensitive.
export const matchesCombo = (event, combo) => {
  const parts = combo.toLowerCase().split("+");
  const key = parts.pop();
  const want = new Set(parts);
  return (
    event.key?.toLowerCase() === key &&
    event.ctrlKey === want.has("ctrl") &&
    event.altKey === want.has("alt") &&
    event.shiftKey === want.has("shift") &&
    event.metaKey === want.has("meta")
  );
};

const dialogOpen = () =>
  Boolean(document.querySelector('[aria-modal="true"], .fixed.inset-0'));

// Screen-level shortcut. Ignored while a dialog is open unless allowInDialog.
export const useHotkey = (combo, handler, { enabled = true, allowInDialog = false } = {}) => {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      if (event.defaultPrevented || !matchesCombo(event, combo)) return;
      if (!allowInDialog && dialogOpen()) return;
      event.preventDefault();
      handlerRef.current(event);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [combo, enabled, allowInDialog]);
};
