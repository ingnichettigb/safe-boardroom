/* ==========================================================================
 * Titolo:         pagine-verbali.tsx
 * Revisione:      02
 * Data revisione: 31/12/2026
 * Percorso:       src/features/registro/pagine-verbali.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: pagine dei Verbali in un elenco riusabile.
 *                 31/12/2026: inoltra la firma del formatore alle pagine 3 e 5.
 * ========================================================================== */
import type { ReactNode } from "react";
import { PaginaDocenti, PaginaFascicolo, PaginaGuida, PaginaProgetto, PaginaVerbale } from "./PaginaVerbali";
import type { DatiVerbali } from "./verbali";

export type PaginaStampa = { chiave: string; nome: string; corpo: ReactNode; orizzontale?: boolean };

export function pagineVerbali(
  dati: DatiVerbali,
  set: (p: Partial<DatiVerbali>) => void,
  firmaDocenteImg?: string | null,
): PaginaStampa[] {
  const p = { dati, set };
  return [
    { chiave: "0", nome: "Pagina 0: copertina e indice", corpo: <PaginaFascicolo {...p} /> },
    { chiave: "1", nome: "Pagina 1: anagrafica partecipanti", corpo: <PaginaGuida {...p} n={1} titolo="ANAGRAFICA PARTECIPANTI" testo="vedi registro del corso" /> },
    { chiave: "2", nome: "Pagina 2: registro del corso", corpo: <PaginaGuida {...p} n={2} titolo="REGISTRO DEL CORSO" testo="vedi allegato" /> },
    { chiave: "3", nome: "Pagina 3: elenco docenti", corpo: <PaginaDocenti {...p} firmaDocenteImg={firmaDocenteImg} /> },
    { chiave: "4", nome: "Pagina 4: progetto formativo", corpo: <PaginaProgetto {...p} /> },
    { chiave: "5", nome: "Pagina 5: verbale della verifica finale", corpo: <PaginaVerbale {...p} firmaDocenteImg={firmaDocenteImg} /> },
    { chiave: "6", nome: "Pagina 6: attestati", corpo: <PaginaGuida {...p} n={6} titolo="attestati" riga testo="vedi file allegato redatto per ogni singolo partecipante al corso" /> },
    { chiave: "7", nome: "Pagina 7: gradimento", corpo: <PaginaGuida {...p} n={7} titolo="GRADIMENTO" riga testo="vedi file allegato" /> },
    { chiave: "8", nome: "Pagina 8: test", corpo: <PaginaGuida {...p} n={8} titolo="TEST" riga testo="vedi file allegato" /> },
  ];
}
