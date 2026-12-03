import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, BarChart3, Layers, Wheat } from "lucide-react";

import { Logo } from "@/components/app/Logo";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AgriRecouvrement Pro — Recouvrement des crédits agricoles" },
      {
        name: "description",
        content: "Remboursements, suivi terrain des récoltes et pilotage des retards pour vos agences et chargés de crédit.",
      },
      { property: "og:title", content: "AgriRecouvrement Pro — Recouvrement des crédits agricoles" },
      {
        property: "og:description",
        content: "Remboursements, suivi terrain des récoltes et pilotage des retards pour vos agences et chargés de crédit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: Wheat, title: "Suivi terrain", text: "Sacs de maïs, de soja et autres récoltes notés à chaque visite." },
  { icon: Layers, title: "Versements par lot", text: "Collez une liste, vérifiez les correspondances, validez en une fois." },
  { icon: AlertTriangle, title: "Retards", text: "Jours de retard calculés automatiquement, liste prête pour la tournée." },
  { icon: BarChart3, title: "Pilotage", text: "Taux de recouvrement, PAR et couverture des suivis par agence et par CC." },
];

function Index() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-8 sm:pt-16">
        <p className="animate-rise text-sm font-semibold uppercase tracking-widest text-primary">Crédit agricole · FCFA</p>
        <h1 className="mt-3 max-w-3xl animate-rise text-4xl font-extrabold leading-[1.05] sm:text-6xl">
          Chaque sac compté, chaque franc recouvré.
        </h1>
        <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
          L'outil des chargés de crédit sur le terrain et des chefs d'agence au bureau : remboursements, récoltes
          observées et retards, campagne par campagne.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {user ? (
            <Button asChild variant="hero" size="xl">
              <Link to="/tableau-de-bord">
                Ouvrir le tableau de bord <ArrowRight />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="hero" size="xl">
                <Link to="/auth">
                  Se connecter <ArrowRight />
                </Link>
              </Button>
            </>
          )}
        </div>
        <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="animate-rise rounded-xl border bg-card p-5 shadow-card" style={{ animationDelay: `${i * 70}ms` }}>
              <Icon className="size-5 text-primary" />
              <h2 className="mt-3 text-lg font-bold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
