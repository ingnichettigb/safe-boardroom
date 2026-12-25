/* ==========================================================================
 * Titolo:         email-inviti.ts
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/routes/api/email-inviti.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): endpoint di invio.
 * ========================================================================== */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/email-inviti")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { inviaInviti } = await import("@/lib/email-inviti.server");
        return inviaInviti(request);
      },
    },
  },
});
