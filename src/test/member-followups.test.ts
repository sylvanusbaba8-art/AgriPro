import { describe, expect, it } from "vitest";
import { prepareMemberFollowup, type MemberFollowupDraft } from "@/lib/member-followups";

const draft = (id: string, overrides: Partial<MemberFollowupDraft> = {}): MemberFollowupDraft => ({ membre_id: id, visite: true, mais: "2", soja: "3", autres: "Riz", quantite: "1,5", observations: "Stock sec", ...overrides });
describe("suivi membre par membre", () => {
  it("cumule indépendamment les récoltes des membres visités", () => {
    expect(prepareMemberFollowup([draft("a"), draft("b", { mais: "5", soja: "7", quantite: "2" })], true).totals).toEqual({ visited: 2, maize: 7, soy: 10, other: 3.5 });
  });
  it("exclut les récoltes d’un membre non visité", () => {
    const result = prepareMemberFollowup([draft("a"), draft("b", { visite: false, mais: "999" })], true);
    expect(result.totals.maize).toBe(2);
    expect(result.membres[1]).toMatchObject({ visite: false, sacs_mais: 0, sacs_soja: 0, quantite_autres: 0, autres_produits: null });
  });
  it("enregistre un suivi non effectué sans récoltes", () => {
    expect(prepareMemberFollowup([draft("a")], false).totals).toEqual({ visited: 0, maize: 0, soy: 0, other: 0 });
  });
  it("exige au moins un membre visité pour une visite effectuée", () => {
    expect(() => prepareMemberFollowup([draft("a", { visite: false })], true)).toThrow();
  });
  it("refuse les quantités négatives, non finies et les fractions de sacs", () => {
    for (const value of ["-1", "NaN", "Infinity", "2.5"]) expect(() => prepareMemberFollowup([draft("a", { mais: value })], true)).toThrow();
  });
});