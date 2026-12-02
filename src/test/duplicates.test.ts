import { describe, expect, it } from "vitest";
import { findDuplicates } from "@/lib/duplicates";

const existing = [{ dossier_id: "a", montant: 50000, date_paiement: "2026-11-25" }];
describe("anti-doublon des versements", () => {
  it("signale un même montant sur le même dossier dans le délai", () => {
    expect(findDuplicates([{ key: 1, dossier_id: "a", montant: 50000, date: "2026-12-02" }], existing, 7)).toEqual([{ key: 1, date: "2026-11-25", jours: 7 }]);
  });
  it("ignore au-delà du délai, autre montant ou autre dossier", () => {
    const c = [
      { key: 1, dossier_id: "a", montant: 50000, date: "2026-12-03" },
      { key: 2, dossier_id: "a", montant: 40000, date: "2026-11-26" },
      { key: 3, dossier_id: "b", montant: 50000, date: "2026-11-26" },
    ];
    expect(findDuplicates(c, existing, 7)).toEqual([]);
  });
  it("désactivé quand le délai vaut 0", () => {
    expect(findDuplicates([{ key: 1, dossier_id: "a", montant: 50000, date: "2026-11-25" }], existing, 0)).toEqual([]);
  });
});
