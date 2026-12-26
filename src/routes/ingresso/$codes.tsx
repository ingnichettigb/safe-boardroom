/* File: src/routes/ingresso/$codes.tsx | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: pagina telefono */
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Ingresso } from "@/features/ingresso/Ingresso";

export const Route = createFileRoute("/ingresso/$codes")({ component: Pagina });

function Pagina() {
  const { codes } = Route.useParams();
  return (
    <ClientOnly>
      <Ingresso codes={codes} />
    </ClientOnly>
  );
}
