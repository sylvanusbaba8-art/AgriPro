import { describe, expect, it } from "vitest";
import { accessFor, assignmentError } from "@/lib/access";

describe("Hiérarchie des cinq rôles", () => {
  it("réserve l'administration au compte suprême", () => {
    expect(accessFor(["super_admin"]).isSuperAdmin).toBe(true);
    expect(accessFor(["superviseur"]).isSuperAdmin).toBe(false);
  });
  it("permet au superviseur plusieurs agences", () => {
    expect(accessFor(["superviseur"]).canChooseAgence).toBe(true);
    expect(assignmentError("superviseur", ["a", "b"])).toBeNull();
    expect(assignmentError("superviseur", [])).not.toBeNull();
  });
  it("limite le chef à une agence", () => {
    expect(accessFor(["chef_agence"]).canChooseAgence).toBe(false);
    expect(assignmentError("chef_agence", ["a", "b"])).not.toBeNull();
    expect(assignmentError("chef_agence", ["a"])).toBeNull();
  });
  it("limite le CC à ses dossiers et interdit l'import", () => {
    expect(accessFor(["charge_credit"]).ownPortfolioOnly).toBe(true);
    expect(accessFor(["charge_credit"]).canImport).toBe(false);
    expect(assignmentError("charge_credit", ["a", "b"])).not.toBeNull();
  });
  it("donne au CR tous les dossiers de son agence sans import", () => {
    expect(accessFor(["charge_recouvrement"]).ownPortfolioOnly).toBe(false);
    expect(accessFor(["charge_recouvrement"]).canImport).toBe(false);
    expect(assignmentError("charge_recouvrement", ["a", "b"])).not.toBeNull();
  });
  it("autorise l'import uniquement aux trois rôles de direction", () => {
    for (const role of ["super_admin", "superviseur", "chef_agence"] as const) expect(accessFor([role]).canImport).toBe(true);
    expect(accessFor([]).canImport).toBe(false);
  });
  it("empêche d'attribuer le rôle suprême et permet la suspension", () => {
    expect(assignmentError("super_admin", ["a"])).not.toBeNull();
    expect(assignmentError(null, [])).toBeNull();
  });
});