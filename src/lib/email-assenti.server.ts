/** Invio con Resend. La chiave resta sul server; può inviare solo il proprietario della sessione. */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { emailAssenti } from "./email-assenti";

const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function inviaEmailAssenti(request: Request) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return reply({ error: "Accedi nuovamente." }, 401);
  const parsed = emailAssenti.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Controlla indirizzo, oggetto e testo." }, 400);
  const { sessionId, to, subject, text } = parsed.data;

  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const resend = process.env["RESEND_API_KEY"];
  const from = process.env["RESEND_FROM_EMAIL"] || "team@corporateboostservice.eu";
  if (!url || !key || !resend) return reply({ error: "Invio non configurato: manca RESEND_API_KEY." }, 503);

  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: auth } },
  });
  const { data, error } = await client.auth.getClaims(auth.slice(7));
  if (error || !data?.claims.sub) return reply({ error: "Accedi nuovamente." }, 401);
  const { data: session } = await client.from("sessions").select("owner_id").eq("id", sessionId).maybeSingle();
  if (session?.owner_id !== data.claims.sub) return reply({ error: "Invio non consentito." }, 403);

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resend}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  if (res.ok) return reply({ ok: true });
  const dettaglio = (await res.json().catch(() => null)) as { message?: string } | null;
  return reply({ error: `Resend ha rifiutato l'invio${dettaglio?.message ? `: ${dettaglio.message}` : "."}` }, 502);
}
