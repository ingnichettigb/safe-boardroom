/* ==========================================================================
 * Titolo:         allegati.tsx
 * Revisione:      01
 * Data revisione: 27/12/2026
 * Percorso:       src/features/registro/allegati.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Allegati del fascicolo (7 gradimento, 8 test): numero di sezione e ordine.
 * Modifiche:      Prima emissione.
 * ========================================================================== */
import type { ReactNode } from "react";

type Pagina = { chiave: string; nome: string; corpo: ReactNode; libera?: boolean; orizzontale?: boolean };

/** Numero rosso in alto a sinistra, come nei Verbali. È l'intestazione di una tabella: si ripete su ogni foglio. */
function Sezione({ n, children }: { n: number; children: ReactNode }) {
  return (
    <table className="w-full break-before-page border-collapse bg-white text-black">
      <thead>
        <tr className="break-inside-avoid">
          <td className="px-[12mm] pt-[8mm] text-[20px] font-bold leading-none text-red-600">{n}</td>
        </tr>
      </thead>
      <tbody>
        <tr>
          {/* Il salto pagina è della tabella: quello interno lascerebbe il numero da solo su un foglio. */}
          <td className="p-0 [&_.break-before-page]:[break-before:auto] [&_section]:pt-[3mm]">{children}</td>
        </tr>
      </tbody>
    </table>
  );
}

const numera = (n: number, pagine: readonly Pagina[]): Pagina[] =>
  pagine.map((p) => ({ ...p, corpo: <Sezione n={n}>{p.corpo}</Sezione> }));

/**
 * Con i Verbali ogni allegato segue la sua pagina «vedi file allegato»;
 * senza Verbali vengono prima il gradimento e poi il test.
 */
export function conAllegati(
  verbali: readonly Pagina[],
  gradimento: readonly Pagina[],
  test: readonly Pagina[],
): Pagina[] {
  const sette = numera(7, gradimento);
  const otto = numera(8, test);
  if (!verbali.length) return [...sette, ...otto];
  return verbali.flatMap((p) => [p, ...(p.chiave === "verbali-7" ? sette : p.chiave === "verbali-8" ? otto : [])]);
}
