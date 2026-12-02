import { supabase } from "@/integrations/supabase/client";
import { findDuplicates, type DuplicateHit, type PaymentCandidate } from "./duplicates";

export async function fetchDuplicateWindow(): Promise<number> {
  const { data, error } = await supabase.from("app_settings").select("delai_doublon_jours").maybeSingle();
  if (error) throw error;
  return data?.delai_doublon_jours ?? 7;
}

/** Reads fresh history from the database so the check also covers payments entered by colleagues. */
export async function checkDuplicates(candidates: PaymentCandidate[]): Promise<DuplicateHit[]> {
  if (!candidates.length) return [];
  const days = await fetchDuplicateWindow();
  if (days <= 0) return [];
  const dates = candidates.map((c) => c.date).sort();
  const shift = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const ids = [...new Set(candidates.map((c) => c.dossier_id))];
  const existing = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase.from("remboursements").select("dossier_id, montant, date_paiement")
      .in("dossier_id", ids.slice(i, i + 200)).gte("date_paiement", shift(dates[0]!, -days)).lte("date_paiement", shift(dates.at(-1)!, days));
    if (error) throw error;
    existing.push(...(data ?? []));
  }
  return findDuplicates(candidates, existing, days);
}
