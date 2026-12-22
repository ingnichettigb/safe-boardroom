/**
 * File:        $code.tsx
 * Percorso:    src/routes/gradimento-regia/$code.tsx
 * Ultima mod.: 22/12/2026
 * Scopo:       Rotta /gradimento-regia: monta soltanto il modulo gradimento.
 */
import { createFileRoute } from "@tanstack/react-router";
import { RegiaGradimento } from "@/features/gradimento/RegiaGradimento";

export const Route = createFileRoute("/gradimento-regia/$code")({
  head: () => ({
    meta: [{ title: "Gradimento in Regia — SafeBoard" }, { name: "robots", content: "noindex" }],
  }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <RegiaGradimento code={code} />;
}
