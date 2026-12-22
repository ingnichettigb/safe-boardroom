/**
 * File:        session-json.ts
 * Percorso:    src/lib/session-json.ts
 * Ultima mod.: 22/12/2026
 * Scopo:       Salvataggio di una sessione in JSON (al posto del riepilogo HTML): dati della sessione, post-it di ogni stato,
 *              firme, autori reali, presenze, mappa aula e, per ogni presente, i dati dell'anagrafica utili all'attestato
 *              (codice fiscale, luogo e data di nascita, sesso, classe). Logica pura e testabile; lo scarico è in downloadSessionJson.
 */
import { chiaveClasse, chiaveNome } from "@/features/alunni/anagrafica";
import { numberedApprovedPosts, sessionFileName, type Post, type Session } from "@/lib/safeboard";

import { ordinaSchede, type Scheda } from "@/features/gradimento/domande";

export const SESSION_JSON_FORMAT = "safeboard-session";
export const SESSION_JSON_VERSION = 2;

export type SignatureRow = { post_id: string; signer_name: string };
export type AuthorRow = { post_id: string; real_author_name: string | null; seat_id: string | null };
export type SeatRow = { seat_id: string; student_name: string | null; student_class: string | null; note: string | null; created_at: string };
export type RoomRow = { hidden_seats: readonly string[] | null; published: boolean | null };
/** Scheda dell'anagrafica alunni (tabella students), solo i campi che servono all'attestato. */
export type StudentRow = {
  last_name: string; first_name: string; class_name: string; school_year: string; fiscal_code: string;
  birth_date: string | null; birth_place: string | null; sex: string | null; school: string | null;
};
export type RegistryMatch =
  | { status: "matched"; student: StudentRow }
  | { status: "not_found" }
  | { status: "ambiguous" }
  | { status: "class_mismatch"; found_in_classes: string[] };

/**
 * Abbina un presente alla sua scheda in anagrafica con le regole del Registro: nome e cognome in qualunque ordine,
 * senza accenti né maiuscole; classe scritta dall'alunno (o, se manca, quella del corso) senza distinguere gli spazi.
 * I dati personali si attaccano solo se l'abbinamento è certo: nel dubbio restano fuori e lo stato lo dice.
 */
export function matchRegistry(name: string | null, seatClass: string | null, courseClass: string | null, students: readonly StudentRow[]): RegistryMatch {
  const key = chiaveNome(name ?? "");
  if (!key) return { status: "not_found" };
  const sameName = students.filter((st) => chiaveNome(`${st.last_name} ${st.first_name}`) === key);
  if (sameName.length === 0) return { status: "not_found" };
  const classKey = chiaveClasse(seatClass ?? courseClass ?? "");
  const pool = classKey ? sameName.filter((st) => chiaveClasse(st.class_name) === classKey) : sameName;
  if (pool.length === 1) return { status: "matched", student: { ...pool[0]! } };
  if (pool.length > 1) return { status: "ambiguous" };
  return { status: "class_mismatch", found_in_classes: [...new Set(sameName.map((st) => st.class_name))] };
}

export type SessionJsonInput = {
  session: Session;
  posts: readonly Post[];
  signatures: readonly SignatureRow[];
  authors: readonly AuthorRow[];
  seats: readonly SeatRow[];
  room: RoomRow | null;
  /** Anagrafica dell'anno scolastico della sessione (anche tutta la scuola: si salvano solo i presenti abbinati). */
  students?: readonly StudentRow[];
  exportedAt?: Date;
  /** Schede di gradimento: entrano senza nome, codice del telefono né orario. */
  satisfaction?: readonly Scheda[];
};

const byCreated = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at);

/**
 * Solo i campi utili a conservare la lezione. Restano fuori di proposito: id del proprietario, token dei telefoni
 * (participant_token), stato interno di carosello e timer, audio della lettura. Dall'anagrafica entrano soltanto
 * le schede dei PRESENTI abbinati (per l'attestato): gli altri alunni della classe o della scuola non vengono salvati.
 */
export function buildSessionJson(i: SessionJsonInput) {
  const s = i.session;
  const numbers = new Map(numberedApprovedPosts(i.posts).map((p) => [p.id, p.publication_number]));
  const signer = new Map(i.signatures.map((x) => [x.post_id, x.signer_name]));
  const author = new Map(i.authors.map((x) => [x.post_id, x]));
  const seats = [...i.seats].sort(byCreated).map((x) => ({
    seat_id: x.seat_id,
    student_name: x.student_name,
    student_class: x.student_class,
    note: x.note,
    arrived_at: x.created_at,
    registry: matchRegistry(x.student_name, x.student_class, s.class_name, i.students ?? []),
  }));
  const matched = seats.filter((x) => x.registry.status === "matched").length;
  const posts = [...i.posts].sort(byCreated).map((p) => ({
    id: p.id,
    status: p.status,
    publication_number: numbers.get(p.id) ?? null,
    title: p.title,
    subtitle: p.subtitle,
    description: p.description,
    color: p.color,
    created_at: p.created_at,
    approved_at: p.approved_at,
    discussed: p.discussed,
    read_seconds: p.read_seconds,
    signature: signer.get(p.id) ?? null,
    real_author: author.has(p.id) ? { name: author.get(p.id)!.real_author_name, seat_id: author.get(p.id)!.seat_id } : null,
  }));
  return {
    format: SESSION_JSON_FORMAT,
    version: SESSION_JSON_VERSION,
    exported_at: (i.exportedAt ?? new Date()).toISOString(),
    // Il file contiene nomi di alunni (firme, autori, presenze) e, se abbinati, codice fiscale e dati di nascita: dati personali di minori.
    contains_student_names: i.signatures.length + i.authors.length + i.seats.length > 0,
    contains_personal_data: matched > 0,
    session: {
      id: s.id,
      code: s.code,
      title: s.title,
      class_name: s.class_name,
      course_code: s.course_code,
      school_year: s.school_year ?? null,
      course_kind: s.course_kind ?? null,
      sitting: s.sitting ?? 1,
      first_session_id: s.first_session_id ?? null,
      created_at: s.created_at,
      locked: s.locked,
      require_signature: s.require_signature,
      allow_multiple_submissions: s.allow_multiple_submissions,
    },
    counts: {
      posts: posts.length,
      approved: numbers.size,
      signatures: i.signatures.length,
      seats: i.seats.length,
    },
    posts,
    satisfaction: ordinaSchede(i.satisfaction ?? []).map((x, k) => ({ sheet: k + 1, answers: x.answers, reasons: x.reasons, questions_answer: x.questions_answer })),
    registry: {
      school_year: s.school_year ?? null,
      students_loaded: (i.students ?? []).length,
      seats_matched: matched,
      seats_not_matched: seats.length - matched,
    },
    attendance: {
      room_published: i.room?.published ?? false,
      hidden_seats: [...(i.room?.hidden_seats ?? [])],
      seats,
    },
  };
}

export const sessionJsonText = (i: SessionJsonInput): string => JSON.stringify(buildSessionJson(i), null, 2);

export const sessionJsonFileName = (s: Pick<Session, "code" | "title" | "created_at">): string =>
  `${sessionFileName(s.code, s.title, new Date(s.created_at))}.json`;

export function downloadSessionJson(i: SessionJsonInput) {
  const url = URL.createObjectURL(new Blob([sessionJsonText(i)], { type: "application/json;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = sessionJsonFileName(i.session);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
