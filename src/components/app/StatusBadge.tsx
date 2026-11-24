import { Badge } from "@/components/ui/badge";
import { trancheRetard } from "@/lib/finance";
import { STATUT_LABELS, type Statut } from "@/lib/types";

export function StatutBadge({ statut }: { statut: Statut }) {
  const variant = statut === "SOLDE" ? "success" : statut === "EN_RETARD" ? "danger" : "info";
  return <Badge variant={variant}>{STATUT_LABELS[statut]}</Badge>;
}

export function RetardBadge({ jours }: { jours: number }) {
  const t = trancheRetard(jours);
  if (!t) return null;
  const variant = t === "1-15" ? "warning" : t === "16-30" ? "severe" : "danger";
  return (
    <Badge variant={variant} className="num">
      {jours} j de retard
    </Badge>
  );
}
