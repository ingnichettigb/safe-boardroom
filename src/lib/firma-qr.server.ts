/* ==========================================================================
 * Titolo:         firma-qr.server.ts
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/lib/firma-qr.server.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Controllo del codice monouso e salvataggio della firma dal telefono.
 * ========================================================================== */
import { z } from "zod";
import { firmaValida, improntaCodice, MAX_CARATTERI_FIRMA } from "@/features/firma/stato";

const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const scaduto = () =>
  reply({ error: "QR scaduto o già usato: creane uno nuovo dal computer." }, 410);
const codiceValido = z.string().uuid();

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Le tabelle della firma non sono nei tipi generati.
  return supabaseAdmin as any;
}

export async function stato(request: Request): Promise<Response> {
  const token = codiceValido.safeParse(new URL(request.url).searchParams.get("token"));
  if (!token.success) return scaduto();
  const db = await admin();
  const { data: sfida } = await db
    .from("signature_challenges")
    .select("session_id, owner_id")
    .eq("token_hash", await improntaCodice(token.data))
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (!sfida) return scaduto();
  const { data: sessione } = await db
    .from("sessions")
    .select("class_name, course_code")
    .eq("id", sfida.session_id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!sessione) return scaduto();
  const { data: salvata } = await db
    .from("trainer_signature_default")
    .select("owner_id")
    .eq("owner_id", sfida.owner_id)
    .maybeSingle();
  // Solo classe e codice del corso: nessun dato degli alunni.
  const corso = [sessione.class_name, sessione.course_code].filter(Boolean).join(" · ");
  return reply({ corso, haPredefinita: !!salvata });
}

const corpo = z.object({
  token: codiceValido,
  signatureData: z.string().max(MAX_CARATTERI_FIRMA),
  saveAsDefault: z.boolean(),
});

export async function ricevi(request: Request): Promise<Response> {
  const limite = MAX_CARATTERI_FIRMA + 1000;
  if (Number(request.headers.get("content-length") ?? 0) > limite)
    return reply({ error: "Firma troppo grande." }, 413);
  const testo = await request.text();
  if (testo.length > limite) return reply({ error: "Firma troppo grande." }, 413);
  let dati: z.infer<typeof corpo>;
  try {
    dati = corpo.parse(JSON.parse(testo));
  } catch {
    return reply({ error: "Richiesta non valida." }, 400);
  }
  if (!firmaValida(dati.signatureData)) return reply({ error: "Firma non leggibile." }, 400);
  // Consumo del codice e salvataggio stanno nella stessa operazione del database.
  const { data, error } = await (
    await admin()
  ).rpc("firma_qr_consuma", {
    _hash: await improntaCodice(dati.token),
    _data: dati.signatureData,
    _predefinita: dati.saveAsDefault,
  });
  if (error) return reply({ error: "Invio non riuscito: riprova." }, 500);
  return data ? reply({ ok: true }) : scaduto();
}
