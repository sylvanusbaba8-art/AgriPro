import { User } from "lucide-react";

import type { Dossier } from "@/hooks/use-dossiers";
import { formatDate, formatFCFA } from "@/lib/format";
import { PhoneContacts } from "./PhoneContacts";
import { RetardBadge, StatutBadge } from "./StatusBadge";
import { StockSummary } from "./StockSummary";

export function DossierCard({ d, onOpen }: { d: Dossier; onOpen: () => void }) {
  const pct = d.montant_total > 0 ? Math.min(100, (d.montant_paye / d.montant_total) * 100) : 0;
  return (
    <div className="animate-rise min-w-0 rounded-xl border bg-card shadow-card transition-colors hover:border-primary/40">
      <button type="button" onClick={onOpen} className="block w-full min-w-0 p-4 text-left">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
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
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Reste à payer</div>
            <div className={`whitespace-normal break-words font-display text-lg font-bold num [overflow-wrap:anywhere] ${d.reste_a_payer > 0 ? "" : "text-success"}`}>
              {formatFCFA(d.reste_a_payer)}
            </div>
          </div>
          <div className="max-w-24 whitespace-normal break-words text-right text-xs text-muted-foreground num [overflow-wrap:anywhere]">sur {formatFCFA(d.montant_total)}</div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-harvest" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3">
          <StockSummary d={d} compact />
        </div>
      </button>
      <div className="space-y-2 border-t px-4 py-2 text-xs text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1 truncate">
          <User className="size-3.5 shrink-0" />
          <span className="truncate">
            {d.charge_de_credit || "Non assigné"} · {d.agence_nom}
          </span>
        </span>
        <PhoneContacts d={d} />
      </div>
    </div>
  );
}
