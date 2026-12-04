import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { startOfMonth, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { ReportDatePicker } from "@/components/app/ReportDatePicker";
import { useDossiers } from "@/hooks/use-dossiers";
import { useScope } from "@/hooks/use-scope";
import { formatDate, formatFCFA, formatNumber, todayISO } from "@/lib/format";
import { selectFollowups, summarizeFollowups } from "@/lib/followup-report";

export const Route = createFileRoute("/_authenticated/rapport-suivis")({
  head: () => ({ meta: [
    { title: "Rapport des suivis terrain — AgriRecouvrement Pro" },
    { name: "description", content: "Rapport imprimable des suivis terrain effectués par période, campagne, agence et chargé de crédit." },
    { property: "og:title", content: "Rapport des suivis terrain — AgriRecouvrement Pro" },
    { property: "og:description", content: "Stocks observés, observations et soldes des clients suivis sur la période sélectionnée." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FollowupReport,
});

function FollowupReport() {
  const { dossiers, isLoading, isError, refetch } = useDossiers();
  const { campagne, agenceId, agences, cc, loading } = useScope();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [generated, setGenerated] = useState("");
  useEffect(() => {
    const now = new Date();
    setStart(todayISO(startOfMonth(now)));
    setEnd(todayISO(now));
  }, []);
  const invalid = !!start && !!end && start > end;
  const rows = useMemo(() => selectFollowups(dossiers, start, end), [dossiers, start, end]);
  const totals = useMemo(() => summarizeFollowups(rows), [rows]);
  useEffect(() => { setGenerated(new Date().toLocaleString("fr-FR")); }, [rows, campagne, agenceId, cc]);
  const agency = agenceId === "all" ? "Toutes les agences autorisées" : agences.find((a) => a.id === agenceId)?.nom ?? "—";
  const ready = !isLoading && !loading && !isError && !invalid && !!start && !!end;
  function quickPeriod(mode: "today" | "week" | "month") {
    const now = new Date();
    setStart(todayISO(mode === "today" ? now : mode === "week" ? subDays(now, 6) : startOfMonth(now)));
    setEnd(todayISO(now));
  }
  function print() {
    if (!ready || !rows.length) return;
    // Update the printed timestamp synchronously before opening the native dialog.
    const time = new Date().toLocaleString("fr-FR");
    const stamp = document.getElementById("report-generated");
    if (stamp) stamp.textContent = time;
    setGenerated(time);
    window.print();
  }
  const summary = [
    ["Suivis effectués", formatNumber(totals.count)],
    ["Sacs de maïs", formatNumber(totals.maize)],
    ["Sacs de soja", formatNumber(totals.soy)],
    ["Autres sacs / produits", formatNumber(totals.other)],
    ["Reste à payer", formatFCFA(totals.remaining)],
  ];

  return (
    <div className="followup-report-page min-w-0">
      <div className="report-controls mb-5 space-y-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <ReportDatePicker label="Date de début" value={start} onChange={setStart} />
          <ReportDatePicker label="Date de fin" value={end} onChange={setEnd} />
          <Button variant="hero" onClick={print} disabled={!ready || !rows.length}><Printer /> Imprimer / PDF</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => quickPeriod("today")}>Aujourd'hui</Button>
          <Button variant="outline" size="sm" onClick={() => quickPeriod("week")}>7 derniers jours</Button>
          <Button variant="outline" size="sm" onClick={() => quickPeriod("month")}>Ce mois</Button>
        </div>
        {invalid ? <p role="alert" className="text-sm text-destructive">La date de fin doit être égale ou postérieure à la date de début.</p> : null}
      </div>

      <article className="followup-report min-w-0">
        <header className="report-heading border-b pb-4">
          <p className="mb-1 text-sm font-semibold text-muted-foreground">AgriRecouvrement Pro · {campagne?.nom ?? "—"}</p>
          <h1 className="break-words text-2xl font-extrabold sm:text-3xl">Rapport des suivis terrain effectués</h1>
          <p className="mt-2 font-medium">Du {formatDate(start)} au {formatDate(end)}</p>
          <p className="mt-1 break-words text-sm">Agence : {agency} · Chargé de crédit : {cc === "all" ? "Tous" : cc}</p>
          <p className="mt-1 text-xs text-muted-foreground">Généré le <span id="report-generated">{generated || "—"}</span> (heure locale)</p>
        </header>

        {!ready ? (
          <div className="report-controls py-10 text-center text-sm text-muted-foreground">
            {isError ? <><p>Impossible de charger les suivis.</p><Button variant="outline" className="mt-3" onClick={() => void refetch()}>Réessayer</Button></> : invalid ? "Corrigez la période pour afficher le rapport." : "Chargement du rapport…"}
          </div>
        ) : (
          <>
            <dl className="report-summary my-5 grid grid-cols-2 gap-x-4 gap-y-3 border-b pb-5 sm:grid-cols-3 lg:grid-cols-5">
              {summary.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-lg font-bold">{value}</dd></div>)}
            </dl>
            {rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Aucun suivi effectué sur cette période pour ce périmètre.</p> : (
              <table className="followup-table w-full table-fixed border-collapse text-left text-xs">
                <caption className="sr-only">Liste des suivis effectués du {formatDate(start)} au {formatDate(end)}</caption>
                <thead className="bg-surface"><tr>
                  <th className="w-[10%]">Date de visite</th><th className="w-[20%]">Dossier / Client</th><th className="w-[15%]">Agence / Chargé de crédit</th><th className="w-[18%]">Stocks observés</th><th className="w-[19%]">Observations terrain</th><th className="w-[18%]">Montant total / Reste à payer</th>
                </tr></thead>
                <tbody>{rows.map((d) => <tr key={d.id}>
                  <td data-label="Date de visite">{formatDate(d.suivi_date_visite)}</td>
                  <td data-label="Dossier / Client"><div className="font-semibold">{d.nom_client}</div><div>{d.code_dossier}</div>{d.telephone ? <div className="mt-1 text-muted-foreground">{d.telephone}</div> : null}</td>
                  <td data-label="Agence / Chargé de crédit"><div>{d.agence_nom}</div><div>{d.charge_de_credit}</div></td>
                  <td data-label="Stocks observés"><div>Maïs : {formatNumber(d.suivi_sacs_mais)} sacs</div><div>Soja : {formatNumber(d.suivi_sacs_soja)} sacs</div><div>Autres : {formatNumber(d.suivi_quantite_autres)}{d.suivi_autres_produits ? ` · ${d.suivi_autres_produits}` : ""}</div></td>
                  <td data-label="Observations terrain" className="whitespace-pre-wrap">{d.suivi_observations || "—"}</td>
                  <td data-label="Montant total / Reste à payer"><div>Total : {formatFCFA(d.montant_total)}</div><div className="mt-1 font-semibold">Reste : {formatFCFA(d.reste_a_payer)}</div></td>
                </tr>)}</tbody>
                <tfoot className="bg-surface font-semibold"><tr>
                  <td colSpan={3} data-label="Totaux">{formatNumber(totals.count)} suivis effectués</td>
                  <td data-label="Stocks cumulés">Maïs : {formatNumber(totals.maize)}<br />Soja : {formatNumber(totals.soy)}<br />Autres : {formatNumber(totals.other)}</td>
                  <td data-label="Observations">—</td>
                  <td data-label="Montants cumulés">Total : {formatFCFA(totals.amount)}<br />Reste : {formatFCFA(totals.remaining)}</td>
                </tr></tfoot>
              </table>
            )}
            <footer className="report-signatures mt-8 grid grid-cols-1 gap-6 border-t pt-4 sm:grid-cols-2">
              <div><h2 className="text-sm font-semibold">Rédacteur / Chargé de crédit</h2><p className="mt-2 text-xs text-muted-foreground">Nom et signature</p><div className="h-16" /></div>
              <div><h2 className="text-sm font-semibold">Validation / Responsable</h2><p className="mt-2 text-xs text-muted-foreground">Nom et signature</p><div className="h-16" /></div>
            </footer>
          </>
        )}
      </article>
    </div>
  );
}