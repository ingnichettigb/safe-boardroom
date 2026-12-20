/**
 * File:        aula.ts
 * Percorso:    src/features/presenze/aula.ts
 * Ultima mod.: 20/12/2026
 * Scopo:       Regole pure della mappa aula del modulo Presenze (nessun React, nessuna rete).
 * Modifica:    aggiunte in fondo sortOccupantsByName e sessionDateLabel
 *              (usate dalla stampa/PDF "Salva classe" in RegiaPresenze.tsx).
 */
/** Classroom map rules for the Presenze module. Pure functions only: no React, no network. */

export const BLOCKS = [
  { id: "S", label: "Sinistra" },
  { id: "C", label: "Centro" },
  { id: "D", label: "Destra" },
] as const;
export const ROWS = [1, 2, 3, 4, 5] as const;
export const COLS = [1, 2, 3] as const;
export const NAME_MAX = 80;
export const NOTE_MAX = 200;
export const QUICK_NOTES = ["Distratto", "Parla con il vicino", "Svogliato", "Partecipa"] as const;
/** Sent instead of a participant token by screens that only need to know which desks are taken. */
export const NO_PARTICIPANT = "00000000-0000-0000-0000-000000000000";

export type BlockId = (typeof BLOCKS)[number]["id"];
export type Occupant = { id: string; seat_id: string; student_name: string; note: string; created_at: string };

/** Arrival time shown to the trainer: rounded down to the quarter of an hour (8:12 → 8:00, 8:29 → 8:15, 8:30 → 8:30). */
const QUARTER_MS = 15 * 60_000;
export function arrivalQuarter(registeredAt: string | Date): Date {
  return new Date(Math.floor(new Date(registeredAt).getTime() / QUARTER_MS) * QUARTER_MS);
}
/** "20/12/2026 08:15", or without the year for the small desk on the map. */
export function arrivalLabel(registeredAt: string | Date, short = false): string {
  const d = arrivalQuarter(registeredAt);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}${short ? "" : `/${d.getFullYear()}`} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

export const seatId = (block: BlockId, row: number, col: number) => `${block}${row}${col}`;

/** Every desk of the room: 3 blocks × 5 rows × 3 desks. */
export const ALL_SEATS: string[] = ROWS.flatMap((r) => BLOCKS.flatMap((b) => COLS.map((c) => seatId(b.id, r, c))));

export const isSeatId = (seat: string) => /^[SCD][1-5][1-3]$/.test(seat);

export function seatLabel(seat: string): string {
  if (!isSeatId(seat)) return seat;
  const block = BLOCKS.find((b) => b.id === seat[0]);
  return `Fila ${seat[1]} · ${block?.label ?? ""} ${seat[2]}`;
}

export const visibleSeats = (hidden: readonly string[]) => ALL_SEATS.filter((s) => !hidden.includes(s));

/** A student may pick only a desk the trainer left visible and nobody has taken. */
export const canPickSeat = (seat: string, hidden: readonly string[], taken: readonly string[]) =>
  isSeatId(seat) && !hidden.includes(seat) && !taken.includes(seat);

/** Hides or shows a desk. A desk with a student on it cannot be hidden: returns null. */
export function toggleHidden(hidden: readonly string[], seat: string, taken: readonly string[]): string[] | null {
  if (!isSeatId(seat)) return null;
  if (hidden.includes(seat)) return hidden.filter((s) => s !== seat);
  if (taken.includes(seat)) return null;
  return [...hidden, seat];
}

/** The trainer may move a seated student to any other visible desk; an occupied target means a swap. */
export const canMoveSeat = (from: string, to: string, hidden: readonly string[], taken: readonly string[]) =>
  from !== to && taken.includes(from) && isSeatId(to) && !hidden.includes(to);

/** What the student reads when the claim is refused. */
export function claimErrorMessage(message: string): string {
  if (message.includes("NAME_REQUIRED")) return "Manca cognome e nome";
  if (message.includes("SEAT_TAKEN")) return "Questo banco è appena stato occupato: scegline un altro.";
  if (message.includes("ALREADY_SEATED")) return "Hai già registrato la tua presenza.";
  if (message.includes("INVALID_SEAT")) return "Questo banco non è disponibile: scegline un altro.";
  if (message.includes("ROOM_CLOSED")) return "Le presenze non sono aperte in questo momento.";
  return "Invio non riuscito. Riprova.";
}

/** Ordina gli studenti alfabeticamente per cognome e nome per la tabella del riepilogo */
export function sortOccupantsByName(occupants: readonly Occupant[]): Occupant[] {
  return [...occupants].sort((a, b) =>
    a.student_name.trim().localeCompare(b.student_name.trim(), "it", { sensitivity: "base" })
  );
}

/** Formatta la data della sessione in formato GG/MM/AAAA */
export function sessionDateLabel(dateString: string): string {
  const d = new Date(dateString);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
}
