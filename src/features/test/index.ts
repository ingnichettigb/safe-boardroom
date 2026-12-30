/**
 * File:        index.ts
 * Percorso:    src/features/test/index.ts
 * Ultima mod.: 30/12/2026
 * Scopo:       Domande di serie del test per ogni corso.
 * Modifica:    30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 */
import { DOMANDE as base } from "./base/domande";
import { DOMANDE as specifico } from "./specifico/domande";
import { DOMANDE as specifico_4h } from "@/features/specifico_4h/domande";
import { DOMANDE as evacuazione } from "./evacuazione/domande";
import { DOMANDE as preposti } from "./preposti/domande";
import { DOMANDE as aggiornamento_specifico } from "./aggiornamento_specifico/domande";
import { DOMANDE as aggiornamento_preposti } from "@/features/aggiornamento_preposti/domande";
import { DOMANDE as integrazione } from "@/features/integrazione/domande";
import type { Domanda, Kind } from "./tipi";
export const TEST: Record<Kind, Domanda[]> = { base, specifico, specifico_4h, evacuazione, preposti, aggiornamento_specifico, aggiornamento_preposti, integrazione };
