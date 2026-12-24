/* ==========================================================================
 * Titolo:         use-registro.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/use-registro.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Registro presenze con ore spuntate, ordine confermabile, limite 35 e subentro.
 * ========================================================================== */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { leggiPartecipanti } from "@/features/partecipanti/dati/db";
import { ordinaRegistro, valuta, type Iscritto, type Presenza, type Salvato } from "./ordine";

/** Dati salvati del registro (uno per corso) e iscritti di tutte le sedute. */
export function useRegistro(primaId: string | undefined, sedute: readonly string[], giorni: Presenza[][], nGiorni: number, oreCorso: number, perGiorno?: readonly number[]) {
  const qc = useQueryClient();
  const chiave = ["registro-corso", primaId];
  const salvato = useQuery({
    queryKey: chiave,
    enabled: !!primaId,
    refetchInterval: 5000,
    queryFn: async (): Promise<Salvato> => {
      const { data, error } = await supabase.from("course_registers").select("data").eq("first_session_id", primaId!).maybeSingle();
      if (error) throw error;
      return (data?.data ?? {}) as Salvato;
    },
  });
  const elenco = useQuery({
    queryKey: ["registro-iscritti", ...sedute],
    enabled: sedute.length > 0,
    refetchInterval: 5000,
    queryFn: async (): Promise<Iscritto[]> => {
      const tutti = (await Promise.all(sedute.map(leggiPartecipanti))).flat();
      return [...new Map(tutti.map((p) => [p.fiscal_code, { cf: p.fiscal_code, nome: `${p.last_name} ${p.first_name}`.toUpperCase(), classe: p.class_name }])).values()];
    },
  });
  const s = salvato.data ?? {};
  const calcola = (riserva: Iscritto[] = []) => {
    const { base, righe } = ordinaRegistro(elenco.data?.length ? elenco.data : riserva, giorni, s);
    return { base, righe, ...valuta(righe, giorni, nGiorni, oreCorso, s, perGiorno) };
  };
  const salva = async (patch: Salvato) => {
    qc.setQueryData(chiave, (v: Salvato | undefined) => ({ ...v, ...patch }));
    const { error } = await supabase.rpc("save_register", { _first_session_id: primaId!, _patch: patch as never });
    if (error) toast.error("Registro non salvato: controlla di aver eseguito registro_presenze.sql.");
  };
  return { s, calcola, salva, pronto: !!salvato.data && !!elenco.data, errore: salvato.isError };
}
export type Registro = ReturnType<typeof useRegistro>;
