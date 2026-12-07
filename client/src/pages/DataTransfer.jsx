import { useEffect, useMemo, useRef, useState } from "react";
import { FiDownload, FiUpload } from "react-icons/fi";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { useMenuKeys } from "../hooks/useMenuKeys.js";
import { useStatusToast } from "../hooks/useStatusToast.js";
import {
  applyMerge,
  buildMergePlan,
  buildReplace,
  defaultDecisions,
} from "../utils/dataMerge.js";

const api = typeof window !== "undefined" ? window.electronAPI : undefined;

const ConflictRow = ({ item, takeImported, onChange }) => (
  <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-100 py-2">
    <legend className="sr-only">{item.label}</legend>
    <div className="min-w-0 flex-1">
      <p className="truncate font-medium text-slate-800">{item.label}</p>
      {item.changed.length ? (
        <p className="truncate text-xs text-slate-500">Different: {item.changed.join(", ")}</p>
      ) : null}
    </div>
    <label className="inline-flex items-center gap-1.5 text-sm">
      <input type="radio" name={item.key} checked={!takeImported} onChange={() => onChange(false)} />
      Keep mine
    </label>
    <label className="inline-flex items-center gap-1.5 text-sm">
      <input type="radio" name={item.key} checked={takeImported} onChange={() => onChange(true)} />
      Use imported
    </label>
  </fieldset>
);

const Group = ({ group, decisions, setMany, disabled, showTitle }) => {
  const allAdded = group.added.length > 0 && group.added.every((i) => decisions[i.key]);
  const pickedAdded = group.added.filter((i) => decisions[i.key]).length;
  const setAll = (items, value) => setMany(Object.fromEntries(items.map((i) => [i.key, value])));

  return (
    <div className={`space-y-3 ${disabled ? "pointer-events-none opacity-50" : ""}`}>
      {showTitle ? <h4 className="text-sm font-semibold text-slate-700">{group.title}</h4> : null}

      {group.conflicts.length ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <p className="flex-1 text-sm font-medium text-amber-900">
              {group.conflicts.length} already here but different
            </p>
            <button type="button" className="ie-btn-secondary ie-btn-sm" onClick={() => setAll(group.conflicts, false)}>
              Keep all mine
            </button>
            <button type="button" className="ie-btn-secondary ie-btn-sm" onClick={() => setAll(group.conflicts, true)}>
              Use all imported
            </button>
          </div>
          {group.conflicts.map((item) => (
            <ConflictRow
              key={item.key}
              item={item}
              takeImported={Boolean(decisions[item.key])}
              onChange={(v) => setMany({ [item.key]: v })}
            />
          ))}
        </div>
      ) : null}

      {group.added.length ? (
        <div className="rounded-lg border border-slate-200 p-3">
          <label className="mb-1 flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-medium text-slate-800">
            <input type="checkbox" checked={allAdded} onChange={(e) => setAll(group.added, e.target.checked)} />
            New: bring in {pickedAdded} of {group.added.length} (select all)
          </label>
          <ul className="max-h-72 overflow-y-auto">
            {group.added.map((item) => (
              <li key={item.key}>
                <label className="flex items-center gap-2 py-1 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(decisions[item.key])}
                    onChange={(e) => setMany({ [item.key]: e.target.checked })}
                  />
                  <span className="truncate">{item.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};

const DataTransfer = () => {
  const [file, setFile] = useState(null); // result of pickImportFile
  const [mode, setMode] = useState(null); // null | "merge"
  const [decisions, setDecisions] = useState({});
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }
  const [done, setDone] = useState(null); // { backupDir }

  const plan = useMemo(() => (file ? buildMergePlan(file.local, file.incoming) : []), [file]);
  const setMany = (patch) => setDecisions((d) => ({ ...d, ...patch }));
  useStatusToast(
    done ? { type: "success", message: "Import finished." } : { type: message?.type, message: message?.text },
  );

  // Letter and arrow keys are off while merging, where arrows belong to the radio buttons.
  const pageRef = useRef(null);
  useMenuKeys(pageRef);
  const menuKey = (letter) => (mode === "merge" ? {} : { "data-menu-item": true, "data-hotkey": letter });

  // Esc goes back one step (same as the Back / Cancel button) before it leaves the screen.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "Escape" || ["INPUT", "SELECT", "TEXTAREA"].includes(event.target?.tagName)) return;
      if (document.querySelector('[aria-modal="true"], .fixed.inset-0')) return;
      const back = pageRef.current?.querySelector("[data-back]");
      if (!back) return;
      event.preventDefault();
      back.click();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  if (!api?.exportData) {
    return <div className="ie-alert-error">Export and import work only in the ImportEase desktop app.</div>;
  }

  const run = async (task) => {
    setBusy(true);
    setMessage(null);
    try {
      await task();
    } catch (error) {
      setMessage({ type: "error", text: error?.message || "Something went wrong." });
    } finally {
      setBusy(false);
    }
  };

  const onExport = () =>
    run(async () => {
      const result = await api.exportData();
      if (result?.ok) setMessage({ type: "success", text: `Exported to ${result.filePath}` });
    });

  const onPick = () =>
    run(async () => {
      const result = await api.pickImportFile();
      if (result?.error) setMessage({ type: "error", text: result.error });
      if (!result?.ok) return;
      setFile(result);
      setMode(null);
      setDone(null);
      setDecisions(defaultDecisions(buildMergePlan(result.local, result.incoming)));
    });

  const write = (collections) =>
    run(async () => {
      const result = await api.applyImport(collections);
      if (result?.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setDone({ backupDir: result.backupDir });
      setFile(null);
      setMode(null);
    });

  return (
    <div ref={pageRef} className="space-y-6">
      <PageHeader
        eyebrow="Data"
        title="Backup and move data"
        description="Export all your clients and records to one file, or bring a file in from another computer. Also in the File menu."
      />

      {message ? (
        <div
          className={message.type === "error" ? "ie-alert-error" : "ie-alert-success"}
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.text}
        </div>
      ) : null}

      {done ? (
        <div className="ie-alert-success space-y-2" role="status">
          <p className="font-medium">Import finished.</p>
          <p className="text-sm">
            Your data from before the import was saved in <span className="ie-mono break-all">{done.backupDir}</span>
          </p>
          <button type="button" autoFocus className="ie-btn-primary" onClick={() => window.location.reload()}>
            Reload the app to see it
          </button>
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="ie-card space-y-3 p-5">
          <p className="ie-eyebrow">Step 1 – On the computer that has the data</p>
          <h2 className="ie-section-title">Export</h2>
          <p className="text-sm text-slate-600">
            Saves every client and all their records to one .zip file you can share. Your login is not included.
          </p>
          <button
            type="button"
            className="ie-btn-primary"
            onClick={onExport}
            disabled={busy}
            data-export
            {...menuKey("E")}
            title="Save all your data to a .zip file (E)"
          >
            <FiDownload aria-hidden /> Export data… <kbd className="ie-kbd ie-kbd--on-dark">E</kbd>
          </button>
        </div>
        <div className="ie-card space-y-3 p-5">
          <p className="ie-eyebrow">Step 2 – On the computer you are moving to</p>
          <h2 className="ie-section-title">Import</h2>
          <p className="text-sm text-slate-600">
            Pick a .zip made with Export. You choose what to bring in before anything changes, and
            your current data is backed up first.
          </p>
          <button
            type="button"
            className="ie-btn-primary"
            onClick={onPick}
            disabled={busy}
            {...menuKey("I")}
            title="Pick an exported .zip; nothing changes until you confirm (I)"
          >
            <FiUpload aria-hidden /> Choose file… <kbd className="ie-kbd ie-kbd--on-dark">I</kbd>
          </button>
        </div>
      </section>

      {file ? (
        <section className="ie-card space-y-4 p-5">
          <div>
            <p className="ie-eyebrow">Step 3 – Choose what to bring in</p>
            <h2 className="ie-section-title">{file.fileName}</h2>
            <p className="text-sm text-slate-500">
              {file.exportedAt ? `Exported ${new Date(file.exportedAt).toLocaleString()}` : null}
              {file.appVersion ? ` from ImportEase ${file.appVersion}` : null}
            </p>
          </div>

          {mode !== "merge" ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="ie-btn-primary"
                onClick={() => setMode("merge")}
                disabled={busy}
                {...menuKey("M")}
                title="Keep your data and add or update only what you pick (M)"
              >
                Merge with my data <kbd className="ie-kbd ie-kbd--on-dark">M</kbd>
              </button>
              <button
                type="button"
                className="ie-btn-danger"
                onClick={() => setConfirmReplace(true)}
                disabled={busy}
                {...menuKey("R")}
                title="Swap everything for the file's data; asks first (R)"
              >
                Replace all my data <kbd className="ie-kbd">R</kbd>
              </button>
              <button type="button" className="ie-btn-ghost" data-back onClick={() => setFile(null)}>
                Cancel <kbd className="ie-kbd">Esc</kbd>
              </button>
            </div>
          ) : plan.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-700">Nothing to merge: everything in this file is already here.</p>
              <button type="button" className="ie-btn-ghost" data-back onClick={() => setFile(null)}>
                Close <kbd className="ie-kbd">Esc</kbd>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-sm text-slate-600">
                Things that differ start on <strong>Keep mine</strong>. New things start ticked.
              </p>
              {plan.map((section) => {
                const skipped = section.isNewCompany && !decisions[`companyMasters:${section.companyId}`];
                return (
                  <section key={section.id} className="space-y-3 border-t border-slate-200 pt-4">
                    <h3 className="font-semibold text-slate-900">{section.title}</h3>
                    {skipped ? (
                      <p className="text-sm text-slate-500">
                        This is a new client. Tick it under Clients to bring in its records.
                      </p>
                    ) : null}
                    {section.groups.map((group) => (
                      <Group
                        key={group.collection}
                        group={group}
                        decisions={decisions}
                        setMany={setMany}
                        disabled={skipped}
                        showTitle={section.id !== "clients"}
                      />
                    ))}
                  </section>
                );
              })}
              <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  className="ie-btn-primary"
                  disabled={busy}
                  data-save
                  title="Back up your data, then apply your choices (Ctrl+S)"
                  onClick={() => write(applyMerge(file.local, plan, decisions))}
                >
                  Merge now <kbd className="ie-kbd ie-kbd--on-dark">Ctrl+S</kbd>
                </button>
                <button type="button" className="ie-btn-ghost" data-back onClick={() => setMode(null)}>
                  Back <kbd className="ie-kbd">Esc</kbd>
                </button>
              </div>
            </div>
          )}
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmReplace}
        title="Replace all your data?"
        message="Everything in ImportEase will be replaced by this file. Your current data is backed up first."
        confirmText="Replace"
        onCancel={() => setConfirmReplace(false)}
        onConfirm={() => {
          setConfirmReplace(false);
          write(buildReplace(file.local, file.incoming));
        }}
      />
    </div>
  );
};

export default DataTransfer;
