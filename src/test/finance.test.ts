import { describe, expect, it } from "vitest";
import { computeKpis, computeReste, effectiveStatut, joursRetard, selectOverdue, trancheRetard } from "@/lib/finance";
import { formatFCFA } from "@/lib/format";
import { matchPayments } from "@/lib/matching";
import { parseAmount, parseDate } from "@/lib/parse";

describe("règles de recouvrement", () => {
  it("formate les montants en FCFA avec des espaces", () => {
    expect(formatFCFA(250000)).toBe("250 000 FCFA");
    expect(formatFCFA(1250000)).toBe("1 250 000 FCFA");
  });

  it("reste à payer = max(0, total - payé)", () => {
    expect(computeReste(250000, 100000)).toBe(150000);
    expect(computeReste(250000, 300000)).toBe(0);
  });

  it("dossier soldé quand le reste est à 0", () => {
    expect(effectiveStatut({ reste_a_payer: 0, date_echeance: "2026-01-01" }, "2026-11-24")).toBe("SOLDE");
  });

  it("en retard seulement après la date d'échéance avec un reste > 0", () => {
    expect(effectiveStatut({ reste_a_payer: 10, date_echeance: "2026-11-24" }, "2026-11-24")).toBe("EN_COURS");
    expect(effectiveStatut({ reste_a_payer: 10, date_echeance: "2026-11-23" }, "2026-11-24")).toBe("EN_RETARD");
  });

  it("jours de retard = aujourd'hui - échéance", () => {
    expect(joursRetard("2026-11-01", 5000, "2026-11-24")).toBe(23);
    expect(joursRetard("2026-11-01", 0, "2026-11-24")).toBe(0);
  });

  it("tranches de retard 1-15, 16-30, +30", () => {
    expect(trancheRetard(15)).toBe("1-15");
    expect(trancheRetard(16)).toBe("16-30");
    expect(trancheRetard(30)).toBe("16-30");
    expect(trancheRetard(31)).toBe("30+");
    expect(trancheRetard(0)).toBeNull();
  });

  it("la vue en retard exclut les soldés et les échéances non dépassées, indépendamment du statut stocké", () => {
    const rows = [
      { id: "retard", reste_a_payer: 150000, date_echeance: "2026-11-26", statut: "EN_COURS" },
      { id: "solde", reste_a_payer: 0, date_echeance: "2026-10-01", statut: "EN_RETARD" },
      { id: "aujourdhui", reste_a_payer: 50000, date_echeance: "2026-11-27", statut: "EN_RETARD" },
      { id: "futur", reste_a_payer: 50000, date_echeance: "2026-12-01", statut: "EN_RETARD" },
    ];
    expect(selectOverdue(rows, "2026-11-27").map((d) => d.id)).toEqual(["retard"]);
  });

  it("trie les dossiers du plus grand retard au plus récent sans modifier la source", () => {
    const rows = [
      { id: "recent", reste_a_payer: 100, date_echeance: "2026-11-26" },
      { id: "ancien", reste_a_payer: 100, date_echeance: "2026-10-01" },
      { id: "moyen", reste_a_payer: 100, date_echeance: "2026-11-01" },
    ];
    expect(selectOverdue(rows, "2026-11-27").map((d) => d.id)).toEqual(["ancien", "moyen", "recent"]);
    expect(rows.map((d) => d.id)).toEqual(["recent", "ancien", "moyen"]);
  });

  it.each([
    ["1-15", [1, 15]],
    ["16-30", [16, 30]],
    ["30+", [31, 57]],
  ] as const)("filtre la tranche %s aux bornes exactes", (tranche, expected) => {
    const rows = [
      { reste_a_payer: 100, date_echeance: "2026-11-26" },
      { reste_a_payer: 100, date_echeance: "2026-11-12" },
      { reste_a_payer: 100, date_echeance: "2026-11-11" },
      { reste_a_payer: 100, date_echeance: "2026-10-28" },
      { reste_a_payer: 100, date_echeance: "2026-10-27" },
      { reste_a_payer: 100, date_echeance: "2026-10-01" },
    ];
    expect(selectOverdue(rows, "2026-11-27", tranche).map((d) => joursRetard(d.date_echeance, d.reste_a_payer, "2026-11-27")))
      .toEqual([...expected].reverse());
  });

  it("PAR = somme des restes des dossiers en retard", () => {
    const k = computeKpis(
      [
        { montant_total: 100, montant_paye: 40, reste_a_payer: 60, date_echeance: "2026-10-01", suivi_effectue: true },
        { montant_total: 200, montant_paye: 0, reste_a_payer: 200, date_echeance: "2026-12-31", suivi_effectue: false },
      ],
      "2026-11-24",
    );
    expect(k.montantEnRetard).toBe(60);
    expect(k.tauxRecouvrement).toBeCloseTo((40 / 300) * 100);
    expect(k.tauxCouvertureSuivis).toBe(50);
  });
});

describe("lecture des imports", () => {
  it("lit les montants FCFA", () => {
    expect(parseAmount("250 000")).toBe(250000);
    expect(parseAmount("250.000 FCFA")).toBe(250000);
    expect(parseAmount("abc")).toBeNull();
  });
  it("lit les dates jj/mm/aaaa", () => {
    expect(parseDate("31/12/2026")).toBe("2026-12-31");
    expect(parseDate("2026-12-31")).toBe("2026-12-31");
    expect(parseDate("31/02/2026")).toBeNull();
  });
});

describe("remboursements groupés", () => {
  const dossiers = [
    { id: "a", code_dossier: "AGR-00001", nom_client: "Koffi Adjovi", montant_total: 100000, montant_paye: 0, reste_a_payer: 100000 },
    { id: "b", code_dossier: "AGR-00002", nom_client: "Awa Sanni", montant_total: 50000, montant_paye: 0, reste_a_payer: 50000 },
    { id: "c", code_dossier: "AGR-00003", nom_client: "Awa Sanni", montant_total: 80000, montant_paye: 0, reste_a_payer: 80000 },
  ];
  it("reconnaît par code, signale les homonymes et les inconnus", () => {
    const r = matchPayments(
      [
        { record: 2, identifiant: "agr-00001", montant: 30000, date: null },
        { record: 3, identifiant: "Awa Sanni", montant: 10000, date: null },
        { record: 4, identifiant: "Inconnu", montant: 10000, date: null },
      ],
      dossiers,
    );
    expect(r.map((x) => x.status)).toEqual(["ok", "ambigu", "introuvable"]);
    expect(r[0]?.nouveauReste).toBe(70000);
  });
  it("cumule plusieurs versements sur le même dossier", () => {
    const r = matchPayments(
      [
        { record: 2, identifiant: "Koffi Adjovi", montant: 60000, date: null },
        { record: 3, identifiant: "AGR-00001", montant: 60000, date: null },
      ],
      dossiers,
    );
    expect(r[1]?.ancienReste).toBe(40000);
    expect(r[1]?.nouveauReste).toBe(0);
    expect(r[1]?.depasse).toBe(true);
  });
});
