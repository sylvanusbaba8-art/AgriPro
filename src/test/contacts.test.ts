import { describe, expect, it } from "vitest";
import { dossierType, filterDossierType, phoneContacts } from "@/lib/contacts";

const individual = { nom_client: "Koffi", telephone: "97000000 / 96000000" };
describe("contacts multiples", () => {
  it.each(["/", "|", ";"])("accepte le séparateur %s et crée des appels séparés", (separator) => {
    expect(phoneContacts({ ...individual, telephone: `+229 97000000 ${separator} 96000000` }).map((c) => c.href)).toEqual(["tel:+22997000000", "tel:96000000"]);
  });
  it.each(["GH", "GF", "GM", "CVPS", "CVPM", "CCPS"])("détecte le préfixe %s", (prefix) => {
    expect(dossierType({ ...individual, nom_client: `${prefix} Espoir` })).toBe("GROUPEMENT");
  });
  it("ne confond pas un nom individuel avec un préfixe", () => {
    expect(dossierType({ ...individual, nom_client: "Ghislaine" })).toBe("INDIVIDUEL");
  });
  it("détecte un groupement à partir de trois numéros", () => {
    expect(dossierType({ ...individual, telephone: "97 / 96 / 95" })).toBe("GROUPEMENT");
  });
  it("respecte le type explicite", () => {
    expect(dossierType({ ...individual, type_dossier: "GROUPEMENT" })).toBe("GROUPEMENT");
    expect(dossierType({ nom_client: "GH Espoir", telephone: "97 / 96 / 95", type_dossier: "INDIVIDUEL" })).toBe("INDIVIDUEL");
  });
  it("attribue Président, Secrétaire et Trésorier dans cet ordre", () => {
    expect(phoneContacts({ ...individual, telephone: "97 / 96 / 95" }).map((c) => c.role)).toEqual(["Président", "Secrétaire", "Trésorier"]);
  });
  it("attribue Principal et Secondaire aux individus", () => {
    expect(phoneContacts(individual).map((c) => c.role)).toEqual(["Principal", "Secondaire"]);
  });
  it("conserve les libellés existants et la chaîne brute", () => {
    const d = { ...individual, telephone: "97 (Garant) | 96 (Parent / Tuteur)" };
    expect(phoneContacts(d).map((c) => c.role)).toEqual(["Garant", "Parent / Tuteur"]);
    expect(d.telephone).toBe("97 (Garant) | 96 (Parent / Tuteur)");
  });
  it("ignore les segments vides sans décaler les rôles", () => {
    expect(phoneContacts({ ...individual, telephone: " / 97 || 96 / " }).map((c) => c.role)).toEqual(["Principal", "Secondaire"]);
  });
  it("filtre les types sans perdre les données", () => {
    const group = { ...individual, nom_client: "GF Espoir" };
    expect(filterDossierType([individual, group], "INDIVIDUEL")).toEqual([individual]);
    expect(filterDossierType([individual, group], "GROUPEMENT")).toEqual([group]);
    expect(filterDossierType([individual, group], "all")).toHaveLength(2);
  });
});