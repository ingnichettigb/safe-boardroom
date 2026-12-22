/** Tabelle e funzioni di docs/sql/test.sql (types.ts è generato e non si tocca). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Kind } from "./tipi";

type T<R> = { Row: R; Insert: Partial<R>; Update: Partial<R>; Relationships: [] };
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
  submitted_at: string;
};
type Db = {
  public: {
    Tables: {
      course_tests: T<Impostazioni>;
      course_test_responses: T<Scheda>;
      attendance_seats: T<{
        session_id: string;
        seat_id: string;
        participant_token: string;
        student_name: string;
      }>;
    };
    Views: Record<never, never>;
    Functions: {
      test_status: {
        Args: { _session_id: string; _participant_token: string };
        Returns: {
          kind: Kind | null;
          is_open: boolean;
          shuffle: boolean;
          timer_ends_at: string | null;
          server_now: string;
          seated: boolean;
          already_sent: boolean;
        }[];
      };
      submit_test: {
        Args: { _session_id: string; _participant_token: string; _kind: Kind; _answers: number[] };
        Returns: undefined;
      };
      set_test_timer: { Args: { _session_id: string; _minutes: number | null }; Returns: undefined };
    };
  };
};
export const db = () => supabase as unknown as SupabaseClient<Db>;
