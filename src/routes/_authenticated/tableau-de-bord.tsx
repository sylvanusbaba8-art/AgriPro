import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Banknote, ClipboardCheck, Download, PiggyBank, Wallet } from "lucide-react";

import { KpiCard } from "@/components/app/KpiCard";
import { EmptyState, PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/components/ui/button";
import { useDossiers } from "@/hooks/use-dossiers";
import { useScope } from "@/hooks/use-scope";
import { computeKpis, summaryByCC, type CcSummary } from "@/lib/finance";
import { downloadCSV, type ExportColumn } from "@/lib/export";
import { formatDate, formatFCFA, formatNumber, formatPercent } from "@/lib/format";
import { STATUT_LABELS } from "@/lib/types";
import type { Dossier } from "@/hooks/use-dossiers";

export const Route = createFileRoute("/_authenticated/tableau-de-bord")({
  head: () => ({
    meta: [
      { title: "Tableau de bord — AgriRecouvrement Pro" },
      { name: "description", content: "Indicateurs de recouvrement en temps réel par agence, chargé de crédit et campagne." },
      { property: "og:title", content: "Tableau de bord — AgriRecouvrement Pro" },
      { property: "og:description", content: "Portefeuille attendu, recouvré, PAR et couverture des suivis terrain." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const ETAT_COLUMNS: ExportColumn<Dossier>[] = [
  { header: "Code dossier", value: (d) => d.code_dossier },
  { header: "Client", value: (d) => d.nom_client },
  { header: "Téléphone", value: (d) => d.telephone ?? "" },
  { header: "Agence", value: (d) => d.agence_nom },
  { header: "Chargé de crédit", value: (d) => d.charge_de_credit },
  { header: "Montant total (FCFA)", value: (d) => d.montant_total },
  { header: "Montant payé (FCFA)", value: (d) => d.montant_paye },
  { header: "Reste à payer (FCFA)", value: (d) => d.reste_a_payer },
  { header: "Échéance", value: (d) => formatDate(d.date_echeance) },
  { header: "Statut", value: (d) => STATUT_LABELS[d.statutEffectif] },
  { header: "Jours de retard", value: (d) => d.joursRetard },
  { header: "Suivi effectué", value: (d) => (d.suivi_effectue ? "Oui" : "Non") },
  { header: "Date visite", value: (d) => formatDate(d.suivi_date_visite) },
  { header: "Sacs maïs", value: (d) => d.suivi_sacs_mais ?? 0 },
  { header: "Sacs soja", value: (d) => d.suivi_sacs_soja ?? 0 },
  { header: "Autres produits", value: (d) => d.suivi_autres_produits ?? "" },
  { header: "Quantité autres", value: (d) => d.suivi_quantite_autres ?? 0 },
  { header: "Observations", value: (d) => d.suivi_observations ?? "" },
];

const CC_COLUMNS: ExportColumn<CcSummary>[] = [
  { header: "Chargé de crédit", value: (r) => r.cc },
  { header: "Dossiers", value: (r) => r.nbDossiers },
  { header: "Attendu (FCFA)", value: (r) => r.totalAttendu },
  { header: "Recouvré (FCFA)", value: (r) => r.totalRecouvre },
  { header: "Taux (%)", value: (r) => r.tauxRecouvrement.toFixed(1) },
  { header: "Reste (FCFA)", value: (r) => r.resteARecouvrer },
  { header: "En retard (FCFA)", value: (r) => r.montantEnRetard },
  { header: "Dossiers en retard", value: (r) => r.nbEnRetard },
  { header: "Couverture suivis (%)", value: (r) => r.tauxCouvertureSuivis.toFixed(1) },
];

function Dashboard() {
  const { dossiers, isLoading, today } = useDossiers();
  const { campagne } = useScope();
  const k = useMemo(() => computeKpis(dossiers, today), [dossiers, today]);
  const byCC = useMemo(() => summaryByCC(dossiers, today), [dossiers, today]);
  const slug = (campagne?.nom ?? "campagne").replace(/\s+/g, "-");

  return (
    <div className="min-w-0">
      <PageHeader
        title="Tableau de bord"
        subtitle={`${campagne?.nom ?? ""} · ${formatNumber(k.nbDossiers)} dossiers · au ${formatDate(today)}`}
        actions={
          <>
          <Button asChild variant="outline"><Link to="/rapport-suivis"><ClipboardCheck /> Rapport des suivis effectués</Link></Button>
          <Button variant="outline" disabled={!dossiers.length} onClick={() => downloadCSV(dossiers, ETAT_COLUMNS, `etat-recouvrement-${slug}-${today}.csv`)}>
            <Download /> Export CSV de l'état
          </Button>
          </>
        }
      />

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Chargement des dossiers…</div>
      ) : dossiers.length === 0 ? (
        <EmptyState icon={<Wallet />} title="Aucun dossier pour ces filtres">
          Importez le portefeuille de la campagne ou créez un dossier.
          <div className="mt-4 flex justify-center gap-2">
            <Button asChild variant="hero">
              <Link to="/import">Importer le portefeuille</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/dossiers">Voir les dossiers</Link>
            </Button>
          </div>
        </EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-5">
            <KpiCard className="col-span-1 min-[360px]:col-span-2 lg:col-span-1" label="Portefeuille attendu" value={formatFCFA(k.totalAttendu)} icon={<Wallet />} hint={`${formatNumber(k.nbDossiers)} dossiers`} />
            <KpiCard label="Total recouvré" tone="success" value={formatFCFA(k.totalRecouvre)} icon={<Banknote />} hint={`Taux : ${formatPercent(k.tauxRecouvrement)}`} />
            <KpiCard label="Reste à recouvrer" tone="primary" value={formatFCFA(k.resteARecouvrer)} icon={<PiggyBank />} hint={`${formatNumber(k.nbSoldes)} dossiers soldés`} />
            <KpiCard label="Montant en retard (PAR)" tone="danger" value={formatFCFA(k.montantEnRetard)} icon={<AlertTriangle />} hint={`${formatNumber(k.nbEnRetard)} dossiers · ${formatPercent(k.totalAttendu ? (k.montantEnRetard / k.totalAttendu) * 100 : 0)} du portefeuille`} />
            <KpiCard label="Couverture suivis" tone="warning" value={formatPercent(k.tauxCouvertureSuivis)} icon={<ClipboardCheck />} hint={`${formatNumber(k.nbSuivis)} / ${formatNumber(k.nbDossiers)} visités`} />
          </div>

          <div className="mt-4 rounded-xl border bg-card p-4 shadow-card">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-semibold">Progression du recouvrement</span>
              <span className="num text-muted-foreground">{formatPercent(k.tauxRecouvrement)}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-harvest transition-all" style={{ width: `${Math.min(100, k.tauxRecouvrement)}%` }} />
            </div>
          </div>

          <section className="mt-6">
            <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h2 className="min-w-0 break-words text-xl font-bold">Par chargé de crédit</h2>
              <Button size="sm" variant="ghost" onClick={() => downloadCSV(byCC, CC_COLUMNS, `recap-cc-${slug}-${today}.csv`)}>
                <Download /> CSV
              </Button>
            </div>

            {/* Mobile: cards */}
            <div className="grid gap-3 md:hidden">
              {byCC.map((r) => (
                <div key={r.cc} className="rounded-xl border bg-card p-4 shadow-card">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0 break-words font-display font-bold [overflow-wrap:anywhere]">{r.cc}</div>
                    <div className="text-xs text-muted-foreground">{r.nbDossiers} dossiers</div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-muted-foreground">Recouvré</div>
                      <div className="whitespace-normal break-words font-semibold text-success num [overflow-wrap:anywhere]">{formatFCFA(r.totalRecouvre)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Reste</div>
                      <div className="whitespace-normal break-words font-semibold num [overflow-wrap:anywhere]">{formatFCFA(r.resteARecouvrer)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">En retard</div>
                      <div className="whitespace-normal break-words font-semibold text-destructive num [overflow-wrap:anywhere]">{formatFCFA(r.montantEnRetard)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Taux · Suivis</div>
                      <div className="font-semibold num">
                        {formatPercent(r.tauxRecouvrement)} · {formatPercent(r.tauxCouvertureSuivis)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: table */}
            <div className="hidden overflow-x-auto rounded-xl border bg-card shadow-card md:block">
              <table className="w-full text-sm">
                <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Chargé de crédit</th>
                    <th className="px-4 py-3 text-right">Dossiers</th>
                    <th className="px-4 py-3 text-right">Attendu</th>
                    <th className="px-4 py-3 text-right">Recouvré</th>
                    <th className="px-4 py-3 text-right">Taux</th>
                    <th className="px-4 py-3 text-right">Reste</th>
                    <th className="px-4 py-3 text-right">En retard</th>
                    <th className="px-4 py-3 text-right">Suivis</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {byCC.map((r) => (
                    <tr key={r.cc} className="hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <div className="font-semibold">{r.cc}</div>
                        <div className="text-xs text-muted-foreground">{r.agences.join(", ")}</div>
                      </td>
                      <td className="px-4 py-3 text-right num">{r.nbDossiers}</td>
                      <td className="px-4 py-3 text-right num">{formatFCFA(r.totalAttendu)}</td>
                      <td className="px-4 py-3 text-right text-success num">{formatFCFA(r.totalRecouvre)}</td>
                      <td className="px-4 py-3 text-right num">{formatPercent(r.tauxRecouvrement)}</td>
                      <td className="px-4 py-3 text-right num">{formatFCFA(r.resteARecouvrer)}</td>
                      <td className="px-4 py-3 text-right text-destructive num">
                        {formatFCFA(r.montantEnRetard)}
                        <div className="text-xs text-muted-foreground">{r.nbEnRetard} dossiers</div>
                      </td>
                      <td className="px-4 py-3 text-right num">{formatPercent(r.tauxCouvertureSuivis)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
