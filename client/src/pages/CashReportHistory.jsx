import { useCallback, useEffect, useState } from "react";
import { FiChevronDown, FiChevronRight, FiDownload, FiRefreshCw, FiTrash2 } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import PlanRestrictionBanner from "../components/PlanRestrictionBanner.jsx";
import LoadingScreen from "../components/ui/LoadingScreen.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCompanyFromRoute } from "../hooks/useCompanyFromRoute.js";
import { useStatusToast } from "../hooks/useStatusToast.js";
import { deleteCashReport, fetchCashReports } from "../services/cashReportService.js";
import { downloadCashReportExcel, monthLabel } from "../utils/cashReportExcel.js";
import { getPlanRestrictionMessage } from "../utils/planAccess.js";

const formatAmount = (n) => Number(n).toLocaleString("en-IN");

const CashReportHistory = () => {
  const { user, isPlanRestricted } = useAuth();
  const navigate = useNavigate();
  const { company, loading: companyLoading, error: companyError, hubPath, companyId } =
    useCompanyFromRoute();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);
  const [status, setStatus] = useState({ type: "", message: "" });
  useStatusToast(status);
  const [confirmState, setConfirmState] = useState({ open: false, target: null });

  const readOnly = !user?.isMaster && isPlanRestricted;

  const load = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const { data } = await fetchCashReports(companyId);
      setReports(data || []);
    } catch (error) {
      console.error("Failed to load cash reports:", error);
      setStatus({ type: "error", message: "Unable to load saved reports. Please try again." });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (report) => {
    if (readOnly) return setStatus({ type: "error", message: getPlanRestrictionMessage(user?.planStatus) });
    try {
      await deleteCashReport(report._id);
      setStatus({ type: "success", message: `Deleted the ${monthLabel(report.month)} report.` });
      await load();
    } catch (error) {
      setStatus({ type: "error", message: error?.response?.data?.message || "Unable to delete the report." });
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

  return (
    <main className="space-y-6">
      <section className="mx-auto max-w-5xl space-y-5">
        <BackButton label="Back to client" fallback={hubPath} />

        <header className="ie-card space-y-3 p-6 shadow-lg sm:p-8">
          <p className="ie-eyebrow">Cash · Cash report history</p>
          <h1 className="ie-page-title">{company.companyName}</h1>
          <p className="text-sm text-slate-600">
            Cash reports you saved for this client. Open one to see its entries, or download it again.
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

        <section className="ie-card p-0 shadow-lg">
          <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <span className="text-sm text-slate-600">{loading ? "Loading…" : `${reports.length} saved report(s)`}</span>
            <button type="button" onClick={load} className="ie-btn-secondary ie-btn-sm">
              <FiRefreshCw />
              Refresh
            </button>
          </header>
          {!loading && reports.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No saved reports yet. Generate one in Cash report and press Save report.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-slate-100 text-sm text-slate-700">
              <thead className="bg-slate-50/80">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Month</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Preset</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Split</th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-slate-600">Total</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">Saved</th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => {
                  const open = openId === r._id;
                  return [
                    <tr key={r._id} className="border-b border-slate-100">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => setOpenId(open ? null : r._id)}
                          className="inline-flex items-center gap-1"
                        >
                          {open ? <FiChevronDown /> : <FiChevronRight />}
                          {monthLabel(r.month)}
                        </button>
                      </td>
                      <td className="px-4 py-3">{r.presetName || "—"}</td>
                      <td className="px-4 py-3">
                        {r.mode === "weekly" ? `Weekly, ${r.entries}/week` : `Random, ${r.entries} entries`}
                      </td>
                      <td className="px-4 py-3 text-right">₹{formatAmount(r.total)}</td>
                      <td className="px-4 py-3 text-slate-500">{new Date(r.createdAt).toLocaleString("en-IN")}</td>
                      <td className="w-48 px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className="ie-btn-secondary ie-btn-sm"
                            onClick={() => downloadCashReportExcel(company.companyName, r.month, r.rows)}
                          >
                            <FiDownload />
                            Excel
                          </button>
                          <button
                            type="button"
                            className="ie-btn-danger ie-btn-sm"
                            aria-label={`Delete ${monthLabel(r.month)} report`}
                            disabled={readOnly}
                            onClick={() => setConfirmState({ open: true, target: r })}
                          >
                            <FiTrash2 />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>,
                    open ? (
                      <tr key={`${r._id}-rows`} className="border-b border-slate-100 bg-slate-50/50">
                        <td colSpan={6} className="px-4 py-3">
                          <table className="min-w-full text-sm">
                            <thead>
                              <tr>
                                <th scope="col" className="px-2 py-1 text-left text-xs font-semibold text-slate-600">Date</th>
                                <th scope="col" className="px-2 py-1 text-left text-xs font-semibold text-slate-600">Cash Head</th>
                                <th scope="col" className="px-2 py-1 text-right text-xs font-semibold text-slate-600">Amount</th>
                                <th scope="col" className="px-2 py-1 text-left text-xs font-semibold text-slate-600">CR/DR</th>
                              </tr>
                            </thead>
                            <tbody>
                              {r.rows.map((row, i) => (
                                <tr key={i}>
                                  <td className="px-2 py-1">{row.date}</td>
                                  <td className="px-2 py-1">{row.head}</td>
                                  <td className="px-2 py-1 text-right">{formatAmount(row.amount)}</td>
                                  <td className="px-2 py-1">{row.crdr}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    ) : null,
                  ];
                })}
              </tbody>
            </table>
          )}
        </section>
      </section>

      <ConfirmDialog
        open={confirmState.open}
        title="Delete saved report?"
        message={`Delete the ${confirmState.target ? monthLabel(confirmState.target.month) : ""} report? This cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onCancel={() => setConfirmState({ open: false, target: null })}
        onConfirm={() => {
          const { target } = confirmState;
          setConfirmState({ open: false, target: null });
          if (target) handleDelete(target);
        }}
      />
    </main>
  );
};

export default CashReportHistory;
