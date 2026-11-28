import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DossierType } from "@/lib/contacts";

export function DossierTypeFilter({ value, onChange }: { value: DossierType | "all"; onChange: (value: DossierType | "all") => void }) {
  return <Select value={value} onValueChange={(v) => { if (v === "all" || v === "INDIVIDUEL" || v === "GROUPEMENT") onChange(v); }}>
    <SelectTrigger className="h-10 w-full bg-card sm:w-52" aria-label="Type de dossier"><SelectValue /></SelectTrigger>
    <SelectContent>
      <SelectItem value="all">Tous les types</SelectItem>
      <SelectItem value="INDIVIDUEL">Individuel</SelectItem>
      <SelectItem value="GROUPEMENT">Groupement</SelectItem>
    </SelectContent>
  </Select>;
}