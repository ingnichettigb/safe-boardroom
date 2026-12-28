/* File: CartaSessione.tsx | Percorso: src/features/sessioni/CartaSessione.tsx | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: scheda di una sessione: bordo del corso, sfondo colorato finché è da fare. */
import type { ReactNode } from "react";
import { useArrivo } from "@/features/date-previste/svolto/DataCorsoStato";
import { dataIt } from "@/features/date-previste/testo/testo";
import { dataSeduta } from "@/features/registro/sedute";
import type { Session } from "@/lib/safeboard";
import { COLORI, statoSeduta } from "./colori";

export function CartaSessione({ s, children }: { s: Session; children: ReactNode }) {
  const arrivo = useArrivo(s.id);
  const corso = COLORI[s.course_kind ?? ""];
  const colore = corso?.colore ?? "#64748b";
  const stato = statoSeduta(
    dataIt(s.held_date),
    arrivo.data ? dataSeduta([arrivo.data], s.created_at) : "",
    dataIt(s.planned_dates?.[(s.sitting ?? 1) - 1]),
    new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" }),
  );
  return (
    <li
      className="rounded-xl border bg-card"
      style={{
        borderColor: colore,
        borderLeftWidth: 8,
        ...(stato === "svolta"
          ? {}
          : { backgroundColor: `color-mix(in oklab, ${colore} 28%, var(--card))` }),
      }}
    >
      <p className="flex flex-wrap items-center gap-2 px-5 pt-3 text-xs font-semibold">
        {corso && (
          <span className="rounded-md border-2 px-2" style={{ borderColor: colore }}>
            {corso.nome}
          </span>
        )}
        <span>
          {stato === "svolta"
            ? "✓ Svolta"
            : stato === "da_confermare"
              ? "⚠ Da confermare"
              : "Da fare"}
        </span>
      </p>
      {children}
    </li>
  );
}
