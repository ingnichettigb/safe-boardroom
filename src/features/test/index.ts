import { DOMANDE as base } from "./base/domande";
import { DOMANDE as specifico } from "./specifico/domande";
import { DOMANDE as evacuazione } from "./evacuazione/domande";
import { DOMANDE as preposti } from "./preposti/domande";
import { DOMANDE as aggiornamento_specifico } from "./aggiornamento_specifico/domande";
import type { Domanda, Kind } from "./tipi";
export const TEST: Record<Kind, Domanda[]> = { base, specifico, evacuazione, preposti, aggiornamento_specifico };
