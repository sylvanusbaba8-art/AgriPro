import { guessColumn, isBlankRowSafe, normalizeText, parseAmount, parseDate } from "./portfolio-helpers";

export type ImportField = "nom_client" | "telephone" | "montant_total" | "date_echeance" | "charge_de_credit" | "agence" | "code_dossier";

export const IMPORT_FIELDS: { key: ImportField; label: string; required: boolean; synonyms: string[] }[] = [
  { key: "nom_client", label: "Nom client", required: true, synonyms: ["nom client", "client", "nom", "beneficiaire"] },
  { key: "telephone", label: "Téléphone", required: false, synonyms: ["telephone", "tel", "contact", "phone"] },
  { key: "montant_total", label: "Montant total", required: true, synonyms: ["montant total", "montant", "credit", "total"] },
  { key: "date_echeance", label: "Date d'échéance", required: true, synonyms: ["date echeance", "echeance", "date"] },
  { key: "charge_de_credit", label: "Chargé de crédit", required: true, synonyms: ["charge de credit", "charge", "agent", "cc"] },
  { key: "agence", label: "Agence", required: true, synonyms: ["agence", "agency"] },
  { key: "code_dossier", label: "Code dossier", required: false, synonyms: ["code dossier", "code", "reference", "ref"] },
];

export type Mapping = Partial<Record<ImportField, number>>;

export function guessMapping(header: unknown[]): Mapping {
  const m: Mapping = {};
  const used = new Set<number>();
  for (const f of IMPORT_FIELDS) {
    const i = guessColumn(header.map((h, idx) => (used.has(idx) ? "" : h)), f.synonyms);
    if (i !== undefined) {
      m[f.key] = i;
      used.add(i);
    }
  }
  return m;
}

export interface ImportRow {
  line: number;
  nom_client: string;
  telephone: string | null;
  montant_total: number;
  date_echeance: string;
  charge_de_credit: string;
  agence_id: string;
  code_dossier: string | null;
}

export interface PreviewRow {
  line: number;
  values: Record<ImportField, string>;
  errors: string[];
  row: ImportRow | null;
}

export function buildPreview(
  grid: unknown[][],
  mapping: Mapping,
  agences: { id: string; nom: string }[],
  existingCodes: Set<string> = new Set(),
): PreviewRow[] {
  const agenceByName = new Map(agences.map((a) => [normalizeText(a.nom), a.id]));
  const seenCodes = new Set<string>();
  const out: PreviewRow[] = [];
  grid.slice(1).forEach((r, i) => {
    if (isBlankRowSafe(r)) return;
    const cell = (k: ImportField) => {
      const idx = mapping[k];
      return idx === undefined ? undefined : r[idx];
    };
    const str = (k: ImportField) => {
      const v = cell(k);
      return v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "").trim();
    };
    const values = Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, str(f.key)])) as Record<ImportField, string>;
    const errors: string[] = [];
    for (const f of IMPORT_FIELDS) if (f.required && !values[f.key]) errors.push(`${f.label} manquant`);
    const montant = parseAmount(cell("montant_total"));
    if (values.montant_total && (montant === null || montant <= 0)) errors.push("Montant invalide");
    const date = parseDate(cell("date_echeance"));
    if (values.date_echeance && !date) errors.push("Date invalide");
    const agenceId = agenceByName.get(normalizeText(values.agence));
    if (values.agence && !agenceId) errors.push(`Agence « ${values.agence} » inconnue`);
    const code = values.code_dossier || null;
    if (code) {
      if (existingCodes.has(code)) errors.push("Code dossier déjà existant");
      else if (seenCodes.has(code)) errors.push("Code dossier en double dans le fichier");
      seenCodes.add(code);
    }
    out.push({
      line: i + 2,
      values,
      errors,
      row:
        errors.length === 0 && montant && date && agenceId
          ? {
              line: i + 2,
              nom_client: values.nom_client,
               telephone: values.telephone ? String(cell("telephone")) : null,
              montant_total: montant,
              date_echeance: date,
              charge_de_credit: values.charge_de_credit,
              agence_id: agenceId,
              code_dossier: code,
            }
          : null,
    });
  });
  return out;
}
