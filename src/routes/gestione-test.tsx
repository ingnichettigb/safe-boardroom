/* ==========================================================================
 * Titolo:         gestione-test.tsx
 * Revisione:      02
 * Data revisione: 25/12/2026
 * Percorso:       src/routes/gestione-test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Indirizzo /gestione-test.
 * Modifiche:      Parametro del corso per l'apertura dalla Regia test.
 * ========================================================================== */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { GestioneTest } from "@/features/test/gestione/GestioneTest";

export const Route = createFileRoute("/gestione-test")({
  validateSearch: z.object({ kind: z.string().optional(), g: z.unknown().optional() }),
  head: () => ({ meta: [{ title: "Gestione test — SafeBoard" }, { name: "robots", content: "noindex" }] }),
  component: GestioneTest,
});
