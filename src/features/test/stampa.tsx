/* ==========================================================================
 * Titolo:         stampa.tsx
 * Revisione:      02
 * Data revisione: 23/12/2026 19:45
 * Percorso:       src/features/test/stampa.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Stampa A4 di riepilogo e schede.
 * Modifiche:      Stampa le domande della versione di ciascuna consegna.
 * ========================================================================== */
/** Stampa A4: riepilogo della classe e scheda firmabile di ogni alunno. */
import { TitoloCorso } from "@/features/registro/TitoloCorso";
import { useQuery } from "@tanstack/react-query";
import type { Scheda } from "./db";
import { dbAccesso } from "./identita/db";
import { TEST } from "./index";
import { NOME_CORSO, type Domanda, type Kind } from "./tipi";

type P = { kind: Kind; info: string; schede: Scheda[] };
const pagina = "bg-white p-[12mm] text-[11px] text-black";

export function Riepilogo({ kind, info, schede }: P) {
  const media = schede.reduce((a, s) => a + s.score, 0) / (schede.length || 1);
  return (
    <section className={pagina}>
      <TitoloCorso kind={kind} className="mb-3" />
      <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]}: riepilogo</h1>
      <p className="mb-3">
        {info} · consegnati {schede.length} · media {media.toFixed(1)} su {schede[0]?.correct.length ?? TEST[kind].length}
      </p>
      <table className="w-full border-collapse">
        <tbody>
          {schede.map((s, i) => (
            <tr key={s.id} className="border-b border-cornice">
              <td className="py-1">{i + 1}. {s.student_name}</td>
              <td className="text-right font-bold">{s.score} / {s.correct.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function SchedeAlunni({ kind, info, schede }: P) {
  const ids = [...new Set(schede.map((s) => s.version_id).filter(Boolean))] as number[];
  const versioni = useQuery({
    queryKey: ["test-versioni", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await dbAccesso().from("test_versions").select("id, questions").in("id", ids);
      if (error) throw error;
      return data as { id: number; questions: Domanda[] }[];
    },
  });
  // Ogni scheda usa le domande che l'alunno ha visto davvero.
  const domandeDi = (s: Scheda): Domanda[] => {
    if (!s.version_id) return TEST[kind];
    const q = versioni.data?.find((v) => v.id === s.version_id)?.questions;
    return q ? (s.question_ids ?? []).map((i) => q[i]!) : [];
  };
  return (
    <>
      {schede.map((s) => (
        <section key={s.id} className={`${pagina} break-before-page`}>
          <TitoloCorso kind={kind} className="mb-3" />
          <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]}: {s.student_name}</h1>
          <p className="mb-2">
            {info} · consegnato il {new Date(s.submitted_at).toLocaleString("it-IT")} ·{" "}
            <b>Punteggio {s.score} / {s.correct.length}</b>
          </p>
          {domandeDi(s).map((d, i) => (
            <div key={i} className="mb-1 break-inside-avoid">
              <p className="font-semibold">{i + 1}. {d.testo}</p>
              <p>
                {s.correct[i] ? "✓ esatta" : "✗ errata"} — {d.opzioni[(s.answers[i] ?? 0) - 1] ?? "nessuna risposta"}
              </p>
            </div>
          ))}
          <p className="mt-8 break-inside-avoid">
            Firma dell’alunno ______________________ Firma del formatore ______________________
          </p>
        </section>
      ))}
    </>
  );
}
