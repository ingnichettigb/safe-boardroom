/* ==========================================================================
 * Titolo:         IdentitaRegia.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/identita/IdentitaRegia.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: scelta degli omonimi e richieste di correzione.
 * ========================================================================== */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { leggiTutti } from "@/features/alunni/lettura/leggiTutti";
import { candidati } from "@/features/registro/controllo";
import { seatLabel, type Occupant } from "../aula";
import { useCollegamenti } from "./collegamenti";

type Props = { sessionId: string; anno: string | null; classe: string | null; persone: readonly Occupant[] };

const dataIt = (d: string | null) => (d ? d.split("-").reverse().join("/") : "data mancante");

export function IdentitaRegia({ sessionId, anno, classe, persone }: Props) {
  const qc = useQueryClient();
  const { mappa, collega } = useCollegamenti([sessionId]);
  const anagrafica = useQuery({
    queryKey: ["alunni-omonimi", anno],
    queryFn: async () => {
      const righe = await leggiTutti(anno ?? undefined);
      const ultimo = anno ?? righe.map((r) => r.school_year).sort().at(-1);
      return righe.filter((r) => r.school_year === ultimo);
    },
  });
  const richieste = useQuery({
    queryKey: ["correzioni-nome", sessionId],
    refetchInterval: 4000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("name_corrections").select("*").eq("session_id", sessionId).eq("status", "attesa").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const rispondi = async (id: string, ok: boolean) => {
    const { error } = await supabase.rpc("resolve_name_correction", { _id: id, _accept: ok });
    if (error) toast.error("Richiesta non eseguita: riprova.");
    else toast.success(ok ? "Nome aggiornato in anagrafica." : "Richiesta rifiutata: resta il nome in elenco.");
    await qc.invalidateQueries();
  };
  const omonimi = persone.flatMap((p) => {
    const schede = candidati(anagrafica.data ?? [], p.student_name, p.student_class, classe);
    return schede.length > 1 ? [{ p, schede }] : [];
  });
  const usati = new Set(mappa.values());

  return (
    <>
      {richieste.data?.map((r) => (
        <div key={r.id} role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-md border-2 border-warning p-3 text-sm font-semibold">
          <span>Correzione del nome: in elenco {r.old_last} {r.old_first}, l’alunno scrive {r.new_last} {r.new_first}.</span>
          <Button size="sm" onClick={() => void rispondi(r.id, true)}>Accetta</Button>
          <Button size="sm" variant="outline" onClick={() => void rispondi(r.id, false)}>Rifiuta</Button>
        </div>
      ))}
      {omonimi.map(({ p, schede }) => (
        <div key={p.id} className={`mb-3 flex flex-wrap items-center gap-2 rounded-md border-2 p-3 text-sm ${mappa.has(p.id) ? "border-border" : "border-warning"}`}>
          <b>Omonimi: chi è {p.student_name} ({seatLabel(p.seat_id)})?</b>
          {schede.map((a) => {
            const scelto = mappa.get(p.id) === a.fiscal_code;
            return (
              <Button key={a.id} size="sm" variant={scelto ? "default" : "outline"} aria-pressed={scelto} disabled={!scelto && usati.has(a.fiscal_code)}
                onClick={() => void collega(p.id, sessionId, a.fiscal_code)}>
                {a.class_name} · {dataIt(a.birth_date)} · {a.fiscal_code}
              </Button>
            );
          })}
        </div>
      ))}
    </>
  );
}
