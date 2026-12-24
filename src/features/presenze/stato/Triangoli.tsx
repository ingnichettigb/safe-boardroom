/* ==========================================================================
 * Titolo:         Triangoli.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/stato/Triangoli.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import type { ReactNode } from "react";

type Props = { nome: string; onPresente: () => void; onAssente: () => void; children: ReactNode };

/** Banco con i due triangolini: verde in alto a sinistra (presente), rosso in alto a destra (assente). */
export function Triangoli({ nome, onPresente, onAssente, children }: Props) {
  const base = "absolute top-0 z-10 h-6 w-6 cursor-pointer drop-shadow-[0_0_2px_white] hover:scale-125";
  return (
    <div className="relative h-full">
      {children}
      <button type="button" title="Presente" aria-label={`Presente: ${nome}`} onClick={onPresente} className={`${base} left-0 origin-top-left`}>
        <span className="block h-full w-full bg-green-600 [clip-path:polygon(0_0,100%_0,0_100%)]" />
      </button>
      <button type="button" title="Assente" aria-label={`Assente: ${nome}`} onClick={onAssente} className={`${base} right-0 origin-top-right`}>
        <span className="block h-full w-full bg-red-600 [clip-path:polygon(0_0,100%_0,100%_100%)]" />
      </button>
    </div>
  );
}
