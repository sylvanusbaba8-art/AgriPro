import type { ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  AlertTriangle,
  FileUp,
  FolderOpen,
  Hourglass,
  LayoutDashboard,
  Layers,
  LogOut,
  RefreshCw,
  Settings,
  CalendarPlus,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { ScopeProvider, useScope } from "@/hooks/use-scope";
import { ROLE_LABELS } from "@/lib/types";
import { CampagneDialog } from "./CampagneDialog";
import { Logo } from "./Logo";
import { EmptyState } from "./PageHeader";
import { ScopeBar } from "./ScopeBar";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { to: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard },
  { to: "/dossiers", label: "Dossiers", icon: FolderOpen },
  { to: "/retards", label: "En retard", icon: AlertTriangle },
  { to: "/remboursements", label: "Remboursements groupés", icon: Layers },
  { to: "/import", label: "Import portefeuille", icon: FileUp },
] as const;

function Header() {
  const { profile, roles, user, signOut, isSuperAdmin, canImport } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        <Link to="/tableau-de-bord" aria-label="Accueil">
          <Logo className="[&>span:last-child]:hidden sm:[&>span:last-child]:inline" />
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-9 gap-2 px-2">
                <span className="grid size-7 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
                  {(profile?.full_name || user?.email || "?").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-36 truncate text-sm sm:inline">{profile?.full_name}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="font-normal">
                <div className="truncate font-semibold">{profile?.full_name}</div>
                <div className="truncate text-xs text-muted-foreground">{user?.email}</div>
                <div className="mt-1 text-xs text-primary">{roles.map((r) => ROLE_LABELS[r]).join(", ")}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {isSuperAdmin ? (
                <DropdownMenuItem asChild>
                  <Link to="/administration">
                    <Settings className="size-4" /> Administration
                  </Link>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={() => void signOut()}>
                <LogOut className="size-4" /> Se déconnecter
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <nav className="mx-auto max-w-7xl px-3 sm:px-6" aria-label="Navigation principale">
        <div className="no-scrollbar -mb-px flex gap-1 overflow-x-auto">
          {NAV.filter((item) => item.to !== "/import" || canImport).map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "!border-primary !text-foreground" }}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
          {isSuperAdmin ? (
            <Link
              to="/administration"
              className="inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "!border-primary !text-foreground" }}
            >
              <Settings className="size-4" />
              Administration
            </Link>
          ) : null}
        </div>
      </nav>
    </header>
  );
}

function CenterCard({ children }: { children: ReactNode }) {
  return <div className="mx-auto mt-10 max-w-lg px-4">{children}</div>;
}

function Gates({ children }: { children: ReactNode }) {
  const { loading, roles, profile, isSuperAdmin, canChooseAgence, canManage, refresh, signOut, user } = useAuth();
  const { campagnes, agences, loading: scopeLoading, setCampagneId } = useScope();
  const location = useLocation();

  if (loading) {
    return <div className="mt-24 text-center text-sm text-muted-foreground">Chargement…</div>;
  }
  if (roles.length === 0) {
    return (
      <CenterCard>
        <EmptyState icon={<Hourglass />} title="Compte en attente de validation">
          <p>
            Votre compte <strong>{user?.email}</strong> est créé. Le Super Admin doit maintenant vous attribuer
            un rôle et une agence.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="outline" onClick={() => void refresh()}>
              <RefreshCw /> Vérifier à nouveau
            </Button>
            <Button variant="ghost" onClick={() => void signOut()}>
              Se déconnecter
            </Button>
          </div>
        </EmptyState>
      </CenterCard>
    );
  }
  if (isSuperAdmin && location.pathname === "/administration") return <>{children}</>;
  if (!isSuperAdmin && ((!canChooseAgence && !profile?.agence_id) || (canChooseAgence && !scopeLoading && agences.length === 0))) {
    return (
      <CenterCard>
        <EmptyState icon={<Hourglass />} title="Agence non attribuée">
          Demandez au Super Admin de rattacher votre compte à une agence.
          <div className="mt-5">
            <Button variant="outline" onClick={() => void refresh()}>
              <RefreshCw /> Vérifier à nouveau
            </Button>
          </div>
        </EmptyState>
      </CenterCard>
    );
  }
  if (!scopeLoading && campagnes.length === 0) {
    return (
      <CenterCard>
        <EmptyState icon={<CalendarPlus />} title="Aucune campagne agricole">
          {canManage ? (
            <>
              Créez votre première campagne pour commencer à importer le portefeuille.
              <div className="mt-5">
                <CampagneDialog
                  onCreated={setCampagneId}
                  trigger={
                    <Button variant="hero" size="xl">
                      <CalendarPlus /> Créer une campagne
                    </Button>
                  }
                />
              </div>
            </>
          ) : (
            "Votre chef d'agence doit d'abord créer une campagne."
          )}
        </EmptyState>
      </CenterCard>
    );
  }
  return <>{children}</>;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ScopeProvider>
      <div className="app-shell min-h-screen w-full min-w-0 overflow-x-clip pb-16">
        <Header />
        <Gates>
          <div className="app-scope mx-auto w-full min-w-0 max-w-7xl px-3 pt-4 sm:px-6">
            <ScopeBar />
          </div>
          <main className="mx-auto w-full min-w-0 max-w-7xl px-3 pt-5 sm:px-6">{children}</main>
        </Gates>
      </div>
    </ScopeProvider>
  );
}
