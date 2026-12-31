/* ==========================================================================
 * Titolo:         $token.tsx
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/routes/firma-qr/$token.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Rotta della pagina di firma sul telefono.
 * ========================================================================== */
import { createFileRoute } from "@tanstack/react-router";
import { PaginaTelefono } from "@/features/firma/PaginaTelefono";

export const Route = createFileRoute("/firma-qr/$token")({ component: Pagina });

function Pagina() {
  return <PaginaTelefono token={Route.useParams().token} />;
}
