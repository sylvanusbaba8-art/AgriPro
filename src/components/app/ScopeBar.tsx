import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useDossiers } from "@/hooks/use-dossiers";
import { useScope } from "@/hooks/use-scope";

export function ScopeBar() {
  const { canChooseAgence, ownPortfolioOnly } = useAuth();
  const { campagnes, campagneId, setCampagneId, agences, agenceId, setAgenceId, cc, setCc } = useScope();
  const { ccNames } = useDossiers();
  const agenceNom = agences.find((a) => a.id === agenceId)?.nom;
  const ccOptions = cc !== "all" && !ccNames.includes(cc) ? [cc, ...ccNames] : ccNames;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap">
      <Select value={campagneId ?? ""} onValueChange={setCampagneId}>
        <SelectTrigger className="col-span-1 h-10 bg-card min-[360px]:col-span-2 sm:w-56" aria-label="Campagne">
          <SelectValue placeholder="Campagne" />
        </SelectTrigger>
        <SelectContent>
          {campagnes.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.nom}
              {c.statut === "CLOTUREE" ? " (clôturée)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {canChooseAgence ? (
        <Select value={agenceId} onValueChange={setAgenceId}>
          <SelectTrigger className="h-10 bg-card sm:w-48" aria-label="Agence">
            <SelectValue placeholder="Agence" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les agences</SelectItem>
            {agences.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.nom}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="flex h-10 min-w-0 items-center rounded-md border bg-card px-3 text-sm text-muted-foreground sm:w-48">
          Agence : <span className="ml-1 truncate font-medium text-foreground">{agenceNom ?? "—"}</span>
        </div>
      )}

      <Select value={cc} onValueChange={setCc} disabled={ownPortfolioOnly}>
        <SelectTrigger className="h-10 bg-card sm:w-52" aria-label="Chargé de crédit">
          <SelectValue placeholder="Chargé de crédit" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tous les CC</SelectItem>
          {ccOptions.map((n) => (
            <SelectItem key={n} value={n}>
              {n}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
