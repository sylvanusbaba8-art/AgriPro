import { createFileRoute } from "@tanstack/react-router";
import { Hourglass } from "lucide-react";

import { EmptyState, PageHeader } from "@/components/app/PageHeader";

export const Route = createFileRoute("/_authenticated/retards")({
  head: () => ({
    meta: [
      { title: "Clients en retard — AgriRecouvrement Pro" },
      { name: "description", content: "Dossiers échus avec reste à payer, triés par jours de retard." },
      { property: "og:title", content: "Clients en retard — AgriRecouvrement Pro" },
      { property: "og:description", content: "Dossiers échus avec reste à payer, triés par jours de retard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div>
      <PageHeader title="Clients en retard" subtitle="Dossiers échus avec reste à payer, triés par jours de retard." />
      <EmptyState icon={<Hourglass />} title="Module en cours de construction">
        Cette page sera terminée lors de la prochaine étape.
      </EmptyState>
    </div>
  );
}
