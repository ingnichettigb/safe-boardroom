/* ==========================================================================
 * Titolo:         use-firma-stampa.ts
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/features/firma/use-firma-stampa.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Firma del corso e stampa che riparte dopo la firma.
 * ========================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { attendiImmagini } from "@/lib/stampa";
import { leggiFirmaCorso } from "./db";

/** Tempo per far sparire la finestra della firma prima di stampare. */
const PAUSA_CHIUSURA_MS = 350;
/** Avvisa le altre schermate aperte (Registro e Attestati) che la firma è cambiata. */
const CAMBIATA = "safeboard:firma";

export function useFirmaStampa(sessionId: string | null | undefined) {
  const [firma, setFirma] = useState<string | null>(null);
  const [aperta, setAperta] = useState(false);
  const [perStampa, setPerStampa] = useState(false);
  const [daStampare, setDaStampare] = useState<(() => void) | null>(null);
  const inSospeso = useRef<(() => void) | null>(null);

  useEffect(() => {
    let annullata = false;
    setFirma(null);
    const leggi = () => {
      if (sessionId)
        void leggiFirmaCorso(sessionId)
          .then((f) => !annullata && setFirma(f))
          .catch(() => undefined);
    };
    leggi();
    window.addEventListener(CAMBIATA, leggi);
    return () => {
      annullata = true;
      window.removeEventListener(CAMBIATA, leggi);
    };
  }, [sessionId]);

  // Si stampa solo dopo che React ha disegnato la firma e le immagini sono pronte.
  useEffect(() => {
    if (!daStampare || aperta) return;
    let annullata = false;
    const timer = setTimeout(() => {
      void attendiImmagini("img[data-firma]").then(() => {
        if (annullata) return;
        setDaStampare(null);
        daStampare();
      });
    }, PAUSA_CHIUSURA_MS);
    return () => {
      annullata = true;
      clearTimeout(timer);
    };
  }, [daStampare, aperta]);

  /** Stampa subito se il corso è firmato, altrimenti apre la finestra. */
  const richiedi = useCallback(
    (stampa: () => void) => {
      if (!sessionId || firma) return stampa();
      void leggiFirmaCorso(sessionId)
        .catch(() => null)
        .then((f) => {
          if (f) {
            setFirma(f);
            setDaStampare(() => stampa);
          } else {
            inSospeso.current = stampa;
            setPerStampa(true);
            setAperta(true);
          }
        });
    },
    [sessionId, firma],
  );

  const riprendi = () => {
    const stampa = inSospeso.current;
    inSospeso.current = null;
    setAperta(false);
    if (stampa) setDaStampare(() => stampa);
  };

  return {
    firma,
    richiedi,
    /** Per «Sostituisci firma»: nessuna stampa. */
    apri: () => {
      inSospeso.current = null;
      setPerStampa(false);
      setAperta(true);
    },
    finestra: {
      sessionId: sessionId ?? "",
      aperta,
      perStampa,
      onFirmata: (f: string) => {
        setFirma(f);
        window.dispatchEvent(new Event(CAMBIATA));
        riprendi();
      },
      onSenzaFirma: riprendi,
      onChiudi: () => {
        inSospeso.current = null;
        setAperta(false);
      },
    },
  };
}
