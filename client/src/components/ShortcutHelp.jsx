import { useRef, useState } from "react";
import { useDialogKeys } from "../hooks/useDialogKeys";
import { LETTER_KEYS_STORAGE, letterKeysEnabled } from "../hooks/useMenuKeys.js";

// Every key also has a mouse equivalent; this list is for people who want the Tally way.
const GROUPS = [
  [
    "Everywhere",
    [
      ["Esc", "Close a dialog, leave a field, or go back one level"],
      ["Alt+G", "Go To: open any screen or client"],
      ["F3", "Change client, staying on the same task"],
      ["Ctrl+H", "Back to the client list"],
      ["F1", "This list"],
    ],
  ],
  [
    "Menus (client list and client hub)",
    [
      ["Type", "Search clients (client list)"],
      ["Letter", "Open the task with that letter (client hub)"],
      ["↑ ↓ ← →", "Move between items"],
      ["Enter", "Open the highlighted item"],
      ["Alt+C", "Add a client"],
    ],
  ],
  [
    "Working sheets and masters",
    [
      ["Ctrl+S / Ctrl+A", "Save changes (Ctrl+A saves when you are not typing in a field)"],
      ["Alt+C", "Create on the fly: new ledger name or master"],
      ["Alt+D", "Delete the row you are on (asks first)"],
      ["Alt+E", "Jump to the export / download buttons"],
      ["Ctrl+1 … Ctrl+4", "Switch sheet tab"],
      ["Ctrl+PgUp / PgDn", "Previous / next sheet tab"],
      ["Enter", "In a ledger cell: pick the match, then move to the next row"],
      ["↑ ↓", "In a ledger cell: move through matching ledgers"],
      ["Space", "Tick or untick a checkbox"],
      ["A / R / P", "In an Action list: Accept, Reject, Pending"],
    ],
  ],
  [
    "Backup and move data",
    [
      ["E", "Export data"],
      ["I", "Choose a file to import"],
      ["M / R", "After choosing: merge, or replace all (asks first)"],
      ["Ctrl+S / Ctrl+A", "Merge now"],
      ["Alt+E", "Jump to the export button"],
      ["Esc", "Back one step"],
    ],
  ],
  [
    "Dialogs",
    [
      ["Y / N", "Yes / No on confirm dialogs"],
      ["Tab", "Move between buttons"],
      ["Esc", "Cancel"],
    ],
  ],
];

const ShortcutHelp = ({ open, onClose }) => {
  const dialogRef = useRef(null);
  const [lettersOn, setLettersOn] = useState(letterKeysEnabled);
  useDialogKeys(open, onClose, dialogRef);
  if (!open) return null;

  const toggleLetters = (event) => {
    localStorage.setItem(LETTER_KEYS_STORAGE, event.target.checked ? "on" : "off");
    setLettersOn(event.target.checked);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-[8vh]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-help-title"
        className="ie-card w-full max-w-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="shortcut-help-title" className="text-lg font-semibold text-slate-900">
            Keyboard shortcuts
          </h2>
          <button type="button" onClick={onClose} className="ie-btn-ghost">
            Close <kbd className="ie-kbd">Esc</kbd>
          </button>
        </div>
        <p className="mb-4 text-sm text-slate-600">
          Everything also works with the mouse. Keys are there to make daily
          work faster, the way Tally does.
        </p>
        <label className="mb-4 flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={lettersOn} onChange={toggleLetters} />
          Single-letter keys open menu items (turn off if they get in the way of
          a screen reader or voice control)
        </label>
        <div className="grid gap-6 sm:grid-cols-2">
          {GROUPS.map(([title, keys]) => (
            <section key={title}>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                {title}
              </h3>
              <dl className="space-y-1.5 text-sm">
                {keys.map(([key, text]) => (
                  <div key={key + text} className="flex gap-3">
                    <dt className="w-32 shrink-0">
                      <kbd className="ie-kbd">{key}</kbd>
                    </dt>
                    <dd className="text-slate-700">{text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ShortcutHelp;
