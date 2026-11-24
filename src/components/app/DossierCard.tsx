import { Phone, User } from "lucide-react";

import type { Dossier } from "@/hooks/use-dossiers";
import { formatDate, formatFCFA, telHref } from "@/lib/format";
import { RetardBadge, StatutBadge } from "./StatusBadge";
import { StockSummary } from "./StockSummary";

export function DossierCard({ d, onOpen }: { d: Dossier; onOpen: () => void }) {
  const pct = d.montant_total > 0 ? Math.min(100, (d.montant_paye / d.montant_total) * 100) : 0;
  const href = telHref(d.telephone);
  return (
    <div className="animate-rise rounded-xl border bg-card shadow-card transition-colors hover:border-primary/40">
      <button type="button" onClick={onOpen} className="block w-full p-4 text-left">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-display text-base font-bold">{d.nom_client}</div>
            <div className="text-xs text-muted-foreground">
              {d.code_dossier} · échéance {formatDate(d.date_echeance)}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <StatutBadge statut={d.statutEffectif} />
            <RetardBadge jours={d.joursRetard} />
          </div>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Reste à payer</div>
            <div className={`font-display text-lg font-bold num ${d.reste_a_payer > 0 ? "" : "text-success"}`}>
              {formatFCFA(d.reste_a_payer)}
            </div>
          </div>
          <div className="text-right text-xs text-muted-foreground num">sur {formatFCFA(d.montant_total)}</div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-harvest" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3">
          <StockSummary d={d} compact />
        </div>
      </button>
      <div className="flex items-center justify-between gap-2 border-t px-4 py-2 text-xs text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1 truncate">
          <User className="size-3.5 shrink-0" />
          <span className="truncate">
            {d.charge_de_credit || "Non assigné"} · {d.agence_nom}
          </span>
        </span>
        {href ? (
          <a href={href} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium text-primary hover:bg-accent">
            <Phone className="size-3.5" /> {d.telephone}
          </a>
        ) : null}
      </div>
    </div>
  );
}
