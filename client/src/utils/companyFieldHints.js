import { GST_STATE_CODES } from "../constants/gstStateCodes.js";

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

// Soft checks shown under the company form fields. They never block saving,
// because older client records may hold values in other formats.
export const companyFieldHint = (name, value) => {
  const v = String(value || "").trim();
  if (!v) return "";
  if (name === "gstin") {
    if (!GSTIN_RE.test(v)) return "GSTIN is 15 characters, like 24ABCDE1234F1Z5.";
    if (!stateFromGstin(v)) return "The first two digits are not a GST state code.";
  }
  if (name === "pincode" && !/^\d{6}$/.test(v)) return "PIN code is 6 digits.";
  if (name === "mobile" && !/^(\+?91[- ]?)?\d{10}$/.test(v)) return "Mobile is 10 digits.";
  if (name === "tanNumber" && !/^[A-Z]{4}\d{5}[A-Z]$/.test(v)) return "TAN is 10 characters, like ABCD12345E.";
  return "";
};

export const stateFromGstin = (gstin) =>
  GST_STATE_CODES.find((s) => s.code === String(gstin || "").slice(0, 2))?.name || "";

export const GST_STATE_NAMES = GST_STATE_CODES.map((s) => s.name);
