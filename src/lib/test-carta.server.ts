/* File: test-carta.server.ts | Percorso: src/lib/test-carta.server.ts | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: controllo del codice temporaneo e salvataggio delle foto. */
import { z } from "zod";
import { controllaFoto, MAX_PAGINE, MAX_BYTE } from "./test-carta";

const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const scaduto = () =>
  reply({ error: "QR scaduto o già usato: chiedine uno nuovo al formatore." }, 410);

async function cerca(token: unknown) {
  const id = z.string().uuid().safeParse(token);
  if (!id.success) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // La tabella non è ancora nei tipi generati.
  const admin = supabaseAdmin as any;
  const { data } = await admin
    .from("paper_test_uploads")
    .select("id, session_id, student_name")
    .eq("token", id.data)
    .eq("status", "in_attesa")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return data
    ? { admin, riga: data as { id: string; session_id: string; student_name: string } }
    : null;
}

export async function stato(request: Request): Promise<Response> {
  const t = await cerca(new URL(request.url).searchParams.get("token"));
  return t ? reply({ nome: t.riga.student_name }) : scaduto();
}

export async function ricevi(request: Request): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_PAGINE * MAX_BYTE + 10_000)
    return reply({ error: "Foto troppo grandi" }, 413);
  const form = await request.formData().catch(() => null);
  const t = form && (await cerca(form.get("token")));
  if (!form || !t) return scaduto();
  const foto = form.getAll("foto").filter((f): f is File => typeof f !== "string");
  const errore = controllaFoto(foto);
  if (errore) return reply({ error: errore }, 400);
  const bucket = t.admin.storage.from("paper-tests");
  const paths: string[] = [];
  const giro = crypto.randomUUID();
  for (const [i, f] of foto.entries()) {
    const path = `${t.riga.session_id}/${t.riga.id}/${giro}-${i + 1}.jpg`;
    const { error } = await bucket.upload(path, f, { contentType: "image/jpeg" });
    if (error) {
      if (paths.length) await bucket.remove(paths);
      return reply({ error: "Invio non riuscito: riprova." }, 500);
    }
    paths.push(path);
  }
  const { data } = await t.admin
    .from("paper_test_uploads")
    .update({ status: "pronto", pages_paths: paths })
    .eq("id", t.riga.id)
    .eq("status", "in_attesa")
    .select("id");
  if (!data?.length) {
    await bucket.remove(paths);
    return scaduto();
  }
  return reply({ ok: true });
}
