import { useEffect, useRef } from "react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Tally-style dialog keys: focus moves in, Tab stays inside, Esc closes, focus returns on close.
export const useDialogKeys = (open, onClose, dialogRef) => {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const frame = requestAnimationFrame(() => {
      const target =
        dialogRef.current?.querySelector("[data-autofocus]") ||
        dialogRef.current?.querySelector(FOCUSABLE);
      target?.focus();
    });

    const onKeyDown = (event) => {
      // Only the top-most dialog answers, so Esc closes one layer at a time.
      const open = document.querySelectorAll('[aria-modal="true"]');
      if (event.defaultPrevented || open[open.length - 1] !== dialogRef.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    // Capture phase so the dialog handles Esc before the global "go back" key.
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown, true);
      opener?.focus?.();
    };
  }, [open, dialogRef]);
};
