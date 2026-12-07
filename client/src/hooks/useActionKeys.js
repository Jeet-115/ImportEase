import { useEffect } from "react";
import { matchesCombo } from "./useHotkey.js";

const isTyping = (el) =>
  el?.isContentEditable ||
  el?.tagName === "TEXTAREA" ||
  el?.tagName === "SELECT" ||
  (el?.tagName === "INPUT" && !["checkbox", "radio", "button", "submit"].includes(el.type));

// Where an action key applies: the top-most open dialog, else the page.
const scope = () => {
  const dialogs = document.querySelectorAll('[aria-modal="true"], .fixed.inset-0');
  return dialogs[dialogs.length - 1] || document.querySelector("main") || document.body;
};

const usable = (el) => el && !el.disabled && el.offsetParent !== null;
const first = (root, selector) => [...root.querySelectorAll(selector)].find(usable);

const clickTab = (root, pick) => {
  // Ctrl+N means the Nth tab as shown, even when an earlier tab is disabled.
  const tabs = [...root.querySelectorAll('[role="tab"]')].filter((t) => t.offsetParent !== null);
  if (!tabs.length) return false;
  const current = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
  const target = tabs[pick(current, tabs.length)];
  if (!usable(target)) return Boolean(target);
  target.click();
  target.focus();
  return true;
};

/**
 * Tally-style action keys that drive buttons already on screen, so mouse and
 * keyboard do exactly the same thing. Pages opt in with markup only:
 *   data-save   Ctrl+S, or Ctrl+A when not typing in a field (Tally "Accept")
 *   data-create Alt+C   (fallback: first field of the page's first form)
 *   data-export Alt+E   (fallback: first "Download" button)
 *   role="tab"  Ctrl+1..9, Ctrl+PageUp / Ctrl+PageDown
 * Alt+D clicks the Delete button in the table row that has focus; every such
 * button already asks for confirmation.
 */
export const useActionKeys = () => {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented) return;
      const root = scope();
      let handled = false;

      if (
        matchesCombo(event, "ctrl+s") ||
        (matchesCombo(event, "ctrl+a") && !isTyping(event.target))
      ) {
        const save = first(root, "[data-save]");
        if (save) {
          save.click();
          handled = true;
        }
      } else if (matchesCombo(event, "alt+c")) {
        const create = first(root, "[data-create]");
        if (create) {
          create.click();
          handled = true;
        } else {
          const field = first(root, "form input:not([type=hidden]), form select, form textarea");
          if (field) {
            field.scrollIntoView({ block: "center" });
            field.focus();
            handled = true;
          }
        }
      } else if (matchesCombo(event, "alt+e")) {
        const exportBtn =
          first(root, "[data-export]") ||
          [...root.querySelectorAll("button")].find(
            (b) => usable(b) && /download/i.test(b.textContent),
          );
        if (exportBtn) {
          exportBtn.scrollIntoView({ block: "center" });
          exportBtn.focus();
          handled = true;
        }
      } else if (matchesCombo(event, "alt+d")) {
        const row = document.activeElement?.closest("tr");
        const del =
          row &&
          [...row.querySelectorAll("button")].find(
            (b) => usable(b) && /delete|remove/i.test(`${b.textContent} ${b.title} ${b.getAttribute("aria-label") || ""}`),
          );
        if (del) {
          del.click();
          handled = true;
        }
      } else if (event.ctrlKey && !event.altKey && !event.shiftKey && /^[1-9]$/.test(event.key)) {
        handled = clickTab(root, () => Number(event.key) - 1);
      } else if (matchesCombo(event, "ctrl+pagedown")) {
        handled = clickTab(root, (cur, n) => (cur + 1) % n);
      } else if (matchesCombo(event, "ctrl+pageup")) {
        handled = clickTab(root, (cur, n) => (cur - 1 + n) % n);
      }

      if (handled) event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};
