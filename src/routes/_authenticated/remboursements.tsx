import { createFileRoute } from "@tanstack/react-router";
import { Hourglass } from "lucide-react";

import { EmptyState, PageHeader } from "@/components/app/PageHeader";

export const Route = createFileRoute("/_authenticated/remboursements")({
  head: () => ({
    meta: [
      { title: "Remboursements groupés — AgriRecouvrement Pro" },
      { name: "description", content: "Import d'une liste de versements avec prévisualisation avant validation." },
      { property: "og:title", content: "Remboursements groupés — AgriRecouvrement Pro" },
      { property: "og:description", content: "Import d'une liste de versements avec prévisualisation avant validation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div>
      <PageHeader title="Remboursements groupés" subtitle="Import d'une liste de versements avec prévisualisation avant validation." />
      <EmptyState icon={<Hourglass />} title="Module en cours de construction">
        Cette page sera terminée lors de la prochaine étape.
      </EmptyState>
    </div>
  );
}
