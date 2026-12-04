import type { DossierVue } from "./types";

type Followup = Pick<DossierVue, "suivi_effectue" | "suivi_date_visite" | "suivi_sacs_mais" | "suivi_sacs_soja" | "suivi_quantite_autres" | "montant_total" | "reste_a_payer">;

/** The caller supplies campaign-, agency- and officer-scoped dossiers. */
export function selectFollowups<T extends Followup>(dossiers: T[], start: string, end: string): T[] {
  if (!start || !end || start > end) return [];
  return dossiers.filter((d) => d.suivi_effectue === true && d.suivi_date_visite &&
    d.suivi_date_visite >= start && d.suivi_date_visite <= end)
    .sort((a, b) => (a.suivi_date_visite ?? "").localeCompare(b.suivi_date_visite ?? ""));
}

export function summarizeFollowups(rows: Followup[]) {
  return rows.reduce((total, d) => ({
    count: total.count + 1,
    maize: total.maize + Number(d.suivi_sacs_mais ?? 0),
    soy: total.soy + Number(d.suivi_sacs_soja ?? 0),
    other: total.other + Number(d.suivi_quantite_autres ?? 0),
    amount: total.amount + d.montant_total,
    remaining: total.remaining + d.reste_a_payer,
  }), { count: 0, maize: 0, soy: 0, other: 0, amount: 0, remaining: 0 });
}