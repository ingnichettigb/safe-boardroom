/**
 * File:        dati.ts
 * Percorso:    src/features/alunni/dati.ts
 * Ultima mod.: 20/12/2026
 * Scopo:       Lettura e cancellazione dell'anagrafica alunni nel database (tabella students, riservata al proprietario).
 */
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { leggiTutti } from "./lettura/leggiTutti";
import type { Tables } from "@/integrations/supabase/types";

export type Alunno = Tables<"students">;


/** Tutti gli anni scolastici presenti nell'anagrafica, dal più recente. */
export function useAnni(userId: string) {
  return useQuery({
    queryKey: ["alunni-anni", userId],
    queryFn: async () => [...new Set((await leggiTutti()).map((r) => r.school_year))].sort().reverse(),
  });
}

/** Gli alunni di un anno scolastico, per classe e in ordine alfabetico. */
export function useAlunni(userId: string, anno: string | undefined) {
  return useQuery({
    queryKey: ["alunni-lista", userId, anno],
    enabled: !!anno,
    queryFn: async () =>
      (await leggiTutti(anno)).sort((a, b) => a.class_name.localeCompare(b.class_name, "it", { numeric: true }) || a.last_name.localeCompare(b.last_name, "it") || a.first_name.localeCompare(b.first_name, "it")),
  });
}

export const aggiorna = (qc: QueryClient) => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("alunni") });

/** Cancellazioni: la sicurezza del database fa sì che si cancelli solo ciò che è tuo. Restituiscono quanti alunni sono stati eliminati. */
async function conta(q: PromiseLike<{ data: { id: string }[] | null; error: { message: string } | null }>): Promise<number> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}
export const eliminaAlunno = (id: string) => conta(supabase.from("students").delete().eq("id", id).select("id"));
export const eliminaClasse = (anno: string, classe: string) => conta(supabase.from("students").delete().eq("school_year", anno).eq("class_name", classe).select("id"));
export const eliminaAnno = (anno: string) => conta(supabase.from("students").delete().eq("school_year", anno).select("id"));
export const eliminaTutto = () => conta(supabase.from("students").delete().neq("id", "00000000-0000-0000-0000-000000000000").select("id"));
