import { describe, expect, it } from "vitest";
import { buildSessionJson, matchRegistry, sessionJsonFileName, sessionJsonText, SESSION_JSON_FORMAT, SESSION_JSON_VERSION, type SessionJsonInput, type StudentRow } from "@/lib/session-json";
import { sessionFileName, type Post, type Session } from "@/lib/safeboard";

const session = {
  id: "s1", code: "VJUME5", title: "Sicurezza sul lavoro", class_name: "3C LI", course_code: "26_FGLB04_S13", school_year: "2026/2027",
  course_kind: "base", sitting: 1, first_session_id: null, owner_id: "OWNER-SEGRETO", locked: false, featured_post_id: null,
  created_at: "2026-12-17T08:45:00.000Z", timer_ends_at: null, timer_remaining_ms: null, allow_multiple_submissions: false,
  projector_speech_visible: true, require_signature: true, timer_duration_ms: null, deleted_at: null, carousel_seconds: 30,
  carousel_order: ["p2"], carousel_seen: [], carousel_step: 4, carousel_tick_at: null, carousel_auto_read: true, carousel_auto_time: false,
  carousel_rounds: 1, carousel_round_seen: [],
} as unknown as Session;

const post = (id: string, status: string, created: string, approved: string | null): Post => ({
  id, session_id: "s1", title: `T-${id}`, subtitle: `S-${id}`, description: `D-${id}`, color: "yellow", status, created_at: created,
  approved_at: approved, discussed: false, read_seconds: null,
});
const posts = [
  post("p3", "pending", "2026-12-17T09:03:00Z", null),
  post("p1", "approved", "2026-12-17T09:01:00Z", "2026-12-17T09:10:00Z"),
  post("p2", "approved", "2026-12-17T09:02:00Z", "2026-12-17T09:05:00Z"),
  post("p4", "rejected", "2026-12-17T09:04:00Z", null),
];
const alunno = (last: string, first: string, classe: string, cf: string, nascita: string | null = "2009-03-14", luogo: string | null = "Cremona", sesso: string | null = "M"): StudentRow => ({
  last_name: last, first_name: first, class_name: classe, school_year: "2026/2027", fiscal_code: cf, birth_date: nascita, birth_place: luogo, sex: sesso, school: "Liceo Aselli",
});
const anagrafica: StudentRow[] = [
  alunno("Rossi", "Mario", "3C LI", "RSSMRA09C14D150X"),
  alunno("Bianchi", "Anna", "3C LI", "BNCNNA09A41D150Q", "2009-01-01", "Crema", "F"),
  alunno("Verdi", "Luca", "3C LI", "VRDLCU09M10D150Z"), // assente: non deve finire nel file
  alunno("Rossi", "Mario", "3D LI", "RSSMRA08D20D150Y"), // omonimo di un'altra classe
];
const base: SessionJsonInput = {
  session, posts,
  signatures: [{ post_id: "p1", signer_name: "ROSSI MARIO" }],
  authors: [{ post_id: "p2", real_author_name: "BIANCHI ANNA", seat_id: "B3" }],
  seats: [
    { seat_id: "B3", student_name: "BIANCHI ANNA", student_class: "3C LI", note: null, created_at: "2026-12-17T08:50:00Z" },
    { seat_id: "A1", student_name: "ROSSI MARIO", student_class: "3C LI", note: "vicino alla porta", created_at: "2026-12-17T08:46:00Z" },
  ],
  room: { hidden_seats: ["C4"], published: true },
  students: anagrafica,
  exportedAt: new Date("2026-12-21T10:00:00Z"),
};

describe("salvataggio sessione in JSON", () => {
  it("dichiara formato, versione e data di esportazione", () => {
    const j = buildSessionJson(base);
    expect(j).toMatchObject({ format: SESSION_JSON_FORMAT, version: SESSION_JSON_VERSION, exported_at: "2026-12-21T10:00:00.000Z" });
  });
  it("salva i post-it di ogni stato in ordine di creazione, non solo gli approvati", () => {
    const j = buildSessionJson(base);
    expect(j.posts.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(j.posts.map((p) => p.status)).toEqual(["approved", "approved", "pending", "rejected"]);
    expect(j.counts).toMatchObject({ posts: 4, approved: 2, signatures: 1, seats: 2 });
  });
  it("il numero di pubblicazione è quello mostrato sulla bacheca (ordine di approvazione) e solo per gli approvati", () => {
    const n = Object.fromEntries(buildSessionJson(base).posts.map((p) => [p.id, p.publication_number]));
    expect(n).toEqual({ p1: 2, p2: 1, p3: null, p4: null });
  });
  it("abbina firma e autore reale al loro post-it", () => {
    const p = Object.fromEntries(buildSessionJson(base).posts.map((x) => [x.id, x]));
    expect(p["p1"]!.signature).toBe("ROSSI MARIO");
    expect(p["p1"]!.real_author).toBeNull();
    expect(p["p2"]!.real_author).toEqual({ name: "BIANCHI ANNA", seat_id: "B3" });
    expect(p["p3"]!.signature).toBeNull();
  });
  it("le presenze sono in ordine di arrivo e portano la mappa aula", () => {
    const a = buildSessionJson(base).attendance;
    expect(a.seats.map((s) => s.seat_id)).toEqual(["A1", "B3"]);
    expect(a).toMatchObject({ room_published: true, hidden_seats: ["C4"] });
    expect(a.seats[0]).toMatchObject({ student_name: "ROSSI MARIO", student_class: "3C LI", note: "vicino alla porta", arrived_at: "2026-12-17T08:46:00Z" });
  });
  it("non salva dati interni: token dei telefoni, proprietario, stato del carosello, timer, id delle schede", () => {
    const sporco = { ...base, seats: base.seats.map((s) => ({ ...s, participant_token: "TOKEN-TELEFONO", id: "ID-INTERNO" })) } as SessionJsonInput;
    const testo = sessionJsonText(sporco);
    for (const vietato of ["TOKEN-TELEFONO", "ID-INTERNO", "OWNER-SEGRETO", "owner_id", "participant_token", "carousel", "timer", "owner"]) {
      expect(testo).not.toContain(vietato);
    }
  });
  it("segnala quando il file contiene nomi e dati personali di alunni", () => {
    const j = buildSessionJson(base);
    expect(j.contains_student_names).toBe(true);
    expect(j.contains_personal_data).toBe(true);
    const senza = buildSessionJson({ ...base, signatures: [], authors: [], seats: [], students: [] });
    expect(senza.contains_student_names).toBe(false);
    expect(senza.contains_personal_data).toBe(false);
  });
  it("una sessione vuota produce comunque un JSON valido", () => {
    const j = JSON.parse(sessionJsonText({ ...base, posts: [], signatures: [], authors: [], seats: [], room: null }));
    expect(j.posts).toEqual([]);
    expect(j.attendance).toEqual({ room_published: false, hidden_seats: [], seats: [] });
    expect(j.registry).toMatchObject({ seats_matched: 0, seats_not_matched: 0 });
    expect(j.counts).toEqual({ posts: 0, approved: 0, signatures: 0, seats: 0 });
  });
  it("il testo è JSON valido e conserva gli accenti", () => {
    const testo = sessionJsonText({ ...base, posts: [{ ...posts[1]!, title: "Perché è già così" }] });
    expect(JSON.parse(testo).posts[0].title).toBe("Perché è già così");
  });
  it("il nome del file è quello di sempre, ma con estensione .json", () => {
    const nome = sessionJsonFileName(session);
    expect(nome).toBe(`${sessionFileName(session.code, session.title, new Date(session.created_at))}.json`);
    expect(nome.endsWith(".json")).toBe(true);
    expect(nome.startsWith("VJUME5_Sicurezza-sul-l")).toBe(true);
  });
});

describe("dati per l'attestato: abbinamento all'anagrafica", () => {
  it("ogni presente abbinato porta codice fiscale, luogo e data di nascita, sesso, classe e scuola", () => {
    const seats = buildSessionJson(base).attendance.seats;
    const rossi = seats.find((s) => s.seat_id === "A1")!.registry;
    expect(rossi).toEqual({
      status: "matched",
      student: { last_name: "Rossi", first_name: "Mario", class_name: "3C LI", school_year: "2026/2027", fiscal_code: "RSSMRA09C14D150X", birth_date: "2009-03-14", birth_place: "Cremona", sex: "M", school: "Liceo Aselli" },
    });
    const bianchi = seats.find((s) => s.seat_id === "B3")!.registry;
    expect(bianchi).toMatchObject({ status: "matched", student: { fiscal_code: "BNCNNA09A41D150Q", birth_place: "Crema", sex: "F" } });
  });
  it("riepiloga quanti presenti sono stati abbinati", () => {
    expect(buildSessionJson(base).registry).toEqual({ school_year: "2026/2027", students_loaded: 4, seats_matched: 2, seats_not_matched: 0 });
  });
  it("i dati degli assenti e degli alunni di altre classi NON finiscono nel file", () => {
    const testo = sessionJsonText(base);
    expect(testo).not.toContain("VRDLCU09M10D150Z"); // Verdi Luca, in classe ma assente
    expect(testo).not.toContain("RSSMRA08D20D150Y"); // Rossi Mario della 3D
  });
  it("ordine di nome e cognome, maiuscole e accenti non contano", () => {
    const a = [alunno("D'Ángelo", "Giulia María", "3C LI", "DNGGLM09A41D150K")];
    expect(matchRegistry("giulia maria d angelo", "3c li", null, a).status).toBe("matched");
    expect(matchRegistry("D'ANGELO GIULIA MARIA", "3CLI", null, a).status).toBe("matched");
  });
  it("limite noto (lo stesso del Registro): un apostrofo scritto «attaccato» non si abbina e il file lo segnala come non trovato", () => {
    const a = [alunno("D'Angelo", "Giulia", "3C LI", "DNGGLI09A41D150K")];
    expect(matchRegistry("Dangelo Giulia", "3C LI", null, a)).toEqual({ status: "not_found" });
  });
  it("con due omonimi sceglie quello della classe scritta dall'alunno", () => {
    const m = matchRegistry("Mario Rossi", "3D LI", "3C LI", anagrafica);
    expect(m).toMatchObject({ status: "matched", student: { fiscal_code: "RSSMRA08D20D150Y" } });
  });
  it("senza classe sul banco usa la classe del corso", () => {
    expect(matchRegistry("Rossi Mario", null, "3C LI", anagrafica)).toMatchObject({ status: "matched", student: { class_name: "3C LI" } });
  });
  it("se la classe non coincide non attacca dati personali e dice dove l'ha trovato", () => {
    const m = matchRegistry("Verdi Luca", "3A LI", null, anagrafica);
    expect(m).toEqual({ status: "class_mismatch", found_in_classes: ["3C LI"] });
    expect(JSON.stringify(m)).not.toContain("VRDLCU");
  });
  it("omonimi nella stessa classe: nel dubbio nessun dato personale", () => {
    const doppi = [alunno("Neri", "Paolo", "3C LI", "NREPLA09A01D150A"), alunno("Neri", "Paolo", "3C LI", "NREPLA09A01D150B")];
    expect(matchRegistry("Paolo Neri", "3C LI", null, doppi)).toEqual({ status: "ambiguous" });
  });
  it("un presente non in anagrafica resta nell'elenco, segnato come non trovato", () => {
    const j = buildSessionJson({ ...base, seats: [...base.seats, { seat_id: "D2", student_name: "OSPITE ESTERNO", student_class: null, note: null, created_at: "2026-12-17T09:00:00Z" }] });
    expect(j.attendance.seats.find((s) => s.seat_id === "D2")!.registry).toEqual({ status: "not_found" });
    expect(j.registry).toMatchObject({ seats_matched: 2, seats_not_matched: 1 });
  });
  it("senza anagrafica caricata tutti i presenti risultano non trovati e il file lo dice", () => {
    const j = buildSessionJson({ ...base, students: [] });
    expect(j.registry).toMatchObject({ students_loaded: 0, seats_matched: 0, seats_not_matched: 2 });
    expect(j.contains_personal_data).toBe(false);
  });
});

