import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Check, Pencil, Plus, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { agencesQuery } from "@/hooks/use-scope";
import { supabase } from "@/integrations/supabase/client";
import { assignmentError } from "@/lib/access";
import { Checkbox } from "@/components/ui/checkbox";
import { ROLE_LABELS, type Agence, type AppRole } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/administration")({
  head: () => ({
    meta: [
      { title: "Administration — AgriRecouvrement Pro" },
      { name: "description", content: "Utilisateurs, rôles et agences." },
      { property: "og:title", content: "Administration — AgriRecouvrement Pro" },
      { property: "og:description", content: "Utilisateurs, rôles et agences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

interface UserRow {
  id: string;
  full_name: string;
  email: string | null;
  agence_id: string | null;
  role: AppRole | null;
  agence_ids: string[];
}

const usersQuery = {
  queryKey: ["admin-users"],
  queryFn: async (): Promise<UserRow[]> => {
    const [p, r, a] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, agence_id").order("created_at"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("user_agences").select("user_id, agence_id"),
    ]);
    if (p.error) throw p.error;
    if (r.error) throw r.error;
    if (a.error) throw a.error;
    return (p.data ?? []).map((u) => ({
      ...u,
      agence_ids: (a.data ?? []).filter((x) => x.user_id === u.id).map((x) => x.agence_id),
      role: (r.data?.find((x) => x.user_id === u.id)?.role as AppRole | undefined) ?? null,
    }));
  },
};

function Page() {
  const { isSuperAdmin, loading } = useAuth();
  if (loading) return null;
  if (!isSuperAdmin)
    return (
      <EmptyState icon={<ShieldAlert />} title="Accès réservé">
        Seul le Super Admin peut accéder à l'administration.
      </EmptyState>
    );
  return (
    <div className="min-w-0 space-y-8">
      <PageHeader title="Administration" subtitle="Agences, comptes utilisateurs et rôles." />
      <Agences />
      <DuplicateSetting />
      <Users />
    </div>
  );
}

function DuplicateSetting() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["app_settings"], queryFn: async () => {
    const { data, error } = await supabase.from("app_settings").select("delai_doublon_jours").maybeSingle();
    if (error) throw error;
    return data?.delai_doublon_jours ?? 7;
  } });
  const [jours, setJours] = useState<string | null>(null);
  const value = jours ?? String(data ?? "");
  const save = useMutation({
    mutationFn: async () => {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0 || n > 365) throw new Error("Indiquez un nombre de jours entre 0 et 365.");
      const { error } = await supabase.from("app_settings").update({ delai_doublon_jours: n, updated_at: new Date().toISOString() }).eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Délai anti-doublon enregistré"); setJours(null); void qc.invalidateQueries({ queryKey: ["app_settings"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <section className="border-t pt-5">
      <h2 className="mb-1 text-lg font-bold">Anti-doublon des versements</h2>
      <p className="mb-3 text-sm text-muted-foreground">Alerte si un même montant a déjà été encaissé sur le même dossier dans ce délai (0 = désactivé).</p>
      <form className="flex min-w-0 flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Input aria-label="Délai anti-doublon en jours" type="number" min={0} max={365} className="w-28" value={value} onChange={(e) => setJours(e.target.value)} />
        <span className="text-sm">jours</span>
        <Button type="submit" disabled={save.isPending}>Enregistrer</Button>
      </form>
    </section>
  );
}

function Agences() {
  const qc = useQueryClient();
  const { data: agences = [] } = useQuery(agencesQuery);
  const [nom, setNom] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editNom, setEditNom] = useState("");

  const save = useMutation({
    mutationFn: async ({ id, nom }: { id?: string; nom: string }) => {
      const n = nom.trim();
      if (!n) throw new Error("Le nom est obligatoire");
      const { error } = id
        ? await supabase.from("agences").update({ nom: n }).eq("id", id)
        : await supabase.from("agences").insert({ nom: n });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.id ? "Agence modifiée" : "Agence créée");
      setNom("");
      setEditId(null);
      void qc.invalidateQueries({ queryKey: ["agences"] });
      void qc.invalidateQueries({ queryKey: ["dossiers"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="border-t pt-5">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Building2 className="size-5" /> Agences</h2>
      <form
        className="mb-4 flex min-w-0 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ nom });
        }}
      >
        <Input placeholder="Ex. Tchaourou" value={nom} onChange={(e) => setNom(e.target.value)} />
        <Button type="submit" disabled={save.isPending}><Plus className="size-4" /> Ajouter</Button>
      </form>
      {agences.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune agence pour l'instant.</p>
      ) : (
        <ul className="divide-y">
          {agences.map((a) => (
            <li key={a.id} className="flex min-w-0 items-center gap-2 py-2">
              {editId === a.id ? (
                <>
                  <Input value={editNom} onChange={(e) => setEditNom(e.target.value)} autoFocus />
                  <Button size="icon" aria-label="Enregistrer" onClick={() => save.mutate({ id: a.id, nom: editNom })}><Check className="size-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Annuler" onClick={() => setEditId(null)}><X className="size-4" /></Button>
                </>
              ) : (
                <>
                  <span className="flex-1 font-medium">{a.nom}</span>
                  <Button size="icon" variant="ghost" aria-label={`Modifier ${a.nom}`} onClick={() => { setEditId(a.id); setEditNom(a.nom); }}>
                    <Pencil className="size-4" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Users() {
  const { data: users = [], isLoading, error } = useQuery(usersQuery);
  const { data: agences = [] } = useQuery(agencesQuery);
  return (
    <section className="border-t pt-5">
      <h2 className="mb-3 text-lg font-bold">Comptes utilisateurs</h2>
      {isLoading ? <p>Chargement…</p> : error ? <p className="text-destructive">{error.message}</p> : (
        <ul className="divide-y">
          {users.map((u) => <UserAccess key={`${u.id}-${u.role}-${u.agence_id}-${u.agence_ids.join()}`} account={u} agences={agences} />)}
        </ul>
      )}
    </section>
  );
}

function UserAccess({ account, agences }: { account: UserRow; agences: Agence[] }) {
  const qc = useQueryClient();
  const [role, setRole] = useState<AppRole | null>(account.role);
  const [ids, setIds] = useState<string[]>(account.role === "superviseur" ? account.agence_ids : account.agence_id ? [account.agence_id] : []);
  const locked = account.role === "super_admin";
  const active = !!account.role && (locked || (account.role === "superviseur" ? account.agence_ids.length > 0 : !!account.agence_id));
  const error = assignmentError(role, ids);
  const save = useMutation({
    mutationFn: async () => {
      if (locked || !role) throw new Error("Choisissez un rôle.");
      if (error) throw new Error(error);
      const { error: failure } = await supabase.rpc("assign_user_access", { _user_id: account.id, _role: role, _agence_ids: ids });
      if (failure) throw failure;
    },
    onSuccess: () => {
      toast.success("Accès enregistrés");
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["my-agencies"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <li className="space-y-3 py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="min-w-0 break-words font-semibold">{account.full_name || account.email}</span>
        <Badge variant={active ? "default" : "secondary"}>{active ? "Actif" : "En attente"}</Badge>
      </div>
      <div className="break-all text-xs text-muted-foreground">{account.email}</div>
      {locked ? <p className="text-sm font-medium text-primary">Super Admin · Toutes les agences</p> : (
        <div className="space-y-3">
          <Select value={role ?? ""} onValueChange={(v) => {
            const selected = v as AppRole;
            setRole(selected);
            if (selected !== "superviseur") setIds((current) => current.slice(0, 1));
          }}>
            <SelectTrigger className="w-full sm:w-64" aria-label={`Rôle de ${account.full_name}`}><SelectValue placeholder="Attribuer un rôle" /></SelectTrigger>
            <SelectContent>
              {(["superviseur", "chef_agence", "charge_credit", "charge_recouvrement"] as const).map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
            </SelectContent>
          </Select>
          {role === "superviseur" ? (
            <fieldset className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <legend className="mb-2 text-sm font-medium">Agences assignées</legend>
              {agences.map((a) => <label key={a.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={ids.includes(a.id)} onCheckedChange={(checked) => setIds((current) => checked === true ? [...current, a.id] : current.filter((id) => id !== a.id))} />{a.nom}
              </label>)}
            </fieldset>
          ) : (
            <Select value={ids[0] ?? "none"} onValueChange={(v) => setIds(v === "none" ? [] : [v])}>
              <SelectTrigger className="w-full sm:w-64" aria-label={`Agence de ${account.full_name}`}><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="none">Choisir une agence</SelectItem>{agences.map((a) => <SelectItem key={a.id} value={a.id}>{a.nom}</SelectItem>)}</SelectContent>
            </Select>
          )}
          <Button disabled={!role || !!error || save.isPending} onClick={() => save.mutate()}><Check className="size-4" />{account.role ? "Enregistrer les accès" : "Valider le compte"}</Button>
        </div>
      )}
    </li>
  );
}
