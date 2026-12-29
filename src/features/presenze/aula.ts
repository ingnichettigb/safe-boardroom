/* ==========================================================================
 * Titolo:         aula.ts
 * Revisione:      06
 * Data revisione: 29/12/2026
 * Percorso:       src/features/presenze/aula.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Registro presenze con ore spuntate, ordine confermabile, limite 35 e subentro.
 *                 05: due nuove note rapide.
 *                 06: aggiunte cinque note rapide.
 * ========================================================================== */
/** Classroom map rules for the Presenze module. Pure functions only: no React, no network. */
import { alunniDellaClasse, chiaveNome, type AlunnoClasse } from "@/features/alunni/anagrafica";

export const BLOCKS = [
  { id: "S", label: "Sinistra" },
  { id: "C", label: "Centro" },
  { id: "D", label: "Destra" },
] as const;
export const ROWS = [1, 2, 3, 4, 5] as const;
export const COLS = [1, 2, 3] as const;
export const NAME_MAX = 80;
export const NOTE_MAX = 200;
export const QUICK_NOTES = [
  "Distratto",
  "Parla con il vicino",
  "Svogliato",
  "Partecipa",
  "Usa il tablet per altro",
  "Richiamato",
  "Dorme / testa sul banco",
  "Non ascolta",
  "Assente",
  "Fa altro",
  "Usa il telefono di nascosto",
] as const;
/** Sent instead of a participant token by screens that only need to know which desks are taken. */
export const NO_PARTICIPANT = "00000000-0000-0000-0000-000000000000";

export type BlockId = (typeof BLOCKS)[number]["id"];
export type Occupant = { id: string; seat_id: string; student_name: string; student_class?: string | null; note: string; created_at: string; state?: string; origin?: string };
export type StatoPresenza = "presente" | "assente" | "attesa";
export const isPresente = (o: { state?: string }) => (o.state ?? "presente") === "presente";

/** Confronto tra classi senza badare a spazi e maiuscole: "3a lic" = "3A LIC". */
export const stessaClasse = (a: string, b: string) => a.replace(/\s+/g, "").toUpperCase() === b.replace(/\s+/g, "").toUpperCase();

/** Cognome e nome come vengono salvati: sempre MAIUSCOLO, senza spazi doppi. */
export const cleanStudentName = (name: string) => name.replace(/\s+/g, " ").trim().toUpperCase();

/** Le chiavi dei nomi dell'elenco di classe; null quando per la classe non è stato caricato nessun elenco (nessun controllo). */
export function rosterKeys(students: readonly AlunnoClasse[], className: string | null | undefined): Set<string> | null {
  const classe = alunniDellaClasse(students, className ?? "");
  return classe.length ? new Set(classe.map((a) => chiaveNome(`${a.last_name} ${a.first_name}`))) : null;
}
/** Fuori elenco: il nome non c'è nell'elenco della classe (accenti, maiuscole e ordine cognome/nome non contano). */
export const isUnlisted = (name: string, roster: ReadonlySet<string> | null | undefined) => !!roster && !roster.has(chiaveNome(name));
export const UNLISTED_LABEL = "Fuori elenco";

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
  if (seat.startsWith("X")) return "Senza banco";
  if (!isSeatId(seat)) return seat;
  const block = BLOCKS.find((b) => b.id === seat[0]);
  return `Fila ${seat[1]} · ${block?.label ?? ""} ${seat[2]}`;
}

/** The trainer-only line under a post-it: who sent it and from which desk. No record = the phone never registered at a desk. */
export const UNKNOWN_AUTHOR = "Non identificato";
export type PostAuthor = { real_author_name: string; seat_id: string };
export const authorLabel = (author: PostAuthor | undefined) =>
  author ? `${author.real_author_name} — ${seatLabel(author.seat_id)}` : UNKNOWN_AUTHOR;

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

/** What the trainer reads when adding a student to a desk is refused. */
export function trainerAddErrorMessage(message: string): string {
  if (message.includes("NAME_REQUIRED")) return "Manca cognome e nome.";
  if (message.includes("INVALID_NAME")) return "Cognome e nome sono troppo lunghi.";
  if (message.includes("INVALID_CLASS")) return "La classe è troppo lunga.";
  if (message.includes("LIMITE_35")) return "Il registro ha già 35 alunni.";
  if (message.includes("SEAT_TAKEN")) return "Questo banco è già occupato.";
  if (message.includes("INVALID_SEAT")) return "Questo banco non è disponibile.";
  if (message.includes("NOT_OWNER")) return "Solo chi ha creato la sessione può aggiungere alunni.";
  return "Alunno non aggiunto. Riprova.";
}

/** What the student reads when the claim is refused. */
export function claimErrorMessage(message: string): string {
  if (message.includes("NAME_REQUIRED")) return "Manca cognome e nome";
  if (message.includes("NOT_IN_ROSTER")) return "Il nome non risulta nell'elenco della classe.";
  if (message.includes("SEAT_TAKEN")) return "Questo banco è appena stato occupato: scegline un altro.";
  if (message.includes("ALREADY_SEATED")) return "Hai già registrato la tua presenza.";
  if (message.includes("INVALID_SEAT")) return "Questo banco non è disponibile: scegline un altro.";
  if (message.includes("ROOM_CLOSED")) return "Le presenze non sono aperte in questo momento.";
  return "Invio non riuscito. Riprova.";
}
