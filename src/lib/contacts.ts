import { normalizeText } from "./parse";

export type DossierType = "INDIVIDUEL" | "GROUPEMENT";
export interface ContactSource {
  nom_client: string;
  telephone: string | null;
  type_dossier?: DossierType | null;
}

function parts(phone: string | null): string[] {
  return (phone ?? "").split(/[/|;](?![^()]*\))/).map((s) => s.trim()).filter(Boolean);
}

export function dossierType(d: ContactSource): DossierType {
  if (d.type_dossier) return d.type_dossier;
  return /^(gh|gf|gm|cvps|cvpm|ccps)\b/.test(normalizeText(d.nom_client)) ||
    parts(d.telephone).filter((s) => /\d/.test(s.replace(/\([^)]*\)/g, ""))).length >= 3
    ? "GROUPEMENT" : "INDIVIDUEL";
}

export function phoneContacts(d: ContactSource) {
  const group = dossierType(d) === "GROUPEMENT";
  return parts(d.telephone).flatMap((raw) => {
    const label = raw.match(/\(([^)]*)\)/)?.[1]?.trim();
    const number = raw.replace(/\([^)]*\)/g, "").trim();
    const digits = number.replace(/\D/g, "");
    if (!digits) return [];
    return [{ number, href: `tel:${number.startsWith("+") ? "+" : ""}${digits}`, label }];
  }).map((contact, i) => ({
    ...contact,
    role: contact.label || (group ? ["Président", "Secrétaire", "Trésorier"][i] : ["Principal", "Secondaire"][i]) || `Contact ${i + 1}`,
  }));
}

export function filterDossierType<T extends ContactSource>(rows: T[], type: DossierType | "all"): T[] {
  return type === "all" ? rows : rows.filter((d) => dossierType(d) === type);
}