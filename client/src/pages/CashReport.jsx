import { useCallback, useEffect, useMemo, useState } from "react";
import { FiArchive, FiDownload, FiEdit2, FiRefreshCw, FiSave, FiShuffle, FiTrash2, FiX } from "react-icons/fi";
import { Link, useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import PlanRestrictionBanner from "../components/PlanRestrictionBanner.jsx";
import LoadingScreen from "../components/ui/LoadingScreen.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCompanyFromRoute } from "../hooks/useCompanyFromRoute.js";
import { useStatusToast } from "../hooks/useStatusToast.js";
import { fetchCashHeads } from "../services/cashHeadService.js";
import {
  createCashPreset,
  deleteCashPreset,
  fetchCashPresets,
  updateCashPreset,
} from "../services/cashPresetService.js";
import { fetchHolidays, saveCashReport } from "../services/cashReportService.js";
import { generateCashReport } from "../utils/cashReport.js";
import { downloadCashReportExcel, monthLabel } from "../utils/cashReportExcel.js";
import { companyCashReportHistoryPath } from "../utils/companyRoutes.js";
import { getPlanRestrictionMessage } from "../utils/planAccess.js";

const thisMonth = () => new Date().toISOString().slice(0, 7);
const formatAmount = (n) => n.toLocaleString("en-IN");
const emptyPreset = { id: null, name: "", cashHeadIds: [] };

const CashReport = () => {
  const { user, isPlanRestricted } = useAuth();
  const navigate = useNavigate();
  const { company, loading: companyLoading, error: companyError, hubPath, companyId } =
    useCompanyFromRoute();

  const [cashHeads, setCashHeads] = useState([]);
  const [presets, setPresets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  useStatusToast(status);
  const [draft, setDraft] = useState(emptyPreset);
  const [confirmState, setConfirmState] = useState({ open: false, target: null });
  const [form, setForm] = useState({
    presetId: "",
    month: thisMonth(),
    mode: "random",
    total: "",
    entries: 20,
    minAmount: 100,
  });
  const [rows, setRows] = useState([]);
  const [saved, setSaved] = useState(false);
  // Holidays of the chosen month ({ date, name }); `skip` holds the dates that get no entries.
  const [holidays, setHolidays] = useState({ items: [], offline: false, loading: false });
  const [skip, setSkip] = useState([]);
  const [extraDay, setExtraDay] = useState("");

  const readOnly = !user?.isMaster && isPlanRestricted;
  const readOnlyMessage = readOnly ? getPlanRestrictionMessage(user?.planStatus) : "";
  const headName = useMemo(() => new Map(cashHeads.map((h) => [h._id, h.name])), [cashHeads]);

  const load = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const [heads, saved] = await Promise.all([fetchCashHeads(companyId), fetchCashPresets(companyId)]);
      setCashHeads(heads.data || []);
      setPresets(saved.data || []);
    } catch (error) {
      console.error("Failed to load cash report data:", error);
      setStatus({ type: "error", message: "Unable to load cash heads and presets. Please try again." });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const year = form.month.slice(0, 4);
    if (!/^\d{4}$/.test(year)) return undefined;
    let cancelled = false;
    setHolidays((h) => ({ ...h, loading: true }));
    fetchHolidays(year)
      .then(({ data }) => {
        if (cancelled) return;
        const items = (data.items || []).filter((h) => h.date.startsWith(form.month));
        setHolidays({ items, offline: Boolean(data.offline && !data.fetchedAt), loading: false });
        setSkip(items.map((h) => h.date));
      })
      .catch(() => {
        if (!cancelled) setHolidays({ items: [], offline: true, loading: false });
      });
    return () => {
      cancelled = true;
    };
  }, [form.month]);

  const setField = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setRows([]);
  };

  const setMode = (mode) => {
    setForm((f) => ({ ...f, mode, entries: mode === "weekly" ? 5 : 20 }));
    setRows([]);
  };

  const toggleSkip = (date) =>
    setSkip((s) => (s.includes(date) ? s.filter((d) => d !== date) : [...s, date]));

  const addExtraDay = () => {
    if (extraDay.startsWith(form.month) && !holidays.items.some((h) => h.date === extraDay)) {
      setHolidays((h) => ({
        ...h,
        items: [...h.items, { date: extraDay, name: "Added by you" }].sort((a, b) => a.date.localeCompare(b.date)),
      }));
      setSkip((s) => [...s, extraDay]);
    }
    setExtraDay("");
  };

  const toggleHead = (id) =>
    setDraft((d) => ({
      ...d,
      cashHeadIds: d.cashHeadIds.includes(id) ? d.cashHeadIds.filter((x) => x !== id) : [...d.cashHeadIds, id],
    }));

  const handleSavePreset = async (e) => {
    e.preventDefault();
    if (readOnly) return setStatus({ type: "error", message: readOnlyMessage });
    if (!draft.name.trim()) return setStatus({ type: "error", message: "Preset name is required." });
    if (!draft.cashHeadIds.length)
      return setStatus({ type: "error", message: "Pick at least one cash head for the preset." });

    setSubmitting(true);
    try {
      const payload = { companyId, name: draft.name.trim(), cashHeadIds: draft.cashHeadIds };
      if (draft.id) await updateCashPreset(draft.id, payload);
      else await createCashPreset(payload);
      setStatus({ type: "success", message: draft.id ? "Preset updated." : "Preset saved." });
      setDraft(emptyPreset);
      await load();
    } catch (error) {
      setStatus({ type: "error", message: error?.response?.data?.message || "Unable to save preset. Please retry." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePreset = async (preset) => {
    if (readOnly) return setStatus({ type: "error", message: readOnlyMessage });
    setSubmitting(true);
    try {
      await deleteCashPreset(preset._id);
      if (form.presetId === preset._id) setForm((f) => ({ ...f, presetId: "" }));
      if (draft.id === preset._id) setDraft(emptyPreset);
      setStatus({ type: "success", message: "Preset deleted." });
      await load();
    } catch (error) {
      setStatus({ type: "error", message: error?.response?.data?.message || "Unable to delete preset. Please retry." });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPreset = presets.find((p) => p._id === form.presetId);
  // Heads deleted after the preset was saved simply drop out.
  const presetHeads = (selectedPreset?.cashHeadIds || []).map((id) => headName.get(id)).filter(Boolean);

  const limits = Object.fromEntries(cashHeads.filter((h) => h.maxAmount).map((h) => [h.name, h.maxAmount]));
  const withLimit = (name) => (limits[name] ? `${name} (max ₹${formatAmount(limits[name])})` : name);

  const handleGenerate = (e) => {
    e?.preventDefault();
    const [year, month] = form.month.split("-").map(Number);
    if (!year || !month) return setStatus({ type: "error", message: "Pick a month." });
    try {
      setRows(
        generateCashReport({
          year,
          month,
          mode: form.mode,
          total: Number(form.total),
          heads: presetHeads,
          entries: Number(form.entries),
          minAmount: Number(form.minAmount),
          holidays: skip.map((d) => Number(d.slice(8, 10))),
          limits,
        }),
      );
      setSaved(false);
    } catch (error) {
      setRows([]);
      setStatus({ type: "error", message: error.message });
    }
  };

  const reportTotal = rows.reduce((sum, r) => sum + r.amount, 0);

  const handleDownload = () => downloadCashReportExcel(company.companyName, form.month, rows);

  const handleSaveReport = async () => {
    if (readOnly) return setStatus({ type: "error", message: readOnlyMessage });
    if (!rows.length || saved) return;
    setSubmitting(true);
    try {
      await saveCashReport({
        companyId,
        month: form.month,
        mode: form.mode,
        total: Number(form.total),
        presetName: selectedPreset?.name,
        entries: Number(form.entries),
        minAmount: Number(form.minAmount),
        holidays: skip,
        rows,
      });
      setSaved(true);
      setStatus({ type: "success", message: `Saved the ${monthLabel(form.month)} report to Cash report history.` });
    } catch (error) {
      setStatus({ type: "error", message: error?.response?.data?.message || "Unable to save the report. Please retry." });
    } finally {
      setSubmitting(false);
    }
  };

  if (companyLoading) return <LoadingScreen message="Loading client…" />;

  if (companyError || !company) {
    return (
      <main className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg text-rose-600">{companyError || "Client not found."}</p>
        <button type="button" onClick={() => navigate("/")} className="ie-btn-primary">
          Back to clients
        </button>
      </main>
    );
  }

  const perWeek = form.mode === "weekly";

  return (
    <main className="space-y-6">
      <section className="mx-auto max-w-5xl space-y-5">
        <BackButton label="Back to client" fallback={hubPath} />

        <header className="ie-card space-y-3 p-6 shadow-lg sm:p-8">
          <p className="ie-eyebrow">Cash · Cash report</p>
          <h1 className="ie-page-title">{company.companyName}</h1>
          <p className="text-sm text-slate-600">
            Save presets of cash heads, then generate a month&apos;s cash entries that add up to the amount you
            enter, spread randomly across the month or week by week.
          </p>
        </header>

        <PlanRestrictionBanner />

        {status.message ? (
          <div
            role={status.type === "error" ? "alert" : "status"}
            className={`rounded-2xl border px-4 py-3 text-sm shadow ${
              status.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {status.message}
          </div>
        ) : null}

        <section className="ie-card space-y-4 p-6 shadow-lg">
          <div>
            <p className="ie-eyebrow">Step 1 – Choose the cash heads</p>
            <h2 className="text-lg font-semibold text-slate-900">{draft.id ? "Edit preset" : "New preset"}</h2>
            <p className="mt-1 text-sm text-slate-600">
              A preset is a named group of cash heads that you reuse every month. Skip this step if you
              already have one.
            </p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-slate-500">
              <li>Name it, tick the heads you want, then press Save preset (Ctrl+S)</li>
              <li>Set a monthly maximum for a head on the Cash heads screen; reports never exceed it</li>
            </ul>
          </div>
          {loading ? (
            <div className="flex justify-center py-6 text-slate-500">
              <FiRefreshCw className="animate-spin text-lg" />
            </div>
          ) : cashHeads.length === 0 ? (
            <p className="text-sm text-slate-600">
              This client has no cash heads yet. Add them in Cash heads first.
            </p>
          ) : (
            <form onSubmit={handleSavePreset} className="space-y-4">
              <label className="block text-sm text-slate-700">
                Preset name
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  className="ie-input mt-2"
                  placeholder="e.g. Office expenses"
                  disabled={submitting || readOnly}
                />
              </label>
              <fieldset>
                <legend className="mb-2 flex w-full items-center justify-between text-sm text-slate-700">
                  <span>
                    Cash heads ({draft.cashHeadIds.length} of {cashHeads.length})
                  </span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      className="ie-btn-secondary ie-btn-sm"
                      onClick={() => setDraft((d) => ({ ...d, cashHeadIds: cashHeads.map((h) => h._id) }))}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className="ie-btn-secondary ie-btn-sm"
                      onClick={() => setDraft((d) => ({ ...d, cashHeadIds: [] }))}
                    >
                      None
                    </button>
                  </span>
                </legend>
                <div className="grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                  {cashHeads.map((h) => (
                    <label
                      key={h._id}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={draft.cashHeadIds.includes(h._id)}
                        onChange={() => toggleHead(h._id)}
                        disabled={submitting || readOnly}
                      />
                      {withLimit(h.name)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex gap-2">
                {/* Ctrl+S saves the preset until a report is generated, then it saves the report. */}
                <button
                  type="submit"
                  data-save={rows.length ? undefined : true}
                  disabled={submitting || readOnly}
                  className="ie-btn-primary"
                >
                  <FiSave />
                  {draft.id ? "Save changes" : "Save preset"}
                </button>
                {draft.id ? (
                  <button type="button" onClick={() => setDraft(emptyPreset)} className="ie-btn-secondary">
                    <FiX />
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          )}

          {presets.length ? (
            <table className="min-w-full divide-y divide-slate-100 text-sm text-slate-700">
              <thead className="bg-slate-50/80">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Preset</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Cash heads</th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {presets.map((p) => (
                  <tr key={p._id} className="border-b border-slate-100 last:border-none">
                    <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {p.cashHeadIds.map((id) => headName.get(id)).filter(Boolean).map(withLimit).join(", ") || "—"}
                    </td>
                    <td className="w-48 px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className="ie-btn-secondary ie-btn-sm"
                          disabled={submitting || readOnly}
                          onClick={() => setDraft({ id: p._id, name: p.name, cashHeadIds: p.cashHeadIds })}
                        >
                          <FiEdit2 />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ie-btn-danger ie-btn-sm"
                          aria-label={`Delete ${p.name}`}
                          disabled={submitting || readOnly}
                          onClick={() => setConfirmState({ open: true, target: p })}
                        >
                          <FiTrash2 />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </section>

        <section className="ie-card space-y-4 p-6 shadow-lg">
          <div>
            <p className="ie-eyebrow">Step 2 – Set up the month</p>
            <h2 className="text-lg font-semibold text-slate-900">Generate report</h2>
            <p className="mt-1 text-sm text-slate-600">
              Pick a preset, the month and the total, choose how to split it, then press Generate.
            </p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-slate-500">
              <li>Ticked holidays get no entries; untick one to use it, or add your own</li>
              <li>Hover over a field to see what it does</li>
            </ul>
          </div>
          <form onSubmit={handleGenerate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm text-slate-700" title="Entries are spread only over this preset's cash heads.">
              Preset
              <select value={form.presetId} onChange={setField("presetId")} className="ie-input mt-2">
                <option value="">Select a preset</option>
                {presets.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-slate-700" title="Every entry is dated inside this month.">
              Month
              <input type="month" value={form.month} onChange={setField("month")} className="ie-input mt-2" />
            </label>
            <label className="text-sm text-slate-700" title="All entries add up to exactly this amount.">
              Total amount (₹)
              <input
                type="number"
                min="1"
                step="1"
                value={form.total}
                onChange={setField("total")}
                className="ie-input mt-2"
                placeholder="e.g. 40000"
              />
            </label>
            <label
              className="text-sm text-slate-700"
              title="How many lines the report has. A very short week may get fewer."
            >
              Number of entries {perWeek ? "per week" : "in the month"}
              <input
                type="number"
                min="1"
                step="1"
                value={form.entries}
                onChange={setField("entries")}
                className="ie-input mt-2"
              />
            </label>

            <fieldset className="sm:col-span-2 lg:col-span-4">
              <legend className="mb-2 text-sm text-slate-700">Split</legend>
              <div className="flex flex-wrap gap-4 text-sm text-slate-800">
                <label className="flex items-center gap-2" title="Entries fall on random days anywhere in the month.">
                  <input type="radio" name="mode" checked={!perWeek} onChange={() => setMode("random")} />
                  Randomly across the month
                </label>
                <label
                  className="flex items-center gap-2"
                  title="The total is divided between the weeks first, then split randomly inside each week."
                >
                  <input type="radio" name="mode" checked={perWeek} onChange={() => setMode("weekly")} />
                  Weekly (Monday to Sunday; full weeks equal, shorter weeks get less)
                </label>
              </div>
            </fieldset>

            <fieldset className="sm:col-span-2 lg:col-span-4">
              <legend className="mb-2 text-sm text-slate-700">
                Holidays in {monthLabel(form.month)} (ticked days get no entries)
              </legend>
              {holidays.loading ? (
                <p className="text-sm text-slate-500">Loading the Indian holiday calendar…</p>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-800">
                  {holidays.offline ? (
                    <p className="w-full text-sm text-amber-700">
                      Couldn&apos;t load the holiday calendar (no internet?). Add this month&apos;s holidays below.
                    </p>
                  ) : holidays.items.length === 0 ? (
                    <span className="text-slate-500">No public holidays this month.</span>
                  ) : null}
                  {holidays.items.map((h) => (
                    <label
                      key={h.date}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5"
                    >
                      <input type="checkbox" checked={skip.includes(h.date)} onChange={() => toggleSkip(h.date)} />
                      {Number(h.date.slice(8, 10))} · {h.name}
                    </label>
                  ))}
                  <span className="flex items-center gap-2">
                    <input
                      type="date"
                      aria-label="Add a holiday"
                      value={extraDay}
                      min={`${form.month}-01`}
                      max={`${form.month}-31`}
                      onChange={(e) => setExtraDay(e.target.value)}
                      className="ie-input"
                    />
                    <button type="button" onClick={addExtraDay} disabled={!extraDay} className="ie-btn-secondary ie-btn-sm">
                      Add holiday
                    </button>
                  </span>
                </div>
              )}
            </fieldset>

            <label className="text-sm text-slate-700" title="No single entry is smaller than this.">
              Min amount per entry (₹)
              <input
                type="number"
                min="1"
                value={form.minAmount}
                onChange={setField("minAmount")}
                className="ie-input mt-2"
              />
            </label>
            <div className="flex items-end gap-2">
              <button type="submit" className="ie-btn-primary" title="Press again for a different random split.">
                <FiShuffle />
                {rows.length ? "Regenerate" : "Generate"}
              </button>
            </div>
          </form>
        </section>

        {rows.length ? (
          <section className="ie-card p-0 shadow-lg">
            <header className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="ie-eyebrow">Step 3 – Check, save and download</p>
                <span className="text-sm text-slate-600">
                  {rows.length} entries · total ₹{formatAmount(reportTotal)}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-save
                  title="Keep this report in Cash report history (Ctrl+S)."
                  onClick={handleSaveReport}
                  disabled={submitting || saved || readOnly}
                  className="ie-btn-primary ie-btn-sm"
                >
                  <FiSave />
                  {saved ? "Saved" : "Save report"}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  title="Excel with Date, Cash Head, Amount and CR/DR."
                  className="ie-btn-secondary ie-btn-sm"
                >
                  <FiDownload />
                  Download Excel
                </button>
                <Link to={companyCashReportHistoryPath(companyId)} className="ie-btn-secondary ie-btn-sm">
                  <FiArchive />
                  History
                </Link>
              </div>
            </header>
            <div className="max-h-[60vh] overflow-y-auto">
              <table className="min-w-full divide-y divide-slate-100 text-sm text-slate-700">
                <thead className="bg-slate-50/80">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Date</th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Cash Head</th>
                    <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-slate-600">Amount</th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">CR/DR</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-none">
                      <td className="px-4 py-2">{r.date}</td>
                      <td className="px-4 py-2 font-medium text-slate-900">{r.head}</td>
                      <td className="px-4 py-2 text-right">{formatAmount(r.amount)}</td>
                      <td className="px-4 py-2">{r.crdr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </section>

      <ConfirmDialog
        open={confirmState.open}
        title="Delete preset?"
        message={`Are you sure you want to delete "${confirmState.target?.name}"? This cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onCancel={() => setConfirmState({ open: false, target: null })}
        onConfirm={() => {
          const { target } = confirmState;
          setConfirmState({ open: false, target: null });
          if (target) handleDeletePreset(target);
        }}
      />
    </main>
  );
};

export default CashReport;
