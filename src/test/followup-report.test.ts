import { describe, expect, it } from "vitest";
import { selectFollowups, summarizeFollowups } from "@/lib/followup-report";

const base = { suivi_effectue: true, suivi_date_visite: "2026-12-01", suivi_sacs_mais: 3, suivi_sacs_soja: 4, suivi_quantite_autres: 2, montant_total: 250000, reste_a_payer: 150000 };
describe("rapport des suivis effectués", () => {
  it("inclut les deux bornes de la période et exclut les dates extérieures", () => {
    const rows = ["2026-11-30", "2026-12-01", "2026-12-04", "2026-12-05"].map((date) => ({ ...base, suivi_date_visite: date }));
    expect(selectFollowups(rows, "2026-12-01", "2026-12-04").map((d) => d.suivi_date_visite)).toEqual(["2026-12-01", "2026-12-04"]);
  });
  it("exclut les suivis non effectués et sans date, mais conserve les clients soldés suivis", () => {
    expect(selectFollowups([{ ...base, suivi_effectue: false }, { ...base, suivi_date_visite: null }, { ...base, reste_a_payer: 0 }], "2026-12-01", "2026-12-04")).toEqual([{ ...base, reste_a_payer: 0 }]);
  });
  it("ne produit aucun rapport pour une période inversée", () => {
    expect(selectFollowups([base], "2026-12-04", "2026-12-01")).toEqual([]);
  });
  it("cumule uniquement les suivis sélectionnés, stocks et montants inclus", () => {
    const rows = selectFollowups([base, { ...base, suivi_date_visite: "2026-12-04", suivi_sacs_mais: null, suivi_sacs_soja: 1, suivi_quantite_autres: null, reste_a_payer: 50000 }, { ...base, suivi_effectue: false }], "2026-12-01", "2026-12-04");
    expect(summarizeFollowups(rows)).toEqual({ count: 2, maize: 3, soy: 5, other: 2, amount: 500000, remaining: 200000 });
  });
});