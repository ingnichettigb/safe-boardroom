/* ==========================================================================
 * Titolo:         pagine.tsx
 * Revisione:      04
 * Data revisione: 27/12/2026
 * Percorso:       src/features/gradimento/pagine.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Pagine stampabili del gradimento.
 * Modifiche:      Sintesi e schede scelte con due spunte separate nel Registro.
 *                 04: questionario in bianco per la compilazione su carta.
 * ========================================================================== */
import {
  DI_SERIE,
  type Foglio,
  formattaMedia,
  ordinaSchede,
  riepilogo,
  SCALA,
  type Scheda,
} from "./domande";
import type { CorsoKind } from "@/features/registro/corsi";
import { TitoloCorso } from "@/features/registro/TitoloCorso";
import { useGradimento } from "./use-gradimento";
import { useFoglio } from "./use-foglio";
import { useQuery } from "@tanstack/react-query";
import { dbAccesso } from "@/features/test/identita/db";

export type SceltaStampa = { sintesi: boolean; schede: boolean };
export type Intestazione = {
  code: string;
  classe?: string | undefined;
  data: string;
  presenti: number;
  foglio?: Foglio | undefined;
  kind?: CorsoKind | undefined;
};

function Testata({ i, titolo }: { i: Intestazione; titolo: string }) {
  return (
    <header className="mb-4 border-b-2 border-cornice pb-2">
      {i.kind && <TitoloCorso kind={i.kind} className="mb-3" />}
      <h1 className="text-lg font-bold">{titolo}</h1>
      <p className="text-xs">{[i.code, i.classe, i.data].filter(Boolean).join(" · ")}</p>
    </header>
  );
}

/** Con il gradimento aperto o già compilato vale il foglio della seduta, altrimenti l'ultimo pubblicato. */
export function useFoglioBianco(
  sessionId: string | undefined,
  fisso: boolean,
  dellaSeduta: Foglio | undefined,
) {
  const ultimo = useQuery({
    queryKey: ["gradimento-bianco"],
    enabled: !!sessionId && !fisso,
    refetchOnMount: "always",
    refetchInterval: 10000,
    queryFn: async (): Promise<Foglio> => {
      const { data, error } = await dbAccesso()
        .from("test_versions")
        .select("questions")
        .eq("kind", "gradimento")
        .order("id", { ascending: false })
        .limit(1);
      if (error) throw error;
      return (data?.[0]?.questions as Foglio | undefined) ?? DI_SERIE;
    },
  });
  return fisso ? dellaSeduta : ultimo.data;
}

const vuota = "mt-1 border-b border-dashed border-black pt-4";

export function SchedaBiancaGradimento({ i, foglio }: { i: Intestazione; foglio: Foglio }) {
  return (
    <section className="bg-white p-[10mm] text-[11px] text-black [-webkit-box-decoration-break:clone] [box-decoration-break:clone]">
      <Testata i={i} titolo="Test di gradimento: questionario anonimo" />
      <p className="mb-3 text-[12px]">Classe ____________ Data __________</p>
      {foglio.domande.map((d, n) => (
        <div key={n} className="mb-2 break-inside-avoid">
          <p className="font-semibold">
            {n + 1}. {d.titolo}
          </p>
          <p>{d.testo}</p>
          <p className="flex gap-6">
            {SCALA.map((v) => (
              <span key={v.voto}>
                ☐ {v.voto} {v.voto === 4 ? d.massimo : d.etichette?.[v.voto - 1] || v.testo}
              </span>
            ))}
          </p>
          <p className={vuota}>Se voto 1 o 2, {d.perche || "motivo:"}</p>
        </div>
      ))}
      <div className="break-inside-avoid">
        <p className="mt-3 font-semibold">{foglio.finale}</p>
        <p className="flex gap-6">
          {(["si", "no", "nessuna"] as const).map((v) => (
            <span key={v}>☐ {foglio.risposte[v]}</span>
          ))}
        </p>
        <p className="mt-3">Osservazioni libere:</p>
        <p className={vuota} />
        <p className={vuota} />
      </div>
    </section>
  );
}

export function Sintesi({ i, schede }: { i: Intestazione; schede: readonly Scheda[] }) {
  const r = riepilogo(schede, i.foglio);
  return (
    <section className="bg-white p-[10mm] text-[11px] text-black">
      <Testata i={i} titolo="Test di gradimento: sintesi" />
      <p className="mb-3 text-sm font-semibold">
        Schede: {r.compilate} su {i.presenti} presenti · Media generale:{" "}
        {formattaMedia(r.mediaGenerale)} su 4
      </p>
      <table className="w-full border-collapse">
        <tbody>
          {r.domande.map((d) => (
            <tr key={d.n} className="border-b border-cornice">
              <td className="py-1 pr-2">
                {d.n}. {d.titolo}
              </td>
              <td className="w-[55mm]">
                <div className="h-2 bg-black/10">
                  <div
                    className="h-2 bg-black [print-color-adjust:exact]"
                    style={{ width: `${((d.media ?? 0) / 4) * 100}%` }}
                  />
                </div>
              </td>
              <td className="w-10 text-right font-bold">{formattaMedia(d.media)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 font-semibold">{(i.foglio ?? DI_SERIE).finale}</p>
      <p>{r.finale.map((f) => `${f.testo}: ${f.totale}`).join(" · ")}</p>
      {r.domande.some((d) => d.motivi.length) && (
        <h2 className="mt-4 font-bold">Motivazioni dei voti 1 e 2</h2>
      )}
      {r.domande
        .filter((d) => d.motivi.length)
        .map((d) => (
          <div key={d.n} className="mt-2">
            <p className="font-semibold">
              {d.n}. {d.titolo}
            </p>
            <ul className="list-disc pl-5">
              {d.motivi.map((m, k) => (
                <li key={k} className="break-words">
                  {m}
                </li>
              ))}
            </ul>
          </div>
        ))}
    </section>
  );
}

export function Schede({ i, schede }: { i: Intestazione; schede: readonly Scheda[] }) {
  return (
    <section className="bg-white p-[10mm] text-[11px] text-black">
      <Testata i={i} titolo="Test di gradimento: schede" />
      {ordinaSchede(schede).map((s, k) => (
        <div key={s.id} className="mb-2 break-inside-avoid border-b border-cornice pb-2">
          <p className="font-bold">Scheda {k + 1}</p>
          <p>
            {s.answers.map((v, q) => `${q + 1}: ${v} ${SCALA[v - 1]?.faccina ?? ""}`).join(" · ")}
          </p>
          {Object.entries(s.reasons).map(([q, m]) => (
            <p key={q} className="break-words">
              Domanda {q}: {m}
            </p>
          ))}
        </div>
      ))}
    </section>
  );
}

/** Pagine da accodare al Registro, secondo le spunte del momento. */
export function usePagineGradimento(
  sessionId: string | undefined,
  info: Omit<Intestazione, "presenti">,
  scelta: SceltaStampa,
) {
  const g = useGradimento(sessionId);
  const foglio = useFoglio(sessionId);
  // Senza seduta (l'ultima non è ancora stata creata) non c'è niente da leggere.
  const pronto = !sessionId || (!!g.data && !!foglio);
  const disponibile = !!foglio && !!g.data?.schede.length;
  const nota =
    g.isError && !g.data
      ? "Gradimento non letto: ricarica la pagina"
      : !pronto
        ? "Lettura del gradimento…"
        : disponibile
          ? ""
          : "Nessun gradimento consegnato";
  /** Vero finché una spunta è attiva ma i dati non ci sono: la stampa va fermata. */
  const inAttesa = (scelta.sintesi || scelta.schede) && !pronto;

  const pagina = (chiave: string, nome: string, corpo: React.ReactNode) => ({
    chiave,
    nome,
    libera: true,
    corpo: <div className="break-before-page">{corpo}</div>,
  });
  const pagine: ReturnType<typeof pagina>[] = [];
  if (disponibile) {
    const i = { ...info, presenti: g.data!.presenti.length, foglio };
    if (scelta.sintesi)
      pagine.push(
        pagina(
          "grad-sintesi",
          "Gradimento: sintesi (senza nomi)",
          <Sintesi i={i} schede={g.data!.schede} />,
        ),
      );
    if (scelta.schede)
      pagine.push(
        pagina(
          "grad-schede",
          "Gradimento: schede (senza nomi)",
          <Schede i={i} schede={g.data!.schede} />,
        ),
      );
  }
  return { pagine, disponibile, nota, inAttesa };
}
