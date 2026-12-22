/**
 * File:        db.ts
 * Percorso:    src/features/gradimento/db.ts
 * Ultima mod.: 22/12/2026
 * Scopo:       Tipi delle tre tabelle e due funzioni di gradimento.sql (types.ts è generato e non si tocca).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type T<R> = { Row: R; Insert: Partial<R>; Update: Partial<R>; Relationships: [] };
type Db = {
  public: {
    Tables: {
      satisfaction_surveys: T<{
        session_id: string;
        is_open: boolean;
        opened_at: string | null;
        closed_at: string | null;
      }>;
      satisfaction_responses: T<{
        id: string;
        session_id: string;
        participant_token: string;
        answers: number[];
        reasons: Record<string, string>;
        questions_answer: string;
        submitted_at: string;
      }>;
      satisfaction_authors: T<{
        response_id: string;
        session_id: string;
        real_author_name: string;
        seat_id: string;
      }>;
      attendance_seats: T<{
        session_id: string;
        seat_id: string;
        participant_token: string;
        student_name: string;
      }>;
    };
    Views: Record<never, never>;
    Functions: {
      satisfaction_status: {
        Args: { _session_id: string; _participant_token: string };
        Returns: { is_open: boolean; seated: boolean; already_sent: boolean }[];
      };
      submit_satisfaction: {
        Args: {
          _session_id: string;
          _participant_token: string;
          _answers: number[];
          _reasons: Record<string, string>;
          _questions_answer: string;
        };
        Returns: undefined;
      };
    };
  };
};
export const db = () => supabase as unknown as SupabaseClient<Db>;
