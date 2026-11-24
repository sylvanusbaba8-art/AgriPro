import { createFileRoute } from "@tanstack/react-router";
import { Hourglass } from "lucide-react";

import { EmptyState, PageHeader } from "@/components/app/PageHeader";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => ({
    meta: [
      { title: "Import du portefeuille — AgriRecouvrement Pro" },
      { name: "description", content: "Import CSV/Excel des dossiers clients de la campagne." },
      { property: "og:title", content: "Import du portefeuille — AgriRecouvrement Pro" },
      { property: "og:description", content: "Import CSV/Excel des dossiers clients de la campagne." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div>
      <PageHeader title="Import du portefeuille" subtitle="Import CSV/Excel des dossiers clients de la campagne." />
      <EmptyState icon={<Hourglass />} title="Module en cours de construction">
        Cette page sera terminée lors de la prochaine étape.
      </EmptyState>
    </div>
  );
}
