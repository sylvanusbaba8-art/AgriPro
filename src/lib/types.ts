export type AppRole = "super_admin" | "superviseur" | "chef_agence" | "charge_credit" | "charge_recouvrement";
export type Statut = "EN_COURS" | "EN_RETARD" | "SOLDE";

export interface Agence {
  id: string;
  nom: string;
}

export interface Campagne {
  id: string;
  nom: string;
  date_debut: string | null;
  date_fin: string | null;
  statut: "ACTIVE" | "CLOTUREE" | string;
}

export interface DossierVue {
  id: string;
  code_dossier: string;
  campagne_id: string;
  nom_client: string;
  telephone: string | null;
  type_dossier?: "INDIVIDUEL" | "GROUPEMENT" | null;
  agence_id: string;
  agence_nom: string;
  charge_de_credit: string;
  montant_total: number;
  montant_paye: number;
  reste_a_payer: number;
  date_echeance: string;
  statut: Statut;
  created_at: string;
  suivi_id: string | null;
  suivi_effectue: boolean | null;
  suivi_date_visite: string | null;
  suivi_sacs_mais: number | null;
  suivi_sacs_soja: number | null;
  suivi_autres_produits: string | null;
  suivi_quantite_autres: number | null;
  suivi_observations: string | null;
}

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  superviseur: "Superviseur",
  chef_agence: "Chef d'agence",
  charge_credit: "Chargé de crédit",
  charge_recouvrement: "Chargé de recouvrement",
};

export const STATUT_LABELS: Record<Statut, string> = {
  EN_COURS: "En cours",
  EN_RETARD: "En retard",
  SOLDE: "Soldé",
};
