/**
 * Rows → CSV (RFC 4180). Cells a spreadsheet would run as a formula (= + - @ tab CR) get a leading apostrophe,
 * since names and reasons come from Customers and Staff.
 */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return String(v);
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Centavos as a plain peso amount for spreadsheets: 12345 → "123.45". */
export const csvPeso = (centavos: number) => (centavos / 100).toFixed(2);
