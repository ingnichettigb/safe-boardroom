/* File: colori.ts | Percorso: src/features/sessioni/colori.ts | Ultima modifica: 30/12/2026 (corso specifico 4 ore)
 * Progetto: SafeBoard | Scopo: colore per tipo di corso e stato di una seduta (funzioni pure). */
const BLU = "#3b82f6",
  ORO = "#d4a017",
  ROSA = "#ec4899",
  ACQUA = "#14b8a6",
  VERDE = "#16a34a",
  ARANCIO = "#f97316";

export const COLORI: Record<string, { colore: string; nome: string }> = {
  base: { colore: BLU, nome: "Base" },
  specifico: { colore: ORO, nome: "Specifico" },
  specifico_4h: { colore: ARANCIO, nome: "Specifico 4h" },
  preposti: { colore: ROSA, nome: "Preposti" },
  evacuazione: { colore: ACQUA, nome: "Evacuazione" },
  aggiornamento_specifico: { colore: ORO, nome: "Agg. Specifico" },
  aggiornamento_preposti: { colore: ROSA, nome: "Agg. Preposti" },
  integrazione: { colore: VERDE, nome: "Integrazione" },
};

export type StatoSeduta = "da_fare" | "da_confermare" | "svolta";
const chiave = (d: string) => d.split("/").reverse().join("");

/** Date in formato gg/mm/aaaa, "" se mancano. Il giorno stesso delle presenze la seduta è ancora in corso. */
export function statoSeduta(
  scelta: string,
  presenze: string,
  prevista: string,
  oggi: string,
): StatoSeduta {
  if (scelta) return "svolta";
  if (presenze && (!prevista || prevista === presenze))
    return chiave(presenze) < chiave(oggi) ? "svolta" : "da_fare";
  const data = presenze || prevista;
  return data && chiave(data) < chiave(oggi) ? "da_confermare" : "da_fare";
}
