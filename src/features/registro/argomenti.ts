/* ==========================================================================
 * Titolo:         argomenti.ts
 * Revisione:      02
 * Data revisione: 26/12/2026
 * Percorso:       src/features/registro/argomenti.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: testi degli argomenti memorizzati.
 * ========================================================================== */
import { CORSI, type Argomento, type Blocco, type CorsoKind } from "./corsi";

/** Versione dell'elenco: la 2 ha «pericolo» al terzo posto del corso base. */
export const ELENCO_ARGOMENTI = 2;

/** Chiave stabile: l'id per gli argomenti aggiunti, il testo originale per quelli del corso. */
export const chiaveArgomento = (kind: CorsoKind, a: Argomento) => a.extraId ?? CORSI[kind].argomenti[a.n - 1] ?? String(a.n);

/** Prevale il testo di questo corso, poi quello memorizzato per tutti, poi l'originale. */
export function applicaTesti(kind: CorsoKind, argomenti: readonly Argomento[], perTutti: Record<string, string>, delCorso: Record<string, string> = {}): Argomento[] {
  return argomenti.map((a) => {
    const k = chiaveArgomento(kind, a);
    return { ...a, testo: delCorso[k] ?? (a.extraId ? a.testo : perTutti[k] ?? a.testo) };
  });
}

/** Le spunte salvate prima di «pericolo» puntano ai numeri vecchi: dal 3 in poi scalano di uno. */
export function adeguaBlocchi(kind: CorsoKind, blocchi: Blocco[], versione: number | undefined): Blocco[] {
  if (kind !== "base" || (versione ?? 1) >= ELENCO_ARGOMENTI) return blocchi;
  return blocchi.map((b) => ({ ...b, argomenti: b.argomenti.map((n) => (n >= 3 ? n + 1 : n)) }));
}
