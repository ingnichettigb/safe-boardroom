/* ==========================================================================
 * Titolo:         StudenteGradimento.tsx
 * Revisione:      03
 * Data revisione: 23/12/2026 21:44
 * Percorso:       src/features/gradimento/StudenteGradimento.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Telefono dell'alunno: questionario di gradimento.
 * Modifiche:      Diciture dei voti e sottodomanda della versione pubblicata.
 *                 Precedente: Domande della versione pubblicata.
 * ========================================================================== */
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Logo } from "@/components/Logo";
import { useSessionByCode } from "@/hooks/use-session-data";
import { StudentePresenze } from "@/features/presenze/StudentePresenze";
import { useAttendanceToken } from "@/features/presenze/use-presenze";
import { db } from "./db";
import { useStato } from "./use-gradimento";
import {
  FINALI,
  mancanze,
  messaggioInvio,
  MOTIVO_MAX,
  SCALA,
  serveMotivo,
  type Finale,
} from "./domande";
import { useFoglio } from "./use-foglio";

const scelta = (on: boolean) =>
  `rounded-xl border-2 p-2 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`;

export function StudenteGradimento({ code }: { code: string }) {
  const session = useSessionByCode(code);
  const s = session.data;
  const { token, storageError } = useAttendanceToken(s?.id);
  const stato = useStato(s?.id, token);
  const [voti, setVoti] = useState<(number | null)[]>([]);
  const foglio = useFoglio(s?.id, stato.data?.is_open);
  const [motivi, setMotivi] = useState<Record<string, string>>({});
  const [finale, setFinale] = useState<Finale | null>(null);
  const [errori, setErrori] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  if (session.isLoading)
    return (
      <Shell>
        <p>Caricamento…</p>
      </Shell>
    );
  if (!s)
    return (
      <Shell>
        <p>
          Sessione <b>{code}</b> non trovata.
        </p>
      </Shell>
    );
  if (storageError || (stato.isError && !stato.data))
    return (
      <Shell>
        <p>
          Impossibile aprire il gradimento. Consenti la memorizzazione nel browser e ricarica la
          pagina.
        </p>
      </Shell>
    );
  const st = stato.data;
  if (!token || !st || !foglio)
    return (
      <Shell>
        <p>Preparazione…</p>
      </Shell>
    );
  if (st.already_sent)
    return (
      <Shell>
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-success" />
          <h1 className="mt-4 text-3xl font-bold">Inviato!</h1>
          <p className="mt-2 text-muted-foreground">La tua scheda è registrata.</p>
        </div>
      </Shell>
    );
  if (!st.is_open)
    return (
      <Shell>
        <p className="text-lg">Il gradimento non è aperto. Resta su questa pagina.</p>
      </Shell>
    );
  if (!st.seated) return <StudentePresenze code={code} />;

  const invia = async () => {
    const tutti = foglio.domande.map((_, i) => voti[i] ?? null);
    const manca = mancanze(tutti, motivi, finale, foglio.domande);
    if (manca.length) {
      setErrori(manca.map((m) => m.messaggio));
      document
        .getElementById(manca[0]!.ancora)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setBusy(true);
    setErrori([]);
    const { error } = await db().rpc("submit_satisfaction", {
      _session_id: s.id,
      _participant_token: token,
      _answers: tutti as number[],
      _reasons: motivi,
      _questions_answer: finale!,
    });
    if (error) setErrori([messaggioInvio(error.message)]);
    await stato.refetch();
    setBusy(false);
  };

  return (
    <Shell>
      <h1 className="text-2xl font-bold">Test di gradimento</h1>
      {foglio.domande.map((q, i) => {
        const n = i + 1;
        const voto = voti[i];
        const vuoto = errori.length > 0 && (!voto || (serveMotivo(voto) && !motivi[n]?.trim()));
        return (
          <section
            key={n}
            id={`d${n}`}
            className={`mt-6 rounded-2xl border-2 p-3 ${vuoto ? "border-destructive" : "border-transparent"}`}
          >
            <p className="text-xs font-semibold uppercase text-primary">
              {n}. {q.titolo}
            </p>
            <p className="mt-1 font-medium">{q.testo}</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {SCALA.map((v) => (
                <button
                  key={v.voto}
                  type="button"
                  aria-pressed={voto === v.voto}
                  className={scelta(voto === v.voto)}
                  onClick={() => setVoti((x) => { const y = [...x]; y[i] = v.voto; return y; })}
                >
                  <span className="block text-2xl">{v.faccina}</span>
                  <span className="text-xs">{v.voto === 4 ? q.massimo : q.etichette?.[v.voto - 1] || v.testo}</span>
                </button>
              ))}
            </div>
            {serveMotivo(voto) && (
              <Textarea
                className="mt-2 text-base"
                rows={2}
                maxLength={MOTIVO_MAX}
                aria-label={`Motivazione domanda ${n}`}
                placeholder={q.perche || "Perché? (obbligatorio)"}
                value={motivi[n] ?? ""}
                onChange={(e) => setMotivi((m) => ({ ...m, [n]: e.target.value }))}
              />
            )}
          </section>
        );
      })}
      <section
        id="finale"
        className={`mt-6 rounded-2xl border-2 p-3 ${errori.length > 0 && !finale ? "border-destructive" : "border-transparent"}`}
      >
        <p className="font-medium">{foglio.finale}</p>
        <div className="mt-2 grid gap-2">
          {FINALI.map((f) => (
            <button
              key={f.valore}
              type="button"
              aria-pressed={finale === f.valore}
              className={scelta(finale === f.valore)}
              onClick={() => setFinale(f.valore)}
            >
              {foglio.risposte[f.valore]}
            </button>
          ))}
        </div>
      </section>
      {errori.length > 0 && (
        <ul role="alert" className="mt-4 space-y-1 text-sm font-semibold text-destructive">
          {errori.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <Button
        size="lg"
        className="mt-4 h-14 w-full text-lg font-semibold"
        disabled={busy}
        onClick={() => void invia()}
      >
        Invia
      </Button>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md">
        <div className="mb-8">
          <Logo />
        </div>
        {children}
      </div>
    </main>
  );
}
