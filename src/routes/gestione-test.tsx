/* ==========================================================================
 * Titolo:         gestione-test.tsx
 * Revisione:      01
 * Data revisione: 23/12/2026 19:45
 * Percorso:       src/routes/gestione-test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Indirizzo /gestione-test.
 * Modifiche:      Prima emissione.
 * ========================================================================== */
import { createFileRoute } from "@tanstack/react-router";
import { GestioneTest } from "@/features/test/gestione/GestioneTest";

export const Route = createFileRoute("/gestione-test")({
  head: () => ({ meta: [{ title: "Gestione test — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: GestioneTest,
});
