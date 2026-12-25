/* ==========================================================================
 * Titolo:         inviti.test.ts
 * Revisione:      02
 * Data revisione: 25/12/2026
 * Percorso:       src/test/inviti.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): test di invito .ics, controlli del server e invio.
 *                 02: aggiornamento e annullamento.
 * ========================================================================== */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { costruisciIncontri, type SessioneAgenda } from "@/features/agenda/agenda";
import { creaInvito } from "@/features/agenda/calendario";
import { invitiSpediti, type RigaInvito } from "@/features/agenda/inviti/stato";
import { nuovoContatto, richiestaInviti } from "@/lib/email-inviti";
import { inviaInviti } from "@/lib/email-inviti.server";

const CORSO = "11111111-1111-4111-8111-111111111111";
const CONTATTO = "22222222-2222-4222-8222-222222222222";
const sessione = {
  id: CORSO,
  code: "SEGRET",
  class_name: "4C LI",
  course_code: "25-014",
  course_kind: "specifico",
  sitting: 1,
  planned_dates: ["2099-01-12", "2099-01-19"],
  planned_times: ["08:00-12:00", "08:00-12:00"],
  planned_rooms: ["Aula Magna", ""],
} as SessioneAgenda;

const salvati: unknown[] = [];
let registro: RigaInvito[] = [];
let sessioni: SessioneAgenda[] = [];
let utente: string | null = "u1";

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getClaims: async () => ({ data: utente ? { claims: { sub: utente } } : null }) },
    from: (tabella: string) => {
      const dati = () =>
        tabella === "sessions"
          ? sessioni
          : tabella === "attendance_seats"
            ? []
            : tabella === "invite_contacts"
              ? [{ name: 'Mario "M"', email: "mario@scuola.it" }]
              : registro;
      const q = {
        select: () => q,
        eq: () => q,
        or: () => q,
        in: () => q,
        overrideTypes: () => q,
        upsert: async (riga: unknown) => (salvati.push(riga), { error: null }),
        then: (ok: (x: unknown) => unknown) => ok({ data: dati(), error: null }),
      };
      return q;
    },
  }),
}));

const riga = (extra: Partial<RigaInvito> = {}): RigaInvito => ({
  course_id: CORSO,
  sitting: 1,
  email: "mario@scuola.it",
  sequence: 0,
  planned_date: "2099-01-12",
  planned_time: "08:00-12:00",
  room: "Aula Magna",
  ...extra,
});

const unite = (x: string) => x.replace(/\r\n /g, "");

describe("invito .ics", () => {
  const i = costruisciIncontri([sessione], [], "2026-12-25")[0]!;
  const x = unite(
    creaInvito(i, {
      organizzatore: "o@scuola.it",
      destinatario: { nome: "A\r\nB", email: "a@b.it" },
      sequenza: 2,
    }),
  );
  it("è una richiesta con un solo evento, sequenza e promemoria", () => {
    expect(x).toContain("METHOD:REQUEST");
    expect(x.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(x).toContain("SEQUENCE:2");
    expect(x).toContain("ORGANIZER:mailto:o@scuola.it");
    expect(x).toContain("TRIGGER:-P1D");
    expect(x).toContain('CN="A  B"');
  });
  it("non contiene il codice della sessione", () => expect(x).not.toContain("SEGRET"));
});

describe("controlli dei campi", () => {
  it("al massimo 10 destinatari", () => {
    const ids = Array<string>(11).fill(CONTATTO);
    const x = { azione: "invita", corsoId: CORSO, contattiIds: ids };
    expect(richiestaInviti.safeParse(x).success).toBe(false);
  });
  it("email in minuscolo", () =>
    expect(nuovoContatto.parse({ name: " Ada ", email: "Ada@X.it" })).toEqual({
      name: "Ada",
      email: "ada@x.it",
    }));
});

describe("invio dal server", () => {
  const richiesta = (auth = "Bearer t") =>
    new Request("http://x/api/email-inviti", {
      method: "POST",
      headers: { authorization: auth },
      body: JSON.stringify({ azione: "invita", corsoId: CORSO, contattiIds: [CONTATTO] }),
    });
  const invia = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
  beforeEach(() => {
    salvati.length = 0;
    registro = [];
    sessioni = [sessione];
    utente = "u1";
    invia.mockClear();
    vi.stubGlobal("fetch", invia);
    vi.stubEnv("SUPABASE_URL", "http://db");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "k");
    vi.stubEnv("RESEND_API_KEY", "r");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("senza accesso non spedisce", async () => {
    expect((await inviaInviti(richiesta(""), 0)).status).toBe(401);
    utente = null;
    expect((await inviaInviti(richiesta(), 0)).status).toBe(401);
    expect(invia).not.toHaveBeenCalled();
  });
  it("un'email per seduta, con allegato, e registro salvato", async () => {
    registro = [riga()];
    const r = await inviaInviti(richiesta(), 0);
    expect(await r.json()).toEqual({ inviati: 2, errori: [] });
    const corpo = JSON.parse(invia.mock.calls[0]![1].body as string);
    expect(corpo.to).toEqual(["mario@scuola.it"]);
    expect(corpo.reply_to).toBe("nichetti@liceoaselli.edu.it");
    expect(corpo.attachments[0].content_type).toContain("method=REQUEST");
    expect(atob(corpo.attachments[0].content)).toContain("SEQUENCE:1");
    expect(salvati).toMatchObject([
      { sitting: 1, sequence: 1 },
      { sitting: 2, sequence: 0 },
    ]);
  });
  it("un rifiuto di Resend viene riportato e non registrato", async () => {
    invia.mockImplementation(async () => new Response('{"message":"no"}', { status: 422 }));
    const r = (await (await inviaInviti(richiesta(), 0)).json()) as { errori: string[] };
    expect(r.errori).toHaveLength(2);
    expect(salvati).toHaveLength(0);
  });
});

describe("inviti da sistemare", () => {
  const stato = (r: RigaInvito, s: SessioneAgenda[] = [sessione]) =>
    invitiSpediti([r], costruisciIncontri(s, [], "2026-12-25"), "2026-12-25").map((v) => v.stato);
  it("uguale, cambiato, annullato, svolto", () => {
    expect(stato(riga())).toEqual(["ok"]);
    expect(stato(riga({ room: "Lab" }))).toEqual(["aggiornare"]);
    expect(stato(riga({ planned_time: "09:00-12:00" }))).toEqual(["aggiornare"]);
    expect(stato(riga({ planned_date: "" }))).toEqual([]);
    expect(stato(riga(), [{ ...sessione, held_date: "2026-12-01" }])).toEqual([]);
  });
  it("corso nel cestino, eliminato o senza data: da annullare, se l'invito è futuro", () => {
    expect(stato(riga(), [{ ...sessione, deleted_at: "2026-12-25" }])).toEqual(["annullare"]);
    expect(stato(riga(), [])).toEqual(["annullare"]);
    expect(stato(riga(), [{ ...sessione, planned_dates: null }])).toEqual(["annullare"]);
    expect(stato(riga({ planned_date: "2026-01-01" }), [])).toEqual([]);
  });
});

describe("aggiornamento e annullamento dal server", () => {
  const invia = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
  const chiedi = async (azione: string) => {
    const r = await inviaInviti(
      new Request("http://x", {
        method: "POST",
        headers: { authorization: "Bearer t" },
        body: JSON.stringify({ azione, corsoId: CORSO, seduta: 1 }),
      }),
      0,
    );
    return { status: r.status, corpo: (await r.json()) as { inviati?: number } };
  };
  const spedito = () => JSON.parse(invia.mock.calls[0]![1].body as string);
  beforeEach(() => {
    salvati.length = 0;
    utente = "u1";
    sessioni = [sessione];
    invia.mockClear();
    vi.stubGlobal("fetch", invia);
    vi.stubEnv("SUPABASE_URL", "http://db");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "k");
    vi.stubEnv("RESEND_API_KEY", "r");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("aggiorna con sequenza successiva e nuovi dati", async () => {
    registro = [riga({ sequence: 2, room: "Vecchia" })];
    expect((await chiedi("aggiorna")).corpo.inviati).toBe(1);
    expect(spedito().subject).toContain("Aggiornato");
    expect(atob(spedito().attachments[0].content)).toContain("SEQUENCE:3");
    expect(salvati).toMatchObject([{ sequence: 3, room: "Aula Magna" }]);
  });
  it("non aggiorna ciò che è già uguale", async () => {
    registro = [riga()];
    expect((await chiedi("aggiorna")).status).toBe(400);
    expect(invia).not.toHaveBeenCalled();
  });
  it("annulla con i dati spediti, anche se il corso è stato eliminato", async () => {
    registro = [riga({ planned_date: "2099-03-03" })];
    sessioni = [];
    expect((await chiedi("annulla")).corpo.inviati).toBe(1);
    const ics = atob(spedito().attachments[0].content);
    expect(ics).toContain("METHOD:CANCEL");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics).toContain("DTSTART:20990303T070000Z");
    expect(ics).not.toContain("VALARM");
    expect(salvati).toMatchObject([{ sequence: 1, planned_date: "" }]);
  });
});
