export { guessColumn, normalizeText, parseAmount, parseDate } from "./parse";
export function isBlankRowSafe(row: unknown[]): boolean {
  return row.every((c) => c == null || String(c).trim() === "");
}
