import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Post, Session } from "@/lib/safeboard";

export function useSessionByCode(code: string) {
  return useQuery({
    queryKey: ["session", code],
    queryFn: async () => {
      const { data, error } = await supabase.from("sessions").select("*").eq("code", code).maybeSingle();
      if (error) throw error;
      return data as Session | null;
    },
  });
}

export function usePosts(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["posts", sessionId],
    enabled: !!sessionId,
    queryFn: async () => {
      const { data, error } = await supabase.from("posts").select("*").eq("session_id", sessionId!).order("created_at");
      if (error) throw error;
      return data as Post[];
    },
  });
}

/** Student names by post id. Only the session owner can read them (RLS), so call it from Regia only. */
export function useSignatures(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["signatures", sessionId],
    enabled: !!sessionId,
    queryFn: async () => {
      const { data, error } = await supabase.from("post_signatures").select("post_id, signer_name").eq("session_id", sessionId!).order("post_id");
      if (error) throw error;
      return Object.fromEntries(data.map((r) => [r.post_id, r.signer_name])) as Record<string, string | undefined>;
    },
  });
}

/** Real author (name and desk) by post id. Owner-only by RLS and never public: call it from Regia only. */
export function useAuthors(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["authors", sessionId],
    enabled: !!sessionId,
    queryFn: async () => {
      const { data, error } = await supabase.from("post_authors").select("post_id, real_author_name, seat_id").eq("session_id", sessionId!).order("post_id");
      if (error) throw error;
      return Object.fromEntries(data.map((r) => [r.post_id, { real_author_name: r.real_author_name, seat_id: r.seat_id }])) as Record<string, { real_author_name: string; seat_id: string } | undefined>;
    },
  });
}

export function usePostCount(code: string) {
  return useQuery({
    queryKey: ["post-count", code],
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("session_post_count", { _code: code });
      if (error) throw error;
      return data ?? 0;
    },
  });
}

/** Live updates for one session: its row and its posts. */
export function useSessionRealtime(code: string, sessionId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!sessionId) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const refreshPosts = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        qc.invalidateQueries({ queryKey: ["posts", sessionId] });
        qc.invalidateQueries({ queryKey: ["signatures", sessionId] });
        qc.invalidateQueries({ queryKey: ["authors", sessionId] });
        qc.invalidateQueries({ queryKey: ["post-count", code] });
      }, 150);
    };
    const ch = supabase
      .channel(`sb-${sessionId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts", filter: `session_id=eq.${sessionId}` }, refreshPosts)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "posts", filter: `session_id=eq.${sessionId}` }, refreshPosts)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` }, () =>
        qc.invalidateQueries({ queryKey: ["session", code] }))
      .subscribe();
    // Deletes can't be filtered; poll lightly so discarded/removed notes disappear.
    const poll = setInterval(() => {
      refreshPosts();
      qc.invalidateQueries({ queryKey: ["session", code] });
    }, 8000);
    return () => { clearTimeout(t); clearInterval(poll); supabase.removeChannel(ch); };
  }, [qc, code, sessionId]);
}
