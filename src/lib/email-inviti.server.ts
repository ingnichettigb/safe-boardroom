/* ==========================================================================
 * Titolo:         email-inviti.server.ts
 * Revisione:      02
 * Data revisione: 25/12/2026
 * Percorso:       src/lib/email-inviti.server.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): invio con Resend, un messaggio per seduta e destinatario.
 *                 02: aggiornamento e annullamento ai destinatari già invitati.
 * ========================================================================== */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  costruisciIncontri,
  giornoRoma,
  type Incontro,
  type SessioneAgenda,
} from "@/features/agenda/agenda";
import { creaInvito, titoloEvento } from "@/features/agenda/calendario";
import { invitiSpediti, orarioInvito, type RigaInvito } from "@/features/agenda/inviti/stato";
import { dataIt } from "@/features/date-previste/testo/testo";
import { ORGANIZZATORE, richiestaInviti } from "./email-inviti";

const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Resend limita gli invii al secondo. */
const PAUSA_MS = 600;
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

const base64 = (testo: string) =>
  btoa(Array.from(new TextEncoder().encode(testo), (b) => String.fromCharCode(b)).join(""));

const TESTI = {
  invita: {
    oggetto: "Invito",
    azione: "Apri l'invito allegato e scegli «Accetta» per aggiungerlo al tuo calendario.",
  },
  aggiorna: {
    oggetto: "Aggiornato",
    azione: "L'appuntamento è cambiato: apri l'invito allegato e scegli «Accetta».",
  },
  annulla: {
    oggetto: "Annullato",
    azione: "L'appuntamento è annullato: apri l'allegato per toglierlo dal calendario.",
  },
} as const;
type Azione = keyof typeof TESTI;

function corpo(i: Incontro, azione: Azione) {
  const dati = [
    titoloEvento(i),
    `Data: ${dataIt(i.data)}`,
    i.dalle && i.alle ? `Orario: ${i.dalle}-${i.alle}` : "Orario: da definire",
    i.aula ? `Aula: ${i.aula}` : "",
    i.riferimento.course_code ? `Codice corso: ${i.riferimento.course_code}` : "",
  ].filter(Boolean);
  return [...dati, "", TESTI[azione].azione].join("\n");
}

/** L'appuntamento da annullare è quello spedito, anche se corso o seduta non ci sono più. */
function incontroSpedito(
  r: RigaInvito,
  attuale: Incontro | null,
  sessioni: readonly SessioneAgenda[],
): Incontro {
  const [dalle = "", alle = ""] = r.planned_time.split("-");
  const riferimento =
    attuale?.riferimento ??
    sessioni.find((s) => (s.sitting ?? 1) === r.sitting) ??
    sessioni[0] ??
    ({ title: "Corso", class_name: null, course_code: null } as SessioneAgenda);
  return {
    corsoId: r.course_id,
    seduta: r.sitting,
    riferimento,
    data: r.planned_date,
    dalle,
    alle,
    aula: r.room,
  } as Incontro;
}

type Messaggio = {
  incontro: Incontro;
  email: string;
  nome: string;
  sequenza: number;
};

export async function inviaInviti(request: Request, attesa = PAUSA_MS) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return reply({ error: "Accedi nuovamente." }, 401);
  const parsed = richiestaInviti.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Scegli da 1 a 10 destinatari." }, 400);
  const richiesta = parsed.data;
  const { corsoId, azione } = richiesta;

  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const resend = process.env["RESEND_API_KEY"];
  const from = process.env["RESEND_FROM_EMAIL"] || "team@corporateboostservice.eu";
  const organizzatore = process.env["INVITI_ORGANIZZATORE"] || ORGANIZZATORE;
  if (!url || !key || !resend)
    return reply({ error: "Invio non configurato: manca RESEND_API_KEY." }, 503);

  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: auth } },
  });
  const { data: claims, error: authError } = await client.auth.getClaims(auth.slice(7));
  const userId = claims?.claims.sub;
  if (authError || !userId) return reply({ error: "Accedi nuovamente." }, 401);

  const sessioni = await client
    .from("sessions")
    .select("*")
    .eq("owner_id", userId)
    .or(`id.eq.${corsoId},first_session_id.eq.${corsoId}`)
    .overrideTypes<SessioneAgenda[], { merge: false }>();
  if (sessioni.error) return reply({ error: "Corso non letto: riprova." }, 502);

  // Le presenze servono a riconoscere gli incontri già svolti.
  const presenze = await client
    .from("attendance_seats")
    .select("session_id, created_at")
    .in(
      "session_id",
      sessioni.data.map((s) => s.id),
    )
    .eq("state", "presente");
  if (presenze.error) return reply({ error: "Presenze non lette: riprova." }, 502);

  const registro = await client
    .from("invite_log")
    .select("course_id, sitting, email, sequence, planned_date, planned_time, room")
    .eq("course_id", corsoId);
  if (registro.error) return reply({ error: "Inviti non configurati: esegui inviti.sql." }, 503);

  const oggi = giornoRoma(new Date());
  const incontri = costruisciIncontri(sessioni.data, presenze.data, oggi).filter(
    (i) => i.corsoId === corsoId,
  );
  const messaggi: Messaggio[] = [];

  if (richiesta.azione === "invita") {
    const contatti = await client
      .from("invite_contacts")
      .select("name, email")
      .in("id", richiesta.contattiIds);
    if (contatti.error) return reply({ error: "Inviti non configurati: esegui inviti.sql." }, 503);
    if (!contatti.data.length) return reply({ error: "Destinatari non trovati." }, 400);
    // Solo gli incontri futuri con una data: quelli svolti o nel cestino non si invitano.
    for (const i of incontri.filter((x) => x.gruppo === "prossimi" && x.stato !== "cestino")) {
      for (const c of contatti.data) {
        const prima = registro.data.find((r) => r.sitting === i.seduta && r.email === c.email);
        const sequenza = prima ? prima.sequence + 1 : 0;
        messaggi.push({ incontro: i, email: c.email, nome: c.name, sequenza });
      }
    }
    if (!messaggi.length) return reply({ error: "Nessun incontro futuro da inviare." }, 400);
  } else {
    // Destinatari: chi ha già ricevuto l'invito, anche se poi è stato tolto dalla rubrica.
    const voce = invitiSpediti(registro.data, incontri, oggi).find(
      (v) => v.seduta === richiesta.seduta,
    );
    if (!voce || (azione === "aggiorna" && voce.stato !== "aggiornare"))
      return reply({ error: "Non c'è nulla da spedire per questa seduta." }, 400);
    const contatti = await client.from("invite_contacts").select("name, email");
    const nomi = new Map((contatti.data ?? []).map((c) => [c.email, c.name]));
    // L'annullamento va a tutti, anche a chi è rimasto a una data precedente.
    const righe =
      azione === "annulla"
        ? registro.data.filter((r) => r.sitting === richiesta.seduta && r.planned_date)
        : voce.righe;
    for (const r of righe) {
      messaggi.push({
        incontro:
          azione === "annulla" ? incontroSpedito(r, voce.incontro, sessioni.data) : voce.incontro!,
        email: r.email,
        nome: nomi.get(r.email) ?? r.email,
        sequenza: r.sequence + 1,
      });
    }
  }

  let inviati = 0;
  const errori: string[] = [];
  for (const [k, m] of messaggi.entries()) {
    const i = m.incontro;
    const annulla = azione === "annulla";
    const invito = creaInvito(i, {
      organizzatore,
      destinatario: { nome: m.nome, email: m.email },
      sequenza: m.sequenza,
      annulla,
    });
    if (k) await pausa(attesa);
    const spedisci = () =>
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resend}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `SafeBoard <${from}>`,
          to: [m.email],
          reply_to: organizzatore,
          subject: `${TESTI[azione].oggetto}: ${titoloEvento(i)} - ${dataIt(i.data)}`,
          text: corpo(i, azione),
          attachments: [
            {
              filename: "invito.ics",
              content: base64(invito),
              content_type: `text/calendar; charset=utf-8; method=${annulla ? "CANCEL" : "REQUEST"}`,
            },
          ],
        }),
      }).catch(() => null);
    let res = await spedisci();
    if (res?.status === 429) {
      await pausa(attesa * 2);
      res = await spedisci();
    }
    if (!res?.ok) {
      const d = (await res?.json().catch(() => null)) as { message?: string } | null | undefined;
      errori.push(`${m.email}, ${dataIt(i.data)}: ${d?.message ?? "invio non riuscito"}`);
      continue;
    }
    inviati++;
    const salvato = await client.from("invite_log").upsert({
      owner_id: userId,
      course_id: corsoId,
      sitting: i.seduta,
      email: m.email,
      sequence: m.sequenza,
      // Data vuota = annullato.
      planned_date: annulla ? "" : i.data,
      planned_time: annulla ? "" : orarioInvito(i),
      room: annulla ? "" : i.aula,
      sent_at: new Date().toISOString(),
    });
    if (salvato.error) errori.push(`${m.email}: spedito, ma non registrato`);
  }
  return reply({ inviati, errori });
}
