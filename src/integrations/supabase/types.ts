/* ==========================================================================
 * Titolo:         types.ts
 * Revisione:      03
 * Data revisione: 24/12/2026
 * Percorso:       src/integrations/supabase/types.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Tabelle e funzioni di identita_correzioni.sql.
 * ========================================================================== */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      name_corrections: {
        Row: {
          created_at: string
          id: string
          new_first: string
          new_last: string
          old_first: string
          old_last: string
          participant_token: string
          session_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          new_first: string
          new_last: string
          old_first: string
          old_last: string
          participant_token: string
          session_id: string
          status?: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          new_first?: string
          new_last?: string
          old_first?: string
          old_last?: string
          participant_token?: string
          session_id?: string
          status?: string
          student_id?: string
        }
        Relationships: []
      }
      presence_links: {
        Row: {
          fiscal_code: string
          seat_row_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          fiscal_code: string
          seat_row_id: string
          session_id: string
        }
        Update: {
          fiscal_code?: string
          seat_row_id?: string
          session_id?: string
        }
        Relationships: []
      }
      attendance_rooms: {
        Row: {
          hidden_seats: string[]
          published: boolean
          session_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          hidden_seats?: string[]
          published?: boolean
          session_id: string
          updated_at?: string
        }
        Update: {
          hidden_seats?: string[]
          published?: boolean
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_rooms_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_registers: {
        Row: { first_session_id: string; data: Json; updated_at: string }
        Insert: { first_session_id: string; data?: Json; updated_at?: string }
        Update: { data?: Json }
        Relationships: []
      }
      seat_requests: {
        Row: { id: string; session_id: string; participant_token: string; student_name: string; seat_id: string; status: string; kind: string; created_at: string }
        Insert: { id?: string; session_id: string; participant_token: string; student_name: string; seat_id: string; status?: string; created_at?: string }
        Update: { status?: string }
        Relationships: []
      }
      attendance_seats: {
        Row: {
          created_at: string
          id: string
          note: string
          participant_token: string
          seat_id: string
          session_id: string
          student_class: string | null
          student_name: string
          state: string
          origin: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string
          participant_token: string
          seat_id: string
          session_id: string
          student_class?: string | null
          student_name: string
          state?: string
          origin?: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          participant_token?: string
          seat_id?: string
          session_id?: string
          student_class?: string | null
          student_name?: string
          state?: string
          origin?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_seats_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_extra_topics: {
        Row: {
          course_kind: string
          created_at: string
          id: string
          owner_id: string
          sort_order: number
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_kind: string
          created_at?: string
          id?: string
          owner_id?: string
          sort_order?: number
          text?: string
          updated_at?: string
        }
        Update: {
          course_kind?: string
          created_at?: string
          id?: string
          owner_id?: string
          sort_order?: number
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      course_test_keys: {
        Row: {
          correct: number[]
          kind: string
        }
        ComputedFields: never
        Insert: {
          correct: number[]
          kind: string
        }
        Update: {
          correct?: number[]
          kind?: string
        }
        Relationships: []
      }
      course_test_responses: {
        Row: {
          answers: number[]
          correct: boolean[]
          id: string
          kind: string
          participant_token: string
          score: number
          seat_id: string
          session_id: string
          student_name: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          answers: number[]
          correct: boolean[]
          id?: string
          kind: string
          participant_token: string
          score: number
          seat_id: string
          session_id: string
          student_name: string
          submitted_at?: string
        }
        Update: {
          answers?: number[]
          correct?: boolean[]
          id?: string
          kind?: string
          participant_token?: string
          score?: number
          seat_id?: string
          session_id?: string
          student_name?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_test_responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_tests: {
        Row: {
          is_open: boolean
          kind: string
          session_id: string
          shuffle: boolean
          timer_ends_at: string | null
        }
        ComputedFields: never
        Insert: {
          is_open?: boolean
          kind: string
          session_id: string
          shuffle?: boolean
          timer_ends_at?: string | null
        }
        Update: {
          is_open?: boolean
          kind?: string
          session_id?: string
          shuffle?: boolean
          timer_ends_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_tests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      post_authors: {
        Row: {
          post_id: string
          real_author_name: string
          seat_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          real_author_name: string
          seat_id: string
          session_id: string
        }
        Update: {
          post_id?: string
          real_author_name?: string
          seat_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_authors_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_authors_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      post_signatures: {
        Row: {
          post_id: string
          session_id: string
          signer_name: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          session_id: string
          signer_name: string
        }
        Update: {
          post_id?: string
          session_id?: string
          signer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_signatures_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_signatures_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      post_speech_audio: {
        Row: {
          cache_key: string
          created_at: string
          object_path: string | null
          post_id: string
          state: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          object_path?: string | null
          post_id: string
          state?: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          object_path?: string | null
          post_id?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_speech_audio_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          approved_at: string | null
          color: string
          created_at: string
          description: string
          discussed: boolean
          id: string
          read_seconds: number | null
          session_id: string
          status: string
          subtitle: string
          title: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          color: string
          created_at?: string
          description: string
          discussed?: boolean
          id?: string
          read_seconds?: number | null
          session_id: string
          status?: string
          subtitle: string
          title: string
        }
        Update: {
          approved_at?: string | null
          color?: string
          created_at?: string
          description?: string
          discussed?: boolean
          id?: string
          read_seconds?: number | null
          session_id?: string
          status?: string
          subtitle?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      satisfaction_authors: {
        Row: {
          real_author_name: string
          response_id: string
          seat_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          real_author_name: string
          response_id: string
          seat_id: string
          session_id: string
        }
        Update: {
          real_author_name?: string
          response_id?: string
          seat_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "satisfaction_authors_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: true
            referencedRelation: "satisfaction_responses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "satisfaction_authors_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      satisfaction_responses: {
        Row: {
          answers: number[]
          id: string
          participant_token: string
          questions_answer: string
          reasons: NonNullable<Json>
          session_id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          answers: number[]
          id?: string
          participant_token: string
          questions_answer: string
          reasons?: NonNullable<Json>
          session_id: string
          submitted_at?: string
        }
        Update: {
          answers?: number[]
          id?: string
          participant_token?: string
          questions_answer?: string
          reasons?: NonNullable<Json>
          session_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "satisfaction_responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      satisfaction_surveys: {
        Row: {
          closed_at: string | null
          is_open: boolean
          opened_at: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          is_open?: boolean
          opened_at?: string | null
          session_id: string
        }
        Update: {
          closed_at?: string | null
          is_open?: boolean
          opened_at?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "satisfaction_surveys_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_participants: {
        Row: {
          absent: boolean
          class_name: string
          first_name: string
          fiscal_code: string
          last_name: string
          session_id: string
          student_id: string | null
        }
        ComputedFields: never
        Insert: {
          absent?: boolean
          class_name: string
          first_name: string
          fiscal_code: string
          last_name: string
          session_id: string
          student_id?: string | null
        }
        Update: {
          absent?: boolean
          class_name?: string
          first_name?: string
          fiscal_code?: string
          last_name?: string
          session_id?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      session_submissions: {
        Row: {
          participant_token: string
          session_id: string
          submission_count: number
        }
        ComputedFields: never
        Insert: {
          participant_token: string
          session_id: string
          submission_count?: number
        }
        Update: {
          participant_token?: string
          session_id?: string
          submission_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "session_submissions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          allow_multiple_submissions: boolean
          carousel_auto_read: boolean
          carousel_auto_time: boolean
          carousel_order: string[]
          carousel_round_seen: string[]
          carousel_rounds: number
          carousel_seconds: number | null
          carousel_seen: string[]
          carousel_step: number
          carousel_tick_at: string | null
          class_name: string | null
          code: string
          course_code: string | null
          course_kind: string | null
          created_at: string
          deleted_at: string | null
          featured_post_id: string | null
          first_session_id: string | null
          held_date: string | null
          id: string
          locked: boolean
          owner_id: string
          planned_dates: string[] | null
          planned_times: string[] | null
          projector_speech_visible: boolean
          require_signature: boolean
          school_year: string | null
          sitting: number
          timer_duration_ms: number | null
          timer_ends_at: string | null
          timer_remaining_ms: number | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          allow_multiple_submissions?: boolean
          carousel_auto_read?: boolean
          carousel_auto_time?: boolean
          carousel_order?: string[]
          carousel_round_seen?: string[]
          carousel_rounds?: number
          carousel_seconds?: number | null
          carousel_seen?: string[]
          carousel_step?: number
          carousel_tick_at?: string | null
          class_name?: string | null
          code: string
          course_code?: string | null
          course_kind?: string | null
          created_at?: string
          deleted_at?: string | null
          featured_post_id?: string | null
          first_session_id?: string | null
          held_date?: string | null
          id?: string
          locked?: boolean
          owner_id: string
          planned_dates?: string[] | null
          planned_times?: string[] | null
          projector_speech_visible?: boolean
          require_signature?: boolean
          school_year?: string | null
          sitting?: number
          timer_duration_ms?: number | null
          timer_ends_at?: string | null
          timer_remaining_ms?: number | null
          title?: string | null
        }
        Update: {
          allow_multiple_submissions?: boolean
          carousel_auto_read?: boolean
          carousel_auto_time?: boolean
          carousel_order?: string[]
          carousel_round_seen?: string[]
          carousel_rounds?: number
          carousel_seconds?: number | null
          carousel_seen?: string[]
          carousel_step?: number
          carousel_tick_at?: string | null
          class_name?: string | null
          code?: string
          course_code?: string | null
          course_kind?: string | null
          created_at?: string
          deleted_at?: string | null
          featured_post_id?: string | null
          first_session_id?: string | null
          held_date?: string | null
          id?: string
          locked?: boolean
          owner_id?: string
          planned_dates?: string[] | null
          planned_times?: string[] | null
          projector_speech_visible?: boolean
          require_signature?: boolean
          school_year?: string | null
          sitting?: number
          timer_duration_ms?: number | null
          timer_ends_at?: string | null
          timer_remaining_ms?: number | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_first_session_id_fkey"
            columns: ["first_session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          birth_date: string | null
          birth_place: string | null
          class_name: string
          created_at: string
          first_name: string
          fiscal_code: string
          id: string
          last_name: string
          owner_id: string
          school: string | null
          school_year: string
          sex: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          birth_place?: string | null
          class_name: string
          created_at?: string
          first_name: string
          fiscal_code: string
          id?: string
          last_name: string
          owner_id?: string
          school?: string | null
          school_year: string
          sex?: string | null
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          birth_place?: string | null
          class_name?: string
          created_at?: string
          first_name?: string
          fiscal_code?: string
          id?: string
          last_name?: string
          owner_id?: string
          school?: string | null
          school_year?: string
          sex?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      test_identities: {
        Row: {
          birth_date: string | null
          birth_place: string
          class_name: string
          created_at: string
          first_name: string
          fiscal_code: string
          last_name: string
          note: string
          participant_token: string
          session_id: string
          status: string
          student_id: string | null
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          birth_place?: string
          class_name: string
          created_at?: string
          first_name: string
          fiscal_code?: string
          last_name: string
          note?: string
          participant_token: string
          session_id: string
          status: string
          student_id?: string | null
        }
        Update: {
          birth_date?: string | null
          birth_place?: string
          class_name?: string
          created_at?: string
          first_name?: string
          fiscal_code?: string
          last_name?: string
          note?: string
          participant_token?: string
          session_id?: string
          status?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_identities_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_identities_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      my_presence_name: {
        Args: { _participant_token: string; _session_id: string }
        Returns: Json
      }
      request_name_correction: {
        Args: { _first: string; _last: string; _participant_token: string; _session_id: string }
        Returns: undefined
      }
      resolve_name_correction: {
        Args: { _accept: boolean; _id: string }
        Returns: undefined
      }
      accept_identity: {
        Args: {
          _cf: string
          _class: string
          _date: string
          _first: string
          _last: string
          _participant_token: string
          _place: string
          _session_id: string
        }
        Returns: undefined
      }
      attendance_name_key: { Args: { _s: string }; Returns: string }
      save_register: { Args: { _first_session_id: string; _patch: Json }; Returns: undefined }
      subentro_candidati: { Args: { _session_id: string }; Returns: { cf: string; nome: string }[] }
      resolve_limit_request: { Args: { _id: string; _esce_cf: string }; Returns: undefined }
      attendance_seat_info: {
        Args: { _session_id: string; _participant_token: string }
        Returns: { seat_id: string; mine: boolean; origin: string; state: string; request: string }[]
      }
      resolve_seat_request: { Args: { _id: string; _accept: boolean }; Returns: undefined }
      attendance_seat_status: {
        Args: { _participant_token: string; _session_id: string }
        Returns: {
          mine: boolean
          seat_id: string
        }[]
      }
      attendance_text_key: { Args: { _s: string }; Returns: string }
      claim_attendance_seat: {
        Args: {
          _confirm_unlisted?: boolean
          _participant_token: string
          _seat_id: string
          _session_id: string
          _student_name: string
        }
        Returns: string
      }
      identify_presence: {
        Args: {
          _cf: string
          _class: string
          _date: string
          _first: string
          _last: string
          _note: string
          _participant_token: string
          _place: string
          _session_id: string
        }
        Returns: undefined
      }
      identify_test: {
        Args: {
          _cf: string
          _class: string
          _date: string
          _first: string
          _last: string
          _note: string
          _participant_token: string
          _place: string
          _session_id: string
        }
        Returns: string
      }
      import_students: {
        Args: { _rows: Json; _school_year: string }
        Returns: {
          inserted: number
          updated: number
        }[]
      }
      is_session_owner: { Args: { _session: string }; Returns: boolean }
      move_attendance_seat: {
        Args: { _from: string; _session_id: string; _to: string }
        Returns: undefined
      }
      participant_submission_count: {
        Args: { _participant_token: string; _session_id: string }
        Returns: number
      }
      satisfaction_status: {
        Args: { _participant_token: string; _session_id: string }
        Returns: {
          already_sent: boolean
          is_open: boolean
          seated: boolean
        }[]
      }
      session_open: { Args: { _session: string }; Returns: boolean }
      session_post_count: { Args: { _code: string }; Returns: number }
      set_test_timer: {
        Args: { _minutes: number; _session_id: string }
        Returns: undefined
      }
      submit_satisfaction: {
        Args: {
          _answers: number[]
          _participant_token: string
          _questions_answer: string
          _reasons: Json
          _session_id: string
        }
        Returns: undefined
      }
      submit_session_post: {
        Args: {
          _color: string
          _description: string
          _participant_token: string
          _read_seconds?: number
          _session_id: string
          _signer_name?: string
          _subtitle: string
          _title: string
        }
        Returns: string
      }
      submit_test: {
        Args: {
          _answers: number[]
          _kind: string
          _participant_token: string
          _session_id: string
        }
        Returns: undefined
      }
      test_identified: {
        Args: { _participant_token: string; _session_id: string }
        Returns: boolean
      }
      test_norm: { Args: { t: string }; Returns: string }
      test_status: {
        Args: { _participant_token: string; _session_id: string }
        Returns: {
          already_sent: boolean
          is_open: boolean
          kind: string
          seated: boolean
          server_now: string
          shuffle: boolean
          timer_ends_at: string
        }[]
      }
      trainer_add_attendance_seat: {
        Args: {
          _seat_id: string
          _session_id: string
          _student_class: string
          _student_name: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
