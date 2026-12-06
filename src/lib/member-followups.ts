export interface MemberFollowupDraft {
  membre_id: string;
  visite: boolean;
  mais: string;
  soja: string;
  autres: string;
  quantite: string;
  observations: string;
}

export function formatMemberQuantity(value: number) {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 6 });
}

function quantity(raw: string, integer: boolean) {
  const n = raw.trim() === "" ? 0 : Number(raw.replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || (integer && (!Number.isInteger(n) || n > 2147483647))) throw new Error("Les quantités doivent être positives ; les sacs de maïs et de soja doivent être entiers.");
  return n;
}

export function prepareMemberFollowup(drafts: MemberFollowupDraft[], effectue: boolean) {
  if (!drafts.length) throw new Error("Aucun membre renseigné");
  if (effectue && !drafts.some((m) => m.visite)) throw new Error("Sélectionnez au moins un membre visité");
  const membres = drafts.map((m) => {
    const visite = effectue && m.visite;
    return {
      membre_id: m.membre_id, visite,
      sacs_mais: visite ? quantity(m.mais, true) : 0,
      sacs_soja: visite ? quantity(m.soja, true) : 0,
      autres_produits: visite ? m.autres.trim() || null : null,
      quantite_autres: visite ? quantity(m.quantite, false) : 0,
      observations: m.observations.trim() || null,
    };
  });
  const totals = membres.reduce((sum, m) => ({ visited: sum.visited + Number(m.visite), maize: sum.maize + m.sacs_mais, soy: sum.soy + m.sacs_soja, other: sum.other + m.quantite_autres }), { visited: 0, maize: 0, soy: 0, other: 0 });
  return { membres, totals };
}