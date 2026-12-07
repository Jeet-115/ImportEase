import { useEffect } from "react";

// Single-letter menu keys can be switched off (WCAG 2.1.4), from the F1 shortcut list.
export const LETTER_KEYS_STORAGE = "ie-letter-keys";
export const letterKeysEnabled = () => localStorage.getItem(LETTER_KEYS_STORAGE) !== "off";

const isTyping = (el) =>
  el?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName);

// Gateway-style menu keys for items marked data-menu-item inside containerRef:
// arrows move focus, Enter opens (native button), and a data-hotkey letter opens that item.
export const useMenuKeys = (containerRef, { onLeaveTop } = {}) => {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      if (document.querySelector('[aria-modal="true"], .fixed.inset-0')) return;
      const items = [
        ...(containerRef.current?.querySelectorAll("[data-menu-item]") || []),
      ];
      if (!items.length) return;
      const index = items.indexOf(document.activeElement);
      const typing = isTyping(event.target);

      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        if (typing && event.key === "ArrowRight") return;
        event.preventDefault();
        items[Math.min(index + 1, items.length - 1)].focus();
        return;
      }
      if ((event.key === "ArrowUp" || event.key === "ArrowLeft") && index >= 0) {
        event.preventDefault();
        if (index === 0) onLeaveTop?.();
        else items[index - 1].focus();
        return;
      }
      if (typing || event.key.length !== 1 || !letterKeysEnabled()) return;
      const hit = items.find(
        (item) => item.dataset.hotkey?.toLowerCase() === event.key.toLowerCase(),
      );
      if (hit) {
        event.preventDefault();
        hit.click();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [containerRef, onLeaveTop]);
};
