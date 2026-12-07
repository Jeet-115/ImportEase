import multer from "multer";
import XLSX from "xlsx";
import {
  create as createCashHeadRecord,
  createMany as createManyCashHeads,
  deleteById as deleteCashHeadById,
  findAll as findAllCashHeads,
  findByCompany as findCashHeadsByCompany,
  findById as findCashHeadById,
  updateById as updateCashHeadById,
} from "../models/cashHeadModel.js";

const upload = multer({ storage: multer.memoryStorage() });

const HEADER_ALIASES = [
  "cash head",
  "cash heads",
  "cashhead",
  "cash variable",
  "cash variables",
];

const asyncHandler = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (error) {
    console.error("CashHeadController Error:", error);
    res.status(error.statusCode || 500).json({
      message: error.message || "Something went wrong",
    });
  }
};

const normalizeName = (value) => String(value || "").trim();

const normalizeKey = (value) => normalizeName(value).toLowerCase();

// Blank means no limit (null); returns undefined for anything that isn't a positive whole number.
const parseLimit = (value) => {
  const text = String(value ?? "").replace(/[₹,\s]/g, "");
  if (!text) return null;
  const number = Number(text);
  return Number.isInteger(number) && number > 0 ? number : undefined;
};

const LIMIT_MESSAGE = "Max amount must be a whole number above zero, or left blank.";

const isHeaderCell = (cell) => {
  const normalized = normalizeKey(cell);
  return HEADER_ALIASES.some(
    (alias) => normalized === alias || normalized.includes(alias),
  );
};

const findHeaderColumn = (sheetRows) => {
  for (let rowIdx = 0; rowIdx < Math.min(15, sheetRows.length); rowIdx += 1) {
    const row = sheetRows[rowIdx] || [];
    for (let colIdx = 0; colIdx < row.length; colIdx += 1) {
      if (isHeaderCell(row[colIdx])) {
        return { headerRowIdx: rowIdx, colIdx };
      }
    }
  }
  return null;
};

const parseCashHeadsFile = (workbook) => {
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error("No sheet found in the file.");
  }

  const sheetRows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: null,
  });

  const headerInfo = findHeaderColumn(sheetRows);
  if (!headerInfo) {
    throw new Error(
      'Could not find a "Cash Head" column. Download the sample format and try again.',
    );
  }

  const { headerRowIdx, colIdx } = headerInfo;
  const limitIdx = (sheetRows[headerRowIdx] || []).findIndex(
    (cell, idx) => idx !== colIdx && /max|limit/.test(normalizeKey(cell)),
  );
  const entries = [];

  sheetRows.slice(headerRowIdx + 1).forEach((row, offset) => {
    const name = normalizeName(row?.[colIdx]);
    if (!name) return;
    const maxAmount = limitIdx === -1 ? null : parseLimit(row?.[limitIdx]);
    if (maxAmount === undefined) {
      const error = new Error(`Row ${headerRowIdx + offset + 2} (${name}): ${LIMIT_MESSAGE}`);
      error.statusCode = 400;
      throw error;
    }
    entries.push({ name, maxAmount });
  });

  return entries;
};

const SAMPLE_CASH_HEADS = [
  "Petty Cash (optional)",
  "Cash Sales (optional)",
  "Cash Purchases (optional)",
  "Cash Discount Allowed (optional)",
  "Cash Discount Received (optional)",
];

const SAMPLE_ROWS = [
  ["Cash Head", "Max Amount"],
  ...SAMPLE_CASH_HEADS.map((name, i) => [name, i === 0 ? 5000 : ""]),
];

const buildSampleWorkbook = () => {
  const rows = SAMPLE_ROWS;
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Cash Heads");
  return workbook;
};

export const uploadMiddleware = upload.single("file");

export const downloadSample = asyncHandler(async (_req, res) => {
  const workbook = buildSampleWorkbook();
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="cash-heads-sample.xlsx"',
  );
  return res.send(buffer);
});

export const downloadSampleCsv = asyncHandler(async (_req, res) => {
  const csv = SAMPLE_ROWS.map((row) => row.join(",")).join("\n");

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="cash-heads-sample.csv"',
  );
  return res.send(csv);
});

export const uploadCashHeads = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No file provided" });
  }

  const { companyId } = req.body;
  if (!companyId) {
    return res.status(400).json({ message: "companyId is required" });
  }

  const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
  const entries = parseCashHeadsFile(workbook);

  if (!entries.length) {
    return res.status(400).json({
      message: "No cash heads found in the file.",
    });
  }

  const existing = await findCashHeadsByCompany(companyId);
  const existingByKey = new Map(existing.map((item) => [normalizeKey(item.name), item]));

  const uniquePayloads = [];
  const seenInFile = new Set();

  const limitUpdates = [];

  for (const { name, maxAmount } of entries) {
    const key = normalizeKey(name);
    if (seenInFile.has(key)) continue;
    seenInFile.add(key);
    const current = existingByKey.get(key);
    if (!current) {
      uniquePayloads.push({ companyId, name, maxAmount });
    } else if (maxAmount !== null && maxAmount !== current.maxAmount) {
      // A blank cell never clears a limit that is already set.
      limitUpdates.push({ id: current._id, maxAmount });
    }
  }

  if (!uniquePayloads.length && !limitUpdates.length) {
    return res.status(400).json({
      message: "All cash heads in the file already exist. Nothing new to import.",
    });
  }

  const created = uniquePayloads.length ? await createManyCashHeads(uniquePayloads) : [];
  for (const { id, maxAmount } of limitUpdates) {
    await updateCashHeadById(id, { maxAmount });
  }
  const skipped = entries.length - uniquePayloads.length - limitUpdates.length;

  return res.status(201).json({
    message: `Imported ${created.length} cash head(s).${
      limitUpdates.length ? ` Updated the max amount of ${limitUpdates.length}.` : ""
    }${skipped > 0 ? ` ${skipped} duplicate(s) skipped.` : ""}`,
    cashHeads: created,
    count: created.length,
    skipped,
  });
});

export const getCashHeads = asyncHandler(async (req, res) => {
  const { companyId } = req.query;
  if (companyId) {
    const items = await findCashHeadsByCompany(companyId);
    return res.json(items);
  }
  const all = await findAllCashHeads();
  return res.json(all);
});

export const getCashHeadById = asyncHandler(async (req, res) => {
  const item = await findCashHeadById(req.params.id);
  if (!item) {
    return res.status(404).json({ message: "Cash head not found" });
  }
  return res.json(item);
});

export const createCashHead = asyncHandler(async (req, res) => {
  const { companyId, name } = req.body;
  const trimmedName = normalizeName(name);

  if (!companyId || !trimmedName) {
    return res
      .status(400)
      .json({ message: "companyId and name (Cash Head) are required" });
  }

  const existing = await findCashHeadsByCompany(companyId);
  const isDuplicate = existing.some(
    (item) => normalizeKey(item.name) === normalizeKey(trimmedName),
  );
  const maxAmount = parseLimit(req.body.maxAmount);
  if (maxAmount === undefined) {
    return res.status(400).json({ message: LIMIT_MESSAGE });
  }

  if (isDuplicate) {
    return res.status(400).json({
      message: "A cash head with this name already exists for this company.",
    });
  }

  const item = await createCashHeadRecord({
    companyId,
    name: trimmedName,
    maxAmount,
  });
  return res.status(201).json(item);
});

export const updateCashHead = asyncHandler(async (req, res) => {
  const existingItem = await findCashHeadById(req.params.id);
  if (!existingItem) {
    return res.status(404).json({ message: "Cash head not found" });
  }

  const updates = {};
  if (req.body.name !== undefined) {
    const trimmedName = normalizeName(req.body.name);
    if (!trimmedName) {
      return res.status(400).json({ message: "Cash Head name cannot be empty." });
    }

    const siblings = await findCashHeadsByCompany(existingItem.companyId);
    const isDuplicate = siblings.some(
      (item) =>
        item._id !== req.params.id &&
        normalizeKey(item.name) === normalizeKey(trimmedName),
    );

    if (isDuplicate) {
      return res.status(400).json({
        message: "A cash head with this name already exists for this company.",
      });
    }

    updates.name = trimmedName;
  }

  if (req.body.maxAmount !== undefined) {
    const maxAmount = parseLimit(req.body.maxAmount);
    if (maxAmount === undefined) {
      return res.status(400).json({ message: LIMIT_MESSAGE });
    }
    updates.maxAmount = maxAmount;
  }

  const item = await updateCashHeadById(req.params.id, updates);
  return res.json(item);
});

export const deleteCashHead = asyncHandler(async (req, res) => {
  const deleted = await deleteCashHeadById(req.params.id);
  if (!deleted) {
    return res.status(404).json({ message: "Cash head not found" });
  }
  return res.json({ message: "Cash head deleted successfully" });
});
