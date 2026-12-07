import { describe, expect, it } from "vitest";
import { allocationBalance, memberAllocationBalance, preparePaymentAllocation } from "@/lib/payment-allocations";

const members = [
  { id: "a", nom: "Awa", part_credit: 60000 },
  { id: "b", nom: "Baba", part_credit: 40000 },
];
const drafts = (a: string, b: string) => [{ membre_id: "a", montant: a }, { membre_id: "b", montant: b }];

describe("ventilation des versements par membre", () => {
  it("calcule le montant payé encore à ventiler sans modifier le paiement global", () => {
    const payments = [{ id: "p1", montant: 50000 }, { id: "p2", montant: 30000 }];
    const allocations = [{ remboursement_id: "p1", membre_id: "a", montant: 30000 }, { remboursement_id: "p1", membre_id: "b", montant: 20000 }];
    expect(allocationBalance(payments, allocations)).toEqual({ paid: 80000, allocated: 50000, pending: 30000 });
  });

  it("accepte une ventilation exactement égale au versement", () => {
    const result = preparePaymentAllocation(drafts("30 000", "20 000"), { id: "p1", montant: 50000 }, members, []);
    expect(result).toEqual({ rows: [{ membre_id: "a", montant: 30000 }, { membre_id: "b", montant: 20000 }], total: 50000, error: null });
  });

  it("refuse une somme ventilée supérieure au versement", () => {
    const result = preparePaymentAllocation(drafts("30 001", "20 000"), { id: "p1", montant: 50000 }, members, []);
    expect(result.error).toBe("La somme ventilée dépasse le montant du versement");
  });

  it("refuse de dépasser la part de crédit d’un membre sur plusieurs versements", () => {
    const existing = [{ remboursement_id: "p1", membre_id: "a", montant: 50000 }];
    const result = preparePaymentAllocation(drafts("10 001", ""), { id: "p2", montant: 20000 }, members, existing);
    expect(result.error).toBe("Le total ventilé pour Awa dépasserait sa part de crédit");
  });

  it("remplace la ventilation du versement sans compter deux fois son ancienne valeur", () => {
    const existing = [{ remboursement_id: "p1", membre_id: "a", montant: 50000 }];
    const result = preparePaymentAllocation(drafts("60 000", ""), { id: "p1", montant: 60000 }, members, existing);
    expect(result.error).toBeNull();
    expect(result.rows).toEqual([{ membre_id: "a", montant: 60000 }]);
  });

  it("calcule le reste dû individuel à partir de la part de crédit", () => {
    const allocations = [{ remboursement_id: "p1", membre_id: "a", montant: 25000 }, { remboursement_id: "p2", membre_id: "a", montant: 15000 }];
    expect(memberAllocationBalance("a", 60000, allocations)).toEqual({ paid: 40000, remaining: 20000 });
  });
});
