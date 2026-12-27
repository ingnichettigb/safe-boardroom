/* ==========================================================================
 * Titolo:         stampa.tsx
 * Revisione:      03
 * Data revisione: 27/12/2026
 * Percorso:       src/features/test/stampa.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Stampa A4 di riepilogo e schede.
 * Modifiche:      Scheda singola riusata dal Registro; riepilogo con i non consegnati.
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

/** `mancanti`: presenti che non hanno consegnato, elencati insieme agli altri (usato dal Registro). */
export function Riepilogo({ kind, info, schede, mancanti = [] }: P & { mancanti?: readonly string[] }) {
  const media = schede.reduce((a, s) => a + s.score, 0) / (schede.length || 1);
  const righe = [
    ...schede.map((s) => ({ chiave: s.id, nome: s.student_name, esito: `${s.score} / ${s.correct.length}` })),
    ...mancanti.map((nome, i) => ({ chiave: `manca-${i}`, nome, esito: "presente, test non consegnato" })),
  ];
  // Senza mancanti l'ordine resta quello ricevuto, come nella stampa dalla Regia del test.
  if (mancanti.length) righe.sort((a, b) => a.nome.localeCompare(b.nome, "it", { sensitivity: "base" }));
  return (
    <section className={pagina}>
      <TitoloCorso kind={kind} className="mb-3" />
      <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]}: riepilogo</h1>
      <p className="mb-3">
        {info} · consegnati {schede.length}
        {mancanti.length > 0 && ` · non consegnati ${mancanti.length}`} · media {media.toFixed(1)} su {schede[0]?.correct.length ?? TEST[kind].length}
      </p>
      <table className="w-full border-collapse">
        <tbody>
          {righe.map((r, i) => (
            <tr key={r.chiave} className="break-inside-avoid border-b border-cornice">
              <td className="py-1">{i + 1}. {r.nome}</td>
              <td className="text-right font-bold">{r.esito}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Le domande che l'alunno ha visto davvero; vuoto finché la sua versione non è caricata. */
export function domandeDellaScheda(s: Scheda, serie: Domanda[], versioni: readonly { id: number; questions: Domanda[] }[] | undefined): Domanda[] {
  if (!s.version_id) return serie;
  const q = versioni?.find((v) => v.id === s.version_id)?.questions;
  return q ? (s.question_ids ?? []).map((i) => q[i]!) : [];
}

export function SchedaAlunno({ kind, info, scheda: s, domande }: { kind: Kind; info: string; scheda: Scheda; domande: Domanda[] }) {
  return (
    // box-decoration-break: il margine si ripete anche sul secondo foglio.
    <section className={`${pagina} break-before-page [-webkit-box-decoration-break:clone] [box-decoration-break:clone]`}>
      <TitoloCorso kind={kind} className="mb-3" />
      <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]}: {s.student_name}</h1>
      <p className="mb-2">
        {info} · consegnato il {new Date(s.submitted_at).toLocaleString("it-IT")} ·{" "}
        <b>Punteggio {s.score} / {s.correct.length}</b>
      </p>
      {domande.map((d, i) => (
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
  return (
    <>
      {schede.map((s) => (
        <SchedaAlunno key={s.id} kind={kind} info={info} scheda={s} domande={domandeDellaScheda(s, TEST[kind], versioni.data)} />
      ))}
    </>
  );
}
