export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agences: {
        Row: {
          created_at: string
          id: string
          nom: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nom: string
        }
        Update: {
          created_at?: string
          id?: string
          nom?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          delai_doublon_jours: number
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          delai_doublon_jours?: number
          id?: boolean
          updated_at?: string
        }
        Update: {
          delai_doublon_jours?: number
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      campagnes: {
        Row: {
          created_at: string
          date_debut: string | null
          date_fin: string | null
          id: string
          nom: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_debut?: string | null
          date_fin?: string | null
          id?: string
          nom: string
          statut?: string
        }
        Update: {
          created_at?: string
          date_debut?: string | null
          date_fin?: string | null
          id?: string
          nom?: string
          statut?: string
        }
        Relationships: []
      }
      dossiers: {
        Row: {
          agence_id: string
          campagne_id: string
          charge_de_credit: string
          code_dossier: string
          created_at: string
          created_by: string | null
          date_echeance: string
          id: string
          montant_paye: number
          montant_total: number
          nom_client: string
          reste_a_payer: number
          statut: string
          telephone: string | null
          type_dossier: string | null
        }
        ComputedFields: never
        Insert: {
          agence_id: string
          campagne_id: string
          charge_de_credit?: string
          code_dossier?: string
          created_at?: string
          created_by?: string | null
          date_echeance: string
          id?: string
          montant_paye?: number
          montant_total: number
          nom_client: string
          reste_a_payer?: number
          statut?: string
          telephone?: string | null
          type_dossier?: string | null
        }
        Update: {
          agence_id?: string
          campagne_id?: string
          charge_de_credit?: string
          code_dossier?: string
          created_at?: string
          created_by?: string | null
          date_echeance?: string
          id?: string
          montant_paye?: number
          montant_total?: number
          nom_client?: string
          reste_a_payer?: number
          statut?: string
          telephone?: string | null
          type_dossier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dossiers_agence_id_fkey"
            columns: ["agence_id"]
            isOneToOne: false
            referencedRelation: "agences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dossiers_campagne_id_fkey"
            columns: ["campagne_id"]
            isOneToOne: false
            referencedRelation: "campagnes"
            referencedColumns: ["id"]
          },
        ]
      }
      membres_groupement: {
        Row: {
          created_at: string
          dossier_id: string
          id: string
          nom: string
          part_credit: number
          role: string
          telephone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dossier_id: string
          id?: string
          nom: string
          part_credit?: number
          role?: string
          telephone?: string | null
        }
        Update: {
          created_at?: string
          dossier_id?: string
          id?: string
          nom?: string
          part_credit?: number
          role?: string
          telephone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "membres_groupement_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membres_groupement_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers_vue"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          agence_id: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          agence_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
        }
        Update: {
          agence_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_agence_id_fkey"
            columns: ["agence_id"]
            isOneToOne: false
            referencedRelation: "agences"
            referencedColumns: ["id"]
          },
        ]
      }
      remboursements: {
        Row: {
          created_at: string
          created_by: string | null
          date_paiement: string
          dossier_id: string
          id: string
          mode_saisie: string
          montant: number
          reference_lot: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date_paiement?: string
          dossier_id: string
          id?: string
          mode_saisie?: string
          montant: number
          reference_lot?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date_paiement?: string
          dossier_id?: string
          id?: string
          mode_saisie?: string
          montant?: number
          reference_lot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "remboursements_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remboursements_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers_vue"
            referencedColumns: ["id"]
          },
        ]
      }
      suivi_membres: {
        Row: {
          autres_produits: string | null
          id: string
          membre_id: string | null
          nom: string
          observations: string | null
          quantite_autres: number
          role: string
          sacs_mais: number
          sacs_soja: number
          suivi_id: string
          visite: boolean
        }
        ComputedFields: never
        Insert: {
          autres_produits?: string | null
          id?: string
          membre_id?: string | null
          nom: string
          observations?: string | null
          quantite_autres?: number
          role: string
          sacs_mais?: number
          sacs_soja?: number
          suivi_id: string
          visite?: boolean
        }
        Update: {
          autres_produits?: string | null
          id?: string
          membre_id?: string | null
          nom?: string
          observations?: string | null
          quantite_autres?: number
          role?: string
          sacs_mais?: number
          sacs_soja?: number
          suivi_id?: string
          visite?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "suivi_membres_membre_id_fkey"
            columns: ["membre_id"]
            isOneToOne: false
            referencedRelation: "membres_groupement"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suivi_membres_suivi_id_fkey"
            columns: ["suivi_id"]
            isOneToOne: false
            referencedRelation: "dossiers_vue"
            referencedColumns: ["suivi_id"]
          },
          {
            foreignKeyName: "suivi_membres_suivi_id_fkey"
            columns: ["suivi_id"]
            isOneToOne: false
            referencedRelation: "suivis_terrain"
            referencedColumns: ["id"]
          },
        ]
      }
      suivis_terrain: {
        Row: {
          autres_produits: string | null
          created_at: string
          created_by: string | null
          date_visite: string | null
          dossier_id: string
          effectue: boolean
          id: string
          mode_suivi: string
          observations: string | null
          quantite_autres: number
          sacs_mais: number
          sacs_soja: number
        }
        ComputedFields: never
        Insert: {
          autres_produits?: string | null
          created_at?: string
          created_by?: string | null
          date_visite?: string | null
          dossier_id: string
          effectue?: boolean
          id?: string
          mode_suivi?: string
          observations?: string | null
          quantite_autres?: number
          sacs_mais?: number
          sacs_soja?: number
        }
        Update: {
          autres_produits?: string | null
          created_at?: string
          created_by?: string | null
          date_visite?: string | null
          dossier_id?: string
          effectue?: boolean
          id?: string
          mode_suivi?: string
          observations?: string | null
          quantite_autres?: number
          sacs_mais?: number
          sacs_soja?: number
        }
        Relationships: [
          {
            foreignKeyName: "suivis_terrain_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suivis_terrain_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers_vue"
            referencedColumns: ["id"]
          },
        ]
      }
      user_agences: {
        Row: {
          agence_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agence_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          agence_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_agences_agence_id_fkey"
            columns: ["agence_id"]
            isOneToOne: false
            referencedRelation: "agences"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      ventilations_remboursements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          membre_id: string
          montant: number
          remboursement_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          membre_id: string
          montant: number
          remboursement_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          membre_id?: string
          montant?: number
          remboursement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ventilations_remboursements_membre_id_fkey"
            columns: ["membre_id"]
            isOneToOne: false
            referencedRelation: "membres_groupement"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ventilations_remboursements_remboursement_id_fkey"
            columns: ["remboursement_id"]
            isOneToOne: false
            referencedRelation: "remboursements"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      dossiers_vue: {
        Row: {
          agence_id: string | null
          agence_nom: string | null
          campagne_id: string | null
          charge_de_credit: string | null
          code_dossier: string | null
          created_at: string | null
          created_by: string | null
          date_echeance: string | null
          id: string | null
          montant_paye: number | null
          montant_total: number | null
          nom_client: string | null
          reste_a_payer: number | null
          statut: string | null
          suivi_autres_produits: string | null
          suivi_date_visite: string | null
          suivi_effectue: boolean | null
          suivi_id: string | null
          suivi_observations: string | null
          suivi_quantite_autres: number | null
          suivi_sacs_mais: number | null
          suivi_sacs_soja: number | null
          telephone: string | null
          type_dossier: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "dossiers_agence_id_fkey"
            columns: ["agence_id"]
            isOneToOne: false
            referencedRelation: "agences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dossiers_campagne_id_fkey"
            columns: ["campagne_id"]
            isOneToOne: false
            referencedRelation: "campagnes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      assign_user_access: {
        Args: {
          _agence_ids: string[]
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      can_access_agence: { Args: { _agence_id: string }; Returns: boolean }
      can_access_dossier: { Args: { _dossier_id: string }; Returns: boolean }
      can_access_dossier_row: {
        Args: { _agence_id: string; _charge_de_credit: string }
        Returns: boolean
      }
      can_manage_agence: { Args: { _agence_id: string }; Returns: boolean }
      can_manage_dossier: { Args: { _dossier_id: string }; Returns: boolean }
      enregistrer_suivi_membres: {
        Args: {
          _date: string
          _dossier_id: string
          _effectue: boolean
          _membres: Json
          _observations: string
        }
        Returns: string
      }
      has_any_role: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      user_agence: { Args: { _user_id: string }; Returns: string }
      user_full_name: { Args: { _user_id: string }; Returns: string }
      ventiler_remboursement: {
        Args: { _remboursement_id: string; _ventilations: Json }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "superviseur"
        | "chef_agence"
        | "charge_credit"
        | "super_admin"
        | "charge_recouvrement"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "superviseur",
        "chef_agence",
        "charge_credit",
        "super_admin",
        "charge_recouvrement",
      ],
    },
  },
} as const
