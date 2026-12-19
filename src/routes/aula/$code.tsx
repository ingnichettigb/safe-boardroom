import { createFileRoute } from "@tanstack/react-router";
import { RegiaPresenze } from "@/features/presenze/RegiaPresenze";

export const Route = createFileRoute("/aula/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Presenze ${params.code} — SafeBoard` },
      { name: "description", content: "Mappa dell'aula e presenze della sessione, riservata al formatore." },
      { property: "og:title", content: `Presenze ${params.code} — SafeBoard` },
      { property: "og:description", content: "Mappa dell'aula e presenze della sessione, riservata al formatore." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <RegiaPresenze code={code} />;
}
