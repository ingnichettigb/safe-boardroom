/**
 * File:        avviso-stampa.ts
 * Percorso:    src/features/registro/avviso-stampa.ts
 * Ultima mod.: 29/12/2026
 * Scopo:       Test nell'ultima ora del corso e avviso di conferma prima della stampa.
 */
import type { Argomento, Blocco } from "./corsi";

/** La casella TEST è spuntata solo nell'ultima ora dell'ultima giornata. */
export const conTestFinale = (blocchi: readonly Blocco[]): Blocco[] =>
  blocchi.map((b, i) => ({ ...b, test: i === blocchi.length - 1 }));

/** Riepilogo da controllare: con Annulla la stampa non parte. */
export function confermaStampa(registro?: { argomenti: readonly Argomento[]; blocchi: readonly Blocco[] }, avvisi: readonly string[] = []): boolean {
  const righe = ["Controlla prima di stampare:"];
  if (registro) {
    const trattati = registro.argomenti.filter((a) => a.trattato).length;
    righe.push(trattati ? `• Argomenti trattati: ${trattati} (solo questi compaiono nell’elenco)` : "• ATTENZIONE: nessun argomento spuntato, l’elenco resterà vuoto");
    const senzaData = registro.blocchi.filter((b) => !b.data || !b.dalle || !b.alle).length;
    if (senzaData) righe.push(`• ATTENZIONE: ${senzaData} ore senza data o orario`);
    righe.push("• TEST spuntato nell’ultima ora dell’ultima giornata");
  }
  righe.push(...avvisi.map((a) => `• ATTENZIONE: ${a}`));
  righe.push("• Luogo, date e numeri del verbale", "", "Vuoi procedere con la stampa?");
  return window.confirm(righe.join("\n"));
}
