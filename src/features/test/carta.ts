/* File: carta.ts | Percorso: src/features/test/carta.ts | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: caricamenti e foto del test su carta, lato formatore. */
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Carico = {
  id: string;
  token: string;
  participant_token: string;
  student_name: string;
  kind: string;
  expires_at: string;
  status: "in_attesa" | "pronto" | "archiviato" | "annullato";
  pages_paths: string[];
  response_id: string | null;
};
// La tabella non è ancora nei tipi generati.
const tabella = () => (supabase as unknown as SupabaseClient).from("paper_test_uploads");
const file = () => supabase.storage.from("paper-tests");

/** Cancella i file e segna il caricamento come annullato. */
export async function annulla(c: Carico) {
  if (c.pages_paths.length) {
    const { error } = await file().remove(c.pages_paths);
    if (error) throw error;
  }
  const { error } = await tabella().update({ status: "annullato", pages_paths: [] }).eq("id", c.id);
  if (error) throw error;
}

/** Dopo un nuovo test confermato: via le foto dei test precedenti dello stesso alunno. */
export const superati = (tutti: readonly Carico[], nuovo: Carico) =>
  tutti.filter(
    (c) =>
      c.id !== nuovo.id &&
      c.participant_token === nuovo.participant_token &&
      c.kind === nuovo.kind &&
      c.pages_paths.length,
  );

/** Mai confermate: da cancellare un giorno dopo la scadenza del QR. */
export const daPulire = (c: Carico, ora = Date.now()) =>
  c.status !== "archiviato" &&
  c.pages_paths.length > 0 &&
  Date.parse(c.expires_at) < ora - 86_400_000;

export function useCarichi(sessionId: string) {
  return useQuery({
    queryKey: ["test-carta", sessionId],
    refetchInterval: 3000,
    retry: false,
    queryFn: async (): Promise<Carico[]> => {
      const { data, error } = await tabella()
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const righe = data as Carico[];
      await Promise.all(
        righe.filter((c) => daPulire(c)).map((c) => annulla(c).catch(() => undefined)),
      );
      return righe;
    },
  });
}

/** Riusa il QR ancora valido dello stesso alunno, altrimenti ne crea uno. */
export async function nuovoCarico(
  tutti: readonly Carico[],
  sessionId: string,
  participant_token: string,
  student_name: string,
  kind: string,
) {
  const valido = tutti.find(
    (c) =>
      c.participant_token === participant_token &&
      c.kind === kind &&
      c.status === "in_attesa" &&
      Date.parse(c.expires_at) > Date.now() + 60_000,
  );
  if (valido) return valido;
  const { data, error } = await tabella()
    .insert({ session_id: sessionId, participant_token, student_name, kind })
    .select("*")
    .single();
  if (error) throw error;
  return data as Carico;
}

export function useFoto(paths: readonly string[]) {
  return useQuery({
    queryKey: ["test-carta-foto", ...paths],
    enabled: paths.length > 0,
    staleTime: 600_000,
    queryFn: async () => {
      const { data, error } = await file().createSignedUrls([...paths], 3600);
      if (error) throw error;
      return data.map((d) => d.signedUrl);
    },
  });
}

/** Cancellando una sessione: il database toglie le righe, i file vanno tolti prima. */
export async function cancellaFotoSessione(sessionId: string) {
  const { data, error } = await tabella().select("pages_paths").eq("session_id", sessionId);
  if (error) return; // tabella non ancora installata
  const paths = (data as Pick<Carico, "pages_paths">[]).flatMap((c) => c.pages_paths);
  if (paths.length) await file().remove(paths);
}
