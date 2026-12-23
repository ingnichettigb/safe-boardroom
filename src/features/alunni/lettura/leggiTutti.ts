/** Legge tutta l'anagrafica a blocchi: il database restituisce al massimo 1000 righe per volta. */
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export async function leggiTutti(anno?: string): Promise<Tables<"students">[]> {
  const tutti: Tables<"students">[] = [];
  for (;;) {
    const ultimo = tutti.at(-1)?.id;
    let q = supabase.from("students").select("*").order("id").limit(1000);
    if (anno) q = q.eq("school_year", anno);
    if (ultimo) q = q.gt("id", ultimo);
    const { data, error } = await q;
    if (error) throw error;
    if (data.length === 0) return tutti;
    tutti.push(...data);
  }
}
