import { describe, expect, it } from "vitest";
import { creditBalance, validateMemberPart } from "@/lib/group-members";

describe("parts de crédit des membres", () => {
  it("autorise la saisie progressive sans dépasser le crédit global", () => {
    expect(validateMemberPart("40 000", 100000, [30000])).toEqual({ amount: 40000, error: null });
    expect(creditBalance(100000, [30000, 40000])).toEqual({ assigned: 70000, remaining: 30000, balanced: false });
  });
  it("refuse une répartition supérieure au crédit du groupement", () => {
    expect(validateMemberPart("70 001", 100000, [30000]).error).not.toBeNull();
  });
  it("reconnaît une répartition exactement équilibrée", () => {
    expect(creditBalance(100000, [30000, 70000])).toEqual({ assigned: 100000, remaining: 0, balanced: true });
  });
  it("refuse une part négative ou non renseignée", () => {
    expect(validateMemberPart("-1", 100000, []).error).not.toBeNull();
    expect(validateMemberPart("", 100000, []).error).not.toBeNull();
    expect(validateMemberPart("0", 100000, [])).toEqual({ amount: 0, error: null });
  });
});