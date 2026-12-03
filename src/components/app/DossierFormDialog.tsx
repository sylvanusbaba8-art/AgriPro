import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useDossiers, type Dossier } from "@/hooks/use-dossiers";
import { useScope } from "@/hooks/use-scope";
import { supabase } from "@/integrations/supabase/client";
import { parseAmount } from "@/lib/parse";
import { dossierType, type DossierType } from "@/lib/contacts";
import { PhoneContacts } from "./PhoneContacts";

export function DossierFormDialog({ trigger, dossier }: { trigger: ReactNode; dossier?: Dossier }) {
  const qc = useQueryClient();
  const { profile, canChooseAgence, ownPortfolioOnly } = useAuth();
  const { agences, agenceId, campagneId } = useScope();
  const { ccNames } = useDossiers();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    code: "",
    nom: "",
    tel: "",
    montant: "",
    echeance: "",
    cc: "",
    agence: "",
    type: "AUTO" as DossierType | "AUTO",
  });

  useEffect(() => {
    if (!open) return;
    setForm(
      dossier
        ? {
            code: dossier.code_dossier,
            nom: dossier.nom_client,
            tel: dossier.telephone ?? "",
            montant: String(dossier.montant_total),
            echeance: dossier.date_echeance,
            cc: dossier.charge_de_credit,
            agence: dossier.agence_id,
            type: dossier.type_dossier ?? "AUTO",
          }
        : {
            code: "",
            nom: "",
            tel: "",
            montant: "",
            echeance: "",
            cc: ownPortfolioOnly ? (profile?.full_name ?? "") : "",
            agence: canChooseAgence ? (agenceId !== "all" ? agenceId : (agences[0]?.id ?? "")) : (profile?.agence_id ?? ""),
            type: "AUTO",
          },
    );
  }, [open, dossier, ownPortfolioOnly, canChooseAgence, profile, agenceId, agences]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const montant = parseAmount(form.montant);
    if (!form.nom.trim()) return void toast.error("Nom du client requis");
    if (montant == null || montant <= 0) return void toast.error("Montant total invalide");
    if (!form.echeance) return void toast.error("Date d'échéance requise");
    if (!form.agence) return void toast.error("Choisissez une agence (créez-en une dans Administration)");
    if (!campagneId) return void toast.error("Aucune campagne sélectionnée");
    setSaving(true);
    const payload = {
      nom_client: form.nom.trim(),
      telephone: form.tel.trim() ? form.tel : null,
      type_dossier: form.type === "AUTO" ? null : form.type,
      montant_total: montant,
      date_echeance: form.echeance,
      charge_de_credit: ownPortfolioOnly ? (profile?.full_name ?? "") : form.cc.trim(),
      agence_id: form.agence,
      ...(form.code.trim() ? { code_dossier: form.code.trim() } : {}),
    };
    const { error } = dossier
      ? await supabase.from("dossiers").update(payload).eq("id", dossier.id)
      : await supabase.from("dossiers").insert({ ...payload, campagne_id: campagneId });
    setSaving(false);
    if (error) {
      toast.error(error.code === "23505" ? "Ce code dossier existe déjà" : error.message);
      return;
    }
    toast.success(dossier ? "Dossier mis à jour" : "Dossier créé");
    await qc.invalidateQueries({ queryKey: ["dossiers"] });
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="min-w-0">
        <DialogHeader>
          <DialogTitle>{dossier ? "Modifier le dossier" : "Nouveau dossier"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="d-nom">Nom du client *</Label>
            <Input id="d-nom" className="h-11" value={form.nom} onChange={set("nom")} />
          </div>
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="d-tel">Téléphone</Label>
              <Input id="d-tel" type="tel" className="h-11" value={form.tel} onChange={set("tel")} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="d-code">Code dossier</Label>
              <Input id="d-code" className="h-11" placeholder="Auto" value={form.code} onChange={set("code")} />
            </div>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="d-type">Type de dossier</Label>
            <Select value={form.type} onValueChange={(v) => {
              if (v === "AUTO" || v === "INDIVIDUEL" || v === "GROUPEMENT") setForm((f) => ({ ...f, type: v }));
            }}>
              <SelectTrigger id="d-type" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="AUTO">Automatique ({dossierType({ nom_client: form.nom, telephone: form.tel }) === "GROUPEMENT" ? "Groupement" : "Individuel"})</SelectItem>
                <SelectItem value="INDIVIDUEL">Individuel</SelectItem>
                <SelectItem value="GROUPEMENT">Groupement</SelectItem>
              </SelectContent>
            </Select>
            {form.tel.trim() ? <PhoneContacts d={{ nom_client: form.nom, telephone: form.tel, type_dossier: form.type === "AUTO" ? null : form.type }} /> : null}
          </div>
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="d-montant">Montant total (FCFA) *</Label>
              <Input id="d-montant" inputMode="numeric" className="h-11" value={form.montant} onChange={set("montant")} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="d-ech">Échéance *</Label>
              <Input id="d-ech" type="date" className="h-11" value={form.echeance} onChange={set("echeance")} />
            </div>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="d-cc">Chargé de crédit</Label>
            <Input id="d-cc" className="h-11" list="cc-list" value={form.cc} onChange={set("cc")} disabled={ownPortfolioOnly} />
            <datalist id="cc-list">
              {ccNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>
          {canChooseAgence ? (
            <div className="min-w-0 space-y-1.5">
              <Label>Agence *</Label>
              <Select value={form.agence} onValueChange={(v) => setForm((f) => ({ ...f, agence: v }))}>
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="Choisir" />
                </SelectTrigger>
                <SelectContent>
                  {agences.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="submit" variant="hero" size="xl" className="w-full sm:w-auto" disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
