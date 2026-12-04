/**
 * Shared CSV and Excel spreadsheet serialization helpers for Domain 1 reports.
 */

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

export function sanitizeSpreadsheetValue(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  return FORMULA_PREFIX_REGEX.test(str) ? `'${str}` : str;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const safe = sanitizeSpreadsheetValue(value).replace(/"/g, '""');
  return `"${safe}"`;
}

export function serializeCsvRows(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const lines = [headers.map((h) => escapeCsvCell(h)).join(",")];
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(","));
  }
  return `\uFEFF${lines.join("\n")}\n`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function serializeExcelHtmlTable(
  sheetTitle: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const headerCells = headers
    .map((h) => `<th style="background:#EEF2FF;font-weight:bold;">${escapeHtml(h)}</th>`)
    .join("");
  const bodyRows = rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<td>${escapeHtml(sanitizeSpreadsheetValue(cell))}</td>`)
          .join("")}</tr>`
    )
    .join("\n");

  return [
    "\uFEFF<html>",
    `<head><meta charset="utf-8" /><title>${escapeHtml(sheetTitle)}</title></head>`,
    "<body>",
    `<table border="1" cellspacing="0" cellpadding="4">`,
    `<thead><tr>${headerCells}</tr></thead>`,
    `<tbody>${bodyRows}</tbody>`,
    "</table>",
    "</body></html>",
  ].join("\n");
}
