/* File: test-carta.ts | Percorso: src/routes/api/test-carta.ts | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: ricezione delle foto del test su carta. */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/test-carta")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/test-carta.server")).stato(request),
      POST: async ({ request }) => (await import("@/lib/test-carta.server")).ricevi(request),
    },
  },
});
