import { parseAmount } from "./parse";

export const MEMBER_ROLES = ["Président", "Secrétaire", "Trésorier", "Membre"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export function creditBalance(total: number, parts: number[]) {
  const assigned = parts.reduce((sum, part) => sum + part, 0);
  return { assigned, remaining: total - assigned, balanced: assigned === total };
}

export function validateMemberPart(raw: string, total: number, otherParts: number[]): { amount: number; error: null } | { amount: null; error: string } {
  const amount = parseAmount(raw);
  if (amount === null || !Number.isSafeInteger(amount) || amount < 0) return { amount: null, error: "Part de crédit invalide" };
  if (creditBalance(total, [...otherParts, amount]).remaining < 0) return { amount: null, error: "Les parts des membres dépasseraient le crédit total du groupement" };
  return { amount, error: null };
}