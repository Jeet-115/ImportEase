import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useStatusToast } from "../hooks/useStatusToast.js";
import {
  FiDownload,
  FiEdit2,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiTrash2,
  FiUpload,
  FiX,
} from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import PlanRestrictionBanner from "../components/PlanRestrictionBanner.jsx";
import LoadingScreen from "../components/ui/LoadingScreen.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCompanyFromRoute } from "../hooks/useCompanyFromRoute.js";
import {
  createCashHead,
  deleteCashHead,
  downloadCashHeadsSample,
  fetchCashHeads,
  updateCashHead,
  uploadCashHeads,
} from "../services/cashHeadService.js";
import { getPlanRestrictionMessage } from "../utils/planAccess.js";

const CashHeadManager = () => {
  const { user, isPlanRestricted } = useAuth();
  const navigate = useNavigate();
  const {
    company,
    loading: companyLoading,
    error: companyError,
    hubPath,
    companyId,
  } = useCompanyFromRoute();

  const [cashHeads, setCashHeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  useStatusToast(status);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [newMax, setNewMax] = useState("");
  const [editingMax, setEditingMax] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [confirmState, setConfirmState] = useState({
    open: false,
    targetId: null,
    targetName: "",
  });

  const readOnly = !user?.isMaster && isPlanRestricted;
  const readOnlyMessage = readOnly
    ? getPlanRestrictionMessage(user?.planStatus)
    : "";

  useEffect(() => {
    if (!status.message) return;
    const timer = setTimeout(() => setStatus({ type: "", message: "" }), 4000);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    if (companyId) {
      loadCashHeads();
    }
  }, [companyId]);

  const loadCashHeads = async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const { data } = await fetchCashHeads(companyId);
      setCashHeads(data || []);
    } catch (error) {
      console.error("Failed to load cash heads:", error);
      setStatus({
        type: "error",
        message: "Unable to load cash heads. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    if (readOnly) {
      setStatus({ type: "error", message: readOnlyMessage });
      e.target.value = "";
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["xls", "xlsx", "csv"].includes(ext)) {
      setStatus({
        type: "error",
        message: "Please upload a .xls, .xlsx, or .csv file.",
      });
      e.target.value = "";
      return;
    }
    setUploadFile(file);
  };

  const handleUpload = async () => {
    if (readOnly) {
      setStatus({ type: "error", message: readOnlyMessage });
      return;
    }
    if (!uploadFile || !companyId) {
      setStatus({
        type: "error",
        message: "Please select a file to upload.",
      });
      return;
    }

    setUploading(true);
    try {
      const { data } = await uploadCashHeads(companyId, uploadFile);
      setStatus({
        type: "success",
        message:
          data.message ||
          `Successfully imported ${data.count} cash head(s).`,
      });
      setUploadFile(null);
      await loadCashHeads();
    } catch (error) {
      console.error("Failed to upload cash heads:", error);
      setStatus({
        type: "error",
        message:
          error?.response?.data?.message ||
          "Failed to upload file. Please try again.",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadSample = async (format) => {
    try {
      await downloadCashHeadsSample(format);
    } catch (error) {
      console.error("Failed to download sample:", error);
      setStatus({
        type: "error",
        message: "Unable to download sample file. Please try again.",
      });
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (readOnly) {
      setStatus({ type: "error", message: readOnlyMessage });
      return;
    }

    const trimmed = newName.trim();
    if (!trimmed) {
      setStatus({
        type: "error",
        message: "Cash head name is required.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await createCashHead({ companyId, name: trimmed, maxAmount: newMax });
      setNewName("");
      setNewMax("");
      setStatus({ type: "success", message: "Cash head added successfully." });
      await loadCashHeads();
    } catch (error) {
      console.error("Failed to create cash head:", error);
      setStatus({
        type: "error",
        message:
          error?.response?.data?.message ||
          "Unable to add cash head. Please retry.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (item) => {
    if (readOnly) {
      setStatus({ type: "error", message: readOnlyMessage });
      return;
    }
    setEditingId(item._id);
    setEditingName(item.name);
    setEditingMax(item.maxAmount ?? "");
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingName("");
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (readOnly) {
      setStatus({ type: "error", message: readOnlyMessage });
      return;
    }

    const trimmed = editingName.trim();
    if (!trimmed) {
      setStatus({
        type: "error",
        message: "Cash head name is required.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await updateCashHead(editingId, { name: trimmed, maxAmount: editingMax });
      setStatus({
        type: "success",
        message: "Cash head updated successfully.",
      });
      cancelEditing();
      await loadCashHeads();
    } catch (error) {
      console.error("Failed to update cash head:", error);
      setStatus({
        type: "error",
        message:
          error?.response?.data?.message ||
          "Unable to update cash head. Please retry.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (readOnly) {
      setStatus({ type: "error", message: readOnlyMessage });
      return;
    }

    setSubmitting(true);
    try {
      await deleteCashHead(id);
      setStatus({
        type: "success",
        message: "Cash head deleted successfully.",
      });
      await loadCashHeads();
    } catch (error) {
      console.error("Failed to delete cash head:", error);
      setStatus({
        type: "error",
        message:
          error?.response?.data?.message ||
          "Unable to delete cash head. Please retry.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = cashHeads.filter((item) =>
    item.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  if (companyLoading) {
    return <LoadingScreen message="Loading client…" />;
  }

  if (companyError || !company) {
    return (
      <main className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg text-rose-600">
          {companyError || "Client not found."}
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="ie-btn-primary"
        >
          Back to clients
        </button>
      </main>
    );
  }

  return (
    <motion.main
      className="space-y-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <section className="mx-auto max-w-5xl space-y-5">
        <BackButton label="Back to client" fallback={hubPath} />

        <motion.header
          className="ie-card space-y-3 p-6 shadow-lg backdrop-blur sm:p-8"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
        >
          <p className="ie-eyebrow">Cash · Cash heads</p>
          <h1 className="ie-page-title">
            {company.companyName}
          </h1>
          <p className="text-sm text-slate-600">
            Maintain the cash heads used for this client&apos;s monthly cash
            work. Add them manually or import from Excel / CSV.
          </p>
        </motion.header>

        <PlanRestrictionBanner />

        {status.message ? (
          <div role={status.type === "error" ? "alert" : "status"}
            className={`rounded-2xl border px-4 py-3 text-sm shadow ${
              status.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {status.message}
          </div>
        ) : null}

        <motion.section
          className="ie-card space-y-4 p-6 shadow-lg backdrop-blur"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
        >
          <h2 className="text-lg font-semibold text-slate-900">
            Upload cash heads
          </h2>
          <p className="text-sm text-slate-600">
            Upload a .xls, .xlsx, or .csv file with a column headed{" "}
            <span className="font-semibold text-slate-800">Cash Head</span> and,
            if you want limits, a column headed{" "}
            <span className="font-semibold text-slate-800">Max Amount</span>.
            Duplicate names are skipped; a filled Max Amount updates that head&apos;s limit.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleDownloadSample("xlsx")}
              className="ie-btn-secondary ie-btn-sm"
            >
              <FiDownload />
              Sample Excel
            </button>
            <button
              type="button"
              onClick={() => handleDownloadSample("csv")}
              className="ie-btn-secondary ie-btn-sm"
            >
              <FiDownload />
              Sample CSV
            </button>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1">
              <span className="mb-2 block text-sm text-slate-700">
                Select file
              </span>
              <input
                type="file"
                accept=".xls,.xlsx,.csv"
                onChange={handleFileChange}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm shadow-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
                disabled={uploading || readOnly}
              />
              {uploadFile ? (
                <p className="mt-1 text-xs text-slate-500">
                  Selected: {uploadFile.name}
                </p>
              ) : null}
            </label>
            <button
              type="button"
              onClick={handleUpload}
              disabled={!uploadFile || uploading || readOnly}
              className="ie-btn-primary"
            >
              <FiUpload />
              {uploading ? "Uploading…" : "Upload"}
            </button>
          </div>
        </motion.section>

        <motion.section
          className="ie-card space-y-4 p-6 shadow-lg backdrop-blur"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
        >
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? "Edit cash head" : "Add cash head"}
          </h2>
          <form
            onSubmit={editingId ? handleUpdate : handleAdd}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <label className="flex-1 text-sm text-slate-700">
              Cash Head
              <input
                type="text"
                value={editingId ? editingName : newName}
                onChange={(e) =>
                  editingId
                    ? setEditingName(e.target.value)
                    : setNewName(e.target.value)
                }
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm shadow-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
                placeholder="e.g. Petty Cash"
                disabled={submitting || readOnly}
              />
            </label>
            <label
              className="text-sm text-slate-700 sm:w-56"
              title="The most a cash report may put on this head in one month. Leave blank for no limit."
            >
              Max amount per month (₹)
              <input
                type="number"
                min="1"
                step="1"
                value={editingId ? editingMax : newMax}
                onChange={(e) => (editingId ? setEditingMax(e.target.value) : setNewMax(e.target.value))}
                className="ie-input mt-2"
                placeholder="No limit"
                disabled={submitting || readOnly}
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                data-save
                disabled={submitting || readOnly}
                className="ie-btn-primary"
              >
                {editingId ? <FiSave /> : <FiPlus />}
                {editingId ? "Save changes" : "Add"}
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="ie-btn-secondary"
                >
                  <FiX />
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </motion.section>

        <motion.section
          className="ie-card p-0 shadow-lg backdrop-blur"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
        >
          <header className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <FiSearch
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={16}
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cash heads…"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm shadow-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-600">
                {loading
                  ? "Loading…"
                  : searchTerm
                    ? `${filtered.length} of ${cashHeads.length}`
                    : `${cashHeads.length} cash head(s)`}
              </span>
              <button
                type="button"
                onClick={loadCashHeads}
                className="ie-btn-secondary ie-btn-sm"
              >
                <FiRefreshCw />
                Refresh
              </button>
            </div>
          </header>

          <div className="max-h-[60vh] overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-slate-500">
                <FiRefreshCw className="animate-spin text-lg" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                {searchTerm
                  ? "No cash heads match your search."
                  : "No cash heads yet. Upload a file or add one manually."}
              </p>
            ) : (
              <table className="min-w-full divide-y divide-slate-100 text-sm text-slate-700">
                <thead className="bg-slate-50/80">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                      #
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                      Cash Head
                    </th>
                    <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                      Max per month
                    </th>
                    <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item, index) => (
                    <tr
                      key={item._id}
                      className="border-b border-slate-100 last:border-none"
                    >
                      <td className="w-16 px-4 py-3 text-xs text-slate-400">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {item.maxAmount ? `₹${item.maxAmount.toLocaleString("en-IN")}` : "No limit"}
                      </td>
                      <td className="w-40 px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => startEditing(item)}
                            className="ie-btn-secondary ie-btn-sm"
                            disabled={submitting || readOnly}
                          >
                            <FiEdit2 />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                targetId: item._id,
                                targetName: item.name,
                              })
                            }
                            className="ie-btn-danger ie-btn-sm"
                            aria-label={`Delete ${item.name}`}
                            disabled={submitting || readOnly}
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
            )}
          </div>
        </motion.section>
      </section>

      <ConfirmDialog
        open={confirmState.open}
        title="Delete cash head?"
        message={`Are you sure you want to delete "${confirmState.targetName}"? This cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onCancel={() =>
          setConfirmState({ open: false, targetId: null, targetName: "" })
        }
        onConfirm={() => {
          const { targetId } = confirmState;
          setConfirmState({ open: false, targetId: null, targetName: "" });
          if (targetId && !readOnly) {
            handleDelete(targetId);
          }
        }}
      />
    </motion.main>
  );
};

export default CashHeadManager;
