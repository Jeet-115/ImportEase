import * as XLSX from "xlsx-js-style";
import { sanitizeFileName } from "./fileUtils.js";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12" -> "Dec 2026"
export const monthLabel = (month) => {
  const [year, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${year}`;
};

export const downloadCashReportExcel = (companyName, month, rows) => {
  const header = ["Date", "Cash Head", "Amount", "CR/DR"];
  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows.map((r) => [r.date, r.head, r.amount, r.crdr])]);
  header.forEach((_, c) => {
    const cell = sheet[XLSX.utils.encode_cell({ r: 0, c })];
    if (cell) cell.s = { font: { bold: true } };
  });
  sheet["!cols"] = [{ wch: 12 }, { wch: 32 }, { wch: 14 }, { wch: 8 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Cash report");
  XLSX.writeFile(
    workbook,
    `${sanitizeFileName(companyName)}-cash-report-${monthLabel(month).replace(" ", "-")}.xlsx`,
  );
};
