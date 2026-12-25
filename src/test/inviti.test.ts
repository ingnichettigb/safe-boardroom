/* ==========================================================================
 * Titolo:         inviti.test.ts
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/test/inviti.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): test di invito .ics, controlli del server e invio.
 * ========================================================================== */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { costruisciIncontri, type SessioneAgenda } from "@/features/agenda/agenda";
import { creaInvito } from "@/features/agenda/calendario";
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
let registro: { sitting: number; email: string; sequence: number }[] = [];
let utente: string | null = "u1";

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getClaims: async () => ({ data: utente ? { claims: { sub: utente } } : null }) },
    from: (tabella: string) => {
      const dati = () =>
        tabella === "sessions"
          ? [sessione]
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
    expect(richiestaInviti.safeParse({ corsoId: CORSO, contattiIds: ids }).success).toBe(false);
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
      body: JSON.stringify({ corsoId: CORSO, contattiIds: [CONTATTO] }),
    });
  const invia = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
  beforeEach(() => {
    salvati.length = 0;
    registro = [];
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
    registro = [{ sitting: 1, email: "mario@scuola.it", sequence: 0 }];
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
