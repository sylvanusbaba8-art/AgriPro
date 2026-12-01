import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { effectiveStatut, joursRetard } from "@/lib/finance";
import { normalizeText } from "@/lib/parse";
import { todayISO } from "@/lib/format";
import type { DossierVue, Statut } from "@/lib/types";
import { useScope } from "./use-scope";

export interface Dossier extends DossierVue {
  statutEffectif: Statut;
  joursRetard: number;
}

const PAGE = 1000;

async function fetchAllDossiers(campagneId: string): Promise<DossierVue[]> {
  const all: DossierVue[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("dossiers_vue")
      .select("*")
      .eq("campagne_id", campagneId)
      .order("nom_client")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...((data ?? []) as unknown as DossierVue[]));
    if (!data || data.length < PAGE) break;
  }
  return all.map((d) => ({
    ...d,
    montant_total: Number(d.montant_total),
    montant_paye: Number(d.montant_paye),
    reste_a_payer: Number(d.reste_a_payer),
  }));
}

export function dossiersKey(campagneId: string | null) {
  return ["dossiers", campagneId] as const;
}

/** Dossiers of the active campaign, narrowed by the agence / CC filters. */
export function useDossiers() {
  const { campagneId, agenceId, cc } = useScope();
  const query = useQuery({
    queryKey: dossiersKey(campagneId),
    queryFn: () => campagneId ? fetchAllDossiers(campagneId) : Promise.resolve([]),
    enabled: !!campagneId,
  });

  const today = todayISO();
  const enriched = useMemo<Dossier[]>(
    () =>
      (query.data ?? []).map((d) => ({
        ...d,
        statutEffectif: effectiveStatut(d, today),
        joursRetard: joursRetard(d.date_echeance, d.reste_a_payer, today),
      })),
    [query.data, today],
  );

  const inAgence = useMemo(
    () => (agenceId === "all" ? enriched : enriched.filter((d) => d.agence_id === agenceId)),
    [enriched, agenceId],
  );

  const ccNames = useMemo(
    () => [...new Set(inAgence.map((d) => d.charge_de_credit.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [inAgence],
  );

  const filtered = useMemo(() => {
    if (cc === "all") return inAgence;
    const target = normalizeText(cc);
    return inAgence.filter((d) => normalizeText(d.charge_de_credit) === target);
  }, [inAgence, cc]);

  return { ...query, all: enriched, inAgence, dossiers: filtered, ccNames, today };
}
