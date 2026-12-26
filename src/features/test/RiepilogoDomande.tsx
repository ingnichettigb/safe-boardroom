/**
 * File:        RiepilogoDomande.tsx
 * Percorso:    src/features/test/RiepilogoDomande.tsx
 * Progetto:    SafeBoard (ingnichettigb/safe-boardroom)
 * Revisione:   01
 * Ultima mod.: 26/12/2026
 * Scopo:       Media della classe ed esito di ogni domanda (solo Regia).
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import type { Scheda } from "./db";
import { dbAccesso } from "./identita/db";
import { TEST } from "./index";
import { mediaPercentuale, piuErroriPrima, statisticheDomande, type Versione } from "./statistiche";
import type { Kind } from "./tipi";

export function RiepilogoDomande({ kind, schede }: { kind: Kind; schede: Scheda[] }) {
  const [perErrori, setPerErrori] = useState(false);
  const ids = [...new Set(schede.flatMap((s) => (s.version_id ? [s.version_id] : [])))].sort((a, b) => a - b);
  const versioni = useQuery({
    queryKey: ["test-versioni-riepilogo", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await dbAccesso().from("test_versions").select("id, questions, correct").in("id", ids);
      if (error) throw error;
      return data as Versione[];
    },
  });

  if (!schede.length) return <p className="text-sm text-muted-foreground">Nessuna consegna: il riepilogo è vuoto.</p>;
  if (ids.length && versioni.isPending && !versioni.isError) return <p role="status">Caricamento…</p>;
  const righe = statisticheDomande(schede, TEST[kind], versioni.data ?? []);
  if (!righe)
    return (
      <p role="alert" className="font-semibold text-destructive">
        Riepilogo non disponibile: non riesco a leggere le domande di tutte le consegne. Ricarica la pagina.
      </p>
    );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-semibold">Media della classe: {mediaPercentuale(schede)}%</p>
        <Button size="sm" variant="outline" aria-pressed={perErrori} onClick={() => setPerErrori(!perErrori)}>
          {perErrori ? "Ordine del test" : "Più errori prima"}
        </Button>
      </div>
      <ul className="mt-3 space-y-3">
        {(perErrori ? piuErroriPrima(righe) : righe).map((r) => {
          const percento = Math.round((r.esatte / r.ricevuta) * 100);
          return (
            <li key={r.chiave} className="text-sm">
              <p>{r.testo}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="h-2 min-w-32 flex-1 rounded bg-secondary">
                  <span className="block h-2 rounded bg-primary" style={{ width: `${percento}%` }} />
                </span>
                <b className="tabular-nums">
                  {percento}% · {r.esatte} / {r.ricevuta} esatte
                </b>
                <span className="text-muted-foreground">
                  errori {r.errori}
                  {r.vuote > 0 && ` (di cui ${r.vuote} senza risposta)`}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
