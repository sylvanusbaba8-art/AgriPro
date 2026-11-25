import { describe, expect, it } from "vitest";
import { buildPreview, guessMapping } from "@/lib/portfolio-import";

const agences = [{ id: "a1", nom: "Tchaourou" }];
const header = ["Nom client", "Téléphone", "Montant total", "Date d'échéance", "Chargé de crédit", "Agence", "Code dossier"];

describe("import du portefeuille", () => {
  it("accepte une ligne complète", () => {
    const grid = [header, ["Koffi", "97000000", "250 000", "15/03/2027", "Awa", "tchaourou", ""]];
    const [p] = buildPreview(grid, guessMapping(header), agences);
    expect(p?.row).toMatchObject({ montant_total: 250000, date_echeance: "2027-03-15", agence_id: "a1", code_dossier: null });
  });
  it("signale une ligne incomplète ou invalide", () => {
    const grid = [header, ["", "", "abc", "32/13/2027", "Awa", "Parakou", ""]];
    const [p] = buildPreview(grid, guessMapping(header), agences);
    expect(p?.row).toBeNull();
    expect(p?.errors).toEqual(["Nom client manquant", "Montant invalide", "Date invalide", "Agence « Parakou » inconnue"]);
  });
  it("refuse un code dossier déjà existant", () => {
    const grid = [header, ["Koffi", "", "1000", "2027-01-01", "Awa", "Tchaourou", "AGR-00001"]];
    const [p] = buildPreview(grid, guessMapping(header), agences, new Set(["AGR-00001"]));
    expect(p?.errors).toContain("Code dossier déjà existant");
  });
});
