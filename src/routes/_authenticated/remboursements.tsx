import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Banknote, FileUp, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useDossiers } from "@/hooks/use-dossiers";
import { useScope } from "@/hooks/use-scope";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatFCFA, todayISO } from "@/lib/format";
import { matchPayments } from "@/lib/matching";
import { checkDuplicates } from "@/lib/duplicate-check";
import { duplicateMessage } from "@/lib/duplicates";
import { DuplicateConfirmDialog } from "@/components/app/DuplicateConfirmDialog";
import { guessPaymentMapping, PAYMENT_FIELDS, readPaymentLines, type PaymentMapping } from "@/lib/payment-import";
import { MAX_IMPORT_ROWS, parseDelimited, readSpreadsheetFile, type Grid } from "@/lib/spreadsheet";

export const Route = createFileRoute("/_authenticated/remboursements")({
  head: () => ({
    meta: [
      { title: "Remboursements groupés — AgriRecouvrement Pro" },
      { name: "description", content: "Import d'une liste de versements avec prévisualisation avant validation." },
      { property: "og:title", content: "Remboursements groupés — AgriRecouvrement Pro" },
      { property: "og:description", content: "Import d'une liste de versements avec prévisualisation avant validation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { campagne } = useScope();
  if (!campagne) return <EmptyState icon={<AlertTriangle />} title="Aucune campagne sélectionnée" />;
  return <BatchPage key={campagne.id} campagneNom={campagne.nom} />;
}

function BatchPage({ campagneNom }: { campagneNom: string }) {
  const dossiersQ = useDossiers();
  const qc = useQueryClient();
  const [grid, setGrid] = useState<Grid | null>(null);
  const [mapping, setMapping] = useState<PaymentMapping>({});
  const [paste, setPaste] = useState("");
  const [fileName, setFileName] = useState("");
  const [defaultDate, setDefaultDate] = useState(todayISO());
  const [confirmed, setConfirmed] = useState<Set<number>>(new Set());
  const [reference, setReference] = useState("");
  const lines = useMemo(() => grid ? readPaymentLines(grid, mapping, defaultDate) : [], [grid, mapping, defaultDate]);
  // Match across the entire accessible campaign so agency/CC filters cannot hide homonyms.
  const preview = useMemo(() => matchPayments(lines, dossiersQ.all, confirmed), [lines, dossiersQ.all, confirmed]);
  const eligible = preview.filter((p) => p.status === "ok");
  const selected = eligible.filter((p) => confirmed.has(p.line.record));
  const total = selected.reduce((sum, p) => sum + (p.line.montant ?? 0), 0);

  function load(g: Grid, name: string) {
    if (g.length < 2) throw new Error("Aucune donnée : la première ligne doit contenir les en-têtes.");
    if (g.length - 1 > MAX_IMPORT_ROWS) throw new Error(`Maximum ${MAX_IMPORT_ROWS} lignes par lot.`);
    setGrid(g);
    setMapping(guessPaymentMapping(g[0] ?? []));
    setConfirmed(new Set());
    setFileName(name);
    setDefaultDate(todayISO());
    setReference(`LOT-${crypto.randomUUID()}`);
  }

  const [dup, setDup] = useState<string[] | null>(null);
  const [checking, setChecking] = useState(false);
  async function requestSave() {
    setChecking(true);
    try {
      const hits = await checkDuplicates(selected.flatMap((p) => p.dossier && p.line.montant != null && p.line.date ? [{ key: p.line.record, dossier_id: p.dossier.id, montant: p.line.montant, date: p.line.date }] : []));
      if (hits.length) return setDup(hits.map((h) => { const p = selected.find((x) => x.line.record === h.key); return `Ligne ${h.key} — ${p?.dossier?.nom_client} (${p?.dossier?.code_dossier}) : ${duplicateMessage(h).toLowerCase()} (${formatFCFA(p?.line.montant ?? 0)} le ${formatDate(h.date)}).`; }));
      save.mutate();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Vérification impossible"); }
    finally { setChecking(false); }
  }

  const save = useMutation({
    mutationFn: async () => {
      if (!selected.length || !reference) throw new Error("Confirmez au moins une ligne valide.");
      // A single insert is atomic; a stable reference also detects a completed request after a lost response.
      const existing = await supabase.from("remboursements").select("id", { count: "exact", head: true }).eq("reference_lot", reference);
      if (existing.error) throw existing.error;
      if (existing.count) return existing.count;
      const fresh = await dossiersQ.refetch();
      if (fresh.error || !fresh.data) throw new Error("Impossible d'actualiser les dossiers. Réessayez.");
      const updated = matchPayments(lines, fresh.data, confirmed).filter((p) => confirmed.has(p.line.record));
      const changed = updated.length !== selected.length || updated.some((p, i) => {
        const old = selected[i];
        return p.status !== "ok" || p.dossier?.id !== old?.dossier?.id || p.ancienReste !== old?.ancienReste;
      });
      if (changed) {
        setConfirmed(new Set());
        throw new Error("Des dossiers ont changé. Vérifiez les restes actualisés et confirmez à nouveau les lignes.");
      }
      const rows = updated.map((p) => {
        if (!p.dossier || p.line.montant == null || !p.line.date || p.status !== "ok") throw new Error("Ligne non valide.");
        return { dossier_id: p.dossier.id, montant: p.line.montant, date_paiement: p.line.date, mode_saisie: "IMPORT_LOT", reference_lot: reference };
      });
      const { error } = await supabase.from("remboursements").insert(rows);
      if (error) throw error;
      return rows.length;
    },
    onSuccess: (n) => {
      toast.success(`${n} versements enregistrés — ${reference}.`);
      setGrid(null);
      setPaste("");
      setFileName("");
      setConfirmed(new Set());
      void qc.invalidateQueries({ queryKey: ["dossiers"] });
      void qc.invalidateQueries({ queryKey: ["history"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Remboursements groupés" subtitle={<>Campagne : <b>{campagneNom}</b></>} />
      {dossiersQ.isError && <div role="alert" className="flex flex-wrap items-center gap-2 text-destructive">Impossible de charger les dossiers.<Button variant="outline" onClick={() => void dossiersQ.refetch()}><RefreshCw />Réessayer</Button></div>}
      <DuplicateConfirmDialog messages={dup} onCancel={() => setDup(null)} onConfirm={() => { setDup(null); save.mutate(); }} />
      <fieldset disabled={save.isPending} className="min-w-0 space-y-6">
        <Tabs defaultValue="paste" className="min-w-0">
          <TabsList className="grid h-auto w-full grid-cols-2"><TabsTrigger value="paste" className="h-auto min-h-9 min-w-0 whitespace-normal px-2 text-center text-xs sm:text-sm">Copier-coller</TabsTrigger><TabsTrigger value="file" className="h-auto min-h-9 min-w-0 whitespace-normal px-2 text-center text-xs sm:text-sm">Fichier CSV / Excel</TabsTrigger></TabsList>
          <TabsContent value="paste" className="space-y-3 pt-3">
            <Textarea aria-label="Liste des versements" rows={7} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Identifiant\tMontant versé\tDate\nAGR-00001\t50 000\t26/11/2026\nKoffi Adjovi\t25 000\t"} />
            <Button disabled={!paste.trim()} onClick={() => { try { load(parseDelimited(paste), "Copier-coller"); } catch (e) { toast.error(e instanceof Error ? e.message : "Texte illisible"); } }}>Vérifier les lignes</Button>
          </TabsContent>
          <TabsContent value="file" className="pt-3">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground hover:bg-muted/40">
              <FileUp className="size-8" /><span>{fileName || "Choisir un fichier CSV ou Excel"}</span>
              <input aria-label="Fichier de versements" type="file" accept=".csv,.tsv,.txt,.xlsx,.xls,.ods" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { load(await readSpreadsheetFile(f), f.name); } catch (err) { toast.error(err instanceof Error ? err.message : "Fichier illisible"); }
                e.target.value = "";
              }} />
            </label>
          </TabsContent>
        </Tabs>
        {grid && <>
          <section className="space-y-3 border-t pt-5">
            <h2 className="font-bold">Correspondance des colonnes</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {PAYMENT_FIELDS.map((field) => <div key={field.key} className="space-y-1">
                <div className="text-sm font-medium">{field.label}{field.required ? " *" : " (optionnelle)"}</div>
                <Select value={mapping[field.key] === undefined ? "__none" : String(mapping[field.key])} onValueChange={(value) => {
                  setMapping((current) => { const next = { ...current }; if (value === "__none") delete next[field.key]; else next[field.key] = Number(value); return next; });
                  setConfirmed(new Set());
                }}>
                  <SelectTrigger aria-label={field.label}><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="__none">— Aucune —</SelectItem>{(grid[0] ?? []).map((h, i) => <SelectItem key={i} value={String(i)}>{String(h || `Colonne ${i + 1}`)}</SelectItem>)}</SelectContent>
                </Select>
              </div>)}
            </div>
            <p className="text-sm text-muted-foreground">Date des lignes sans date : {formatDate(defaultDate)}</p>
          </section>
          <section className="space-y-4 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Vérification — {preview.length} lignes</h2><span className="text-sm text-muted-foreground">{eligible.length} correspondances · {preview.length - eligible.length} à corriger</span></div>
            {dossiersQ.isLoading && <p role="status">Chargement des dossiers…</p>}
            <div className="max-h-[600px] w-full min-w-0 max-w-full overflow-auto rounded-lg border">
              <table className="w-max min-w-full text-left text-sm">
                <thead className="sticky top-0 bg-card text-xs text-muted-foreground"><tr>
                  <th className="p-3"><Checkbox aria-label="Confirmer toutes les lignes valides" disabled={!eligible.length || dossiersQ.isError || dossiersQ.isLoading} checked={selected.length === eligible.length && eligible.length > 0 ? true : selected.length > 0 ? "indeterminate" : false} onCheckedChange={(value) => setConfirmed(value === true ? new Set(eligible.map((p) => p.line.record)) : new Set())} /></th>
                  <th className="p-3">Ligne / Identifiant</th><th className="p-3">Correspondance</th><th className="p-3 whitespace-nowrap">Ancien reste</th><th className="p-3 whitespace-nowrap">Montant versé</th><th className="p-3 whitespace-nowrap">Nouveau reste</th><th className="p-3">Date</th><th className="p-3">État</th>
                </tr></thead>
                <tbody>{preview.map((p) => <tr key={p.line.record} className={p.status === "ok" ? "border-t" : "border-t bg-destructive/10"}>
                  <td className="p-3"><Checkbox aria-label={`Confirmer ligne ${p.line.record}`} disabled={p.status !== "ok" || dossiersQ.isError || dossiersQ.isLoading} checked={p.status === "ok" && confirmed.has(p.line.record)} onCheckedChange={(value) => setConfirmed((current) => { const next = new Set(current); if (value === true) next.add(p.line.record); else next.delete(p.line.record); return next; })} /></td>
                  <td className="p-3"><span className="text-xs text-muted-foreground">{p.line.record}</span><div className="min-w-32 break-words">{p.line.identifiant || "—"}</div></td>
                  <td className="p-3"><div className="min-w-40">{p.dossier?.nom_client ?? "—"}<div className="text-xs text-muted-foreground">{p.dossier?.code_dossier}</div>{p.candidates?.map((d) => <div key={d.id} className="text-xs text-muted-foreground">{d.code_dossier} · {d.nom_client}</div>)}</div></td>
                  <td className="p-3 whitespace-nowrap num">{p.ancienReste == null ? "—" : formatFCFA(p.ancienReste)}</td>
                  <td className="p-3 whitespace-nowrap num">{p.line.montant == null ? "—" : formatFCFA(p.line.montant)}</td>
                  <td className="p-3 whitespace-nowrap num">{p.nouveauReste == null ? "—" : formatFCFA(p.nouveauReste)}</td>
                  <td className="p-3 whitespace-nowrap">{formatDate(p.line.date)}</td>
                  <td className={`p-3 ${p.status !== "ok" ? "text-destructive" : p.depasse ? "text-warning" : "text-success"}`}><div className="min-w-40">{p.message ?? (confirmed.has(p.line.record) ? "Confirmée" : "À confirmer")}</div></td>
                </tr>)}</tbody>
              </table>
            </div>
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="min-w-0 break-words text-sm"><b>{selected.length} lignes confirmées</b><div className="whitespace-normal break-words num text-muted-foreground [overflow-wrap:anywhere]">Total : {formatFCFA(total)}</div></div>
              <div className="flex min-w-0 flex-col-reverse gap-2 min-[420px]:flex-row min-[420px]:flex-wrap [&>button]:h-auto [&>button]:min-h-9 [&>button]:w-full [&>button]:whitespace-normal min-[420px]:[&>button]:w-auto"><Button variant="ghost" onClick={() => { setGrid(null); setConfirmed(new Set()); }}>Annuler</Button><Button disabled={!selected.length || save.isPending || checking || dossiersQ.isLoading || dossiersQ.isError} onClick={() => void requestSave()}><Banknote />{checking ? "Vérification…" : save.isPending ? "Enregistrement…" : `Enregistrer ${selected.length} versements`}</Button></div>
            </div>
          </section>
        </>}
      </fieldset>
    </div>
  );
}
