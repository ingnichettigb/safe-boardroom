/* ==========================================================================
 * Titolo:         use-presenze.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/use-presenze.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { NO_PARTICIPANT, rosterKeys, type Occupant } from "./aula";

export type Room = { hidden_seats: string[]; published: boolean };
const EMPTY_ROOM: Room = { hidden_seats: [], published: false };

/** The room as the trainer prepared it. Public: students need the visible desks. */
export function useRoom(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["presenze-room", sessionId],
    enabled: !!sessionId,
    refetchInterval: 3000,
    queryFn: async (): Promise<Room> => {
      const { data, error } = await supabase.from("attendance_rooms").select("hidden_seats, published").eq("session_id", sessionId!).maybeSingle();
      if (error) throw error;
      return data ?? EMPTY_ROOM;
    },
  });
}

/** Taken desks and the caller's own desk, without names: safe for students and the QR screen. */
export function useSeatStatus(sessionId: string | undefined, token: string | undefined = NO_PARTICIPANT) {
  return useQuery({
    queryKey: ["presenze-status", sessionId, token],
    enabled: !!sessionId && !!token,
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("attendance_seat_status", { _session_id: sessionId!, _participant_token: token! });
      if (error) throw error;
      const rows = data ?? [];
      return { taken: rows.map((r) => r.seat_id), mine: rows.find((r) => r.mine)?.seat_id ?? null };
    },
  });
}

/** Names and notes. Only the session owner can read them (RLS): call it from the trainer page only. */
export function useOccupants(sessionId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase
      .channel(`presenze-${sessionId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_seats", filter: `session_id=eq.${sessionId}` }, () =>
        qc.invalidateQueries({ queryKey: ["presenze-occupants", sessionId] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc, sessionId]);
  return useQuery({
    queryKey: ["presenze-occupants", sessionId],
    enabled: !!sessionId,
    refetchInterval: 5000,
    queryFn: async (): Promise<Occupant[]> => {
      const { data, error } = await supabase.from("attendance_seats").select("id, seat_id, student_name, student_class, note, created_at, state, origin").eq("session_id", sessionId!).order("seat_id");
      if (error) throw error;
      return data;
    },
  });
}

/** The class list of the session, as name keys. Owner only (RLS on students): call it from the trainer page only. */
export function useClassRoster(session: { id: string; class_name: string | null; school_year?: string | null } | undefined) {
  const year = session?.school_year ?? null;
  const className = session?.class_name ?? null;
  return useQuery({
    queryKey: ["presenze-roster", session?.id, year, className],
    enabled: !!session && !!year && !!className,
    staleTime: 60_000,
    queryFn: async (): Promise<Set<string> | null> => {
      const PAGE = 1000;
      const all: { id: string; class_name: string; last_name: string; first_name: string }[] = [];
      for (;;) {
        const last = all.at(-1)?.id;
        let q = supabase.from("students").select("id, class_name, last_name, first_name").eq("school_year", year!).order("id").limit(PAGE);
        if (last) q = q.gt("id", last);
        const { data, error } = await q;
        if (error) throw error;
        all.push(...data);
        if (data.length === 0) break;
      }
      return rosterKeys(all, className);
    },
  });
}

/** The same anonymous per-session identity the post-it form uses: one student, one desk. */
export function useAttendanceToken(sessionId: string | undefined) {
  const [state, setState] = useState<{ sessionId: string; token: string } | null>(null);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    if (!sessionId) return;
    try {
      const key = `safeboard-participant-${sessionId}`;
      const stored = localStorage.getItem(key);
      const token = stored && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(stored) ? stored : crypto.randomUUID();
      localStorage.setItem(key, token);
      setState({ sessionId, token });
    } catch { setStorageError(true); }
  }, [sessionId]);
  return { token: state?.sessionId === sessionId ? state?.token : undefined, storageError };
}

/** Telefono dell'alunno: banchi occupati (senza nomi), il proprio stato e l'eventuale richiesta. */
export function useSeatInfo(sessionId: string | undefined, token: string | undefined) {
  return useQuery({
    queryKey: ["presenze-info", sessionId, token],
    enabled: !!sessionId && !!token,
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("attendance_seat_info", { _session_id: sessionId!, _participant_token: token! });
      if (error) throw error;
      const rows = data ?? [];
      const seats = rows.filter((r) => !r.request);
      return { seats, mine: seats.find((r) => r.mine) ?? null, request: rows.find((r) => r.request) ?? null };
    },
  });
}
