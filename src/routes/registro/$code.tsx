import { createFileRoute } from "@tanstack/react-router";
import { RegistroPage } from "@/features/registro/RegistroPage";

export const Route = createFileRoute("/registro/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Registro ${params.code} — SafeBoard` },
      { name: "description", content: "Registro presenze della sessione, riservato al formatore." },
      { property: "og:title", content: `Registro ${params.code} — SafeBoard` },
      { property: "og:description", content: "Registro presenze della sessione, riservato al formatore." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <RegistroPage code={code} />;
}
