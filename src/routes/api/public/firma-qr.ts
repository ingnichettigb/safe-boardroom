/* ==========================================================================
 * Titolo:         firma-qr.ts
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/routes/api/public/firma-qr.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Endpoint del telefono: controllo del QR e ricezione della firma.
 * ========================================================================== */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/firma-qr")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/firma-qr.server")).stato(request),
      POST: async ({ request }) => (await import("@/lib/firma-qr.server")).ricevi(request),
    },
  },
});
