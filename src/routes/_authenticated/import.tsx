import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileUp, Upload } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useScope } from "@/hooks/use-scope";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatFCFA } from "@/lib/format";
import { buildPreview, guessMapping, IMPORT_FIELDS, type ImportField, type Mapping } from "@/lib/portfolio-import";
import { MAX_IMPORT_ROWS, parseDelimited, readSpreadsheetFile, type Grid } from "@/lib/spreadsheet";
import { PhoneContacts } from "@/components/app/PhoneContacts";
import { ImportTemplateActions } from "@/components/app/ImportTemplateActions";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => ({
    meta: [
      { title: "Import du portefeuille — AgriRecouvrement Pro" },
      { name: "description", content: "Import CSV/Excel des dossiers clients de la campagne." },
      { property: "og:title", content: "Import du portefeuille — AgriRecouvrement Pro" },
      { property: "og:description", content: "Import CSV/Excel des dossiers clients de la campagne." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const NONE = "__none";

function Page() {
  const { canImport, loading } = useAuth();
  if (loading) return null;
  if (!canImport) return <EmptyState icon={<AlertTriangle />} title="Accès réservé">L’import est réservé au Super Admin, aux superviseurs et aux chefs d’agence.</EmptyState>;
  return <ImportPage />;
}

function ImportPage() {
  const { campagne, agences } = useScope();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [grid, setGrid] = useState<Grid | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [paste, setPaste] = useState("");
  const [fileName, setFileName] = useState("");

  const codesQ = useQuery({
    queryKey: ["dossier-codes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("dossiers").select("code_dossier");
      if (error) throw error;
      return new Set((data ?? []).map((d) => d.code_dossier));
    },
  });

  const load = (g: Grid, name: string) => {
    if (g.length < 2) {
      toast.error("Aucune ligne de données trouvée (la première ligne doit contenir les en-têtes).");
      return;
    }
    if (g.length - 1 > MAX_IMPORT_ROWS) {
      toast.error(`Maximum ${MAX_IMPORT_ROWS} lignes par import.`);
      return;
    }
    setGrid(g);
    setMapping(guessMapping(g[0] ?? []));
    setFileName(name);
  };

  const preview = useMemo(
    () => (grid ? buildPreview(grid, mapping, agences, codesQ.data) : []),
    [grid, mapping, agences, codesQ.data],
  );
  const valid = preview.filter((p) => p.row);
  const invalid = preview.length - valid.length;

  const save = useMutation({
    mutationFn: async () => {
      if (!campagne) throw new Error("Aucune campagne active.");
       const rows = valid.flatMap(({ row: r }) => {
         if (!r) return [];
        return {
          campagne_id: campagne.id,
          nom_client: r.nom_client,
          telephone: r.telephone,
          montant_total: r.montant_total,
          reste_a_payer: r.montant_total,
          date_echeance: r.date_echeance,
          charge_de_credit: r.charge_de_credit,
          agence_id: r.agence_id,
          created_by: user?.id ?? null,
          ...(r.code_dossier ? { code_dossier: r.code_dossier } : {}),
        };
      });
      let saved = 0;
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await supabase.from("dossiers").insert(rows.slice(i, i + 500));
        if (error) throw new Error(`${saved} dossiers créés, puis erreur : ${error.message}`);
        saved += Math.min(500, rows.length - i);
      }
      return saved;
    },
    onSuccess: (n) => {
      toast.success(`${n} dossiers créés${invalid ? `, ${invalid} lignes ignorées` : ""}.`);
      setGrid(null);
      setPaste("");
      void qc.invalidateQueries();
    },
    onError: (e: Error) => {
      toast.error(e.message);
      void qc.invalidateQueries();
    },
  });

  if (!campagne)
    return (
      <EmptyState icon={<AlertTriangle />} title="Aucune campagne active">
        Créez ou sélectionnez une campagne avant d'importer.
      </EmptyState>
    );

  const header = grid?.[0] ?? [];

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Import du portefeuille"
        subtitle={<>Les dossiers seront créés dans la campagne <b>{campagne.nom}</b>.</>}
        actions={<ImportTemplateActions />}
      />

      {agences.length === 0 && (
        <div className="rounded-lg border border-destructive/50 p-3 text-sm">
          Aucune agence n’est disponible. Demandez au Super Admin de vérifier votre affectation avant d’importer.
        </div>
      )}

      <Tabs defaultValue="file" className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
        <TabsList className="grid h-auto w-full grid-cols-2">
          <TabsTrigger value="file" className="h-auto min-h-9 min-w-0 whitespace-normal px-2 text-center text-xs sm:text-sm">Fichier CSV / Excel</TabsTrigger>
          <TabsTrigger value="paste" className="h-auto min-h-9 min-w-0 whitespace-normal px-2 text-center text-xs sm:text-sm">Copier-coller</TabsTrigger>
        </TabsList>
        <TabsContent value="file" className="pt-3">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground hover:bg-muted/40">
            <FileUp className="size-8" />
            <span>{fileName || "Choisir un fichier .csv, .xlsx ou .xls"}</span>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,.ods"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  load(await readSpreadsheetFile(f), f.name);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Fichier illisible");
                }
                e.target.value = "";
              }}
            />
          </label>
          <p className="mt-3 text-xs text-muted-foreground">
            Le modèle contient des exemples : remplacez-les par vos dossiers avant de valider l’import.
          </p>
        </TabsContent>
        <TabsContent value="paste" className="space-y-2 pt-3">
          <Textarea
            rows={7}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            placeholder={"Nom client\tTéléphone\tMontant total\tDate d'échéance\tChargé de crédit\tAgence\tCode dossier\nKoffi Adjovi\t97000000\t250 000\t15/03/2027\tAwa\tTchaourou\t"}
          />
          <Button
            onClick={() => {
              try {
                load(parseDelimited(paste), "Copier-coller");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Texte illisible");
              }
            }}
            disabled={!paste.trim()}
          >
            Analyser les lignes
          </Button>
        </TabsContent>
      </Tabs>

      {grid && (
        <>
          <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
            <h2 className="mb-3 font-bold">Correspondance des colonnes</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {IMPORT_FIELDS.map((f) => (
                <div key={f.key} className="space-y-1">
                  <div className="text-xs font-medium">{f.label}{f.required ? " *" : " (optionnel)"}</div>
                  <Select
                    value={mapping[f.key] === undefined ? NONE : String(mapping[f.key])}
                    onValueChange={(v) => setMapping((m) => {
                      const next = { ...m };
                      if (v === NONE) delete next[f.key as ImportField];
                      else next[f.key as ImportField] = Number(v);
                      return next;
                    })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>— Aucune —</SelectItem>
                      {header.map((h, i) => (
                        <SelectItem key={i} value={String(i)}>{String(h || `Colonne ${i + 1}`)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </section>

          <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-bold">Aperçu ({preview.length} lignes)</h2>
              <Badge variant="default"><CheckCircle2 className="mr-1 size-3" />{valid.length} valides</Badge>
              {invalid > 0 && <Badge variant="destructive"><AlertTriangle className="mr-1 size-3" />{invalid} à corriger</Badge>}
            </div>
            <div className="max-h-[480px] w-full min-w-0 max-w-full overflow-auto rounded-md border">
              <table className="w-max min-w-full text-sm">
                <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="p-2">Ligne</th><th className="p-2">Client</th><th className="p-2">Montant</th>
                    <th className="p-2">Échéance</th><th className="p-2">Chargé</th><th className="p-2">Agence</th><th className="p-2">État</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 300).map((p) => (
                    <tr key={p.line} className={p.row ? "border-t" : "border-t bg-destructive/10"}>
                      <td className="p-2">{p.line}</td>
                       <td className="p-2">{p.values.nom_client}<div className="text-xs text-muted-foreground">{p.values.code_dossier}</div><PhoneContacts d={{ nom_client: p.values.nom_client, telephone: p.row?.telephone ?? p.values.telephone }} /></td>
                      <td className="p-2 whitespace-nowrap">{p.row ? formatFCFA(p.row.montant_total) : p.values.montant_total}</td>
                      <td className="p-2 whitespace-nowrap">{p.row ? formatDate(p.row.date_echeance) : p.values.date_echeance}</td>
                      <td className="p-2">{p.values.charge_de_credit}</td>
                      <td className="p-2">{p.values.agence}</td>
                      <td className="p-2 text-xs">{p.row ? <span className="text-primary">OK</span> : <span className="text-destructive">{p.errors.join(" · ")}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.length > 300 && <p className="p-2 text-xs text-muted-foreground">Seules les 300 premières lignes sont affichées ; toutes sont vérifiées.</p>}
            </div>
            <div className="mt-4 flex min-w-0 flex-col-reverse gap-2 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:justify-end [&>button]:h-auto [&>button]:min-h-9 [&>button]:w-full [&>button]:whitespace-normal min-[420px]:[&>button]:w-auto">
              <Button variant="ghost" onClick={() => setGrid(null)}>Annuler</Button>
              <Button disabled={!valid.length || save.isPending} onClick={() => save.mutate()}>
                <Upload className="size-4" /> Créer {valid.length} dossiers{invalid ? ` (ignorer ${invalid})` : ""}
              </Button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
