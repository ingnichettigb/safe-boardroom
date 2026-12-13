import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Browser storage holds only the anonymous identity; Cloud owns the counter. */
export function useParticipant(sessionId: string | undefined) {
  const [identity, setIdentity] = useState<{ sessionId: string; token: string } | null>(null);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    if (!sessionId) return;
    setStorageError(false);
    try {
      const key = `safeboard-participant-${sessionId}`;
      const stored = localStorage.getItem(key);
      const token = stored && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(stored) ? stored : crypto.randomUUID();
      localStorage.setItem(key, token);
      setIdentity({ sessionId, token });
    } catch { setStorageError(true); }
  }, [sessionId]);
  const token = identity?.sessionId === sessionId ? identity?.token : undefined;
  const count = useQuery({
    queryKey: ["participant-count", sessionId, token],
    enabled: !!sessionId && !!token,
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("participant_submission_count", { _session_id: sessionId!, _participant_token: token! });
      if (error) throw error;
      return data ?? 0;
    },
  });
  return { token, count, storageError };
}