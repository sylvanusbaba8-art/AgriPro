import { guessColumn, parseAmount, parseDate } from "./parse";
import type { PaymentLine } from "./matching";
import { isBlankRow, type Grid } from "./spreadsheet";

export const PAYMENT_FIELDS = [
  { key: "identifiant", label: "Identifiant / Nom client", required: true, synonyms: ["identifiant", "code dossier", "nom client", "client", "nom"] },
  { key: "montant", label: "Montant versé", required: true, synonyms: ["montant versé", "montant", "versement", "paiement"] },
  { key: "date", label: "Date du paiement", required: false, synonyms: ["date paiement", "date versement", "date"] },
] as const;

export type PaymentField = typeof PAYMENT_FIELDS[number]["key"];
export type PaymentMapping = Partial<Record<PaymentField, number>>;

export function guessPaymentMapping(header: unknown[]): PaymentMapping {
  const mapping: PaymentMapping = {};
  for (const field of PAYMENT_FIELDS) {
    const index = guessColumn(header, [...field.synonyms]);
    if (index !== undefined) mapping[field.key] = index;
  }
  return mapping;
}

export function readPaymentLines(grid: Grid, mapping: PaymentMapping, defaultDate: string): PaymentLine[] {
  return grid.slice(1).flatMap((row, index) => {
    if (isBlankRow(row)) return [];
    const read = (field: PaymentField) => {
      const column = mapping[field];
      return column === undefined ? "" : row[column];
    };
    const rawDate = read("date");
    const dateMissing = rawDate == null || String(rawDate).trim() === "";
    const date = dateMissing ? defaultDate : parseDate(rawDate);
    return [{
      record: index + 2,
      identifiant: String(read("identifiant") ?? "").trim(),
      montant: parseAmount(read("montant")),
      date,
      ...(!date ? { validationError: "Date du paiement invalide" } : {}),
    }];
  });
}