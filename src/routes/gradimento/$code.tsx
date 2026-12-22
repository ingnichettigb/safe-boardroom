/**
 * File:        $code.tsx
 * Percorso:    src/routes/gradimento/$code.tsx
 * Ultima mod.: 22/12/2026
 * Scopo:       Rotta /gradimento: monta soltanto il modulo gradimento.
 */
import { createFileRoute } from "@tanstack/react-router";
import { StudenteGradimento } from "@/features/gradimento/StudenteGradimento";

export const Route = createFileRoute("/gradimento/$code")({
  head: () => ({
    meta: [{ title: "Gradimento del corso — SafeBoard" }, { name: "robots", content: "noindex" }],
  }),
  component: Page,
});

function Page() {
  const { code } = Route.useParams();
  return <StudenteGradimento code={code} />;
}
