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
import { ROLE_LABELS, type AppRole } from "@/lib/types";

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
}

const usersQuery = {
  queryKey: ["admin-users"],
  queryFn: async (): Promise<UserRow[]> => {
    const [p, r] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, agence_id").order("created_at"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    if (p.error) throw p.error;
    if (r.error) throw r.error;
    return (p.data ?? []).map((u) => ({
      ...u,
      role: (r.data?.find((x) => x.user_id === u.id)?.role as AppRole | undefined) ?? null,
    }));
  },
};

function Page() {
  const { isSuperviseur, loading } = useAuth();
  if (loading) return null;
  if (!isSuperviseur)
    return (
      <EmptyState icon={<ShieldAlert />} title="Accès réservé">
        Seul le superviseur peut accéder à l'administration.
      </EmptyState>
    );
  return (
    <div className="space-y-8">
      <PageHeader title="Administration" subtitle="Agences, comptes utilisateurs et rôles." />
      <Agences />
      <Users />
    </div>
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
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Building2 className="size-5" /> Agences</h2>
      <form
        className="mb-4 flex gap-2"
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
            <li key={a.id} className="flex items-center gap-2 py-2">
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
  const qc = useQueryClient();
  const { user, refresh } = useAuth();
  const { data: users = [], isLoading } = useQuery(usersQuery);
  const { data: agences = [] } = useQuery(agencesQuery);

  const update = useMutation({
    mutationFn: async ({ id, role, agence_id }: { id: string; role?: AppRole; agence_id?: string | null }) => {
      if (agence_id !== undefined) {
        const { error } = await supabase.from("profiles").update({ agence_id }).eq("id", id);
        if (error) throw error;
      }
      if (role) {
        const del = await supabase.from("user_roles").delete().eq("user_id", id);
        if (del.error) throw del.error;
        const ins = await supabase.from("user_roles").insert({ user_id: id, role });
        if (ins.error) throw ins.error;
      }
    },
    onSuccess: (_d, v) => {
      toast.success("Compte mis à jour");
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      if (v.id === user?.id) void refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-bold">Comptes utilisateurs</h2>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <ul className="divide-y">
          {users.map((u) => {
            const actif = !!u.role;
            return (
              <li key={u.id} className="flex flex-col gap-2 py-3 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">{u.full_name || u.email}</span>
                    <Badge variant={actif ? "default" : "secondary"}>{actif ? "Actif" : "En attente"}</Badge>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Select
                    value={u.role ?? ""}
                    onValueChange={(v) => update.mutate({ id: u.id, role: v as AppRole })}
                    disabled={u.id === user?.id}
                  >
                    <SelectTrigger className="sm:w-48" aria-label="Rôle"><SelectValue placeholder="Attribuer un rôle" /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(ROLE_LABELS) as AppRole[]).map((r) => (
                        <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={u.agence_id ?? "none"}
                    onValueChange={(v) => update.mutate({ id: u.id, agence_id: v === "none" ? null : v })}
                  >
                    <SelectTrigger className="sm:w-48" aria-label="Agence"><SelectValue placeholder="Agence" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Aucune agence</SelectItem>
                      {agences.map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.nom}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
