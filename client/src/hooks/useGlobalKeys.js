import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

let hasUnsavedWork = () => false;

// Screens with unsaved edits register here so Esc asks before leaving.
export const useUnsavedGuard = (unsaved) => {
  useEffect(() => {
    if (!unsaved) return undefined;
    hasUnsavedWork = () => true;
    return () => {
      hasUnsavedWork = () => false;
    };
  }, [unsaved]);
};

export const parentPath = (pathname, state) => {
  const sub = pathname.match(/^\/company\/([^/]+)\/.+/);
  if (sub) return `/company/${sub[1]}`;
  if (pathname === "/company-masters" && state?.editCompanyId) {
    return `/company/${state.editCompanyId}`;
  }
  return pathname === "/" ? null : "/";
};

const isTyping = (el) =>
  el?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName);

const dialogOpen = () =>
  Boolean(document.querySelector('[aria-modal="true"], .fixed.inset-0'));

// Tally-style keys that work on every screen: Esc goes up one level, Ctrl+H goes home.
export const useGlobalKeys = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.defaultPrevented) return;

      if (event.key === "Escape") {
        // First Esc leaves the field (event.target: the field may have blurred itself already).
        if (isTyping(event.target)) {
          event.target.blur();
          return;
        }
        if (dialogOpen()) return;
        const to = parentPath(location.pathname, location.state);
        if (!to) return;
        if (hasUnsavedWork() && !window.confirm("Quit without saving your changes?")) {
          return;
        }
        event.preventDefault();
        navigate(to);
        return;
      }

      if (event.ctrlKey && !event.altKey && event.key.toLowerCase() === "h") {
        event.preventDefault();
        if (hasUnsavedWork() && !window.confirm("Quit without saving your changes?")) {
          return;
        }
        navigate("/");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [location.pathname, location.state, navigate]);
};
