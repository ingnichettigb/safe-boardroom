/* ==========================================================================
 * Titolo:         test-pagine.tsx
 * Revisione:      02
 * Data revisione: 29/12/2026
 * Percorso:       src/features/registro/test-pagine.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Pagine del test da accodare al Registro (riepilogo e schede).
 * Modifiche:      Espone le consegne per persona (superamento del test).
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Scheda } from "@/features/test/db";
import { dbAccesso } from "@/features/test/identita/db";
import { TEST } from "@/features/test/index";
import { domandeDellaScheda, Riepilogo, SchedaAlunno } from "@/features/test/stampa";
import type { Domanda } from "@/features/test/tipi";
import type { CorsoKind } from "./corsi";
import { testDelCorso } from "./test-corso";

export type SedutaTest = { code: string; classe?: string | undefined; data: string };
export type SceltaTest = { riepilogo: boolean; schede: boolean };

async function leggi(sedute: readonly string[], kind: CorsoKind) {
  const ids = [...sedute];
  const [r, p, i] = await Promise.all([
    supabase.from("course_test_responses").select("*").in("session_id", ids).overrideTypes<Scheda[], { merge: false }>(),
    supabase.from("attendance_seats").select("session_id, participant_token, student_name").in("session_id", ids).eq("state", "presente"),
    supabase.from("test_identities").select("session_id, participant_token, fiscal_code").in("session_id", ids),
  ]);
  const errore = r.error ?? p.error ?? i.error;
  if (errore) throw errore;
  const tutte = r.data ?? [];
  const delCorso = tutte.filter((s) => s.kind === kind);
  const test = testDelCorso(delCorso, p.data ?? [], i.data ?? []);

  // Le domande si leggono insieme alle consegne: senza, le schede uscirebbero vuote.
  const numeri = [...new Set(test.schede.map((s) => s.version_id).filter(Boolean))] as number[];
  let versioni: { id: number; questions: Domanda[] }[] = [];
  if (numeri.length) {
    const v = await dbAccesso().from("test_versions").select("id, questions").in("id", numeri);
    if (v.error) throw v.error;
    versioni = v.data as typeof versioni;
    if (versioni.length !== numeri.length) throw new Error("Domande del test non trovate");
  }
  return { ...test, versioni, altriTipi: tutte.length - delCorso.length };
}

export function useTestCorso(
  sedute: readonly string[],
  info: readonly SedutaTest[],
  kind: CorsoKind,
  scelta: SceltaTest,
) {
  const q = useQuery({
    queryKey: ["registro-test", kind, ...sedute],
    enabled: sedute.length > 0,
    refetchOnMount: "always",
    queryFn: () => leggi(sedute, kind),
  });
  const dati = q.isError ? undefined : q.data;
  const disponibile = !!dati?.schede.length;
  const riepilogo = disponibile && scelta.riepilogo;
  const schede = disponibile && scelta.schede;

  const nota = q.isError
    ? "Test non letto: ricarica la pagina"
    : !dati
      ? "Lettura del test…"
      : dati.altriTipi
        ? `${disponibile ? "" : "Nessun test consegnato per questo corso. "}Escluse ${dati.altriTipi} consegne di un test di altro tipo`
        : disponibile
          ? ""
          : "Nessun test consegnato";

  // La riga con codice, classe e data è quella della seduta in cui è stato consegnato.
  const riga = (k: number) => [info[k]?.code, info[k]?.classe, info[k]?.data].filter(Boolean).join(" · ");
  const usate = sedute.flatMap((id, k) => (dati?.schede.some((s) => s.session_id === id) ? [riga(k)] : []));

  const pagine = [
    ...(riepilogo
      ? [
          {
            chiave: "test-riepilogo",
            nome: "Test: riepilogo",
            libera: true,
            corpo: (
              <div className="break-before-page">
                <Riepilogo kind={kind} info={usate.join(" / ")} schede={dati!.schede} mancanti={dati!.mancanti} />
              </div>
            ),
          },
        ]
      : []),
    ...(schede
      ? dati!.schede.map((s) => ({
          chiave: `test-${s.id}`,
          nome: `Test: scheda di ${s.student_name}`,
          libera: true,
          corpo: (
            <SchedaAlunno
              kind={kind}
              info={riga(sedute.indexOf(s.session_id))}
              scheda={s}
              domande={domandeDellaScheda(s, TEST[kind], dati!.versioni)}
            />
          ),
        }))
      : []),
  ];

  return {
    pagine,
    disponibile,
    nota,
    /** Consegne per persona; assenti finché i test non sono letti. */
    persone: dati?.persone,
    /** Vero finché una spunta è attiva ma i dati non ci sono: la stampa va fermata. */
    inAttesa: (scelta.riepilogo || scelta.schede) && !dati,
  };
}
