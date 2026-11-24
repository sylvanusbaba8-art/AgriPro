import Papa from "papaparse";

export type Grid = unknown[][];

export const MAX_IMPORT_ROWS = 5000;

export function parseDelimited(text: string): Grid {
  const result = Papa.parse<string[]>(text.trim(), { dynamicTyping: false, skipEmptyLines: "greedy" });
  const error = result.errors.find((e) => e.code !== "UndetectableDelimiter");
  if (error) throw new Error(`Ligne ${(error.row ?? 0) + 1} : ${error.message}`);
  return result.data;
}

/** Reads CSV/TSV/TXT or Excel into a grid (first row = header). */
export async function readSpreadsheetFile(file: File): Promise<Grid> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".ods")) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) throw new Error("Le classeur est vide.");
    const sheet = wb.Sheets[sheetName];
    if (!sheet) throw new Error("Feuille introuvable.");
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: true,
      defval: "",
      blankrows: false,
    });
    return rows;
  }
  return parseDelimited(await file.text());
}

export function isBlankRow(row: unknown[]): boolean {
  return row.every((c) => c == null || String(c).trim() === "");
}
