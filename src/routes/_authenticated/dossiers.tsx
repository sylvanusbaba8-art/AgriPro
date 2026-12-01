import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FileUp, FolderOpen, Plus, Search } from "lucide-react";

import { DossierCard } from "@/components/app/DossierCard";
import { DossierFormDialog } from "@/components/app/DossierFormDialog";
import { DossierSheet } from "@/components/app/DossierSheet";
import { EmptyState, PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDossiers } from "@/hooks/use-dossiers";
import { useAuth } from "@/hooks/use-auth";
import { formatNumber } from "@/lib/format";
import { normalizeText } from "@/lib/parse";
import { cn } from "@/lib/utils";
import { filterDossierType, type DossierType } from "@/lib/contacts";
import { DossierTypeFilter } from "@/components/app/DossierTypeFilter";

export const Route = createFileRoute("/_authenticated/dossiers")({
  head: () => ({
    meta: [
      { title: "Dossiers clients — AgriRecouvrement Pro" },
      { name: "description", content: "Recherche des fiches clients, suivi terrain des récoltes et saisie des remboursements." },
      { property: "og:title", content: "Dossiers clients — AgriRecouvrement Pro" },
      { property: "og:description", content: "Fiches clients, stocks observés et versements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DossiersPage,
});

type Filtre = "tous" | "EN_COURS" | "EN_RETARD" | "SOLDE" | "suivi";
const FILTRES: { key: Filtre; label: string }[] = [
  { key: "tous", label: "Tous" },
  { key: "EN_COURS", label: "En cours" },
  { key: "EN_RETARD", label: "En retard" },
  { key: "SOLDE", label: "Soldé" },
  { key: "suivi", label: "Suivi à faire" },
];

const PAGE = 60;

function DossiersPage() {
  const { canImport } = useAuth();
  const { dossiers, isLoading } = useDossiers();
  const [q, setQ] = useState("");
  const [type, setType] = useState<DossierType | "all">("all");
  const [filtre, setFiltre] = useState<Filtre>("tous");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const counts = useMemo(() => {
    const c: Record<Filtre, number> = { tous: dossiers.length, EN_COURS: 0, EN_RETARD: 0, SOLDE: 0, suivi: 0 };
    for (const d of dossiers) {
      c[d.statutEffectif]++;
      if (!d.suivi_effectue) c.suivi++;
    }
    return c;
  }, [dossiers]);

  const list = useMemo(() => {
    const nq = normalizeText(q);
    return filterDossierType(dossiers, type).filter((d) => {
      if (filtre === "suivi" ? d.suivi_effectue : filtre !== "tous" && d.statutEffectif !== filtre) return false;
      if (!nq) return true;
      return normalizeText(d.nom_client).includes(nq) || normalizeText(d.code_dossier).includes(nq) || (d.telephone ?? "").includes(q.trim());
    });
  }, [dossiers, q, filtre, type]);

  const selected = dossiers.find((d) => d.id === selectedId) ?? null;

  return (
    <div>
      <PageHeader
        title="Dossiers clients"
        subtitle={`${formatNumber(list.length)} dossier(s) affiché(s)`}
        actions={
          <>
            <DossierFormDialog
              trigger={
                <Button variant="hero">
                  <Plus /> Nouveau dossier
                </Button>
              }
            />
            {canImport ? <Button asChild variant="outline">
              <Link to="/import">
                <FileUp /> Importer
              </Link>
            </Button> : null}
          </>
        }
      />

      <div className="sticky top-[6.5rem] z-30 -mx-3 space-y-2 bg-background/90 px-3 pb-3 pt-1 backdrop-blur sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Nom du client, code dossier ou téléphone"
            className="h-12 bg-card pl-9 text-base"
            aria-label="Recherche"
          />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {FILTRES.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFiltre(f.key);
                setLimit(PAGE);
              }}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                filtre === f.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
              <span className="num text-xs opacity-75">{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <DossierTypeFilter value={type} onChange={(v) => { setType(v); setLimit(PAGE); }} />
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Chargement…</div>
      ) : list.length === 0 ? (
        <EmptyState icon={<FolderOpen />} title={dossiers.length ? "Aucun dossier ne correspond" : "Aucun dossier"}>
          {dossiers.length ? "Modifiez la recherche ou le filtre." : canImport ? "Importez votre portefeuille ou créez un premier dossier." : "Créez un premier dossier."}
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.slice(0, limit).map((d) => (
              <DossierCard key={d.id} d={d} onOpen={() => setSelectedId(d.id)} />
            ))}
          </div>
          {list.length > limit ? (
            <div className="mt-4 text-center">
              <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
                Afficher plus ({formatNumber(list.length - limit)} restants)
              </Button>
            </div>
          ) : null}
        </>
      )}

      <DossierSheet d={selected} onOpenChange={(o) => !o && setSelectedId(null)} />
    </div>
  );
}
