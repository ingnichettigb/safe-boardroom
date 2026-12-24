/* ==========================================================================
 * Titolo:         BarraStato.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/stato/BarraStato.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { StatoPresenza } from "../aula";

const VOCI = [
  { stato: "presente", testo: "Tutti presenti", colore: "bg-green-700 hover:bg-green-800" },
  { stato: "assente", testo: "Tutti assenti", colore: "bg-red-700 hover:bg-red-800" },
  { stato: "attesa", testo: "Tutti in attesa", colore: "bg-sky-700 hover:bg-sky-800" },
] as const;

/** Pulsante diviso in tre. Assenti e in attesa chiedono un secondo clic di conferma. */
export function BarraStato({ onScelta }: { onScelta: (s: StatoPresenza) => Promise<void> }) {
  const [conferma, setConferma] = useState<StatoPresenza | null>(null);
  const [busy, setBusy] = useState(false);
  const clic = async (s: StatoPresenza) => {
    if (s !== "presente" && conferma !== s) { setConferma(s); return; }
    setConferma(null); setBusy(true);
    await onScelta(s);
    setBusy(false);
  };
  return (
    <div className="mb-4 flex justify-center" role="group" aria-label="Stato di tutti gli alunni" onMouseLeave={() => setConferma(null)}>
      {VOCI.map((v) => (
        <Button key={v.stato} type="button" disabled={busy} onClick={() => void clic(v.stato)} className={`rounded-none text-white first:rounded-l-md last:rounded-r-md ${v.colore}`}>
          {conferma === v.stato ? "Confermi?" : v.testo}
        </Button>
      ))}
    </div>
  );
}
