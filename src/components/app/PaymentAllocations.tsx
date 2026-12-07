import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, History, Save, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Dossier } from "@/hooks/use-dossiers";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatDate, formatFCFA } from "@/lib/format";
import { allocationBalance, memberAllocationBalance, preparePaymentAllocation, type AllocationDraft } from "@/lib/payment-allocations";

type Member = Database["public"]["Tables"]["membres_groupement"]["Row"];
type Payment = Database["public"]["Tables"]["remboursements"]["Row"];
type Allocation = Database["public"]["Tables"]["ventilations_remboursements"]["Row"];
interface AllocationData { members: Member[]; payments: Payment[]; allocations: Allocation[] }

export function PaymentAllocations({ d }: { d: Dossier }) {
  const qc = useQueryClient();
  const key = ["payment-allocations", d.id];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<AllocationData> => {
      const [memberResult, paymentResult] = await Promise.all([
        supabase.from("membres_groupement").select("*").eq("dossier_id", d.id).order("created_at").order("id"),
        supabase.from("remboursements").select("*").eq("dossier_id", d.id).order("date_paiement", { ascending: false }).order("created_at", { ascending: false }),
      ]);
      if (memberResult.error) throw memberResult.error;
      if (paymentResult.error) throw paymentResult.error;
      const payments = paymentResult.data;
      let allocations: Allocation[] = [];
      if (payments.length) {
        const result = await supabase.from("ventilations_remboursements").select("*").in("remboursement_id", payments.map((payment) => payment.id)).order("created_at").order("id");
        if (result.error) throw result.error;
        allocations = result.data;
      }
      return { members: memberResult.data, payments, allocations };
    },
  });

  if (query.isPending) return <p className="text-sm text-muted-foreground">Chargement des ventilations…</p>;
  if (query.isError) return <div className="space-y-3"><p role="alert" className="text-sm text-destructive">Impossible de charger les ventilations.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div>;

  const { members, payments, allocations } = query.data;
  if (!members.length) return <div className="space-y-3 rounded-lg border bg-surface p-4"><h3 className="flex items-center gap-2 font-semibold"><Users className="size-4" /> Aucun membre enregistré</h3><p className="text-sm text-muted-foreground">Ajoutez d’abord les membres et leurs parts de crédit dans l’onglet Membres.</p></div>;
  if (!payments.length) return <div className="space-y-3 rounded-lg border bg-surface p-4"><h3 className="flex items-center gap-2 font-semibold"><Banknote className="size-4" /> Aucun versement à ventiler</h3><p className="text-sm text-muted-foreground">Enregistrez d’abord un versement global dans l’onglet Versement. Vous pourrez ensuite le répartir entre les membres.</p></div>;

  const balance = allocationBalance(payments, allocations);
  const selectedPayment = payments.find((payment) => payment.id === selectedId) ?? payments[0];
  if (!selectedPayment) return null;

  const refresh = async () => { await qc.invalidateQueries({ queryKey: key }); };

  return <section className="min-w-0 space-y-5">
    <div>
      <h3 className="flex items-center gap-2 font-semibold"><Banknote className="size-4" /> Ventilation des versements</h3>
      <p className="mt-1 text-sm text-muted-foreground">Répartissez les sommes réellement encaissées sans changer le paiement officiel du groupement.</p>
    </div>
    <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
      <div className="rounded-lg border bg-surface p-3"><p className="text-xs text-muted-foreground">Total payé</p><p className="break-words font-bold num">{formatFCFA(balance.paid)}</p></div>
      <div className="rounded-lg border bg-surface p-3"><p className="text-xs text-muted-foreground">Déjà ventilé</p><p className="break-words font-bold text-success num">{formatFCFA(balance.allocated)}</p></div>
      <div className="rounded-lg border bg-surface p-3"><p className="text-xs text-muted-foreground">Reste à ventiler</p><p className="break-words font-bold text-primary num">{formatFCFA(balance.pending)}</p></div>
    </div>
    <div className="space-y-1.5">
      <Label htmlFor="allocation-payment">Versement à ventiler</Label>
      <Select value={selectedPayment.id} onValueChange={setSelectedId}>
        <SelectTrigger id="allocation-payment" className="h-auto min-h-11 whitespace-normal"><SelectValue /></SelectTrigger>
        <SelectContent>{payments.map((payment) => <SelectItem key={payment.id} value={payment.id}>{formatDate(payment.date_paiement)} · {formatFCFA(Number(payment.montant))}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <AllocationEditor key={`${selectedPayment.id}:${members.map((member) => member.id).join(",")}`} payment={selectedPayment} members={members} allocations={allocations} onSaved={refresh} />
    <AllocationHistory payments={payments} members={members} allocations={allocations} />
  </section>;
}

function AllocationEditor({ payment, members, allocations, onSaved }: { payment: Payment; members: Member[]; allocations: Allocation[]; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<AllocationDraft[]>(() => members.map((member) => {
    const existing = allocations.find((allocation) => allocation.remboursement_id === payment.id && allocation.membre_id === member.id);
    return { membre_id: member.id, montant: existing ? String(existing.montant) : "" };
  }));
  const prepared = preparePaymentAllocation(drafts, payment, members, allocations);
  const currentAllocated = allocations.filter((allocation) => allocation.remboursement_id === payment.id).reduce((sum, allocation) => sum + Number(allocation.montant), 0);

  function update(memberId: string, montant: string) {
    setDrafts((rows) => rows.map((row) => row.membre_id === memberId ? { ...row, montant } : row));
  }

  async function persist(rows: { membre_id: string; montant: number }[], success: string) {
    if (saving) return;
    setSaving(true);
    try {
      const result = await supabase.rpc("ventiler_remboursement", { _remboursement_id: payment.id, _ventilations: rows });
      if (result.error) throw result.error;
      await onSaved();
      toast.success(success);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (error as { message?: string }).message ?? "Enregistrement impossible");
    } finally { setSaving(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (prepared.error) return void toast.error(prepared.error);
    await persist(prepared.rows, "Ventilation du versement enregistrée");
  }

  return <div className="min-w-0 space-y-4 border-y py-4">
    <div className="flex flex-wrap justify-between gap-2 text-sm"><span>Versement du {formatDate(payment.date_paiement)}</span><strong className="num">{formatFCFA(Number(payment.montant))}</strong></div>
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={saving} className="min-w-0 space-y-4">
        <ul className="divide-y">{members.map((member) => {
          const draft = drafts.find((row) => row.membre_id === member.id);
          const memberBalance = memberAllocationBalance(member.id, Number(member.part_credit), allocations);
          return <li key={member.id} className="min-w-0 space-y-3 py-4 first:pt-0 last:pb-0">
            <div><p className="break-words font-semibold [overflow-wrap:anywhere]">{member.nom}</p><p className="text-xs text-muted-foreground">{member.role}</p></div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div><p className="text-muted-foreground">Part</p><p className="break-words font-semibold num">{formatFCFA(Number(member.part_credit))}</p></div>
              <div><p className="text-muted-foreground">Remboursé</p><p className="break-words font-semibold text-success num">{formatFCFA(memberBalance.paid)}</p></div>
              <div><p className="text-muted-foreground">Reste dû</p><p className="break-words font-semibold text-primary num">{formatFCFA(memberBalance.remaining)}</p></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor={`allocation-${member.id}`}>Montant de ce versement pour {member.nom}</Label><Input id={`allocation-${member.id}`} inputMode="numeric" placeholder="0" value={draft?.montant ?? ""} onChange={(event) => update(member.id, event.target.value)} /></div>
          </li>;
        })}</ul>
        <div className="rounded-lg border bg-surface p-3 text-sm" aria-live="polite">
          <div className="flex flex-wrap justify-between gap-2"><span>Total de cette ventilation</span><strong className="num">{formatFCFA(prepared.total)}</strong></div>
          <div className="mt-1 flex flex-wrap justify-between gap-2"><span>Non ventilé sur ce versement</span><strong className="num">{formatFCFA(Number(payment.montant) - prepared.total)}</strong></div>
          {prepared.error ? <p role="alert" className="mt-2 text-destructive">{prepared.error}</p> : null}
        </div>
      </fieldset>
      <Button type="submit" variant="hero" size="xl" className="w-full" disabled={saving || prepared.error !== null}><Save />{saving ? "Enregistrement…" : "Enregistrer la ventilation"}</Button>
    </form>
    {currentAllocated > 0 ? <AlertDialog><AlertDialogTrigger asChild><Button type="button" variant="outline" className="w-full text-destructive" disabled={saving}><Trash2 />Effacer la ventilation de ce versement</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Effacer cette ventilation ?</AlertDialogTitle><AlertDialogDescription>Les montants répartis entre les membres pour ce versement seront retirés. Le versement officiel de {formatFCFA(Number(payment.montant))} restera inchangé.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Annuler</AlertDialogCancel><AlertDialogAction onClick={() => { setDrafts(members.map((member) => ({ membre_id: member.id, montant: "" }))); void persist([], "Ventilation du versement effacée"); }}>Effacer la ventilation</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog> : null}
  </div>;
}

function AllocationHistory({ payments, members, allocations }: { payments: Payment[]; members: Member[]; allocations: Allocation[] }) {
  const ventilatedPayments = payments.filter((payment) => allocations.some((allocation) => allocation.remboursement_id === payment.id));
  return <section className="space-y-3">
    <h3 className="flex items-center gap-2 text-sm font-bold"><History className="size-4" /> Historique des ventilations</h3>
    {ventilatedPayments.length ? <div className="divide-y rounded-lg border">{ventilatedPayments.map((payment) => {
      const rows = allocations.filter((allocation) => allocation.remboursement_id === payment.id);
      const total = rows.reduce((sum, allocation) => sum + Number(allocation.montant), 0);
      return <details key={payment.id} className="p-3"><summary className="cursor-pointer text-sm"><span className="font-semibold">{formatDate(payment.date_paiement)}</span><span className="ml-2 text-muted-foreground num">{formatFCFA(total)} ventilés sur {formatFCFA(Number(payment.montant))}</span></summary><ul className="mt-3 space-y-2 border-t pt-3">{rows.map((allocation) => <li key={allocation.id} className="flex min-w-0 flex-wrap justify-between gap-2 text-sm"><span className="min-w-0 break-words [overflow-wrap:anywhere]">{members.find((member) => member.id === allocation.membre_id)?.nom ?? "Membre supprimé"}</span><strong className="num">{formatFCFA(Number(allocation.montant))}</strong></li>)}</ul></details>;
    })}</div> : <p className="text-sm text-muted-foreground">Aucun versement ventilé.</p>}
  </section>;
}
