/**
 * File:        RegistroDocumento.tsx
 * Percorso:    src/features/registro/RegistroDocumento.tsx
 * Ultima mod.: 29/12/2026
 * Scopo:       Documento del Registro (intestazione, mappa aula, elenco dei presenti, firma): visibile a schermo e in stampa/PDF.
 * Modifica:    29/12/2026: numero di posizione del Registro nei banchi; elenco in ordine di Registro con riga vuota per gli assenti.
 */
import type { ComponentProps } from "react";
import { TitoloCorso } from "./TitoloCorso";
import { Logo } from "@/components/Logo";
import { AulaMap } from "@/features/presenze/AulaMap";
import { arrivalLabel, seatLabel, visibleSeats, type Occupant } from "@/features/presenze/aula";
import { posizioniRegistro, sessionDateLabel, sortOccupantsByName, type RigaPosizione } from "./registro";

export function RegistroDocumento({
  code,
  title,
  classeCorso,
  createdAt,
  dataCorso,
  hidden,
  people,
  withNotes,
  a4 = false,
  corso,
  righe,
}: {
  code: string;
  title: string | null;
  /** Classe e codice corso della sessione, es. "4C LI · 25-014". */
  classeCorso?: string | undefined;
  createdAt: string;
  /** Data del corso: se diversa dal giorno di inserimento, gli orari di arrivo non si scrivono. */
  dataCorso?: string | undefined;
  hidden: readonly string[];
  people: readonly Occupant[];
  withNotes: boolean;
  /** Dentro il registro: pagine A4 verticali, senza larghezza massima. */
  a4?: boolean;
  corso?: ComponentProps<typeof TitoloCorso> | undefined;
  /** Righe del Registro nel loro ordine: danno il numero davanti ai nomi e l'ordine dell'elenco. */
  righe?: readonly RigaPosizione[] | undefined;
}) {
  const bySeat = new Map(people.map((o) => [o.seat_id, o]));
  const conRegistro = !!righe?.length;
  const { numeri, tabella } = conRegistro
    ? posizioniRegistro(righe, people)
    : { numeri: new Map<string, number>(), tabella: sortOccupantsByName(people).map((p, i) => ({ n: i + 1 as number | null, p: p as Occupant | null })) };
  return (
    <section className={a4 ? "bg-white p-[10mm] text-black" : "mx-auto max-w-6xl bg-white p-6 text-black"}>
      {corso && <TitoloCorso {...corso} className="mb-4" />}
      <header className="mb-6 flex items-start justify-between border-b-2 border-cornice pb-4">
        <div>
          <p className="font-display text-3xl font-bold tracking-[0.2em]">{code}</p>
          <h1 className="mt-1 text-2xl font-bold">{title ?? "Sessione di formazione"}</h1>
          {classeCorso && <p className="mt-1 text-sm font-semibold">{classeCorso}</p>}
          <p className="mt-1 text-sm text-gray-700">
            Data: {dataCorso || sessionDateLabel(createdAt)} · Presenti: {people.length} su {visibleSeats(hidden).length} banchi attivi
          </p>
        </div>
        <div className="text-right">
          <Logo />
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gray-600">Registro Presenze Aula</p>
        </div>
      </header>

      <div className="mb-6">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-800">Disposizione Banchi in Aula</h2>
        <AulaMap
          paper
          renderSeat={(seat) => {
            if (hidden.includes(seat)) return <div className="min-h-16 border border-dashed border-cornice opacity-20" />;
            const person = bySeat.get(seat);
            return (
              <div className="flex min-h-16 flex-col justify-between rounded border border-cornice bg-white p-1 text-[11px] leading-tight">
                <span className="text-[9px] text-gray-500">{seatLabel(seat)}</span>
                {person ? (
                  <>
                    <span className="font-bold text-black">{numeri.has(person.id) ? `${numeri.get(person.id)}. ` : ""}{person.student_name}</span>
                    <span className="text-[9px] text-gray-600">{dataCorso && sessionDateLabel(person.created_at) !== dataCorso ? "" : arrivalLabel(person.created_at, true)}</span>
                    {withNotes && person.note && <span className="mt-0.5 text-[9px] italic text-gray-700">Nota: {person.note}</span>}
                  </>
                ) : (
                  <span className="text-[10px] italic text-gray-400">Libero</span>
                )}
              </div>
            );
          }}
        />
      </div>

      <div className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-800">{conRegistro ? "Elenco Studenti in ordine di Registro" : "Elenco Alfabetico Studenti"}</h2>
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-cornice font-semibold">
              <th className="py-1">#</th>
              <th className="py-1">Cognome e Nome</th>
              <th className="py-1">Postazione</th>
              <th className="py-1">Registrato alle</th>
              {withNotes && <th className="py-1">Note riservate</th>}
            </tr>
          </thead>
          <tbody>
            {tabella.map(({ n, p }, idx) => (
              // Assente: resta il numero del Registro, il resto della riga è bianco.
              <tr key={p?.id ?? `vuota-${idx}`} className="border-b border-cornice">
                <td className="py-1 text-gray-500">{n ?? ""}</td>
                <td className="py-1 font-semibold">{p?.student_name ?? "\u00a0"}</td>
                <td className="py-1">{p ? seatLabel(p.seat_id) : ""}</td>
                <td className="py-1">{!p ? "" : dataCorso && sessionDateLabel(p.created_at) !== dataCorso ? "—" : arrivalLabel(p.created_at, false)}</td>
                {withNotes && <td className="py-1 italic">{p ? p.note || "—" : ""}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <footer className="mt-8 flex items-end justify-between border-t border-cornice pt-4 text-xs">
        <span />
        <div className="text-right font-medium">Firma del Docente / Formatore: _________________________________</div>
      </footer>
    </section>
  );
}
