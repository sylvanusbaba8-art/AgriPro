import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Agence, Campagne } from "@/lib/types";
import { useAuth } from "./use-auth";

interface ScopeState {
  campagnes: Campagne[];
  agences: Agence[];
  campagneId: string | null;
  setCampagneId: (id: string) => void;
  campagne: Campagne | null;
  /** "all" or an agence id. Locked to the user's agency unless superviseur. */
  agenceId: string;
  setAgenceId: (id: string) => void;
  /** "all" or a CC name */
  cc: string;
  setCc: (cc: string) => void;
  loading: boolean;
}

const ScopeContext = createContext<ScopeState | null>(null);
const CAMPAGNE_KEY = "agri.campagneId";

export const campagnesQuery = {
  queryKey: ["campagnes"],
  queryFn: async (): Promise<Campagne[]> => {
    const { data, error } = await supabase.from("campagnes").select("*").order("date_debut", { ascending: false, nullsFirst: false });
    if (error) throw error;
    return data as Campagne[];
  },
};

export const agencesQuery = {
  queryKey: ["agences"],
  queryFn: async (): Promise<Agence[]> => {
    const { data, error } = await supabase.from("agences").select("id, nom").order("nom");
    if (error) throw error;
    return data as Agence[];
  },
};

export function ScopeProvider({ children }: { children: ReactNode }) {
  const { profile, isSuperviseur, isCC, isChef, roles } = useAuth();
  const enabled = roles.length > 0;
  const campagnesQ = useQuery({ ...campagnesQuery, enabled });
  const agencesQ = useQuery({ ...agencesQuery, enabled });
  const campagnes = campagnesQ.data ?? [];
  const agences = agencesQ.data ?? [];

  const [campagneId, setCampagneIdState] = useState<string | null>(null);
  const [agenceIdState, setAgenceId] = useState("all");
  const [cc, setCc] = useState("all");
  const [ccInit, setCcInit] = useState(false);

  useEffect(() => {
    if (!campagnes.length) return;
    if (campagneId && campagnes.some((c) => c.id === campagneId)) return;
    const saved = typeof window !== "undefined" ? localStorage.getItem(CAMPAGNE_KEY) : null;
    const pick =
      campagnes.find((c) => c.id === saved) ?? campagnes.find((c) => c.statut === "ACTIVE") ?? campagnes[0];
    if (pick) setCampagneIdState(pick.id);
  }, [campagnes, campagneId]);

  // A chargé de crédit starts on their own portfolio.
  useEffect(() => {
    if (ccInit || !profile) return;
    if (isCC && !isChef && !isSuperviseur && profile.full_name) setCc(profile.full_name);
    setCcInit(true);
  }, [ccInit, profile, isCC, isChef, isSuperviseur]);

  const agenceId = isSuperviseur ? agenceIdState : (profile?.agence_id ?? "none");

  const value = useMemo<ScopeState>(
    () => ({
      campagnes,
      agences,
      campagneId,
      setCampagneId: (id: string) => {
        setCampagneIdState(id);
        localStorage.setItem(CAMPAGNE_KEY, id);
      },
      campagne: campagnes.find((c) => c.id === campagneId) ?? null,
      agenceId,
      setAgenceId: (id: string) => {
        setAgenceId(id);
        setCc("all");
      },
      cc,
      setCc,
      loading: campagnesQ.isLoading || agencesQ.isLoading,
    }),
    [campagnes, agences, campagneId, agenceId, cc, campagnesQ.isLoading, agencesQ.isLoading],
  );

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>;
}

export function useScope() {
  const ctx = useContext(ScopeContext);
  if (!ctx) throw new Error("useScope must be used inside ScopeProvider");
  return ctx;
}
