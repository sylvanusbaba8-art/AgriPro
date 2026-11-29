import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { dossierType, phoneContacts } from "@/lib/contacts";
import { buildPreview, guessMapping } from "@/lib/portfolio-import";
import { parseDelimited } from "@/lib/spreadsheet";

const agences = [
  { id: "a1", nom: "Tchaourou" },
  { id: "a2", nom: "Parakou" },
];

describe("modèle d’import du portefeuille", () => {
  it("fournit 14 exemples valides avec des numéros bruts et tous les préfixes de groupement", () => {
    const csv = readFileSync(path.resolve(process.cwd(), "public/downloads/modele-import-portefeuille.csv"), "utf8");
    const grid = parseDelimited(csv);
    const preview = buildPreview(grid, guessMapping(grid[0] ?? []), agences);

    expect(preview).toHaveLength(14);
    expect(preview.flatMap((p) => p.errors)).toEqual([]);
    expect(preview.every((p) => p.row !== null)).toBe(true);

    const rows = preview.flatMap((p) => (p.row ? [p.row] : []));
    for (const prefix of ["GF", "GH", "GM", "CVPS", "CCPS", "CVPM"]) {
      expect(rows.some((row) => row.nom_client.startsWith(prefix) && dossierType(row) === "GROUPEMENT")).toBe(true);
    }
    expect(rows.find((row) => row.nom_client === "Gado Seko")?.telephone).toBeNull();
    expect(rows.find((row) => row.nom_client === "Gado Seko")?.code_dossier).toBeNull();
    expect(rows.find((row) => row.nom_client === "Wahou Sacca")?.montant_total).toBe(1200000);
    expect(rows.find((row) => row.nom_client === "Issa Tapsoba")?.date_echeance).toBe("2027-07-20");
    const group = rows.find((row) => row.nom_client === "GF Espoir de Tchaourou");
    if (!group) throw new Error("Exemple GF absent");
    expect(phoneContacts(group).map((c) => c.role)).toEqual([
      "Président",
      "Secrétaire",
      "Trésorier",
    ]);
    expect(csv).not.toMatch(/Président|Secrétaire|Trésorier|Principal|Secondaire/);
  });
});
