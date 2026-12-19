import { createFileRoute } from "@tanstack/react-router";
import { StudentePresenze } from "@/features/presenze/StudentePresenze";

export const Route = createFileRoute("/presenze/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Registra la tua presenza — SafeBoard` },
      { name: "description", content: "Scrivi cognome e nome e tocca il tuo banco." },
      { property: "og:title", content: `Registra la tua presenza — SafeBoard` },
      { property: "og:description", content: "Scrivi cognome e nome e tocca il tuo banco." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <StudentePresenze code={code} />;
}
