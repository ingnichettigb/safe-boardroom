/* ==========================================================================
 * Titolo:         db.ts
 * Revisione:      02
 * Data revisione: 23/12/2026 19:45
 * Percorso:       src/features/test/db.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Tipi e accesso ai dati del test.
 * Modifiche:      Versione e domande estratte nelle consegne.
 * ========================================================================== */
/** Tabelle e funzioni di docs/sql/test.sql: i tipi generati dicono "testo", qui si precisa quale test. */
import { supabase } from "@/integrations/supabase/client";
import type { Kind } from "./tipi";

export type Impostazioni = {
  session_id: string;
  kind: Kind;
  is_open: boolean;
  shuffle: boolean;
  timer_ends_at: string | null;
};
export type Scheda = {
  id: string;
  session_id: string;
  participant_token: string;
  kind: Kind;
  answers: number[];
  correct: boolean[];
  score: number;
  student_name: string;
  seat_id: string;
  version_id?: number | null;
  question_ids?: number[] | null;
  submitted_at: string;
};
/** Stato del test visto dal telefono: senza test impostato il tipo è vuoto. */
export type StatoTest = {
  kind: Kind | null;
  is_open: boolean;
  shuffle: boolean;
  timer_ends_at: string | null;
  server_now: string;
  seated: boolean;
  already_sent: boolean;
};
export const db = () => supabase;
