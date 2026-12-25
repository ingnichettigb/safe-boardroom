/**
 * File:        index.ts
 * Percorso:    src/features/test/index.ts
 * Ultima mod.: 25/12/2026
 * Scopo:       Domande di serie del test per ogni corso.
 */
import { DOMANDE as base } from "./base/domande";
import { DOMANDE as specifico } from "./specifico/domande";
import { DOMANDE as evacuazione } from "./evacuazione/domande";
import { DOMANDE as preposti } from "./preposti/domande";
import { DOMANDE as aggiornamento_specifico } from "./aggiornamento_specifico/domande";
import { DOMANDE as aggiornamento_preposti } from "@/features/aggiornamento_preposti/domande";
import type { Domanda, Kind } from "./tipi";
export const TEST: Record<Kind, Domanda[]> = { base, specifico, evacuazione, preposti, aggiornamento_specifico, aggiornamento_preposti };
