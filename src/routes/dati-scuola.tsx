/* File: src/routes/dati-scuola.tsx | Progetto: SafeBoard | Data: 26/12/2026 */
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { DatiScuolaPage } from "@/features/scuola/DatiScuolaPage";

export const Route = createFileRoute("/dati-scuola")({
  component: () => (
    <ClientOnly>
      <DatiScuolaPage />
    </ClientOnly>
  ),
});
