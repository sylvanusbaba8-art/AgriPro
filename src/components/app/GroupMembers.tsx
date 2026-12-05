import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Save, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import type { Dossier } from "@/hooks/use-dossiers";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatFCFA } from "@/lib/format";
import { creditBalance, MEMBER_ROLES, validateMemberPart, type MemberRole } from "@/lib/group-members";
import { PhoneContacts } from "./PhoneContacts";

type Member = Database["public"]["Tables"]["membres_groupement"]["Row"];
const emptyForm = () => ({ nom: "", telephone: "", role: "Membre" as MemberRole, part: "0" });

export function GroupMembers({ d }: { d: Dossier }) {
  const qc = useQueryClient();
  const key = ["group-members", d.id];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("membres_groupement").select("*").eq("dossier_id", d.id).order("created_at").order("id");
      if (error) throw error;
      return data;
    },
  });
  const members = query.data ?? [];
  const balance = creditBalance(d.montant_total, members.map((m) => Number(m.part_credit)));
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const validation = validateMemberPart(form.part, d.montant_total, members.filter((m) => m.id !== editing).map((m) => Number(m.part_credit)));

  function edit(member?: Member) {
    setEditing(member?.id ?? "new");
    const role = MEMBER_ROLES.find((r) => r === member?.role) ?? "Membre";
    setForm(member ? { nom: member.nom, telephone: member.telephone ?? "", role, part: String(member.part_credit) } : emptyForm());
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || saving) return;
    if (!form.nom.trim()) return void toast.error("Nom du membre requis");
    if (validation.error !== null) return void toast.error(validation.error);
    setSaving(true);
    try {
      const payload = { nom: form.nom.trim(), telephone: form.telephone.trim() || null, role: form.role, part_credit: validation.amount };
      const result = editing === "new"
        ? await supabase.from("membres_groupement").insert({ ...payload, dossier_id: d.id }).select("id").single()
        : await supabase.from("membres_groupement").update(payload).eq("id", editing).eq("dossier_id", d.id).select("id").single();
      if (result.error) throw result.error;
      await qc.invalidateQueries({ queryKey: key });
      setEditing(null);
      toast.success("Membre enregistré");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (error as { message?: string }).message ?? "Enregistrement impossible");
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["dossiers"] });
    } finally { setSaving(false); }
  }

  async function remove(id: string) {
    setDeleting(id);
    try {
      const { error } = await supabase.from("membres_groupement").delete().eq("id", id).eq("dossier_id", d.id).select("id").single();
      if (error) throw error;
      if (editing === id) setEditing(null);
      await qc.invalidateQueries({ queryKey: key });
      toast.success("Membre supprimé");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (error as { message?: string }).message ?? "Suppression impossible");
    } finally { setDeleting(null); }
  }

  if (query.isPending) return <p className="text-sm text-muted-foreground">Chargement des membres…</p>;
  if (query.isError) return <div className="space-y-3"><p className="text-sm text-destructive">Impossible de charger les membres.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div>;

  return <section className="min-w-0 space-y-4">
    <h3 className="flex items-center gap-2 font-semibold"><Users className="size-4 shrink-0" /> Membres du groupement ({members.length})</h3>
    <div className="space-y-2 border-b pb-4 text-sm">
      <div className="flex flex-wrap justify-between gap-1"><span>Crédit du groupement</span><strong className="num break-all">{formatFCFA(d.montant_total)}</strong></div>
      <div className="flex flex-wrap justify-between gap-1"><span>Parts attribuées</span><strong className="num break-all">{formatFCFA(balance.assigned)}</strong></div>
      <progress className="h-2 w-full accent-primary" max={Math.max(1, d.montant_total)} value={balance.assigned} aria-label="Répartition du crédit" />
      <p className={balance.balanced ? "text-success" : "text-warning"}>{balance.balanced ? "Répartition équilibrée" : `Reste à attribuer : ${formatFCFA(balance.remaining)}`}</p>
    </div>

    {editing !== null ? <form onSubmit={save} className="min-w-0 space-y-3 border-b pb-4">
      <h4 className="font-semibold">{editing === "new" ? "Nouveau membre" : "Modifier le membre"}</h4>
      <div className="space-y-1.5"><Label htmlFor="member-name">Nom complet *</Label><Input id="member-name" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} disabled={saving} autoFocus required /></div>
      <div className="space-y-1.5"><Label htmlFor="member-phone">Téléphone</Label><Input id="member-phone" type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} disabled={saving} /></div>
      <div className="space-y-1.5"><Label htmlFor="member-role">Rôle dans le groupement</Label><Select value={form.role} disabled={saving} onValueChange={(value) => { const role = MEMBER_ROLES.find((r) => r === value); if (role) setForm({ ...form, role }); }}><SelectTrigger id="member-role"><SelectValue /></SelectTrigger><SelectContent>{MEMBER_ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1.5"><Label htmlFor="member-part">Part de crédit initiale (FCFA) *</Label><Input id="member-part" inputMode="numeric" value={form.part} onChange={(e) => setForm({ ...form, part: e.target.value })} disabled={saving} aria-invalid={validation.error !== null} aria-describedby={validation.error ? "member-part-error" : undefined} required />{validation.error ? <p id="member-part-error" className="text-sm text-destructive">{validation.error}</p> : null}</div>
      <div className="flex flex-wrap gap-2"><Button type="submit" variant="hero" disabled={saving || validation.error !== null}><Save />{saving ? "Enregistrement…" : "Enregistrer le membre"}</Button><Button type="button" variant="outline" disabled={saving} onClick={() => setEditing(null)}><X />Annuler</Button></div>
    </form> : <Button variant="outline" onClick={() => edit()}><Plus />Ajouter un membre</Button>}

    {members.length === 0 ? <p className="text-sm text-muted-foreground">Aucun membre enregistré.</p> : <ul className="divide-y">{members.map((m) => <li key={m.id} className="min-w-0 space-y-2 py-3">
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold [overflow-wrap:anywhere]">{m.nom}</p><p className="text-xs text-muted-foreground">{m.role}</p></div><div className="flex shrink-0"><Button variant="ghost" size="icon" aria-label={`Modifier ${m.nom}`} title={`Modifier ${m.nom}`} disabled={saving || deleting !== null} onClick={() => edit(m)}><Pencil /></Button><AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon" className="text-destructive" aria-label={`Supprimer ${m.nom}`} title={`Supprimer ${m.nom}`} disabled={saving || deleting !== null}><Trash2 /></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Supprimer ce membre ?</AlertDialogTitle><AlertDialogDescription>{m.nom} et sa part de crédit seront retirés de la liste. Le crédit et les versements du groupement restent inchangés.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Annuler</AlertDialogCancel><AlertDialogAction onClick={() => void remove(m.id)}>Supprimer le membre</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></div></div>
      {m.telephone ? <PhoneContacts d={{ nom_client: m.nom, telephone: m.telephone, type_dossier: "INDIVIDUEL" }} /> : null}
      <p className="break-words text-sm">Part de crédit : <strong className="num">{formatFCFA(Number(m.part_credit))}</strong></p>
    </li>)}</ul>}
  </section>;
}