import { Wheat, Bean, Package } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

interface StockLike {
  suivi_effectue: boolean | null;
  suivi_date_visite: string | null;
  suivi_sacs_mais: number | null;
  suivi_sacs_soja: number | null;
  suivi_autres_produits: string | null;
  suivi_quantite_autres: number | null;
  suivi_observations?: string | null;
}

export function StockSummary({ d, compact = false }: { d: StockLike; compact?: boolean }) {
  if (!d.suivi_effectue) {
    return <span className="text-xs text-muted-foreground">Suivi terrain à faire</span>;
  }
  const items = [
    { icon: <Wheat />, label: "maïs", value: d.suivi_sacs_mais ?? 0, cls: "text-maize" },
    { icon: <Bean />, label: "soja", value: d.suivi_sacs_soja ?? 0, cls: "text-soy" },
  ];
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs", compact && "gap-x-2")}>
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1 num">
          <span className={cn("[&_svg]:size-3.5", it.cls)}>{it.icon}</span>
          <strong className="font-semibold">{formatNumber(it.value)}</strong> sacs {it.label}
        </span>
      ))}
      {d.suivi_autres_produits ? (
        <span className="inline-flex min-w-0 max-w-full items-start gap-1 break-words [overflow-wrap:anywhere]">
          <Package className="size-3.5 text-muted-foreground" />
          {d.suivi_autres_produits}
          {d.suivi_quantite_autres ? ` (${formatNumber(d.suivi_quantite_autres)})` : ""}
        </span>
      ) : null}
      {!compact ? (
        <span className="text-muted-foreground">Visite du {formatDate(d.suivi_date_visite)}</span>
      ) : null}
    </div>
  );
}
