/* ==========================================================================
 * Titolo:         use-predisposizione.ts
 * Revisione:      02
 * Data revisione: 26/12/2026
 * Percorso:       src/features/presenze/predisposizione/use-predisposizione.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Restituisce anche gli iscritti (per la Chiamata classica).
 * ========================================================================== */
import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { leggiPartecipanti } from "@/features/partecipanti/dati/db";
import type { Occupant } from "../aula";
import { calcolaPosti, type Memoria } from "./calcolo";

/** Iscritti (stessa cache della finestra "Partecipanti") e posti azzurri, ricordati finché la pagina è aperta. */
export function usePredisposizione(sessionId: string | undefined, presenti: Occupant[] | undefined, nascosti: string[] | undefined) {
  const elenco = useQuery({ queryKey: ["partecipanti", sessionId], enabled: !!sessionId, refetchInterval: 5000, queryFn: () => leggiPartecipanti(sessionId!) });
  const memoria = useRef<{ sessionId: string; valore: Memoria } | null>(null);
  const pronto = !!sessionId && !!elenco.data && !!presenti && !!nascosti;
  const esito = calcolaPosti(pronto ? elenco.data : [], presenti ?? [], nascosti ?? [], memoria.current?.sessionId === sessionId ? memoria.current?.valore : undefined);
  // Ricalcolare sul risultato precedente dà lo stesso risultato: si può ricordare durante il disegno.
  if (pronto) memoria.current = { sessionId, valore: esito.memoria };
  return { ...esito, iscritti: elenco.data ?? [], caricamento: elenco.isPending, errore: elenco.isError };
}
