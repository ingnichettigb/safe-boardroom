/* ==========================================================================
 * Titolo:         email-inviti.server.ts
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/lib/email-inviti.server.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): invio con Resend, un messaggio per seduta e destinatario.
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
import { dataIt } from "@/features/date-previste/testo/testo";
import { ORGANIZZATORE, richiestaInviti } from "./email-inviti";

const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Resend limita gli invii al secondo. */
const PAUSA_MS = 600;
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

const base64 = (testo: string) =>
  btoa(Array.from(new TextEncoder().encode(testo), (b) => String.fromCharCode(b)).join(""));

function corpo(i: Incontro) {
  return [
    titoloEvento(i),
    `Data: ${dataIt(i.data)}`,
    i.dalle && i.alle ? `Orario: ${i.dalle}-${i.alle}` : "Orario: da definire",
    i.aula ? `Aula: ${i.aula}` : "",
    i.riferimento.course_code ? `Codice corso: ${i.riferimento.course_code}` : "",
    "",
    "Apri l'invito allegato e scegli «Accetta» per aggiungerlo al tuo calendario.",
  ]
    .filter((x, k) => x || k === 5)
    .join("\n");
}

export async function inviaInviti(request: Request, attesa = PAUSA_MS) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return reply({ error: "Accedi nuovamente." }, 401);
  const parsed = richiestaInviti.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Scegli da 1 a 10 destinatari." }, 400);
  const { corsoId, contattiIds } = parsed.data;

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
  // Solo gli incontri futuri con una data: quelli svolti o nel cestino non si invitano.
  const oggi = giornoRoma(new Date());
  const incontri = costruisciIncontri(sessioni.data, [], oggi).filter(
    (i) => i.corsoId === corsoId && i.gruppo === "prossimi" && i.stato !== "cestino",
  );
  if (!incontri.length) return reply({ error: "Nessun incontro futuro da inviare." }, 400);

  const contatti = await client.from("invite_contacts").select("name, email").in("id", contattiIds);
  const registro = await client
    .from("invite_log")
    .select("sitting, email, sequence")
    .eq("course_id", corsoId);
  if (contatti.error || registro.error)
    return reply({ error: "Inviti non configurati: esegui inviti.sql." }, 503);
  if (!contatti.data.length) return reply({ error: "Destinatari non trovati." }, 400);

  let inviati = 0;
  const errori: string[] = [];
  let primo = true;
  for (const i of incontri) {
    for (const c of contatti.data) {
      const prima = registro.data.find((r) => r.sitting === i.seduta && r.email === c.email);
      const sequenza = prima ? prima.sequence + 1 : 0;
      const invito = creaInvito(i, {
        organizzatore,
        destinatario: { nome: c.name, email: c.email },
        sequenza,
      });
      if (!primo) await pausa(attesa);
      primo = false;
      const spedisci = () =>
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resend}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: `SafeBoard <${from}>`,
            to: [c.email],
            reply_to: organizzatore,
            subject: `Invito: ${titoloEvento(i)} - ${dataIt(i.data)}`,
            text: corpo(i),
            attachments: [
              {
                filename: "invito.ics",
                content: base64(invito),
                content_type: "text/calendar; charset=utf-8; method=REQUEST",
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
        errori.push(`${c.email}, ${dataIt(i.data)}: ${d?.message ?? "invio non riuscito"}`);
        continue;
      }
      inviati++;
      const salvato = await client.from("invite_log").upsert({
        owner_id: userId,
        course_id: corsoId,
        sitting: i.seduta,
        email: c.email,
        sequence: sequenza,
        planned_date: i.data,
        planned_time: i.dalle && i.alle ? `${i.dalle}-${i.alle}` : "",
        room: i.aula,
        sent_at: new Date().toISOString(),
      });
      if (salvato.error) errori.push(`${c.email}: spedito, ma non registrato`);
    }
  }
  return reply({ inviati, errori });
}
