/* File: src/features/scuola/db.ts | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: lettura e scrittura (docs/sql/dati_scuola.sql) */
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Versione } from "./dati";

const tabella = () => (supabase as unknown as SupabaseClient).from("school_settings");

export function useVersioni() {
  return useQuery({
    queryKey: ["dati-scuola"],
    retry: 1,
    queryFn: async (): Promise<Versione[]> => {
      const { data, error } = await tabella().select("valid_from, data").order("valid_from");
      if (error) throw error;
      return data as Versione[];
    },
  });
}

export async function salvaVersioni(righe: Versione[]) {
  const { error } = await tabella().upsert(righe, { onConflict: "owner_id,valid_from" });
  if (error) throw error;
}
