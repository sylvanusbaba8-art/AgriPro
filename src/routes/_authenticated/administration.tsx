import { createFileRoute } from "@tanstack/react-router";
import { Hourglass } from "lucide-react";

import { EmptyState, PageHeader } from "@/components/app/PageHeader";

export const Route = createFileRoute("/_authenticated/administration")({
  head: () => ({
    meta: [
      { title: "Administration — AgriRecouvrement Pro" },
      { name: "description", content: "Utilisateurs, rôles, agences et campagnes." },
      { property: "og:title", content: "Administration — AgriRecouvrement Pro" },
      { property: "og:description", content: "Utilisateurs, rôles, agences et campagnes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div>
      <PageHeader title="Administration" subtitle="Utilisateurs, rôles, agences et campagnes." />
      <EmptyState icon={<Hourglass />} title="Module en cours de construction">
        Cette page sera terminée lors de la prochaine étape.
      </EmptyState>
    </div>
  );
}
