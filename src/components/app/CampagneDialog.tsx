import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export function CampagneDialog({ trigger, onCreated }: { trigger: ReactNode; onCreated?: (id: string) => void }) {
  const qc = useQueryClient();
  const year = new Date().getFullYear();
  const [open, setOpen] = useState(false);
  const [nom, setNom] = useState(`Campagne ${year}-${year + 1}`);
  const [debut, setDebut] = useState(`${year}-05-01`);
  const [fin, setFin] = useState(`${year + 1}-04-30`);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!nom.trim()) {
      toast.error("Donnez un nom à la campagne");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("campagnes")
      .insert({ nom: nom.trim(), date_debut: debut || null, date_fin: fin || null })
      .select("id")
      .single();
    setSaving(false);
    if (error) {
      toast.error(error.code === "23505" ? "Cette campagne existe déjà" : error.message);
      return;
    }
    toast.success("Campagne créée");
    await qc.invalidateQueries({ queryKey: ["campagnes"] });
    onCreated?.(data.id);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="min-w-0">
        <DialogHeader>
          <DialogTitle>Nouvelle campagne agricole</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="c-nom">Nom</Label>
            <Input id="c-nom" value={nom} onChange={(e) => setNom(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="c-debut">Début</Label>
              <Input id="c-debut" type="date" value={debut} onChange={(e) => setDebut(e.target.value)} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="c-fin">Fin</Label>
              <Input id="c-fin" type="date" value={fin} onChange={(e) => setFin(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" variant="hero" disabled={saving}>
              {saving ? "Création…" : "Créer la campagne"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
