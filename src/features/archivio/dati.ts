/* File: dati.ts | Percorso: src/features/archivio/dati.ts | 30/12/2026
 * Scopo: letture a blocchi (senza il limite di 100 sessioni) e archivia / riporta. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Dati, Iscritto, Presenza, Session } from "./logica";

type Blocco = PromiseLike<{ data: unknown; error: unknown }>;
async function tutti<T>(leggi: (da: number, a: number) => Blocco): Promise<T[]> {
  const righe: T[] = [];
  for (;;) {
    const { data, error } = await leggi(righe.length, righe.length + 999);
    if (error) throw error;
    const blocco = data as T[];
    if (!blocco.length) return righe;
    righe.push(...blocco);
  }
}

export const leggiSessioni = (userId: string) =>
  tutti<Session>((da, a) => supabase.from("sessions").select("*").eq("owner_id", userId).order("created_at", { ascending: false }).order("id").range(da, a));

export async function leggiDati(): Promise<Dati> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  const [sessioni, iscritti, presenze] = await Promise.all([
    leggiSessioni(data.user.id),
    tutti<Iscritto>((da, a) => supabase.from("session_participants").select("*").order("session_id").order("fiscal_code").range(da, a)),
    tutti<Presenza>((da, a) => supabase.from("attendance_seats").select("session_id, student_name").eq("state", "presente").order("id").range(da, a)),
  ]);
  return { sessioni, iscritti, presenze };
}

export const useDati = () => useQuery({ queryKey: ["archivio"], queryFn: leggiDati });

export function useArchivia() {
  const qc = useQueryClient();
  return async (ids: string[], archivia: boolean) => {
    const { error } = await supabase.from("sessions").update({ archived_at: archivia ? new Date().toISOString() : null } as never).in("id", ids);
    if (error) toast.error("Operazione non riuscita: controlla di aver eseguito archivio.sql.");
    else toast.success(archivia ? "Corso archiviato." : "Corso riportato tra gli attivi.");
    await Promise.all([qc.invalidateQueries({ queryKey: ["archivio"] }), qc.invalidateQueries({ queryKey: ["my-sessions"] })]);
  };
}
