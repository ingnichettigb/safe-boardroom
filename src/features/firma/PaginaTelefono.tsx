/* ==========================================================================
 * Titolo:         PaginaTelefono.tsx
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/features/firma/PaginaTelefono.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Pagina del telefono aperta dal QR, senza accesso.
 * ========================================================================== */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CanvasFirma } from "./CanvasFirma";

export function PaginaTelefono({ token }: { token: string }) {
  const [corso, setCorso] = useState<string | null>(null);
  const [firma, setFirma] = useState<string | null>(null);
  const [salva, setSalva] = useState(false);
  const [messaggio, setMessaggio] = useState("");
  const [invio, setInvio] = useState(false);
  const [fine, setFine] = useState(false);

  useEffect(() => {
    void fetch(`/api/public/firma-qr?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) return setMessaggio(d.error);
        setCorso(d.corso);
        // Spuntata solo la prima volta, quando non c'è ancora una firma in memoria.
        setSalva(!d.haPredefinita);
      })
      .catch(() => setMessaggio("Connessione assente: ricarica la pagina."));
  }, [token]);

  const invia = async () => {
    setInvio(true);
    setMessaggio("");
    try {
      const r = await fetch("/api/public/firma-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, signatureData: firma, saveAsDefault: salva }),
      });
      if (r.ok) setFine(true);
      else setMessaggio((await r.json()).error);
    } catch {
      setMessaggio("Invio non riuscito: riprova.");
    } finally {
      setInvio(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-lg space-y-4 p-4">
      <h1 className="text-xl font-bold">Firma del formatore</h1>
      {fine ? (
        <p role="status" className="text-lg">
          Firma inviata, puoi chiudere questa pagina.
        </p>
      ) : (
        corso !== null && (
          <>
            <p className="font-semibold">{corso}</p>
            <CanvasFirma onCambia={setFirma} />
            <label className="flex items-center gap-2 text-base">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={salva}
                onChange={(e) => setSalva(e.target.checked)}
              />
              Salva anche come firma predefinita in memoria
            </label>
            <Button className="h-12 w-full text-lg" disabled={!firma || invio} onClick={invia}>
              {invio ? "Invio…" : "Invia firma"}
            </Button>
          </>
        )
      )}
      {messaggio && (
        <p role="alert" className="text-destructive">
          {messaggio}
        </p>
      )}
    </main>
  );
}
