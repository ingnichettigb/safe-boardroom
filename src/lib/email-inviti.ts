/* ==========================================================================
 * Titolo:         email-inviti.ts
 * Revisione:      02
 * Data revisione: 25/12/2026
 * Percorso:       src/lib/email-inviti.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): campi accettati dal server e testo dell'email.
 *                 02: aggiornamento e annullamento.
 * ========================================================================== */
import { z } from "zod";

export const MAX_DESTINATARI = 10;
/** Riceve le risposte «accettato / rifiutato» (si può cambiare con INVITI_ORGANIZZATORE). */
export const ORGANIZZATORE = "nichetti@liceoaselli.edu.it";

const corsoId = z.string().uuid();

/** Il server riceve solo identificativi: contenuto e indirizzi li legge dal database. */
export const richiestaInviti = z.discriminatedUnion("azione", [
  z.object({
    azione: z.literal("invita"),
    corsoId,
    contattiIds: z.array(z.string().uuid()).min(1).max(MAX_DESTINATARI),
  }),
  z.object({
    azione: z.enum(["aggiorna", "annulla"]),
    corsoId,
    seduta: z.number().int().min(1).max(10),
  }),
]);
export type RichiestaInviti = z.infer<typeof richiestaInviti>;

export const nuovoContatto = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(200),
});

export type EsitoInviti = { inviati: number; errori: string[] };
