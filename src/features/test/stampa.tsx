/* ==========================================================================
 * Titolo:         stampa.tsx
 * Revisione:      06
 * Data revisione: 28/12/2026
 * Percorso:       src/features/test/stampa.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Stampa A4 di riepilogo e schede.
 * Modifiche:      Test in bianco limitato alle prime 30 domande per tutti i corsi.
 *                 Scheda singola riusata dal Registro; riepilogo con i non consegnati.
 *                 04: foglio risposta in bianco per la compilazione su carta.
 *                 05: se differiscono, valgono le crocette sulle domande.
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
export function Riepilogo({
  kind,
  info,
  schede,
  mancanti = [],
}: P & { mancanti?: readonly string[] }) {
  const media = schede.reduce((a, s) => a + s.score, 0) / (schede.length || 1);
  const righe = [
    ...schede.map((s) => ({
      chiave: s.id,
      nome: s.student_name,
      esito: `${s.score} / ${s.correct.length}`,
    })),
    ...mancanti.map((nome, i) => ({
      chiave: `manca-${i}`,
      nome,
      esito: "presente, test non consegnato",
    })),
  ];
  // Senza mancanti l'ordine resta quello ricevuto, come nella stampa dalla Regia del test.
  if (mancanti.length)
    righe.sort((a, b) => a.nome.localeCompare(b.nome, "it", { sensitivity: "base" }));
  return (
    <section className={pagina}>
      <TitoloCorso kind={kind} className="mb-3" />
      <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]}: riepilogo</h1>
      <p className="mb-3">
        {info} · consegnati {schede.length}
        {mancanti.length > 0 && ` · non consegnati ${mancanti.length}`} · media {media.toFixed(1)}{" "}
        su {schede[0]?.correct.length ?? TEST[kind].length}
      </p>
      <table className="w-full border-collapse">
        <tbody>
          {righe.map((r, i) => (
            <tr key={r.chiave} className="break-inside-avoid border-b border-cornice">
              <td className="py-1">
                {i + 1}. {r.nome}
              </td>
              <td className="text-right font-bold">{r.esito}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Le domande che l'alunno ha visto davvero; vuoto finché la sua versione non è caricata. */
export function domandeDellaScheda(
  s: Scheda,
  serie: Domanda[],
  versioni: readonly { id: number; questions: Domanda[] }[] | undefined,
): Domanda[] {
  if (!s.version_id) return serie;
  const q = versioni?.find((v) => v.id === s.version_id)?.questions;
  return q ? (s.question_ids ?? []).map((i) => q[i]!) : [];
}

export function SchedaAlunno({
  kind,
  info,
  scheda: s,
  domande,
}: {
  kind: Kind;
  info: string;
  scheda: Scheda;
  domande: Domanda[];
}) {
  return (
    // box-decoration-break: il margine si ripete anche sul secondo foglio.
    <section
      className={`${pagina} break-before-page [-webkit-box-decoration-break:clone] [box-decoration-break:clone]`}
    >
      <TitoloCorso kind={kind} className="mb-3" />
      <h1 className="text-lg font-bold">
        Test {NOME_CORSO[kind]}: {s.student_name}
      </h1>
      <p className="mb-2">
        {info} · consegnato il {new Date(s.submitted_at).toLocaleString("it-IT")} ·{" "}
        <b>
          Punteggio {s.score} / {s.correct.length}
        </b>
      </p>
      {domande.map((d, i) => (
        <div key={i} className="mb-1 break-inside-avoid">
          <p className="font-semibold">
            {i + 1}. {d.testo}
          </p>
          <p>
            {s.correct[i] ? "✓ esatta" : "✗ errata"} —{" "}
            {d.opzioni[(s.answers[i] ?? 0) - 1] ?? "nessuna risposta"}
          </p>
        </div>
      ))}
      <p className="mt-8 break-inside-avoid">
        Firma dell’alunno ______________________ Firma del formatore ______________________
      </p>
    </section>
  );
}

/** Domande del foglio in bianco: a test aperto quelle in uso, altrimenti le ultime pubblicate (le prenderà l'apertura). */
export function useDomandeBianche(
  kind: Kind,
  aperto: boolean,
  versione: number | null,
  attivo: boolean,
) {
  return useQuery({
    queryKey: ["test-bianco", kind, aperto, versione],
    enabled: attivo,
    refetchOnMount: "always",
    refetchInterval: 10000,
    queryFn: async (): Promise<{ domande: Domanda[]; versione: number | null }> => {
      const serie = { domande: TEST[kind], versione: null };
      if (aperto && !versione) return serie;
      const tabella = dbAccesso().from("test_versions").select("id, questions");
      const { data, error } = await (aperto
        ? tabella.eq("id", versione!)
        : tabella.eq("kind", kind).order("id", { ascending: false }).limit(1));
      if (error) throw error;
      const v = data?.[0] as { id: number; questions: Domanda[] } | undefined;
      return v ? { domande: v.questions, versione: v.id } : serie;
    },
  });
}

const LETTERE = ["A", "B", "C", "D"] as const;
const campiPersona = (
  <p className="my-4 text-[12px]">
    Cognome e Nome __________________________________________ Classe ____________ Data __________
  </p>
);

/** Solo la stampa in bianco: prime 30 domande, senza alterare l'archivio o il test digitale. */
export function domandePerStampa(domande: readonly Domanda[]): Domanda[] {
  return domande.slice(0, 30);
}

/** Fascicolo delle prime 30 domande (ordine di archivio, nessuna soluzione) e relativa griglia. */
export function SchedaBianca({
  kind,
  info,
  domande: tutteDomande,
  versione = null,
}: {
  kind: Kind;
  info: string;
  domande: readonly Domanda[];
  versione?: number | null;
}) {
  const domande = domandePerStampa(tutteDomande);
  const modulo = `${info} · domande ${versione ? `versione ${versione}` : "di serie"}`;
  const colonne = LETTERE.slice(0, Math.max(...domande.map((d) => d.opzioni.length), 0));
  const meta = Math.ceil(domande.length / 2);
  return (
    <>
      <section
        className={`${pagina} [-webkit-box-decoration-break:clone] [box-decoration-break:clone]`}
      >
        <TitoloCorso kind={kind} className="mb-3" />
        <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]} — Domande</h1>
        <p>{modulo}</p>
        {campiPersona}
        <p className="mb-2 font-semibold">
          Fai una crocetta sulla risposta e riportala sulla griglia (ultimo foglio). In caso di
          differenza valgono le crocette sulle domande.
        </p>
        <div className="columns-2 gap-6 text-[10px] leading-snug">
          {domande.map((d, i) => (
            <div key={i} className="mb-2 break-inside-avoid">
              <p className="font-semibold">
                {i + 1}. {d.testo}
              </p>
              {d.opzioni.map((o, k) => (
                <p key={k} className="pl-4">
                  <span className="mr-1 text-[15px] leading-none">☐</span>
                  <b className="mr-2">{LETTERE[k]}</b>
                  {o}
                </p>
              ))}
            </div>
          ))}
        </div>
      </section>
      <section className={`${pagina} break-before-page`}>
        <h1 className="text-lg font-bold">Test {NOME_CORSO[kind]} — Griglia delle risposte</h1>
        <p>{modulo}</p>
        {campiPersona}
        <p className="mt-6 text-[12px]">
          Firma partecipante ______________________ Firma del formatore ______________________
        </p>
        {/* La fascia con nome e firme si può tagliare prima di far leggere le risposte. */}
        <div className="my-4 border-t border-dashed border-black" />
        <p className="mb-3">{modulo} · una sola crocetta per domanda</p>
        <div className="grid grid-cols-2 items-start gap-10">
          {[0, meta].map((da) => (
            <table key={da} className="w-full border-collapse text-center text-[12px]">
              <thead>
                <tr>
                  <th className="border border-black">N.</th>
                  {colonne.map((l) => (
                    <th key={l} className="border border-black">
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {domande.slice(da, da ? undefined : meta).map((d, i) => (
                  <tr key={i} className="h-[7mm] break-inside-avoid">
                    <th className="border border-black">{da + i + 1}</th>
                    {colonne.map((l, k) => (
                      <td key={l} className="border border-black text-[18px]">
                        {k < d.opzioni.length ? "☐" : ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
        <p className="mt-6 break-inside-avoid border border-black p-3 font-semibold">
          Riservato al formatore — Punteggio: ____ / {domande.length} Esito: ☐ Superato ☐ Non
          superato
        </p>
      </section>
    </>
  );
}

export function SchedeAlunni({ kind, info, schede }: P) {
  const ids = [...new Set(schede.map((s) => s.version_id).filter(Boolean))] as number[];
  const versioni = useQuery({
    queryKey: ["test-versioni", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await dbAccesso()
        .from("test_versions")
        .select("id, questions")
        .in("id", ids);
      if (error) throw error;
      return data as { id: number; questions: Domanda[] }[];
    },
  });
  return (
    <>
      {schede.map((s) => (
        <SchedaAlunno
          key={s.id}
          kind={kind}
          info={info}
          scheda={s}
          domande={domandeDellaScheda(s, TEST[kind], versioni.data)}
        />
      ))}
    </>
  );
}
