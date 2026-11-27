import type { DossierVue, Statut } from "./types";

export function computeReste(montantTotal: number, montantPaye: number): number {
  return Math.max(0, montantTotal - montantPaye);
}

function isoToUTC(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Whole days from `fromISO` to `toISO` (positive when `toISO` is later). */
export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((isoToUTC(toISO) - isoToUTC(fromISO)) / 86_400_000);
}

/** jours_retard = aujourd'hui - date_echeance, only when something is still owed. */
export function joursRetard(dateEcheance: string, reste: number, today: string): number {
  if (reste <= 0) return 0;
  return Math.max(0, daysBetween(dateEcheance, today));
}

export function effectiveStatut(
  d: { reste_a_payer: number; date_echeance: string },
  today: string,
): Statut {
  if (d.reste_a_payer <= 0) return "SOLDE";
  if (today > d.date_echeance.slice(0, 10)) return "EN_RETARD";
  return "EN_COURS";
}

export type Tranche = "1-15" | "16-30" | "30+";
export const TRANCHE_LABELS: Record<Tranche, string> = {
  "1-15": "1-15 jours",
  "16-30": "16-30 jours",
  "30+": "+30 jours",
};

export function trancheRetard(jours: number): Tranche | null {
  if (jours <= 0) return null;
  if (jours <= 15) return "1-15";
  if (jours <= 30) return "16-30";
  return "30+";
}

/** Filter before sorting; never trust the stored status for overdue selection. */
export function selectOverdue<T extends { reste_a_payer: number; date_echeance: string }>(
  dossiers: T[],
  today: string,
  tranche: Tranche | "all" = "all",
): T[] {
  return dossiers
    .filter((d) => effectiveStatut(d, today) === "EN_RETARD" &&
      (tranche === "all" || trancheRetard(joursRetard(d.date_echeance, d.reste_a_payer, today)) === tranche))
    .sort((a, b) => joursRetard(b.date_echeance, b.reste_a_payer, today) - joursRetard(a.date_echeance, a.reste_a_payer, today));
}

export interface Kpis {
  totalAttendu: number;
  totalRecouvre: number;
  tauxRecouvrement: number;
  resteARecouvrer: number;
  montantEnRetard: number;
  nbDossiers: number;
  nbEnRetard: number;
  nbSoldes: number;
  nbSuivis: number;
  tauxCouvertureSuivis: number;
}

type KpiInput = Pick<
  DossierVue,
  "montant_total" | "montant_paye" | "reste_a_payer" | "date_echeance" | "suivi_effectue"
>;

export function computeKpis(dossiers: KpiInput[], today: string): Kpis {
  let totalAttendu = 0;
  let totalRecouvre = 0;
  let resteARecouvrer = 0;
  let montantEnRetard = 0;
  let nbEnRetard = 0;
  let nbSoldes = 0;
  let nbSuivis = 0;
  for (const d of dossiers) {
    totalAttendu += Number(d.montant_total);
    totalRecouvre += Number(d.montant_paye);
    resteARecouvrer += Number(d.reste_a_payer);
    const s = effectiveStatut(d, today);
    if (s === "EN_RETARD") {
      nbEnRetard++;
      montantEnRetard += Number(d.reste_a_payer);
    }
    if (s === "SOLDE") nbSoldes++;
    if (d.suivi_effectue) nbSuivis++;
  }
  const n = dossiers.length;
  return {
    totalAttendu,
    totalRecouvre,
    tauxRecouvrement: totalAttendu > 0 ? (totalRecouvre / totalAttendu) * 100 : 0,
    resteARecouvrer,
    montantEnRetard,
    nbDossiers: n,
    nbEnRetard,
    nbSoldes,
    nbSuivis,
    tauxCouvertureSuivis: n > 0 ? (nbSuivis / n) * 100 : 0,
  };
}

export interface CcSummary extends Kpis {
  cc: string;
  agences: string[];
}

export function summaryByCC(
  dossiers: (KpiInput & Pick<DossierVue, "charge_de_credit" | "agence_nom">)[],
  today: string,
): CcSummary[] {
  const groups = new Map<string, typeof dossiers>();
  for (const d of dossiers) {
    const key = d.charge_de_credit?.trim() || "Non assigné";
    const list = groups.get(key) ?? [];
    list.push(d);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .map(([cc, list]) => ({
      cc,
      agences: [...new Set(list.map((d) => d.agence_nom))],
      ...computeKpis(list, today),
    }))
    .sort((a, b) => b.montantEnRetard - a.montantEnRetard || a.cc.localeCompare(b.cc));
}
