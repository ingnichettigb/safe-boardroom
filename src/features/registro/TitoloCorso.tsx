/**
 * File:        TitoloCorso.tsx
 * Percorso:    src/features/registro/TitoloCorso.tsx
 * Ultima mod.: 28/12/2026
 * Scopo:       Titolo del corso su tre righe, uguale in tutti i documenti stampati.
 * Modifica:    28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 */
import { CORSI, type CorsoKind } from "./corsi";

export const ACCORDO_CORSO = "(Accordo “Stato-Regioni” del 17/04/2025)";
export const TITOLO_CORSO = "CORSO DI FORMAZIONE IN MATERIA DI SALUTE E SICUREZZA SUL LAVORO";

type Props = { kind: CorsoKind; titolo?: string; sottotitolo?: string; accordo?: string; className?: string };

export function TitoloCorso({ kind, titolo = TITOLO_CORSO, sottotitolo = CORSI[kind].sottotitolo, accordo = CORSI[kind].accordo ?? ACCORDO_CORSO, className = "" }: Props) {
  return (
    <div className={`text-center leading-snug ${className}`}>
      <p className="text-[12px] font-bold text-red-600">{titolo}</p>
      <p className="text-[16px] font-bold">{sottotitolo}</p>
      <p className="text-[11px] font-normal">{accordo}</p>
    </div>
  );
}
