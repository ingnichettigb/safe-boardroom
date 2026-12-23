/** Tabella e funzioni di docs/sql/test_identita.sql. */
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Persona = { last_name: string; first_name: string; class_name: string; fiscal_code: string; birth_place: string; birth_date: string };
export type Identita = Persona & {
  session_id: string;
  participant_token: string;
  student_id: string | null;
  status: "ok" | "da_controllare";
  note: string;
};
type Chiave = { _session_id: string; _participant_token: string };
type Dati = { _last: string; _first: string; _class: string; _cf: string; _place: string; _date: string | null };
type Db = {
  public: {
    Tables: { test_identities: { Row: Identita; Insert: Partial<Identita>; Update: Partial<Identita>; Relationships: [] } };
    Views: Record<never, never>;
    Functions: {
      test_identified: { Args: Chiave; Returns: boolean };
      identify_test: { Args: Chiave & Dati & { _note: string }; Returns: "ok" | "non_trovato" | "da_controllare" };
      accept_identity: { Args: Chiave & Dati; Returns: undefined };
    };
  };
};
export const dbId = () => supabase as unknown as SupabaseClient<Db>;

/** Solo formatore: chi aspetta un controllo. */
export function useDaControllare(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["test-identita", sessionId],
    enabled: !!sessionId,
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await dbId().from("test_identities").select("*").eq("session_id", sessionId!).eq("status", "da_controllare").order("last_name");
      if (error) throw error;
      return data;
    },
  });
}
