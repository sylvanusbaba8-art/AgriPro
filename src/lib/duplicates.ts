import { daysBetween } from "./finance";

export interface PaymentCandidate { key: number; dossier_id: string; montant: number; date: string }
export interface ExistingPayment { dossier_id: string; montant: number; date_paiement: string }
export interface DuplicateHit { key: number; date: string; jours: number }

/** Same dossier, same amount, within windowDays (either direction) of an already recorded payment. */
export function findDuplicates(candidates: PaymentCandidate[], existing: ExistingPayment[], windowDays: number): DuplicateHit[] {
  if (windowDays <= 0) return [];
  return candidates.flatMap((c) => {
    const hits = existing
      .filter((e) => e.dossier_id === c.dossier_id && Number(e.montant) === Number(c.montant))
      .map((e) => ({ date: e.date_paiement.slice(0, 10), jours: Math.abs(daysBetween(e.date_paiement, c.date)) }))
      .filter((h) => h.jours <= windowDays)
      .sort((a, b) => a.jours - b.jours);
    return hits[0] ? [{ key: c.key, ...hits[0] }] : [];
  });
}

export function duplicateMessage(h: DuplicateHit): string {
  return h.jours === 0 ? "Un montant identique a déjà été encaissé le même jour" : `Un montant identique a déjà été encaissé il y a ${h.jours} jour${h.jours > 1 ? "s" : ""}`;
}
