import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, ClipboardCheck, History, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/use-auth";
import type { Dossier } from "@/hooks/use-dossiers";
import { supabase } from "@/integrations/supabase/client";
import { computeReste } from "@/lib/finance";
import { formatDate, formatFCFA, formatNumber, todayISO } from "@/lib/format";
import { dossierType } from "@/lib/contacts";
import { PhoneContacts } from "./PhoneContacts";
import { DuplicateConfirmDialog } from "./DuplicateConfirmDialog";
import { checkDuplicates } from "@/lib/duplicate-check";
import { duplicateMessage } from "@/lib/duplicates";
import { parseAmount } from "@/lib/parse";
import { DossierFormDialog } from "./DossierFormDialog";
import { RetardBadge, StatutBadge } from "./StatusBadge";
import { StockSummary } from "./StockSummary";
import { GroupMembers } from "./GroupMembers";
import { GroupFollowup } from "./MemberFollowupForm";
import { PaymentAllocations } from "./PaymentAllocations";
import type { Database } from "@/integrations/supabase/types";
import { formatMemberQuantity } from "@/lib/member-followups";

const AUTRES = ["Coton", "Karité", "Niébé", "Arachide", "Igname", "Manioc", "Riz", "Sorgho"];

interface Remb {
  id: string;
  montant: number;
  date_paiement: string;
  mode_saisie: string;
  reference_lot: string | null;
}
interface Suivi {
  id: string;
  effectue: boolean;
  date_visite: string | null;
  sacs_mais: number;
  sacs_soja: number;
  autres_produits: string | null;
  quantite_autres: number;
  observations: string | null;
  created_at: string;
  mode_suivi: string;
  suivi_membres: Database["public"]["Tables"]["suivi_membres"]["Row"][];
}

function useHistory(dossierId: string | undefined) {
  return useQuery({
    queryKey: ["history", dossierId],
    enabled: !!dossierId,
    queryFn: async () => {
      if (!dossierId) throw new Error("Dossier requis");
      const [r, s] = await Promise.all([
        supabase.from("remboursements").select("id, montant, date_paiement, mode_saisie, reference_lot").eq("dossier_id", dossierId).order("date_paiement", { ascending: false }),
        supabase.from("suivis_terrain").select("*, suivi_membres(*)").eq("dossier_id", dossierId).order("created_at", { ascending: false }).order("id", { referencedTable: "suivi_membres", ascending: true }),
      ]);
      if (r.error) throw r.error;
      if (s.error) throw s.error;
      return { remboursements: r.data as Remb[], suivis: s.data as Suivi[] };
    },
  });
}

function PaymentForm({ d, onDone }: { d: Dossier; onDone: () => void }) {
  const [montant, setMontant] = useState("");
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [dup, setDup] = useState<string[] | null>(null);
  const value = parseAmount(montant);
  const preview = value ? computeReste(d.montant_total, d.montant_paye + value) : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!value || value <= 0) return void toast.error("Montant invalide");
    setSaving(true);
    try {
      const hits = await checkDuplicates([{ key: 0, dossier_id: d.id, montant: value, date }]);
      if (hits[0]) { setSaving(false); return setDup([`${duplicateMessage(hits[0])} (le ${formatDate(hits[0].date)}) sur ce dossier.`]); }
    } catch (err) { setSaving(false); return void toast.error(err instanceof Error ? err.message : "Vérification impossible"); }
    await record();
  }

  async function record() {
    if (!value) return;
    setDup(null);
    setSaving(true);
    const { error } = await supabase.from("remboursements").insert({
      dossier_id: d.id,
      montant: value,
      date_paiement: date,
      mode_saisie: "INDIVIDUEL",
    });
    setSaving(false);
    if (error) return void toast.error(error.message);
    toast.success(`Versement de ${formatFCFA(value)} enregistré`);
    setMontant("");
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <DuplicateConfirmDialog messages={dup} onCancel={() => setDup(null)} onConfirm={() => void record()} />
      <div className="space-y-1.5">
        <Label htmlFor="p-montant">Montant remboursé (FCFA)</Label>
        <Input id="p-montant" inputMode="numeric" className="h-12 text-lg num" placeholder="ex. 50 000" value={montant} onChange={(e) => setMontant(e.target.value)} />
        {d.reste_a_payer > 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" size="sm" variant="soft" className="h-auto min-h-8 whitespace-normal" onClick={() => setMontant(String(d.reste_a_payer))}>
              Solder ({formatFCFA(d.reste_a_payer)})
            </Button>
          </div>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-date">Date du paiement</Label>
        <Input id="p-date" type="date" className="h-11" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {preview != null ? (
        <div className="rounded-lg border bg-surface p-3 text-sm">
          Nouveau reste à payer : <strong className="whitespace-normal break-words num [overflow-wrap:anywhere]">{formatFCFA(preview)}</strong>
          {preview === 0 ? <span className="ml-2 text-success">→ dossier soldé</span> : null}
          {value && value > d.reste_a_payer ? (
            <div className="mt-1 text-xs text-warning">Ce montant dépasse le reste à payer.</div>
          ) : null}
        </div>
      ) : null}
      <Button type="submit" variant="hero" size="xl" className="w-full" disabled={saving}>
        <Banknote /> {saving ? "Enregistrement…" : "Enregistrer le versement"}
      </Button>
    </form>
  );
}

function SuiviForm({ d, last, onDone }: { d: Dossier; last?: Suivi | undefined; onDone: () => void }) {
  const [f, setF] = useState({
    effectue: true,
    date: todayISO(),
    mais: "",
    soja: "",
    autres: "",
    qte: "",
    obs: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setF({
      effectue: true,
      date: todayISO(),
      mais: last ? String(last.sacs_mais) : "",
      soja: last ? String(last.sacs_soja) : "",
      autres: last?.autres_produits ?? "",
      qte: last?.quantite_autres ? String(last.quantite_autres) : "",
      obs: "",
    });
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from("suivis_terrain").insert({
      dossier_id: d.id,
      effectue: f.effectue,
      date_visite: f.effectue ? f.date : null,
      sacs_mais: Math.max(0, parseInt(f.mais || "0", 10) || 0),
      sacs_soja: Math.max(0, parseInt(f.soja || "0", 10) || 0),
      autres_produits: f.autres.trim() || null,
      quantite_autres: Math.max(0, Number(f.qte.replace(",", ".")) || 0),
      observations: f.obs.trim() || null,
    });
    setSaving(false);
    if (error) return void toast.error(error.message);
    toast.success("Suivi terrain enregistré");
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border bg-surface p-3">
        <Checkbox checked={f.effectue} onCheckedChange={(v) => setF({ ...f, effectue: v === true })} className="size-5" />
        <span className="font-medium">Suivi effectué</span>
      </label>
      {f.effectue ? (
        <div className="space-y-1.5">
          <Label htmlFor="s-date">Date de visite</Label>
          <Input id="s-date" type="date" className="h-11" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="s-mais">Sacs de maïs</Label>
          <Input id="s-mais" inputMode="numeric" className="h-12 text-lg num" value={f.mais} onChange={(e) => setF({ ...f, mais: e.target.value.replace(/\D/g, "") })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-soja">Sacs de soja</Label>
          <Input id="s-soja" inputMode="numeric" className="h-12 text-lg num" value={f.soja} onChange={(e) => setF({ ...f, soja: e.target.value.replace(/\D/g, "") })} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="s-autres">Autres produits</Label>
        <Input id="s-autres" className="h-11" list="autres-list" placeholder="ex. Coton, Karité…" value={f.autres} onChange={(e) => setF({ ...f, autres: e.target.value })} />
        <datalist id="autres-list">
          {AUTRES.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {AUTRES.slice(0, 4).map((a) => (
            <Button key={a} type="button" size="sm" variant={f.autres === a ? "default" : "outline"} onClick={() => setF({ ...f, autres: a })}>
              {a}
            </Button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="s-qte">Quantité (autres produits)</Label>
        <Input id="s-qte" inputMode="decimal" className="h-11" placeholder="ex. 12 sacs" value={f.qte} onChange={(e) => setF({ ...f, qte: e.target.value.replace(/[^\d.,]/g, "") })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="s-obs">Observations</Label>
        <Textarea id="s-obs" rows={3} placeholder="Lieu de stockage, date de vente prévue…" value={f.obs} onChange={(e) => setF({ ...f, obs: e.target.value })} />
      </div>
      <Button type="submit" variant="hero" size="xl" className="w-full" disabled={saving}>
        <ClipboardCheck /> {saving ? "Enregistrement…" : "Enregistrer le suivi"}
      </Button>
    </form>
  );
}

export function DossierSheet({ d, onOpenChange }: { d: Dossier | null; onOpenChange: (open: boolean) => void }) {
  const qc = useQueryClient();
  const { canManage } = useAuth();
  const history = useHistory(d?.id);
  const [tab, setTab] = useState("paiement");

  useEffect(() => {
    if (d) setTab(d.reste_a_payer > 0 ? "paiement" : "suivi");
  }, [d?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["dossiers"] });
    void qc.invalidateQueries({ queryKey: ["history", d?.id] });
    void qc.invalidateQueries({ queryKey: ["payment-allocations", d?.id] });
  };

  async function deleteRemb(id: string) {
    const { error } = await supabase.from("remboursements").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    toast.success("Versement annulé");
    refresh();
  }

  async function deleteDossier() {
    if (!d) return;
    const { error } = await supabase.from("dossiers").delete().eq("id", d.id);
    if (error) return void toast.error(error.message);
    toast.success("Dossier supprimé");
    onOpenChange(false);
    void qc.invalidateQueries({ queryKey: ["dossiers"] });
  }

  return (
    <Sheet open={!!d} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="h-dvh w-full min-w-0 max-w-full overflow-y-auto overflow-x-hidden p-0 sm:max-w-lg">
        {d ? (
          <>
            <SheetHeader className="min-w-0 border-b bg-surface p-4 text-left sm:p-5">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <StatutBadge statut={d.statutEffectif} />
                <RetardBadge jours={d.joursRetard} />
              </div>
              <SheetTitle className="font-display text-2xl font-extrabold">{d.nom_client}</SheetTitle>
              <SheetDescription>
                {d.code_dossier} · {d.agence_nom} · CC : {d.charge_de_credit || "non assigné"}
                {" · "}{dossierType(d) === "GROUPEMENT" ? "Groupement" : "Individuel"}
              </SheetDescription>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                <div className="min-w-0 rounded-lg bg-card p-2">
                  <div className="text-[10px] uppercase text-muted-foreground">Total</div>
                  <div className="whitespace-normal break-words text-xs font-bold num [overflow-wrap:anywhere] min-[380px]:text-sm">{formatNumber(d.montant_total)}</div>
                </div>
                <div className="min-w-0 rounded-lg bg-card p-2">
                  <div className="text-[10px] uppercase text-muted-foreground">Payé</div>
                  <div className="whitespace-normal break-words text-xs font-bold text-success num [overflow-wrap:anywhere] min-[380px]:text-sm">{formatNumber(d.montant_paye)}</div>
                </div>
                <div className="min-w-0 rounded-lg bg-card p-2">
                  <div className="text-[10px] uppercase text-muted-foreground">Reste</div>
                  <div className="whitespace-normal break-words text-xs font-bold text-primary num [overflow-wrap:anywhere] min-[380px]:text-sm">{formatNumber(d.reste_a_payer)}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-muted-foreground">
                <span>Échéance : {formatDate(d.date_echeance)}</span>
                <DossierFormDialog
                  dossier={d}
                  trigger={
                    <Button size="sm" variant="outline" className="ml-auto">
                      <Pencil /> Modifier
                    </Button>
                  }
                />
              </div>
              <PhoneContacts d={d} />
            </SheetHeader>

            <div className="min-w-0 p-4 sm:p-5">
              <div className="mb-4 rounded-lg border p-3">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stocks observés</div>
                <StockSummary d={d} />
                {d.suivi_observations ? <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">« {d.suivi_observations} »</p> : null}
              </div>

              <Tabs value={tab} onValueChange={setTab}>
                <TabsList className={dossierType(d) === "GROUPEMENT" ? "grid h-auto min-h-10 w-full grid-cols-2 gap-1" : "grid w-full grid-cols-3"}>
                  <TabsTrigger value="paiement" className="min-w-0 whitespace-normal px-1 text-xs sm:px-3 sm:text-sm">Versement</TabsTrigger>
                  <TabsTrigger value="suivi" className="min-w-0 whitespace-normal px-1 text-xs sm:px-3 sm:text-sm">Suivi terrain</TabsTrigger>
                  <TabsTrigger value="historique" className="min-w-0 whitespace-normal px-1 text-xs sm:px-3 sm:text-sm">Historique</TabsTrigger>
                  {dossierType(d) === "GROUPEMENT" ? <TabsTrigger value="membres" className="min-w-0 whitespace-normal px-1 text-xs sm:px-3 sm:text-sm">Membres</TabsTrigger> : null}
                  {dossierType(d) === "GROUPEMENT" ? <TabsTrigger value="ventilation" className="min-w-0 whitespace-normal px-1 text-xs sm:px-3 sm:text-sm">Ventilation</TabsTrigger> : null}
                </TabsList>
                {dossierType(d) === "GROUPEMENT" ? <TabsContent value="membres" className="pt-4"><GroupMembers key={d.id} d={d} /></TabsContent> : null}
                {dossierType(d) === "GROUPEMENT" ? <TabsContent value="ventilation" className="pt-4"><PaymentAllocations key={d.id} d={d} /></TabsContent> : null}
                <TabsContent value="paiement" className="pt-4">
                  <PaymentForm d={d} onDone={refresh} />
                </TabsContent>
                <TabsContent value="suivi" className="pt-4">
                  {dossierType(d) === "GROUPEMENT" ? <GroupFollowup key={d.id} dossierId={d.id} fallback={<SuiviForm key={d.id} d={d} last={history.data?.suivis[0]} onDone={refresh} />} onDone={refresh} /> : <SuiviForm key={d.id} d={d} last={history.data?.suivis[0]} onDone={refresh} />}
                </TabsContent>
                <TabsContent value="historique" className="space-y-5 pt-4">
                  {history.isPending ? <p className="text-sm text-muted-foreground">Chargement de l’historique…</p> : null}
                  {history.isError ? <div className="space-y-2"><p role="alert" className="text-sm text-destructive">Impossible de charger l’historique.</p><Button variant="outline" onClick={() => void history.refetch()}>Réessayer</Button></div> : null}
                  <section>
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                      <History className="size-4" /> Versements
                    </h3>
                    {history.data?.remboursements.length ? (
                      <ul className="divide-y rounded-lg border">
                        {history.data.remboursements.map((r) => (
                          <li key={r.id} className="flex min-w-0 items-center justify-between gap-2 px-3 py-2 text-sm">
                            <div className="min-w-0 break-words [overflow-wrap:anywhere]">
                              <div className="font-semibold num">{formatFCFA(Number(r.montant))}</div>
                              <div className="text-xs text-muted-foreground">
                                {formatDate(r.date_paiement)} · {r.mode_saisie === "IMPORT_LOT" ? `Lot ${r.reference_lot ?? ""}` : "Individuel"}
                              </div>
                            </div>
                            {canManage ? (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="icon" variant="ghost" aria-label="Annuler ce versement">
                                    <Trash2 />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Annuler ce versement ?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {formatFCFA(Number(r.montant))} sera retiré et le reste à payer recalculé. Sa ventilation entre les membres sera également supprimée.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Garder</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => void deleteRemb(r.id)}>Annuler le versement</AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">Aucun versement.</p>
                    )}
                  </section>
                  <section>
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                      <ClipboardCheck className="size-4" /> Suivis terrain
                    </h3>
                    {history.data?.suivis.length ? (
                      <ul className="divide-y rounded-lg border">
                        {history.data.suivis.map((s) => (
                          <li key={s.id} className="space-y-1 px-3 py-2 text-sm">
                            <div className="font-medium">
                              {s.effectue ? `Visite du ${formatDate(s.date_visite)}` : "Suivi non effectué"}
                            </div>
                            <div className="text-xs text-muted-foreground num">
                              {s.sacs_mais} sacs maïs · {s.sacs_soja} sacs soja
                              {s.autres_produits ? ` · ${s.autres_produits}${s.quantite_autres ? ` (${s.quantite_autres})` : ""}` : ""}
                            </div>
                            {s.observations ? <div className="whitespace-pre-wrap break-words text-xs [overflow-wrap:anywhere]">« {s.observations} »</div> : null}
                             {s.mode_suivi === "MEMBRES" ? <details className="pt-2">
                               <summary className="cursor-pointer text-xs font-semibold">Détail des membres ({s.suivi_membres.filter((m) => m.visite).length} visité(s) / {s.suivi_membres.length})</summary>
                               <ul className="mt-2 divide-y border-t">{s.suivi_membres.map((m) => <li key={m.id} className="min-w-0 space-y-1 py-2 text-xs">
                                 <p className="break-words font-semibold [overflow-wrap:anywhere]">{m.nom} · {m.role}</p>
                                 <p className="text-muted-foreground">{m.visite ? "Visité" : "Non visité"}</p>
                                 {m.visite ? <p className="break-words num">Maïs : {formatNumber(m.sacs_mais)} sacs · Soja : {formatNumber(m.sacs_soja)} sacs{m.autres_produits || m.quantite_autres ? ` · ${m.autres_produits || "Autres"} (${formatMemberQuantity(Number(m.quantite_autres))})` : ""}</p> : null}
                                 {m.observations ? <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">« {m.observations} »</p> : null}
                               </li>)}</ul>
                             </details> : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">Aucun suivi enregistré.</p>
                    )}
                  </section>
                  {canManage ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" className="w-full text-destructive">
                          <Trash2 /> Supprimer le dossier
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Supprimer ce dossier ?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Le dossier, ses versements et ses suivis seront définitivement supprimés.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction onClick={() => void deleteDossier()}>Supprimer</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : null}
                </TabsContent>
              </Tabs>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
