/**
 * File:        db.ts
 * Percorso:    src/features/gradimento/db.ts
 * Ultima mod.: 23/12/2026
 * Scopo:       Accesso alle tabelle e funzioni di gradimento.sql, con i tipi generati.
 */
import { supabase } from "@/integrations/supabase/client";

/** I motivi sono salvati come coppie "numero domanda → testo". */
export type Motivi = { reasons: Record<string, string> };
export const db = () => supabase;
