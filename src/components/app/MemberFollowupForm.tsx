import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatNumber, todayISO } from "@/lib/format";
import { formatMemberQuantity, prepareMemberFollowup, type MemberFollowupDraft } from "@/lib/member-followups";

type Member = Database["public"]["Tables"]["membres_groupement"]["Row"];

export function GroupFollowup({ dossierId, fallback, onDone }: { dossierId: string; fallback: React.ReactNode; onDone: () => void }) {
  const query = useQuery({
    queryKey: ["group-members", dossierId],
    queryFn: async () => {
      const members: Member[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from("membres_groupement").select("*").eq("dossier_id", dossierId).order("created_at").order("id").range(from, from + 999);
        if (error) throw error;
        members.push(...data);
        if (data.length < 1000) break;
      }
      return members;
    },
  });
  if (query.isPending) return <p className="text-sm text-muted-foreground">Chargement des membres…</p>;
  if (query.isError) return <div className="space-y-3"><p role="alert" className="text-sm text-destructive">Impossible de charger les membres.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div>;
  if (!query.data.length) return <>{fallback}</>;
  return <MemberFollowupForm key={`${dossierId}:${query.data.map((m) => m.id).join(",")}`} dossierId={dossierId} members={query.data} onDone={onDone} />;
}

function MemberFollowupForm({ dossierId, members, onDone }: { dossierId: string; members: Member[]; onDone: () => void }) {
  const [effectue, setEffectue] = useState(true);
  const [date, setDate] = useState(todayISO());
  const [observations, setObservations] = useState("");
  const [saving, setSaving] = useState(false);
  const empty = (): MemberFollowupDraft[] => members.map((m) => ({ membre_id: m.id, visite: false, mais: "", soja: "", autres: "", quantite: "", observations: "" }));
  const [drafts, setDrafts] = useState(empty);
  function update(id: string, change: Partial<MemberFollowupDraft>) { setDrafts((rows) => rows.map((r) => r.membre_id === id ? { ...r, ...change } : r)); }
  let prepared: ReturnType<typeof prepareMemberFollowup> | null = null;
  let error = "";
  try { prepared = prepareMemberFollowup(drafts, effectue); } catch (e) { error = e instanceof Error ? e.message : "Quantités invalides"; }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !prepared) return;
    if (effectue && !date) return void toast.error("Date de visite requise");
    setSaving(true);
    try {
      const result = await supabase.rpc("enregistrer_suivi_membres", { _dossier_id: dossierId, _date: date, _effectue: effectue, _observations: observations, _membres: prepared.membres });
      if (result.error) throw result.error;
      setDrafts(empty());
      setObservations("");
      toast.success("Suivi des membres enregistré");
      onDone();
    } catch (e) { toast.error(e instanceof Error ? e.message : (e as { message?: string }).message ?? "Enregistrement impossible"); }
    finally { setSaving(false); }
  }

  return <form onSubmit={submit} className="min-w-0 space-y-4">
    <fieldset disabled={saving} className="min-w-0 space-y-4">
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border bg-surface p-3"><Checkbox checked={effectue} onCheckedChange={(v) => setEffectue(v === true)} /><span className="font-medium">Suivi effectué</span></label>
      {effectue ? <div className="space-y-1.5"><Label htmlFor="mf-date">Date de visite</Label><Input id="mf-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div> : null}
      <ul className="divide-y">{drafts.map((row) => {
        const member = members.find((m) => m.id === row.membre_id);
        if (!member) return null;
        const prefix = `mf-${row.membre_id}`;
        return <li key={row.membre_id} className="min-w-0 space-y-3 py-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold [overflow-wrap:anywhere]">{member.nom}</p><p className="text-xs text-muted-foreground">{member.role}</p></div><label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm"><Checkbox aria-label={`Visité : ${member.nom}`} checked={effectue && row.visite} disabled={!effectue} onCheckedChange={(v) => update(row.membre_id, { visite: v === true })} />Visité</label></div>
          {effectue && row.visite ? <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">{([ ["mais", "Sacs de maïs"], ["soja", "Sacs de soja"] ] as const).map(([field, label]) => <div key={field} className="min-w-0 space-y-1.5"><Label htmlFor={`${prefix}-${field}`}>{label}</Label><Input id={`${prefix}-${field}`} inputMode="numeric" value={row[field]} onChange={(e) => update(row.membre_id, { [field]: e.target.value })} /></div>)}</div>
            <div className="space-y-1.5"><Label htmlFor={`${prefix}-autres`}>Autres produits</Label><Input id={`${prefix}-autres`} value={row.autres} onChange={(e) => update(row.membre_id, { autres: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor={`${prefix}-quantite`}>Quantité (autres produits)</Label><Input id={`${prefix}-quantite`} inputMode="decimal" value={row.quantite} onChange={(e) => update(row.membre_id, { quantite: e.target.value })} /></div>
          </div> : null}
          <div className="space-y-1.5"><Label htmlFor={`${prefix}-obs`}>Observations du membre</Label><Textarea id={`${prefix}-obs`} rows={2} value={row.observations} onChange={(e) => update(row.membre_id, { observations: e.target.value })} /></div>
        </li>;
      })}</ul>
      {prepared ? <div className="border-y py-3 text-sm" aria-live="polite"><p className="font-semibold">Total du groupement · {prepared.totals.visited} membre(s) visité(s)</p><p className="mt-1 break-words num">Maïs : {formatNumber(prepared.totals.maize)} sacs · Soja : {formatNumber(prepared.totals.soy)} sacs · Autres : {formatMemberQuantity(prepared.totals.other)}</p></div> : <p role="alert" className="text-sm text-warning">{error}</p>}
      <div className="space-y-1.5"><Label htmlFor="mf-obs">Observations du groupement</Label><Textarea id="mf-obs" rows={3} value={observations} onChange={(e) => setObservations(e.target.value)} /></div>
    </fieldset>
    <Button type="submit" variant="hero" size="xl" className="w-full" disabled={saving || !prepared}><ClipboardCheck />{saving ? "Enregistrement…" : "Enregistrer le suivi"}</Button>
  </form>;
}