import { describe, expect, it } from "vitest";
import { matchPayments } from "@/lib/matching";
import { guessPaymentMapping, readPaymentLines } from "@/lib/payment-import";
import { parseDelimited } from "@/lib/spreadsheet";

const dossiers = [
  { id: "a", code_dossier: "AGR-00001", nom_client: "Koffi Adjovi", montant_total: 100000, montant_paye: 20000, reste_a_payer: 80000 },
  { id: "b", code_dossier: "AGR-00002", nom_client: "Awa Sanni", montant_total: 50000, montant_paye: 0, reste_a_payer: 50000 },
  { id: "c", code_dossier: "AGR-00003", nom_client: "Awa Sanni", montant_total: 50000, montant_paye: 0, reste_a_payer: 50000 },
];

describe("import des versements", () => {
  it("lit le montant et utilise la date par défaut uniquement si la date est absente", () => {
    const grid = parseDelimited("Nom client;Montant versé;Date\nKoffi Adjovi;25 000;\nAGR-00001;10000;31/02/2026");
    const lines = readPaymentLines(grid, guessPaymentMapping(grid[0] ?? []), "2026-11-26");
    expect(lines[0]).toMatchObject({ identifiant: "Koffi Adjovi", montant: 25000, date: "2026-11-26" });
    expect(matchPayments(lines, dossiers)[1]).toMatchObject({ status: "invalide", message: "Date du paiement invalide" });
  });
  it("accepte les dates Excel et ignore les lignes vides", () => {
    const lines = readPaymentLines([["Identifiant", "Montant", "Date"], ["AGR-00001", 30000, 25569], ["", "", ""]], { identifiant: 0, montant: 1, date: 2 }, "2026-11-26");
    expect(lines).toEqual([{ record: 2, identifiant: "AGR-00001", montant: 30000, date: "1970-01-01" }]);
  });
  it("signale les homonymes et introuvables et privilégie le code dossier", () => {
    const result = matchPayments(["Awa Sanni", "Inconnu", "AGR-00002"].map((identifiant, i) => ({ record: i + 2, identifiant, montant: 10000, date: "2026-11-26" })), dossiers);
    expect(result.map((r) => r.status)).toEqual(["ambigu", "introuvable", "ok"]);
    expect(result[2]?.dossier?.id).toBe("b");
  });
  it("ne cumule que les lignes confirmées et recalcule après désélection", () => {
    const lines = [30000, 20000].map((montant, i) => ({ record: i + 2, identifiant: "AGR-00001", montant, date: "2026-11-26" }));
    const both = matchPayments(lines, dossiers, new Set([2, 3]));
    expect(both[1]).toMatchObject({ ancienReste: 50000, nouveauReste: 30000 });
    const secondOnly = matchPayments(lines, dossiers, new Set([3]));
    expect(secondOnly[1]).toMatchObject({ ancienReste: 80000, nouveauReste: 60000 });
  });
  it("bloque les montants invalides et signale les dépassements", () => {
    const result = matchPayments([0, -1, NaN, 90000].map((montant, i) => ({ record: i + 2, identifiant: "AGR-00001", montant, date: null })), dossiers);
    expect(result.map((r) => r.status)).toEqual(["invalide", "invalide", "invalide", "ok"]);
    expect(result[3]).toMatchObject({ ancienReste: 80000, nouveauReste: 0, depasse: true });
  });
});