import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, FileText, Hourglass, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { DossierSheet } from "@/components/app/DossierSheet";
import { EmptyState, PageHeader } from "@/components/app/PageHeader";
import { RetardBadge } from "@/components/app/StatusBadge";
import { StockSummary } from "@/components/app/StockSummary";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDossiers, type Dossier } from "@/hooks/use-dossiers";
import { useScope } from "@/hooks/use-scope";
import { downloadCSV, downloadPDF, type ExportColumn } from "@/lib/export";
import { selectOverdue, trancheRetard, TRANCHE_LABELS, type Tranche } from "@/lib/finance";
import { formatDate, formatFCFA, formatNumber } from "@/lib/format";
import { filterDossierType, type DossierType } from "@/lib/contacts";
import { PhoneContacts } from "@/components/app/PhoneContacts";
import { DossierTypeFilter } from "@/components/app/DossierTypeFilter";

export const Route = createFileRoute("/_authenticated/retards")({
  head: () => ({
    meta: [
      { title: "Clients en retard — AgriRecouvrement Pro" },
      { name: "description", content: "Dossiers échus avec reste à payer, triés par jours de retard." },
      { property: "og:title", content: "Clients en retard — AgriRecouvrement Pro" },
      { property: "og:description", content: "Dossiers échus avec reste à payer, triés par jours de retard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const COLUMNS: ExportColumn<Dossier>[] = [
  { header: "Code dossier", value: (d) => d.code_dossier },
  { header: "Nom client", value: (d) => d.nom_client },
  { header: "Téléphone", value: (d) => d.telephone ?? "" },
  { header: "Agence", value: (d) => d.agence_nom },
  { header: "Chargé de crédit", value: (d) => d.charge_de_credit || "Non assigné" },
  { header: "Échéance", value: (d) => formatDate(d.date_echeance) },
  { header: "Jours de retard", value: (d) => d.joursRetard },
  { header: "Tranche", value: (d) => {
    const t = trancheRetard(d.joursRetard);
    return t ? TRANCHE_LABELS[t] : "";
  } },
  { header: "Reste dû (FCFA)", value: (d) => d.reste_a_payer },
  { header: "Dernier suivi", value: (d) => d.suivi_effectue ? formatDate(d.suivi_date_visite) : "Suivi terrain à faire" },
  { header: "Sacs maïs", value: (d) => d.suivi_effectue ? d.suivi_sacs_mais ?? 0 : "" },
  { header: "Sacs soja", value: (d) => d.suivi_effectue ? d.suivi_sacs_soja ?? 0 : "" },
  { header: "Autres produits", value: (d) => d.suivi_autres_produits ?? "" },
  { header: "Quantité autres", value: (d) => d.suivi_quantite_autres ?? "" },
  { header: "Observations", value: (d) => d.suivi_observations ?? "" },
];

function Page() {
  const { dossiers, today, isLoading, isError, refetch } = useDossiers();
  const { campagne, agenceId, agences, cc } = useScope();
  const [tranche, setTranche] = useState<Tranche | "all">("all");
  const [type, setType] = useState<DossierType | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [limit, setLimit] = useState(60);
  const [exporting, setExporting] = useState(false);
  const list = useMemo(() => filterDossierType(selectOverdue(dossiers, today, tranche), type), [dossiers, today, tranche, type]);
  const total = list.reduce((sum, d) => sum + d.reste_a_payer, 0);
  const selected = dossiers.find((d) => d.id === selectedId) ?? null;
  const subtitle = [campagne?.nom ?? "", `Au ${formatDate(today)}`,
    agenceId === "all" ? "Toutes les agences" : agences.find((a) => a.id === agenceId)?.nom ?? "",
    cc === "all" ? "Tous les CC" : cc, tranche === "all" ? "Toutes les tranches" : TRANCHE_LABELS[tranche],
    type === "all" ? "Tous les types" : type === "GROUPEMENT" ? "Groupement" : "Individuel",
    `${formatNumber(list.length)} dossiers · ${formatFCFA(total)}`].filter(Boolean).join(" · ");

  async function exportPDF() {
    setExporting(true);
    try {
      await downloadPDF("Clients en retard — AgriRecouvrement Pro", subtitle, list, COLUMNS, `clients-en-retard-${today}.pdf`);
    } catch {
      toast.error("Impossible de générer le PDF. Réessayez.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="min-w-0">
      <PageHeader title="Clients en retard"
        subtitle={`${formatNumber(list.length)} dossier(s) · Reste dû : ${formatFCFA(total)}`}
        actions={<>
          <Button variant="outline" disabled={isLoading || isError || !list.length}
            onClick={() => downloadCSV(list, COLUMNS, `clients-en-retard-${today}.csv`)}><Download /> Export CSV</Button>
          <Button variant="outline" disabled={isLoading || isError || !list.length || exporting}
            onClick={() => void exportPDF()}><FileText /> {exporting ? "Génération…" : "Export PDF"}</Button>
        </>} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Select value={tranche} onValueChange={(value) => {
          if (value === "all" || value === "1-15" || value === "16-30" || value === "30+") {
            setTranche(value);
            setLimit(60);
          }
        }}>
          <SelectTrigger className="h-10 w-full bg-card sm:w-52" aria-label="Tranche de retard"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les tranches</SelectItem>
            {Object.entries(TRANCHE_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <DossierTypeFilter value={type} onChange={(v) => { setType(v); setLimit(60); }} />
        <span className="text-xs text-muted-foreground">Retard décroissant · Au {formatDate(today)}</span>
      </div>

      {isLoading ? <div className="py-16 text-center text-sm text-muted-foreground" role="status">Chargement…</div>
        : isError ? <EmptyState icon={<Hourglass />} title="Impossible de charger les dossiers">
          <Button className="mt-3" variant="outline" onClick={() => void refetch()}><RefreshCw /> Réessayer</Button>
        </EmptyState>
        : !list.length ? <EmptyState icon={<Hourglass />} title="Aucun dossier en retard" />
        : <>
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] gap-4 border-b pb-3 text-xs font-semibold text-muted-foreground lg:grid">
            <span>Client / agence / chargé de crédit</span><span>Échéance / retard</span><span>Reste dû</span><span>Dernier suivi terrain</span>
          </div>
          <ul className="divide-y border-b">
            {list.slice(0, limit).map((d) => {
              return <li key={d.id} className="grid min-w-0 gap-3 py-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-4">
                <div className="min-w-0 space-y-1">
                  <Button variant="link" className="h-auto max-w-full justify-start whitespace-normal p-0 text-left font-display text-base font-bold" onClick={() => setSelectedId(d.id)}>{d.nom_client}</Button>
                  <div className="break-words text-xs text-muted-foreground">{d.code_dossier} · {d.agence_nom}</div>
                  <div className="break-words text-xs text-muted-foreground">{d.charge_de_credit || "Non assigné"}</div>
                  <PhoneContacts d={d} />
                </div>
                <div className="space-y-2">
                  <div className="text-xs text-muted-foreground">Échéance : {formatDate(d.date_echeance)}</div>
                  <RetardBadge jours={d.joursRetard} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground lg:hidden">Reste dû</div>
                  <strong className="whitespace-normal break-words text-base num [overflow-wrap:anywhere]">{formatFCFA(d.reste_a_payer)}</strong>
                </div>
                <div className="min-w-0 space-y-2 break-words">
                  <StockSummary d={d} />
                  {d.suivi_observations ? <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">{d.suivi_observations}</p> : null}
                </div>
              </li>;
            })}
          </ul>
          {list.length > limit ? <div className="mt-4 text-center"><Button variant="outline" onClick={() => setLimit((value) => value + 60)}>Afficher plus ({formatNumber(list.length - limit)} restants)</Button></div> : null}
        </>}
      <DossierSheet d={selected} onOpenChange={(open) => { if (!open) setSelectedId(null); }} />
    </div>
  );
}
