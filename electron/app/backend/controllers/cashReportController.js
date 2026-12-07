import { v4 as uuidv4 } from "uuid";
import { mutateCollection, readCollection } from "../storage/fileStore.js";

const COLLECTION_KEY = "cashReports";

export const getCashReports = async (req, res) => {
  const { companyId } = req.query;
  if (!companyId) return res.status(400).json({ message: "companyId is required" });
  const items = (await readCollection(COLLECTION_KEY))
    .filter((r) => r.companyId === companyId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return res.json(items);
};

export const createCashReport = async (req, res) => {
  const { companyId, month, mode, total, presetName, entries, minAmount, holidays, rows } = req.body;
  if (!companyId || !/^\d{4}-\d{2}$/.test(month || "")) {
    return res.status(400).json({ message: "companyId and month (YYYY-MM) are required" });
  }
  if (!Array.isArray(rows) || !rows.length) {
    return res.status(400).json({ message: "Generate a report before saving it." });
  }
  const cleanRows = rows.map((r) => ({
    date: String(r.date),
    head: String(r.head),
    amount: Number(r.amount),
    crdr: "DR",
  }));
  if (cleanRows.some((r) => !Number.isFinite(r.amount))) {
    return res.status(400).json({ message: "Report has an invalid amount." });
  }
  const record = await mutateCollection(COLLECTION_KEY, (items) => {
    const now = new Date().toISOString();
    const report = {
      _id: uuidv4(),
      companyId,
      month,
      mode: mode === "weekly" ? "weekly" : "random",
      total: Number(total),
      presetName: String(presetName || ""),
      entries: Number(entries),
      minAmount: Number(minAmount),
      holidays: Array.isArray(holidays) ? holidays : [],
      rows: cleanRows,
      createdAt: now,
      updatedAt: now,
    };
    return { nextData: [...items, report], result: report };
  });
  return res.status(201).json(record);
};

export const deleteCashReport = async (req, res) => {
  const removed = await mutateCollection(COLLECTION_KEY, (items) => {
    const nextData = items.filter((r) => r._id !== req.params.id);
    return { nextData, result: nextData.length !== items.length, skipWrite: nextData.length === items.length };
  });
  if (!removed) return res.status(404).json({ message: "Report not found" });
  return res.json({ message: "Report deleted" });
};
