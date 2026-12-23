/** Funzione di docs/sql/presenze_identita.sql. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type Args = { _session_id: string; _participant_token: string; _last: string; _first: string; _class: string; _cf: string; _place: string; _date: string; _note: string };
type Db = { public: { Tables: Record<never, never>; Views: Record<never, never>; Functions: { identify_presence: { Args: Args; Returns: undefined } } } };
export const dbPresenza = () => supabase as unknown as SupabaseClient<Db>;
