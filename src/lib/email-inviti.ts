/* ==========================================================================
 * Titolo:         email-inviti.ts
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/lib/email-inviti.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): campi accettati dal server e testo dell'email.
 * ========================================================================== */
import { z } from "zod";

export const MAX_DESTINATARI = 10;
/** Riceve le risposte «accettato / rifiutato» (si può cambiare con INVITI_ORGANIZZATORE). */
export const ORGANIZZATORE = "nichetti@liceoaselli.edu.it";

/** Il server riceve solo identificativi: contenuto e indirizzi li legge dal database. */
export const richiestaInviti = z.object({
  corsoId: z.string().uuid(),
  contattiIds: z.array(z.string().uuid()).min(1).max(MAX_DESTINATARI),
});

export const nuovoContatto = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(200),
});

export type EsitoInviti = { inviati: number; errori: string[] };
