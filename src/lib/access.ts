import type { AppRole } from "./types";

export function accessFor(roles: readonly AppRole[]) {
  const isSuperAdmin = roles.includes("super_admin");
  const isSuperviseur = roles.includes("superviseur");
  const isChef = roles.includes("chef_agence");
  const isCC = roles.includes("charge_credit");
  const isCR = roles.includes("charge_recouvrement");
  const canManage = isSuperAdmin || isSuperviseur || isChef;
  return { isSuperAdmin, isSuperviseur, isChef, isCC, isCR,
    canManage, canImport: canManage, canChooseAgence: isSuperAdmin || isSuperviseur,
    ownPortfolioOnly: isCC && !canManage && !isCR };
}

export function assignmentError(role: AppRole | null, agencies: readonly string[]): string | null {
  if (role === "super_admin") return "Le compte suprême ne peut pas être modifié.";
  if (!role) return null;
  if (role === "superviseur") return agencies.length ? null : "Sélectionnez au moins une agence.";
  return agencies.length === 1 ? null : "Sélectionnez une seule agence.";
}