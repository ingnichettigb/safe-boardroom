/* ==========================================================================
 * Titolo:         agenda.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/routes/agenda.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 2): rotta /agenda.
 * ========================================================================== */
import { createFileRoute } from "@tanstack/react-router";
import { AgendaPage } from "@/features/agenda/AgendaPage";

export const Route = createFileRoute("/agenda")({
  head: () => ({
    meta: [
      { title: "Agenda — SafeBoard" },
      {
        name: "description",
        content: "Incontri da pianificare, in programma e svolti, riservati al formatore.",
      },
      { property: "og:title", content: "Agenda — SafeBoard" },
      {
        property: "og:description",
        content: "Incontri da pianificare, in programma e svolti, riservati al formatore.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AgendaPage,
});
