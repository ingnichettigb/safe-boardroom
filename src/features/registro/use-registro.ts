/* ==========================================================================
 * Titolo:         use-registro.ts
 * Revisione:      03
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/use-registro.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      calcola accetta sedute e ore di un corso appena scelto.
 * ========================================================================== */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { chiaveNome } from "@/features/alunni/anagrafica";
import { supabase } from "@/integrations/supabase/client";
import { leggiPartecipanti } from "@/features/partecipanti/dati/db";
import { conAnagrafica, righeUfficiali, schedeDiRiga, type SchedaAnagrafica } from "./controllo";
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
  /** `corso`: serve se il tipo di corso è appena stato scelto e la pagina non si è ancora aggiornata. */
  const calcola = (riserva: Iscritto[] = [], anagrafica: readonly SchedaAnagrafica[] = [], classe = "", corso?: { sedute: number; ore: number; perGiorno: readonly number[] | undefined }) => {
    const dati = conAnagrafica(elenco.data?.length ? elenco.data : riserva, giorni, anagrafica, classe);
    const ordine = ordinaRegistro(dati.iscritti, dati.presenze, s);
    const righe = righeUfficiali(ordine.righe, anagrafica, classe);
    const esito = valuta(righe, giorni, corso?.sedute ?? nGiorni, corso?.ore ?? oreCorso, s, corso ? corso.perGiorno : perGiorno);
    // Riga unica salvata per un nome che in anagrafica ha più persone presenti: va rigenerata.
    const senzaRiga = righe.flatMap((r, i) => {
      const unica = righe.filter((x) => chiaveNome(x.nome) === chiaveNome(r.nome)).length === 1;
      return unica && schedeDiRiga(r, anagrafica, classe).length > 1 ? [{ nome: r.nome, posti: [i] }] : [];
    });
    return { base: ordine.base, righe, ...esito, omonimiAperti: [...esito.omonimiAperti, ...senzaRiga] };
  };
  const salva = async (patch: Salvato) => {
    qc.setQueryData(chiave, (v: Salvato | undefined) => ({ ...v, ...patch }));
    const { error } = await supabase.rpc("save_register", { _first_session_id: primaId!, _patch: patch as never });
    if (error) toast.error("Registro non salvato: controlla di aver eseguito registro_presenze.sql.");
    return !error;
  };
  return { s, calcola, salva, pronto: !!salvato.data && !!elenco.data, errore: salvato.isError };
}
export type Registro = ReturnType<typeof useRegistro>;
