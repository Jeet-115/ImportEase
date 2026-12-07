import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDialogKeys } from "../hooks/useDialogKeys";
import { fetchCompanyMasters } from "../services/companymasterservices";

// Tasks inside a client, by route suffix (same letters as the client hub).
const CLIENT_TASKS = [
  ["process-gstr2b", "Process GSTR-2B", "B"],
  ["history-gstr2b", "GSTR-2B history", "H"],
  ["process-gstr2a", "Process GSTR-2A", "A"],
  ["history-gstr2a", "GSTR-2A history", "S"],
  ["process-sales-data", "Process sales data", "P"],
  ["history-sales-data", "Sales data history", "Y"],
  ["cash-heads", "Cash heads", "C"],
  ["cash-report", "Cash report", "T"],
  ["cash-report-history", "Cash report history", "O"],
  ["party-masters", "Party masters", "R"],
  ["comparisons", "Comparisons", "M"],
];

/**
 * Alt+G "Go To" (any screen or client) and F3 "Change client", Tally style.
 * mode: "goto" | "client"; companyId: the client open now, if any.
 */
const GoToPalette = ({ mode, companyId, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const dialogRef = useRef(null);
  const listRef = useRef(null);
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState([]);
  const [highlight, setHighlight] = useState(0);
  useDialogKeys(Boolean(mode), onClose, dialogRef);

  useEffect(() => {
    let cancelled = false;
    fetchCompanyMasters()
      .then(({ data }) => !cancelled && setCompanies(data || []))
      .catch(() => !cancelled && setCompanies([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const entries = useMemo(() => {
    const clientEntries = companies.map((c) => {
      // F3 keeps the current task when switching client.
      const to =
        mode === "client" && companyId
          ? location.pathname.replace(`/company/${companyId}`, `/company/${c._id}`)
          : `/company/${c._id}`;
      return {
        id: `c-${c._id}`,
        label: c.companyName,
        hint: [c.gstin, c.state].filter(Boolean).join(" · ") || "Client",
        to,
      };
    });
    if (mode === "client") return clientEntries;
    const screens = [
      { id: "s-home", label: "Clients", hint: "Screen", to: "/" },
      { id: "s-ledger", label: "Ledger names", hint: "Screen", to: "/ledger-names" },
      { id: "s-data", label: "Backup and move data", hint: "Screen", to: "/data" },
      { id: "s-add", label: "Add client", hint: "Screen", to: "/company-masters" },
      ...(companyId
        ? CLIENT_TASKS.map(([suffix, label, key]) => ({
            id: `t-${suffix}`,
            label,
            hint: `This client · ${key}`,
            to: `/company/${companyId}/${suffix}`,
          }))
        : []),
    ];
    return [...screens, ...clientEntries];
  }, [companies, mode, companyId, location.pathname]);

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? entries.filter((e) => `${e.label} ${e.hint}`.toLowerCase().includes(needle))
    : entries;
  const active = Math.min(highlight, Math.max(visible.length - 1, 0));

  const go = (entry) => {
    if (!entry) return;
    onClose();
    navigate(entry.to);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = Math.max(
        0,
        Math.min(visible.length - 1, active + (event.key === "ArrowDown" ? 1 : -1)),
      );
      setHighlight(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(visible[active]);
    }
  };

  const title = mode === "client" ? "Change client" : "Go To";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="ie-card w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <span>{title}</span>
          <span className="flex items-center gap-1.5 normal-case tracking-normal">
            <kbd className="ie-kbd">↑ ↓</kbd> move <kbd className="ie-kbd">Enter</kbd> open{" "}
            <kbd className="ie-kbd">Esc</kbd> close
          </span>
        </div>
        <input
          data-autofocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlight(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={mode === "client" ? "Type a client name or GSTIN" : "Type a screen or client"}
          aria-label={title}
          className="w-full border-b border-slate-100 px-4 py-3 text-sm outline-none"
        />
        <ul ref={listRef} role="listbox" className="max-h-80 overflow-y-auto py-1">
          {visible.length ? (
            visible.map((entry, idx) => (
              <li
                key={entry.id}
                role="option"
                aria-selected={idx === active}
                onMouseEnter={() => setHighlight(idx)}
                onClick={() => go(entry)}
                className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm ${
                  idx === active ? "bg-teal-50 text-teal-900" : "text-slate-700"
                }`}
              >
                <span className="truncate font-medium">{entry.label}</span>
                <span className="shrink-0 text-xs text-slate-500">{entry.hint}</span>
              </li>
            ))
          ) : (
            <li className="px-4 py-3 text-sm text-slate-500">No matches</li>
          )}
        </ul>
      </div>
    </div>
  );
};

export default GoToPalette;
