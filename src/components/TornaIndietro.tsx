/* ==========================================================================
 * Titolo:         TornaIndietro.tsx
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/components/TornaIndietro.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Pulsante Indietro delle pagine del formatore.
 * Modifiche:      Tolto il pulsante dal Registro (c’è già "Torna alla Regia").
 * ========================================================================== */
import { useRouterState } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Solo pagine del formatore: mai sui telefoni degli alunni né sugli schermi da proiettare. */
const PAGINE = /^\/(test-regia|gradimento-regia|aula)\/([^/]+)\/?$|^\/(alunni|pubblica-pdf)\/?$/;

/** Torna alla pagina precedente; se la scheda è nuova la chiude, altrimenti va alla destinazione indicata. */
export function tornaIndietro(altrimenti = "/") {
  if (window.history.length > 1) return window.history.back();
  window.close();
  window.setTimeout(() => window.location.assign(altrimenti), 300);
}

export function TornaIndietro() {
  const pagina = useRouterState({ select: (s) => s.location.pathname }).match(PAGINE);
  if (!pagina) return null;
  return (
    <div className="bg-background px-4 pt-3 print:hidden">
      <Button variant="outline" size="sm" onClick={() => tornaIndietro(pagina[2] ? `/regia/${pagina[2]}` : "/")}>
        <ArrowLeft className="h-4 w-4" /> Indietro
      </Button>
    </div>
  );
}
