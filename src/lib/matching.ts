import { computeReste } from "./finance";
import { normalizeText } from "./parse";

export interface MatchableDossier {
  id: string;
  code_dossier: string;
  nom_client: string;
  montant_total: number;
  montant_paye: number;
  reste_a_payer: number;
}

export type MatchStatus = "ok" | "ambigu" | "introuvable" | "invalide";

export interface PaymentLine {
  record: number;
  identifiant: string;
  montant: number | null;
  date: string | null;
  validationError?: string;
}

export interface MatchResult<D extends MatchableDossier = MatchableDossier> {
  line: PaymentLine;
  status: MatchStatus;
  message?: string | undefined;
  dossier?: D | undefined;
  candidates?: D[] | undefined;
  ancienReste?: number | undefined;
  nouveauReste?: number | undefined;
  depasse?: boolean | undefined;
}

/**
 * Match each pasted payment line to exactly one dossier: by code first, then by client name.
 * Several lines for the same dossier accumulate so the estimated reste stays correct.
 */
export function matchPayments<D extends MatchableDossier>(
  lines: PaymentLine[],
  dossiers: D[],
  confirmedRecords?: ReadonlySet<number>,
): MatchResult<D>[] {
  const byCode = new Map<string, D>();
  const byName = new Map<string, D[]>();
  for (const d of dossiers) {
    byCode.set(normalizeText(d.code_dossier), d);
    const key = normalizeText(d.nom_client);
    byName.set(key, [...(byName.get(key) ?? []), d]);
  }
  const running = new Map<string, number>();

  return lines.map((line) => {
    if (line.validationError) {
      return { line, status: "invalide", message: line.validationError };
    }
    if (!line.identifiant.trim()) {
      return { line, status: "invalide", message: "Client ou code manquant" };
    }
    if (line.montant == null || !Number.isFinite(line.montant) || line.montant <= 0) {
      return { line, status: "invalide", message: "Montant invalide" };
    }
    const key = normalizeText(line.identifiant);
    let dossier = byCode.get(key);
    if (!dossier) {
      const candidates = byName.get(key) ?? [];
      if (candidates.length > 1) {
        return {
          line,
          status: "ambigu",
          message: `${candidates.length} dossiers portent ce nom — utilisez le code dossier`,
          candidates,
        };
      }
      dossier = candidates[0];
    }
    if (!dossier) {
      return { line, status: "introuvable", message: "Aucun dossier correspondant" };
    }
    const dejaPaye = running.get(dossier.id) ?? Number(dossier.montant_paye);
    const ancienReste = computeReste(Number(dossier.montant_total), dejaPaye);
    const nouveauPaye = dejaPaye + line.montant;
    if (!confirmedRecords || confirmedRecords.has(line.record)) running.set(dossier.id, nouveauPaye);
    const nouveauReste = computeReste(Number(dossier.montant_total), nouveauPaye);
    return {
      line,
      status: "ok",
      dossier,
      ancienReste,
      nouveauReste,
      depasse: line.montant > ancienReste,
      message: line.montant > ancienReste ? "Dépasse le reste à payer" : undefined,
    };
  });
}
